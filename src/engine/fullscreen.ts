/** Only exit fullscreen that this focus session requested. Leave site media alone. */
export function createFullscreen(doc: Document, onExit: () => void) {
  let session: string | null = null;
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
  function offerClick() {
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
    button.textContent = 'Enter fullscreen';
    button.onclick = () => { dismiss(); enter(false); };
    root.append(button);
    doc.body.append(prompt);
    timer = window.setTimeout(dismiss, 10000);
  }

  function requestWindow(token: string, enter: boolean) {
    if (chrome.runtime?.id) void chrome.runtime.sendMessage({
      type: 'chatreader:window', enter, token, viewportHeight: window.innerHeight,
    }).catch(() => {});
  }

  function releaseWindow() {
    clearTimeout(checkTimer);
    if (windowToken) requestWindow(windowToken, false);
    windowToken = null;
  }

  function changed() {
    if (session && !doc.fullscreenElement) {
      session = null;
      onExit();
    }
  }
  doc.addEventListener('fullscreenchange', changed);
  window.addEventListener('pagehide', onExit);

  function leave() {
    dismiss();
    releaseWindow();
    if (!session) return;
    session = null;
    if (doc.fullscreenElement === doc.documentElement) void doc.exitFullscreen().catch(() => {});
  }

  function enter(retry = true) {
    if (session || doc.fullscreenElement || !doc.fullscreenEnabled) return;
    const request = session = crypto.randomUUID();
    void doc.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      if (!session && doc.fullscreenElement === doc.documentElement) return doc.exitFullscreen();
      if (session !== request) return;
      // Comet can report document fullscreen while its tabs and toolbar still
      // occupy the top of the window. Let the native transition settle first.
      checkTimer = window.setTimeout(() => {
        if (session !== request || doc.hidden || doc.fullscreenElement !== doc.documentElement) return;
        windowToken = request;
        requestWindow(request, true);
      }, 750);
    }).catch(() => {
      if (session !== request) return;
      session = null;
      if (retry) offerClick();
    });
  }

  return {
    enter, leave,
    dispose() {
      doc.removeEventListener('fullscreenchange', changed);
      window.removeEventListener('pagehide', onExit);
      leave();
    },
  };
}
