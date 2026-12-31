import { COMMON_WIDGETS, attributeScheme, type Adapter } from './types';

const REPLY = ':is([data-testid="assistant-message"], .font-claude-response, .font-claude-message)';

/** Claude has one current transcript; `.font-claude-*` covers the one it replaced. */
export const claude: Adapter = {
  id: 'claude',
  label: 'Claude',
  hosts: ['claude.ai'],
  builds: [
    { label: 'current transcript', detect: '[data-testid="assistant-message"]', evidence: 'live' },
    { label: 'legacy', detect: '.font-claude-response, .font-claude-message', evidence: 'reported' },
  ],

  assistantTurns: [REPLY, '[data-cds="AssistantMessage"]'],
  focusChrome: [
    '[data-testid="chat-header"]', '[data-cds="ChatHeader"]', '.dframe-content > header',
    '[data-testid="chat-input"]', '[data-cds="Composer"]', '[data-testid="composer"]',
    'fieldset:has([data-testid="chat-input"], .ProseMirror[contenteditable="true"])',
  ],
  // Thinking and tool rows reuse the markdown class; they are not the answer.
  prose: [
    `${REPLY} .standard-markdown:not([data-cds="TurnStatus"] *)`,
    `${REPLY} .progressive-markdown:not([data-cds="TurnStatus"] *)`,
  ],
  widgets: [
    ...COMMON_WIDGETS,
    '[data-cds="TurnStatus"]', '[data-cds="Card"]', '[data-cds="ResourceCard"]', '[data-cds="Badge"]',
    'a[class~="group/tag"]', 'span.inline-flex',
  ],
  inlineText: [],
  plainText: [],
  blockWrappers: [],
  mathBlocks: ['.katex-display'],
  codeBlocks: ['[data-not-prose] > [role="group"]:has(pre)', 'pre:not([data-not-prose] *)'],
  codeText: ['pre', 'pre code'],
  tokenVariable: null,
  tokenColors: {},

  turns: [
    '[data-cds="AssistantMessage"]', '[data-cds="UserMessage"]',
    ':is(.font-claude-response, .font-claude-message):not([data-cds="AssistantMessage"] *, [data-cds="UserMessage"] *)',
  ],
  threads: ['main', '[role="main"]', '[data-autoscroll-container]'],
  flushBlocks: [],
  gutters: [],

  canvas: ['[data-autoscroll-container]'],
  fades: [],
  sidebar: ['aside.dframe-sidebar', '[data-testid="sidebar"]'],
  // The body sits inside the painted bubble; it only counts where there is none.
  userBubble: ['.cds-message-bubble', '.cds-user-message-body:not(.cds-message-bubble *)', '[data-user-message-bubble="true"]'],
  bubbleFades: [],
  variables: {
    background: ['--cds-page-bg', '--cds-surface-0', '--cds-surface-1', '--cds-surface-sidebar', '--pane-strip-ground', '--pane-tabs-ground'],
    surface: ['--cds-surface-2', '--cds-surface-3', '--cds-surface-panel', '--cds-surface-popover'],
    text: ['--cds-text-primary'],
    secondary: ['--cds-text-secondary', '--cds-text-placeholder'],
    border: ['--cds-border', '--cds-border-line', '--cds-border-line-muted'],
    bubble: ['--cds-bg-user-message'],
  },
  widthVariables: [],
  // Menus and parts of the app are color roots of their own.
  colorScopes: ['.cds-root'],
  modeVariables: {},
  scheme: attributeScheme('data-mode', '.cds-root[data-mode]'),
};
