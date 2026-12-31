/** Background worker only. Keep ownership through worker restarts without storing URLs. */
interface Owner {
  tabId: number;
  token: string;
  previous: 'normal' | 'maximized';
}

const keyFor = (windowId: number) => 'focus-window-' + windowId;

export function createWindowFocus() {
  // Order quick exits behind a pending request to enter the same window.
  let pending = Promise.resolve();
  function enqueue(action: () => Promise<void>) {
    pending = pending.then(action).catch(() => {
      // A tab or its window can disappear during a transition.
    });
    return pending;
  }

  function enter(windowId: number, tabId: number, token: string, viewportHeight: number) {
    return enqueue(async () => {
      const key = keyFor(windowId);
      if ((await chrome.storage.session.get(key))[key]) return;
      const win = await chrome.windows.get(windowId);
      if (!win.focused || (win.state !== 'normal' && win.state !== 'maximized')) return;
      // Chrome reports the window in screen units and the viewport in CSS pixels.
      const zoom = await chrome.tabs.getZoom(tabId);
      if (!win.height || !(viewportHeight > 0) || win.height - viewportHeight * zoom < 60) return;
      const [active] = await chrome.tabs.query({ windowId, active: true });
      if (active?.id !== tabId) return;
      const owner: Owner = { tabId, token, previous: win.state };
      await chrome.storage.session.set({ [key]: owner });
      try {
        await chrome.windows.update(windowId, { state: 'fullscreen' });
      } catch {
        await chrome.storage.session.remove(key);
      }
    });
  }

  function restore(windowId: number, matches: (owner: Owner) => boolean) {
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
      }
    });
  }

  function leave(windowId: number, tabId: number, token?: string) {
    return restore(windowId, (owner) => owner.tabId === tabId && (token === undefined || owner.token === token));
  }

  // A macOS Space or app switch can hide the page without changing tabs.
  chrome.tabs.onActivated.addListener(({ windowId, tabId }) => {
    void restore(windowId, (owner) => owner.tabId !== tabId);
  });
  chrome.tabs.onRemoved.addListener((tabId, { windowId }) => leave(windowId, tabId));
  chrome.tabs.onDetached.addListener((tabId, { oldWindowId }) => leave(oldWindowId, tabId));
  return { enter, leave };
}
