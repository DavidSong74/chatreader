import css from './focus-notices.css?inline';

/** Keep the exit hint and the optional fullscreen button clear of each other. */
export function createFocusNotices(doc: Document, isFocused: () => boolean) {
  const host = doc.createElement('div');
  host.dataset.chatreaderFocusNotices = '';
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];

  function show(element: HTMLElement, duration: number) {
    if (!host.isConnected) doc.body.append(host);
    root.append(element);
    const timer = window.setTimeout(remove, duration);
    function remove() {
      clearTimeout(timer);
      element.remove();
      if (!root.childElementCount) host.remove();
    }
    return remove;
  }

  let checked = false;
  let removeHint: (() => void) | undefined;
  let removeButton: (() => void) | undefined;

  return {
    async showExitHint() {
      if (checked) return;
      checked = true;
      const first = await chrome.runtime.sendMessage('chatreader:focus-hint').catch(() => false);
      if (!first || !isFocused()) return;
      const hint = doc.createElement('div');
      hint.setAttribute('role', 'status');
      const key = doc.createElement('kbd');
      key.textContent = 'Esc';
      hint.append('Press ', key, ' to exit focus mode');
      removeHint = show(hint, 4000);
    },
    hideExitHint() { removeHint?.(); },
    offerFullscreen(enter?: () => void) {
      removeButton?.();
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = enter ? 'Enter fullscreen' : 'Press F11 to hide the tabs and address bar';
      button.onclick = () => { removeButton?.(); enter?.(); };
      removeButton = show(button, 10000);
    },
    hideOffer() { removeButton?.(); },
  };
}
