/** Only exit fullscreen that this focus session requested. Leave site media alone. */
export function createFullscreen(doc: Document, onExit: () => void) {
  const windows = navigator.platform.startsWith('Win');
  let pageToken: string | null = null;
  let windowToken: string | null = null;
  let checkTimer = 0;
  let prompt: HTMLElement | null = null;
  let timer = 0;

  function dismiss() {
    clearTimeout(timer);
    prompt?.remove();
    prompt = null;
  }

  // A popup may not transfer its user gesture to the page. Offer one direct
  // click without intercepting any click meant for the conversation.
  function offerClick(manual = false) {
    dismiss();
    prompt = doc.createElement('div');
    const root = prompt.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      :host { all: initial !important; position: fixed !important; bottom: 32px !important;
        left: 50% !important; transform: translateX(-50%) !important; z-index: 2147483601 !important; }
      button { padding: 10px 18px; border: 1px solid #8885; border-radius: 20px; cursor: pointer;
        box-shadow: 0 4px 18px #0003; font: 500 14px system-ui;
        background: var(--cr-text, CanvasText); color: var(--cr-background, Canvas); }
    `);
    root.adoptedStyleSheets = [sheet];
    const button = doc.createElement('button');
    button.textContent = manual ? 'Press F11 to hide the tabs and address bar' : 'Enter fullscreen';
    button.onclick = () => { dismiss(); if (!manual) enterPage(false); };
    root.append(button);
    doc.body.append(prompt);
    timer = window.setTimeout(dismiss, 10000);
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
    dismiss();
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
    dismiss();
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
