import { codeTokens, reactPalette } from './gemini-palette';
import { COMMON_WIDGETS, classScheme, type Adapter } from './types';

const REACT_REPLY = '[data-model-response-turn-id]';
const REACT_BLOCK = `${REACT_REPLY} [data-inline-copy-host] > div`;

// Each run of text sits in a span with its own font. Math brings its own spans.
const REACT_TEXT = `${REACT_REPLY} :is(p, li, h1, h2, h3, h4, h5, h6, th, td) span:not(.katex, .katex *)`;

/** Gemini serves an Angular app with custom elements and a newer React one with hashed classes. */
export const gemini: Adapter = {
  id: 'gemini',
  label: 'Gemini',
  hosts: ['gemini.google.com'],
  builds: [
    { label: 'Angular app', detect: ':is(model-response, share-turn-viewer) .markdown', evidence: 'live' },
    { label: 'React app', detect: REACT_REPLY, evidence: 'live' },
  ],

  assistantTurns: ['model-response', 'share-turn-viewer response-container', 'section[data-test-id="model-response"]'],
  focusChrome: [
    'main.chat-app > .side-nav-menu-button', 'main.chat-app > top-bar-actions',
    'bard-sidenav-content > .desktop-ogb-buffer', 'input-container', 'share-viewer .share-viewer_footer',
    '[data-test-id="top-bar"]', '[data-test-id="input-area"]', '[data-test-id="input-container"]',
    '[data-testid="chat-input-container"]',
  ],
  // Scoped to turns: Deep Research and Canvas panels use `.markdown` as well.
  prose: [':is(model-response, share-turn-viewer) .markdown', REACT_REPLY],
  widgets: [
    ...COMMON_WIDGETS,
    'mat-icon', 'gem-icon', 'gem-icon-button', '.table-footer', '.code-block-decoration',
    'source-footnote', 'sources-carousel-inline', 'generated-image', 'single-image',
    '[data-hide-from-message-actions]:not(li > *)', '[data-suppress-highlight-to-ask]', '[data-testid="mermaid-code-block"]',
  ],
  inlineText: [REACT_TEXT],
  plainText: [REACT_TEXT],
  blockWrappers: [REACT_BLOCK],
  mathBlocks: ['.math-block', '.katex-display'],
  codeBlocks: ['.code-block', '.formatted-code-block-internal-container', '[data-testid="code-block"]'],
  codeText: ['pre', 'pre code'],
  tokenVariable: null,
  tokenColors: codeTokens,

  // The share element itself is inline, where a width has no effect.
  turns: ['.conversation-container', 'share-turn-viewer > div', 'section[data-test-id="user-query"]', 'section[data-test-id="model-response"]'],
  threads: ['main'],
  flushBlocks: ['.horizontal-scroll-wrapper', 'response-element', 'code-block', '.math-block', '[data-path-to-node]:not(li *)'],
  gutters: [':is(model-response, share-turn-viewer) structured-content-container > .container'],

  canvas: ['bard-sidenav', 'input-container', '[data-chat-scrollport]', '[data-root-style]', '[data-test-id="side-nav"]'],
  fades: ['input-container::before'],
  sidebar: ['bard-sidenav', '[data-test-id="side-nav"]'],
  userBubble: ['.user-query-bubble-with-background', '[data-testid="user-prompt-bubble"]'],
  bubbleFades: ['.luminous-expand-fade'],
  variables: {
    background: ['--gem-sys-color--surface', '--gem-sys-color--surface-dim', '--bard-color-synthetic--chat-window-surface', '--xhrugro', '--x12ijoim', '--x1rx2a60'],
    surface: [
      '--gem-sys-color--surface-container', '--gem-sys-color--surface-container-high', '--gem-sys-color--surface-bright',
      '--bard-color-synthetic--chat-window-surface-container',
    ],
    text: ['--gem-sys-color--on-surface'],
    secondary: ['--gem-sys-color--on-surface-variant', '--gem-sys-color--on-surface-low'],
    border: ['--gem-sys-color--surface-variant'],
  },
  widthVariables: [],
  colorScopes: ['[data-root-style]'],
  modeVariables: reactPalette,
  scheme: classScheme('body', 'dark-theme', 'light-theme'),
};
