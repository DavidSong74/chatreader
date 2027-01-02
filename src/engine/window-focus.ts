/** Background worker only. Keep ownership through worker restarts without storing URLs. */
interface Owner {
  tabId: number;
  token: string;
  previous: 'normal' | 'maximized';
  direct: boolean;
}

const keyFor = (windowId: number) => 'focus-window-' + windowId;

export function createWindowFocus() {
  // Order quick exits behind a pending request to enter the same window.
  let pending: Promise<unknown> = Promise.resolve();
  function enqueue<T>(action: () => Promise<T>) {
    // A tab or its window can disappear during a transition.
    const result = pending.then(action).catch(() => false as const);
    pending = result;
    return result;
  }

  // A null height requests browser fullscreen directly. Only the supplemental
  // check after document fullscreen needs to estimate the remaining toolbar.
  function enter(windowId: number, tabId: number, token: string, viewportHeight: number | null) {
    return enqueue(async () => {
      const key = keyFor(windowId);
      if ((await chrome.storage.session.get(key))[key]) return false;
      const win = await chrome.windows.get(windowId);
      if (!win.focused) return false;
      const [active] = await chrome.tabs.query({ windowId, active: true });
      if (active?.id !== tabId) return false;
      if (win.state === 'fullscreen') return true; // The reader owns this window.
      if (win.state !== 'normal' && win.state !== 'maximized') return false;
      if (viewportHeight !== null) {
        // Chrome reports the window in screen units and the viewport in CSS pixels.
        const zoom = await chrome.tabs.getZoom(tabId);
        if (!win.height || !(viewportHeight > 0) || win.height - viewportHeight * zoom < 60) return false;
      }
      const owner: Owner = { tabId, token, previous: win.state, direct: viewportHeight === null };
      await chrome.storage.session.set({ [key]: owner });
      try {
        await chrome.windows.update(windowId, { state: 'fullscreen' });
        return true;
      } catch {
        await chrome.storage.session.remove(key);
        return false;
      }
    });
  }

  function notifyExit(owner: Owner) {
    if (owner.direct) void chrome.tabs.sendMessage(owner.tabId, {
      type: 'chatreader:window-exit', token: owner.token,
    }).catch(() => {});
  }

  function restore(windowId: number, matches: (owner: Owner) => boolean, notify = false) {
    return enqueue(async () => {
      const key = keyFor(windowId);
      const owner = (await chrome.storage.session.get(key))[key] as Owner | undefined;
      if (!owner || !matches(owner)) return;
      try {
        if ((await chrome.windows.get(windowId)).state === 'fullscreen') {
          await chrome.windows.update(windowId, { state: owner.previous });
        }
      } finally {
        await chrome.storage.session.remove(key);
        if (notify) notifyExit(owner);
      }
    });
  }

  function leave(windowId: number, tabId: number, token?: string) {
    return restore(windowId, (owner) => owner.tabId === tabId && (token === undefined || owner.token === token));
  }

  // A macOS Space or app switch can hide the page without changing tabs.
  chrome.tabs.onActivated.addListener(({ windowId, tabId }) => {
    void restore(windowId, (owner) => owner.tabId !== tabId, true);
  });
  // F11 and Chrome's exit button bypass document.fullscreenchange. Recheck
  // the live state in the queue so a stale resize cannot cancel a new entry.
  chrome.windows.onBoundsChanged.addListener(({ id, state }) => {
    if (id === undefined || (state !== 'normal' && state !== 'maximized')) return;
    void enqueue(async () => {
      const key = keyFor(id);
      const owner = (await chrome.storage.session.get(key))[key] as Owner | undefined;
      if (!owner?.direct) return;
      const current = (await chrome.windows.get(id)).state;
      if (current !== 'normal' && current !== 'maximized') return;
      await chrome.storage.session.remove(key);
      notifyExit(owner);
    });
  });
  chrome.tabs.onRemoved.addListener((tabId, { windowId }) => leave(windowId, tabId));
  chrome.tabs.onDetached.addListener((tabId, { oldWindowId }) => leave(oldWindowId, tabId));
  return { enter, leave };
}
