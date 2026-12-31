import type { Adapter } from '@/adapters/types';
import type { Settings } from '@/settings/schema';
import { currentAnchor, type Anchor, type createOutline } from './outline';
import css from './side-outline.css?inline';

/** One isolated, removable control. No labels in the site's DOM or in storage. */
export function createSideOutline(doc: Document, adapter: Adapter, outline: ReturnType<typeof createOutline>) {
  const host = doc.createElement('div');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];
  const markers = doc.createElement('button');
  markers.id = 'markers';
  markers.setAttribute('aria-label', 'Conversation outline');
  markers.setAttribute('aria-expanded', 'false');
  const panel = doc.createElement('nav');
  panel.setAttribute('aria-label', 'Conversation outline');
  panel.inert = true;
  root.append(markers, panel);

  let side: Settings['outlineSide'] = 'off';
  let entries: Anchor[] = [];
  let active = -1;
  const sidebarSize = new ResizeObserver(position);
  const tick = (index: number) => Math.floor(index * markers.childElementCount / entries.length);
  let frame = 0;
  let refreshTimer = 0;
  let closeTimer = 0;

  function position() {
    if (!host.isConnected) return;
    let inset = 10;
    if (side === 'left') {
      for (const el of doc.querySelectorAll(adapter.sidebar.join(','))) {
        const box = el.getBoundingClientRect();
        if (box.right > 0 && box.right < innerWidth * .45) inset = Math.max(inset, box.right + 6);
      }
    }
    host.style.setProperty('--rail-left', side === 'left' ? inset + 'px' : 'auto');
    host.style.setProperty('--rail-right', side === 'right' ? inset + 'px' : 'auto');
  }

  function highlight() {
    frame = 0;
    const index = currentAnchor(entries);
    if (index === active) return;
    markers.children[tick(active)]?.classList.remove('active');
    panel.children[active]?.removeAttribute('aria-current');
    active = index;
    markers.children[tick(active)]?.classList.add('active');
    panel.children[active]?.setAttribute('aria-current', 'location');
  }

  function onScroll() {
    if (!frame && entries.length) frame = requestAnimationFrame(highlight);
  }

  let closing = 0;
  function close() {
    clearTimeout(closeTimer);
    if (panel.inert) return;
    panel.inert = true;
    markers.setAttribute('aria-expanded', 'false');
    // Keep the labels through the slide-out. Re-entry reverses the CSS
    // transitions and invalidates cleanup from the previous close.
    const ticket = ++closing;
    const motion = panel.getAnimations();
    if (!motion.length) panel.replaceChildren();
    else void Promise.allSettled(motion.map((a) => a.finished)).then(() => {
      if (panel.inert && ticket === closing) panel.replaceChildren();
    });
  }

  function renderList() {
    const rows = entries.map(({ node, level }, index) => {
      const row = doc.createElement('button');
      row.textContent = outline.label(node) || (level ? 'Heading' : 'Question');
      row.title = row.textContent;
      row.dir = 'auto';
      row.style.setProperty('--depth', String(level));
      if (!level) row.className = 'question';
      if (index === active) row.setAttribute('aria-current', 'location');
      row.onclick = () => {
        outline.jumpTo(node);
        close();
      };
      return row;
    });
    panel.replaceChildren(...rows);
    const selected = rows[active];
    if (selected) panel.scrollTop = selected.offsetTop - panel.clientHeight / 2 + selected.offsetHeight / 2;
  }

  function refresh() {
    clearTimeout(refreshTimer);
    refreshTimer = 0;
    if (side === 'off' || !doc.body) return;
    const next = outline.anchors();
    sidebarSize.disconnect();
    if (!next.length) {
      close();
      host.remove();
      entries = [];
      active = -1;
      return;
    }
    if (!host.isConnected) doc.body.append(host);
    if (side === 'left') {
      for (const sidebar of doc.querySelectorAll(adapter.sidebar.join(','))) sidebarSize.observe(sidebar);
    }
    position();
    if (entries.length !== next.length || next.some((entry, i) => entry.node !== entries[i]?.node)) {
      entries = next;
      active = -1;
      // Keep even very long chats legible. Only the marks are condensed.
      const count = Math.min(entries.length, 64);
      markers.style.setProperty('--count', String(count));
      markers.replaceChildren(...Array.from({ length: count }, (_, i) => {
        const mark = doc.createElement('i');
        if (!entries[Math.floor(i * entries.length / count)]!.level) mark.className = 'question';
        return mark;
      }));
      if (!panel.inert) {
        cancelAnimationFrame(frame);
        highlight();
        renderList();
      }
    }
    onScroll();
  }

  function open() {
    clearTimeout(closeTimer);
    if (!panel.inert) return;
    refresh();
    if (!entries.length) return;
    cancelAnimationFrame(frame);
    highlight();
    markers.setAttribute('aria-expanded', 'true');
    panel.inert = false;
    renderList();
  }

  host.addEventListener('pointerenter', (e) => { if (e.isTrusted && e.pointerType === 'mouse') open(); });
  host.addEventListener('pointerleave', () => {
    if (!root.activeElement) closeTimer = window.setTimeout(close, 65);
  });
  markers.onclick = () => {
    open();
    (panel.children[active] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };
  root.addEventListener('focusout', () => queueMicrotask(() => { if (!root.activeElement) close(); }));

  // Filter out streamed words before scheduling any query of the transcript.
  const candidates = [...adapter.userBubble, 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].join(',');
  const observer = new MutationObserver((records) => {
    if (refreshTimer) return;
    for (const record of records) {
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (!(node instanceof Element)) continue;
        if (node === host || node.matches(candidates) || (node.childElementCount && node.querySelector(candidates))) {
          refreshTimer = window.setTimeout(refresh, 160);
          return;
        }
      }
    }
  });

  function setSide(next: Settings['outlineSide']) {
    if (next === 'off') {
      sidebarSize.disconnect();
      observer.disconnect();
      doc.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', refresh);
      cancelAnimationFrame(frame);
      clearTimeout(refreshTimer);
      refreshTimer = frame = 0;
      close();
      host.remove();
      entries = [];
      active = -1;
    } else if (side === 'off') {
      observer.observe(doc, { childList: true, subtree: true });
      doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
      window.addEventListener('resize', refresh);
    }
    side = next;
    host.dataset.chatreaderOutline = side;
    refresh();
  }

  return { setSide, refresh, close, get expanded() { return !panel.inert; } };
}
