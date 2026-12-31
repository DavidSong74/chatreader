import type { Adapter } from '@/adapters/types';
import { selectorsFor } from './stylesheet';

export interface OutlineItem {
  id: string;
  level: number; // 0 for a question, 1–6 for answer headings
  label: string;
  current: boolean;
}

/** Only read labels on request. No text or references to removed messages are retained. */
export function createOutline(adapter: Adapter, doc: Document) {
  const { user, headings } = selectorsFor(adapter);
  const targets = `${user}, ${headings}`;
  const skip = [...adapter.widgets, '[hidden]', '[aria-hidden="true"]', 'pre', 'script', 'style'].join(',');
  const keys = new WeakMap<Element, string>();

  function list() {
    const items: OutlineItem[] = [];
    let current = -1;
    for (const node of doc.querySelectorAll(targets)) {
      if (node.closest(skip) || node.parentElement?.closest(user) || !node.getClientRects().length) continue;
      // Ignore controls such as Copy and Expand inside the bubble.
      const walker = doc.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let text = '';
      while (text.length < 160 && walker.nextNode()) {
        const part = walker.currentNode;
        const parent = part.parentElement;
        if (!parent || parent.closest(skip)) continue;
        if (parent.tagName === 'P' && part === parent.firstChild) text += ' ';
        text += (part.nodeValue ?? '').slice(0, 160);
      }
      const label = text.replace(/\s+/g, ' ').trim();
      if (!label) continue;
      const id = keys.get(node) ?? crypto.randomUUID();
      keys.set(node, id);
      if (node.getBoundingClientRect().top <= doc.documentElement.clientHeight * 0.35) current = items.length;
      items.push({ id, level: node.matches(user) ? 0 : Number(node.tagName[1]), label: label.length > 140 ? label.slice(0, 139) + '…' : label, current: false });
    }
    if (current >= 0) items[current]!.current = true;
    return items;
  }

  function jump(id: string) {
    for (const node of doc.querySelectorAll(targets)) {
      if (keys.get(node) !== id || !node.getClientRects().length) continue;
      node.scrollIntoView({ block: 'center', behavior: 'instant' });
      return true;
    }
    return false;
  }

  return { list, jump };
}
