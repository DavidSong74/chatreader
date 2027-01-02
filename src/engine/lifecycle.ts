import type { Adapter, Scheme } from '@/adapters/types';
import { resolveAppearance } from '@/settings/operations';
import type { PlatformId, Settings } from '@/settings/schema';
import { createFontSheet } from './bundled-fonts';
import { createSelfCheck } from './self-check';
import { createFocusNotices } from './focus-notices';
import { createFullscreen } from './fullscreen';
import { createSideOutline } from './side-outline';
import { createOutline } from './outline';
import { wantedScheme } from './design-tokens';
import { buildStylesheet, expandCustomCss } from './stylesheet';

export interface Status {
  platform: PlatformId;
  label: string;
  active: boolean;
  focused: boolean;
  canFocus: boolean;
  warning: boolean;
  /** Builds of the site found on this page, with the number of answers in each. */
  builds: { label: string; evidence: 'live' | 'reported'; answers: number }[];
}

/**
 * Attaches the generated CSS to a page and takes it away again.
 *
 * Constructed stylesheets style streamed prose without rewriting the transcript.
 * The optional side outline manages its own isolated control outside the chat.
 */
export function createEngine(adapter: Adapter, doc: Document, notify: (warning: boolean) => void) {
  // Kept apart so a mistake in custom CSS can't damage the generated rules.
  const base = new CSSStyleSheet();
  const custom = new CSSStyleSheet();
  let active = false;
  const fonts = createFontSheet();
  let useFonts = false;
  const outline = createOutline(adapter, doc);
  const rail = createSideOutline(doc, adapter, outline);
  let fullscreenFocus = false;
  let focused = false;
  const notices = createFocusNotices(doc, () => focused);
  const fullscreen = createFullscreen(doc, exitFocus, notices);
  const check = createSelfCheck(adapter, doc, notify);
  const focus = new CSSStyleSheet();
  const conversation = [...adapter.userBubble, ...adapter.assistantTurns].join(',');
  const chrome = [
    ...adapter.sidebar, ...adapter.focusChrome, 'main > header',
    `main form:has([role="textbox"][contenteditable="true"], textarea):not(article *, [role="dialog"] *, :is(${conversation}) *)`,
  ];
  const canFocus = () => active && Boolean(doc.querySelector([conversation, ...adapter.prose].join(',')));
  focus.replaceSync(`html:root body :is(${chrome.join(',')}):not(:has(${conversation})) { display: none !important; }`);

  const attach = () => {
    const wanted = doc.adoptedStyleSheets.filter((s) => s !== base && s !== custom && s !== focus && s !== fonts);
    if (active && useFonts) wanted.push(fonts);
    if (active) wanted.push(base, custom);
    if (active && focused) wanted.push(focus);
    const current = doc.adoptedStyleSheets;
    if (wanted.length !== current.length || wanted.some((s, i) => s !== current[i])) doc.adoptedStyleSheets = wanted;
  };

  const scheme = createSchemeSwitch(adapter, doc);

  function exitFocus() {
    focused = false;
    notices.hideExitHint();
    fullscreen.leave();
    attach();
    rail.refresh();
  }
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing || !event.isTrusted) return;
    if (rail.expanded) rail.close();
    else if (focused) exitFocus();
  };
  // A site may replace the adopted list wholesale during navigation.
  const recheck = () => attach();
  // These sites identify the conversation by path. In-place history writes,
  // query changes and heading links can happen while reading the same chat.
  let path = doc.location.pathname;
  const navigate = () => {
    if (path === doc.location.pathname) return recheck();
    path = doc.location.pathname;
    rail.close();
    exitFocus();
    check.reset();
  };
  doc.addEventListener('keydown', escape, true);
  const navigation = (doc.defaultView as unknown as { navigation?: EventTarget } | null)?.navigation;
  doc.addEventListener('visibilitychange', recheck);
  navigation?.addEventListener('navigatesuccess', navigate);

  return {
    apply(settings: Settings) {
      const platform = settings.platforms[adapter.id];
      active = settings.enabled && platform.enabled;
      const look = resolveAppearance(settings, adapter.id);
      const styling = active && (look.typographyOn || look.colorsOn || look.layoutOn);
      fullscreenFocus = settings.fullscreenFocus;
      if (!active) {
        focused = false;
        notices.hideExitHint();
      }
      if (!focused || !fullscreenFocus) fullscreen.leave();
      check.enable(styling);
      const css = settings.customCssOn ? `${settings.customCss}\n${platform.customCss}` : '';
      useFonts = look.typographyOn;
      base.replaceSync(active ? buildStylesheet(adapter, look) : '');
      custom.replaceSync(active ? expandCustomCss(adapter, css) : '');
      attach();
      scheme.want(active ? wantedScheme(look) : null);
      rail.setSide(styling ? settings.outlineSide : 'off');
    },

    canToggleFocus: () => focused || canFocus(),
    windowExited: fullscreen.windowExited,
    enterFullscreen() {
      if (focused) fullscreen.enter();
    },
    toggleFocus(wantsFullscreen = fullscreenFocus) {
      if (focused) exitFocus();
      else if (canFocus()) {
        focused = true;
        if (wantsFullscreen) fullscreen.enter();
        attach();
        rail.refresh();
        void notices.showExitHint();
      }
      return focused;
    },
    outline: () => active ? outline.list() : [],
    jump: (id: string) => active && outline.jump(id),
    status(): Status {
      return {
        platform: adapter.id,
        label: adapter.label,
        active,
        focused,
        canFocus: canFocus(),
        warning: check.warning,
        builds: adapter.builds
          .map((b) => ({ label: b.label, evidence: b.evidence, answers: doc.querySelectorAll(b.detect).length }))
          .filter((b) => b.answers > 0),
      };
    },

    dispose() {
      active = false;
      focused = false;
      notices.hideExitHint();
      check.enable(false);
      fullscreen.dispose();
      rail.setSide('off');
      doc.removeEventListener('keydown', escape, true);
      attach();
      scheme.dispose();
      doc.removeEventListener('visibilitychange', recheck);
      navigation?.removeEventListener('navigatesuccess', navigate);
    },
  };
}

