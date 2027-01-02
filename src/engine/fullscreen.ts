import type { createFocusNotices } from './focus-notices';

/** Only exit fullscreen that this focus session requested. Leave site media alone. */
export function createFullscreen(doc: Document, onExit: () => void, notices: ReturnType<typeof createFocusNotices>) {
  const windows = navigator.platform.startsWith('Win');
  let pageToken: string | null = null;
  let windowToken: string | null = null;
  let checkTimer = 0;

  // A popup may not transfer its user gesture to the page. Offer one direct
  // click without intercepting any click meant for the conversation.
  function offerClick(manual = false) {
    notices.offerFullscreen(manual ? undefined : () => enterPage(false));
  }

  async function requestWindow(token: string, enter: boolean, viewportHeight: number | null = null) {
    if (!chrome.runtime?.id) return false;
    return chrome.runtime.sendMessage({ type: 'chatreader:window', enter, token, viewportHeight }).catch(() => false);
  }

  function releaseWindow() {
    clearTimeout(checkTimer);
    if (windowToken) void requestWindow(windowToken, false);
    windowToken = null;
  }

  function changed() {
    if (pageToken && !doc.fullscreenElement) {
      pageToken = null;
      onExit();
    }
  }
  doc.addEventListener('fullscreenchange', changed);
  window.addEventListener('pagehide', onExit);

  function leave() {
    notices.hideOffer();
    releaseWindow();
    if (!pageToken) return;
    pageToken = null;
    if (doc.fullscreenElement === doc.documentElement) void doc.exitFullscreen().catch(() => {});
  }

  function enterPage(retry: boolean) {
    if (pageToken || doc.fullscreenElement || !doc.fullscreenEnabled) return;
    const request = pageToken = crypto.randomUUID();
    void doc.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      if (!pageToken && doc.fullscreenElement === doc.documentElement) return doc.exitFullscreen();
      if (pageToken !== request) return;
      // Comet can report document fullscreen while its tabs and toolbar still
      // occupy the top of the window. Let the native transition settle first.
      checkTimer = window.setTimeout(() => {
        if (pageToken !== request || doc.hidden || doc.fullscreenElement !== doc.documentElement) return;
        windowToken = request;
        void requestWindow(request, true, window.innerHeight);
      }, 750);
    }).catch(() => {
      if (pageToken !== request) return;
      pageToken = null;
      if (retry) offerClick();
      else if (windows) offerClick(true);
    });
  }

  function enter() {
    if (windowToken || pageToken || doc.fullscreenElement) return;
    notices.hideOffer();
    if (!windows) return enterPage(true);
    // Ask Chrome to hide its own UI. The page may not receive the popup's
    // user gesture, and document fullscreen can leave the tab strip visible.
    const token = windowToken = crypto.randomUUID();
    async function attempt(retry: boolean) {
      const accepted = await requestWindow(token, true);
      if (windowToken !== token || accepted) return;
      // While the popup is closing the browser window can be unfocused.
      if (retry) checkTimer = window.setTimeout(() => void attempt(false), 180);
      else {
        windowToken = null;
        if (!doc.hidden) offerClick(!doc.fullscreenEnabled);
      }
    }
    void attempt(true);
  }

  return {
    enter, leave,
    windowExited(token: string) {
      if (windowToken !== token) return;
      windowToken = null;
      onExit();
    },
    dispose() {
      doc.removeEventListener('fullscreenchange', changed);
      window.removeEventListener('pagehide', onExit);
      leave();
    },
  };
}
