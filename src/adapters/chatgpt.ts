import { COMMON_WIDGETS, attributeScheme, classScheme, type Adapter } from './types';

const byTheme = attributeScheme('data-theme', null);
const byClass = classScheme('html', 'dark', 'light');

/**
 * ChatGPT serves three unrelated builds. Class names are hashed in all but the
 * oldest, so only data attributes are used for the others.
 */
export const chatgpt: Adapter = {
  id: 'chatgpt',
  label: 'ChatGPT',
  hosts: ['chatgpt.com'],
  builds: [
    { label: 'signed-out and shared chats', detect: '[data-assistant-markdown-root]', evidence: 'live' },
    { label: '2026 app', detect: '[data-markdown-text-style="assistant-message"], [data-response-body]', evidence: 'reported' },
    { label: 'legacy', detect: '[data-message-author-role="assistant"] .markdown', evidence: 'reported' },
  ],

  assistantTurns: [
    '[data-message-role="assistant"]', '[data-message-author-role="assistant"]',
    '[data-chatgpt-search-unit-key$=":assistant"]', '[data-turn="assistant"]',
  ],
  focusChrome: [
    'header[data-slot="header"]', '#page-header', '[data-app-shell-main-titlebar]', '#ds-sidebar',
    'footer[data-ds-composer]', '#thread-bottom-container', '[data-slot="composer"]',
    'main form:has(#prompt-textarea)', '[data-testid="composer"]', '[data-composer-layout]',
  ],
  prose: [
    '[data-assistant-markdown-root]',
    // The tertiary tone marks progress notes ("Opening the config now").
    '[data-markdown-text-style="assistant-message"]:not([data-markdown-text-tone="tertiary"])',
    '[data-response-body]:not(:has([data-markdown-text-style]))',
    '[data-message-author-role="assistant"] .markdown',
  ],
  widgets: [
    ...COMMON_WIDGETS,
    '[data-assistant-reasoning-summary]', '[data-cot]', '[data-message-content-controls]',
    '[data-code-block-controls]', '[data-testid="webpage-citation-pill"]', '[data-testid="generated-image-preview"]',
    '[data-d-component="citation"]', '[data-d-component="card"]', '[data-d-component="chart"]',
  ],
  // This build renders bold and italic as spans; weight and slant stay theirs.
  inlineText: ['[data-d-component="text"][data-d-inline]', '[data-d-streaming-word]'],
  plainText: [],
  blockWrappers: [],
  mathBlocks: ['[data-d-component="math"][data-d-block]', '.katex-display'],
  codeBlocks: ['div:has(> pre > code[data-code-language])', '[data-code-block]', 'pre:not(:where([data-code-block], div:has(> pre > code[data-code-language])) *)'],
  codeText: ['pre', 'pre code', '[data-code-block-source] code', '.cm-content'],
  tokenVariable: '--x-color',
  tokenColors: {},

  turns: ['li[data-message-role]', '[data-turn-key]', 'article[data-testid^="conversation-turn-"]'],
  threads: ['main'],
  flushBlocks: [],
  gutters: [],

  canvas: [
    '[data-testid="ds-document-layout"]',
    // The sidebar, header and composer hide scrolled text behind masked strips of page color.
    '#ds-sidebar', '[data-testid="ds-document-layout"] div:has(> nav)',
    '[data-slot="sidebar-actions"] section',
    ':is([data-slot="header"], [data-slot="sidebar-header"], [data-slot="sidebar-actions"]) > span[aria-hidden="true"]',
    'footer[data-ds-composer] > span[aria-hidden="true"]', 'footer[data-ds-composer] > span > span',
    '[data-app-action-timeline-scroll]',
    // The 2026 app: header, composer strip and round buttons, then the icon rail and chat list.
    '[class~="bg-surface"]', '[data-app-shell-surface-backing]',
    'nav[aria-label]:not(main *)', 'aside.app-shell-left-panel',
    'main',
  ],
  fades: [],
  sidebar: [
    '[data-testid="ds-document-layout"] div:has(> nav)', '#stage-slideover-sidebar',
    'nav[aria-label]:not(main *, [role="dialog"] *)', 'aside.app-shell-left-panel',
  ],
  userBubble: ['[data-user-message-bubble]', '.user-message-bubble-color'],
  bubbleFades: [],
  variables: {
    background: ['--main-surface-primary', '--bg-primary', '--sidebar-surface-primary', '--sidebar-bg', '--bg-elevated-secondary',
      '--color-surface', '--app-color-background-surface', '--app-color-background-surface-under', '--color-token-main-surface-primary', '--color-token-side-bar-background'],
    surface: ['--main-surface-secondary', '--bg-secondary', '--color-background-composer'],
    text: ['--color-text-prose', '--text-primary', '--app-color-text-foreground'],
    secondary: ['--text-secondary', '--app-color-text-secondary'],
    border: ['--border-default', '--border-light', '--border-medium', '--app-color-border', '--app-color-border-light'],
    bubble: ['--message-surface', '--theme-user-msg-bg'],
  },
  widthVariables: ['--thread-content-max-width'],

  colorScopes: ['[data-theme]'],
  // The 2026 app picks each color with this pair, and sends only the current mode's.
  modeVariables: {
    dark: { '--theme-variant': 'dark', '--lightningcss-light': ' ', '--lightningcss-dark': 'initial' },
    light: { '--theme-variant': 'light', '--lightningcss-light': 'initial', '--lightningcss-dark': ' ' },
  },
  // The 2026 app uses data-theme and repeats it on every answer; the legacy
  // build uses a class. The signed-out one follows the `color-scheme` we set.
  scheme: {
    target: 'html',
    attributes: ['data-theme', 'class'],
    nested: '[data-theme]',
    read: (el) => byTheme.read(el) ?? byClass.read(el),
    write: (el, mode) => {
      if (byTheme.read(el)) byTheme.write(el, mode);
      byClass.write(el, mode);
    },
  },
};