/**
 * Keeps the site in the light or dark mode a theme needs, and remembers the
 * site's own choice so it can be put back. The root is watched through its
 * attributes alone. Copies of the mode deeper in the page are watched only
 * while the theme and the site disagree, at most once per frame.
 */
function createSchemeSwitch({ scheme }: Adapter, doc: Document) {
  let native: string | null = null;
  let wanted: Scheme | null = null;
  let el: Element | null = null;
  let frame = 0;
  let watching = false;
  /** Nested copies we changed, with what the site had put there. */
  const changed = new Map<Element, string>();

  const syncNested = () => {
    frame = 0;
    if (!scheme.nested || !doc.body) return;
    const mode = wanted;
    if (mode && native && native !== mode) {
      for (const copy of changed.keys()) if (!copy.isConnected) changed.delete(copy);
      for (const copy of doc.body.querySelectorAll(scheme.nested)) {
        const now = scheme.read(copy);
        if (!now || now === mode) continue;
        changed.set(copy, now);
        scheme.write(copy, mode);
      }
      if (!watching) {
        nested.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: [...scheme.attributes] });
        watching = true;
      }
      nested.takeRecords();
      return;
    }
    nested.disconnect();
    watching = false;
    for (const [copy, mode] of changed) scheme.write(copy, mode);
    changed.clear();
  };
  const nested = new MutationObserver(() => { frame ||= requestAnimationFrame(syncNested); });

  const sync = () => {
    if (!el) return;
    const goal = wanted ?? native;
    const now = scheme.read(el);
    if (goal && now && now !== goal) scheme.write(el, goal);
    observer.takeRecords();
    cancelAnimationFrame(frame);
    syncNested();
  };
  const observer = new MutationObserver((records) => {
    // sync() drains our writes. Capture late hydration and explicit site mode
    // writes even when they match the theme. Ignore unrelated class changes.
    const now = el && scheme.read(el);
    const explicit = records.some(({ attributeName }) =>
      attributeName && attributeName !== 'class' && el?.hasAttribute(attributeName));
    if (now && (!native || now !== wanted || explicit)) {
      native = now;
      if (native === wanted) changed.clear();
    }
    sync();
  });

  const start = () => {
    el = scheme.target === 'html' ? doc.documentElement : doc.body;
    if (!el) return;
    native = scheme.read(el);
    observer.observe(el, { attributes: true, attributeFilter: [...scheme.attributes] });
    sync();
  };
  // The root exists before the body, whose copies need a second look.
  if (scheme.target === 'html' || doc.body) start();
  if (!doc.body) doc.addEventListener('DOMContentLoaded', el ? sync : start, { once: true });

  return {
    want(next: Scheme | null) {
      wanted = next;
      sync();
    },
    dispose() {
      wanted = null;
      sync();
      observer.disconnect();
      doc.removeEventListener('DOMContentLoaded', start);
      doc.removeEventListener('DOMContentLoaded', sync);
    },
  };
}
