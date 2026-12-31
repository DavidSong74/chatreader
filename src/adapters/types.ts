import type { PlatformId } from '@/settings/schema';

/** Design tokens an adapter may map onto a site's own CSS variables. */
export type ColorToken = 'background' | 'surface' | 'text' | 'secondary' | 'border' | 'link' | 'bubble';
export type Scheme = 'dark' | 'light';

/** One generation of a site's markup. Sites roll out several at the same time. */
export interface Build {
  label: string;
  /** Present in the DOM only when this build is being served. */
  detect: string;
  /** How the selectors for this build were established. */
  evidence: 'live' | 'reported';
}

/**
 * Everything the engine needs to know about one site. Adapters hold no CSS
 * logic: each list merges the selectors of every known build, and the ones a
 * build doesn't have simply match nothing.
 */
export interface Adapter {
  id: PlatformId;
  label: string;
  hosts: readonly string[];
  builds: readonly Build[];

  /** Independent turn markers survive changes to the inner prose markup. */
  assistantTurns: readonly string[];
  /** Page header and composer, in addition to the sidebar. */
  focusChrome: readonly string[];

  /** Containers of ordinary assistant prose. Everything typographic hangs off these. */
  prose: readonly string[];
  /** Subtrees inside prose that keep their own look: controls, cards, citations. */
  widgets: readonly string[];
  /** Extra inline elements that carry their own font and must follow the paragraph. */
  inlineText: readonly string[];
  /** Those of them that only repeat the block's font, and so take its weight too. */
  plainText: readonly string[];
  /** Per-block wrappers, on sites that put every paragraph in its own element. */
  blockWrappers: readonly string[];
  /** Block-level math, sized with the body text. */
  mathBlocks: readonly string[];
  /** Code block containers (painted) and the text inside them (typeset). */
  codeBlocks: readonly string[];
  codeText: readonly string[];
  /** Variable that code tokens carry their color in, where a script picks the palette and no mode reaches it. */
  tokenVariable: string | null;
  /** Variables for code tokens, with the site's own values, where it uses one palette in both modes. */
  tokenColors: Record<string, string>;

  /** One message or exchange: the element the reading width applies to. */
  turns: readonly string[];
  /** Scopes in which ancestors of a turn have their own width caps lifted. */
  threads: readonly string[];
  /** Wrappers inside prose with native side margins that would indent the column. */
  flushBlocks: readonly string[];
  /** Elements around an answer whose side padding would narrow the reading width. */
  gutters: readonly string[];

  /** Elements painted with the page background. */
  canvas: readonly string[];
  /** Overlays that fade scrolled text into the page background, top to bottom. */
  fades: readonly string[];
  sidebar: readonly string[];
  userBubble: readonly string[];
  /** Overlays that fade a folded question into its bubble, left to right. */
  bubbleFades: readonly string[];
  /** The site's own CSS variables, so its chrome follows the theme. */
  variables: Partial<Record<ColorToken, readonly string[]>>;
  /** Site variables that hold the thread width. */
  widthVariables: readonly string[];

  /** Elements that declare those variables again, hiding values set higher up. */
  colorScopes: readonly string[];
  /** Variables the site's colors switch on, for builds that ship only one mode's. */
  modeVariables: Partial<Record<Scheme, Record<string, string>>>;

  /** Where the site keeps its light/dark mode. */
  scheme: {
    target: 'html' | 'body';
    attributes: readonly string[];
    /** Elements inside the page that carry a copy of the mode. */
    nested: string | null;
    /** The mode as the site wrote it ("dark", "light", "system"), or null if it has none. */
    read(el: Element): string | null;
    write(el: Element, mode: string): void;
  };
}

/** Controls and embeds that are never prose, on any site. */
export const COMMON_WIDGETS = [
  'button', '[role="button"]', '[role="toolbar"]', '[role="dialog"]', '[contenteditable="true"]',
  'input', 'select', 'textarea', 'svg', 'iframe', 'canvas', 'video', 'audio', 'figure',
  '.sr-only',
] as const;

/** Swaps one class for its counterpart, for sites that keep the mode in a class. */
export function classScheme(target: 'html' | 'body', dark: string, light: string): Adapter['scheme'] {
  return {
    target,
    attributes: ['class'],
    nested: null,
    read: (el) => (el.classList.contains(dark) ? 'dark' : el.classList.contains(light) ? 'light' : null),
    // replace() keeps the class's position and does nothing where neither is used.
    write: (el, mode) => {
      if (mode === 'dark') el.classList.replace(light, dark);
      else el.classList.replace(dark, light);
    },
  };
}

/** For sites that keep the mode in a data attribute. */
export function attributeScheme(attribute: string, nested: string | null): Adapter['scheme'] {
  return {
    target: 'html',
    attributes: [attribute],
    nested,
    read: (el) => {
      const mode = el.getAttribute(attribute);
      return mode === 'dark' || mode === 'light' || mode === 'system' ? mode : null;
    },
    write: (el, mode) => el.setAttribute(attribute, mode),
  };
}
