import type { Adapter } from '@/adapters/types';
import { selectorsFor } from './stylesheet';

export interface OutlineItem {
  id: string;
  level: number; // 0 for a question, 1–6 for answer headings
  label: string;
  current: boolean;
}

export interface Anchor {
  node: Element;
  level: number;
}

/** The side markers only need elements. Read text when someone opens the list. */
export function createOutline(adapter: Adapter, doc: Document) {
  const { user, headings } = selectorsFor(adapter);
  const targets = `${user}, ${headings}`;
  const skip = [...adapter.widgets, '[hidden]', '[aria-hidden="true"]', 'pre', 'script', 'style'].join(',');
  const keys = new WeakMap<Element, string>();

  function anchors() {
    const result: Anchor[] = [];
    for (const node of doc.querySelectorAll(targets)) {
      if (node.closest(skip) || node.parentElement?.closest(user) || !node.getClientRects().length) continue;
      result.push({ node, level: node.matches(user) ? 0 : Number(node.tagName[1]) });
    }
    return result;
  }

  function label(node: Element) {
    const walker = doc.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let text = '';
    while (text.length < 160 && walker.nextNode()) {
      const part = walker.currentNode;
      const parent = part.parentElement;
      if (!parent || parent.closest(skip)) continue;
      if (parent.tagName === 'P' && part === parent.firstChild) text += ' ';
      text += (part.nodeValue ?? '').slice(0, 160);
    }
    const value = text.replace(/\s+/g, ' ').trim();
    return value.length > 140 ? value.slice(0, 139) + '…' : value;
  }

  function list() {
    const entries = anchors();
    const current = currentAnchor(entries);
    return entries.flatMap(({ node, level }, index): OutlineItem[] => {
      const text = label(node);
      if (!text) return [];
      const id = keys.get(node) ?? crypto.randomUUID();
      keys.set(node, id);
      return [{ id, level, label: text, current: index === current }];
    });
  }

  function jumpTo(node: Element) {
    if (!node.isConnected || !node.matches(targets) || !node.getClientRects().length) return false;
    node.scrollIntoView({ block: 'center', behavior: 'instant' });
    return true;
  }

  function jump(id: string) {
    for (const node of doc.querySelectorAll(targets)) {
      if (keys.get(node) === id) return jumpTo(node);
    }
    return false;
  }

  return { list, jump, anchors, label, jumpTo };
}

/** Ordered transcript, including sites that scroll an inner container. */
export function currentAnchor(entries: Anchor[]) {
  let low = 0;
  let high = entries.length;
  const line = window.innerHeight / 2 + 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (entries[mid]!.node.getBoundingClientRect().top <= line) low = mid + 1;
    else high = mid;
  }
  return entries.length ? Math.max(0, low - 1) : -1;
}
