import type { Adapter } from '@/adapters/types';

/** Require evidence of an actual answer outside thought rows, tools and loading states. */
export function unrecognized(adapter: Adapter, doc: Document): boolean {
  const block = ':is(p, h1, h2, h3, h4, h5, h6, blockquote, table, ul, ol):not(:empty)';
  if (doc.querySelector(`:is(${adapter.prose.join(',')}) ${block}`)) return false;
  const skip = [...adapter.widgets, '[hidden]', '[aria-hidden="true"]', '[aria-busy="true"]',
    '[data-is-streaming="true"]', '[data-markdown-text-tone="tertiary"]', 'pre'].join(',');
  const blocks = `:is(${adapter.assistantTurns.join(',')}) ${block}`;
  for (const node of doc.querySelectorAll(blocks)) {
    if (!node.closest(skip) && node.getClientRects().length) return true;
  }
  return false;
}

/** Debounce structural changes, then confirm a mismatch after a second quiet interval. */
export function createSelfCheck(adapter: Adapter, doc: Document, notify: (warning: boolean) => void) {
  let timer: number | undefined;
  const markers = ['aria-busy', 'data-is-streaming', 'data-assistant-markdown-root', 'data-response-body',
    'data-markdown-text-style', 'data-model-response-turn-id', 'data-testid', 'class'];
  let warning = false;
  let enabled = false;
  let suspect = false;

  function setWarning(next: boolean) {
    if (warning === next) return;
    warning = next;
    notify(next);
  }

  function schedule() {
    if (!enabled) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (unrecognized(adapter, doc)) {
        if (suspect) setWarning(true);
        else {
          suspect = true;
          schedule();
        }
      } else {
        suspect = false;
        setWarning(false);
      }
    }, 1500);
  }

  const structural = (nodes: NodeList) => {
    for (const node of nodes) if (node.nodeType === Node.ELEMENT_NODE) return true;
    return false;
  };

  const observer = new MutationObserver((records) => {
    // Ignore text-only updates and avoid selector or style reads during streaming.
    for (const record of records) {
      if (record.attributeName === 'class') {
        const element = record.target as Element;
        if (!/markdown|font-claude/.test(record.oldValue ?? '') && !/markdown|font-claude/.test(element.getAttribute('class') ?? '')) continue;
      }
      if (record.type === 'attributes' || structural(record.addedNodes) || structural(record.removedNodes)) {
        schedule();
        break;
      }
    }
  });

  function reset() {
    clearTimeout(timer);
    suspect = false;
    setWarning(false);
    schedule();
  }

  return {
    get warning() { return warning; },
    reset,
    enable(on: boolean) {
      if (enabled === on) return;
      enabled = on;
      if (on) observer.observe(doc, {
        childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: markers,
      });
      else observer.disconnect();
      reset();
    },
  };
}
