import type { Shortcuts } from './shortcuts';

/**
 * The single source of truth for every adjustable property. Defaults,
 * validation, the settings UI and the stylesheet all derive from FIELDS, so
 * adding a property means adding one entry here and one rule in the engine.
 */

export type PlatformId = 'chatgpt' | 'gemini' | 'claude';
export const PLATFORM_IDS: readonly PlatformId[] = ['chatgpt', 'gemini', 'claude'];

export interface Appearance {
  typographyOn: boolean;
  bodyFont: string;
  bodySize: number;
  bodyWeight: number;
  lineHeight: number;
  letterSpacing: number;
  paragraphSpacing: number;
  listSpacing: number;
  quoteItalic: boolean;
  headingFont: string;
  headingWeight: number;
  h1Size: number;
  h2Size: number;
  h3Size: number;
  h4Size: number;
  headingLineHeight: number;
  headingLetterSpacing: number;
  headingBefore: number;
  headingAfter: number;
  tableFont: string;
  tableSize: number;
  tableLineHeight: number;
  codeFont: string;
  codeSize: number;
  codeLineHeight: number;
  inlineCodeSize: number;

  colorsOn: boolean;
  background: string;
  text: string;
  textSecondary: string;
  heading: string;
  link: string;
  codeBackground: string;
  border: string;
  quoteText: string;
  quoteBorder: string;
  userBubble: string;
  userText: string;

  layoutOn: boolean;
  readingWidth: number;
  fullWidth: boolean;
  marginX: number;
  paddingX: number;
  textAlign: string;
  hideSidebar: boolean;
}

export type AppearanceKey = keyof Appearance;
export type Section = 'typography' | 'colors' | 'layout';

interface FieldBase {
  section: Section;
  group: string;
  label: string;
  hint?: string;
}
export interface NumberField extends FieldBase {
  kind: 'number';
  unit: '' | 'px' | 'em';
  /** Recommended slider range. Typed values may go beyond it. */
  slider: readonly [min: number, max: number];
  step: number;
  /** Limits imposed by CSS itself, not by taste. */
  css?: readonly [min: number, max: number];
}
export interface FontField extends FieldBase {
  kind: 'font';
  role: 'body' | 'ui' | 'code';
}
export interface ColorField extends FieldBase {
  kind: 'color';
}
export interface ToggleField extends FieldBase {
  kind: 'toggle';
}
export interface ChoiceField extends FieldBase {
  kind: 'choice';
  options: readonly (readonly [value: string, label: string])[];
}
export type Field = NumberField | FontField | ColorField | ToggleField | ChoiceField;

const T = { section: 'typography' } as const;
const C = { section: 'colors', kind: 'color' } as const;
const L = { section: 'layout' } as const;
const size = { kind: 'number', unit: 'px', step: 1, css: [0, Infinity] } as const;
const ratio = { kind: 'number', unit: '', step: 0.05, css: [0, Infinity] } as const;
const weight = { kind: 'number', unit: '', slider: [100, 900], step: 100, css: [1, 1000] } as const;
const tracking = { kind: 'number', unit: 'em', slider: [-0.05, 0.1], step: 0.001 } as const;
const space = { kind: 'number', unit: 'em', step: 0.05 } as const;

export const FIELDS: Record<AppearanceKey, Field> = {
  typographyOn: { ...T, kind: 'toggle', group: 'switch', label: 'Typography' },
  bodyFont: { ...T, kind: 'font', role: 'body', group: 'Body', label: 'Font' },
  bodySize: { ...T, ...size, slider: [13, 32], group: 'Body', label: 'Size' },
  bodyWeight: { ...T, ...weight, group: 'Body', label: 'Weight' },
  lineHeight: { ...T, ...ratio, slider: [1.2, 2.2], group: 'Body', label: 'Line height' },
  letterSpacing: { ...T, ...tracking, group: 'Body', label: 'Letter spacing' },
  paragraphSpacing: { ...T, ...space, slider: [0, 3], group: 'Body', label: 'Paragraph spacing' },
  listSpacing: { ...T, ...space, slider: [0, 2], group: 'Body', label: 'List item spacing' },
  quoteItalic: { ...T, kind: 'toggle', group: 'Body', label: 'Italic blockquotes' },
  headingFont: { ...T, kind: 'font', role: 'ui', group: 'Headings', label: 'Font' },
  headingWeight: { ...T, ...weight, group: 'Headings', label: 'Weight' },
  h1Size: { ...T, ...size, slider: [16, 64], group: 'Headings', label: 'H1 size' },
  h2Size: { ...T, ...size, slider: [16, 56], group: 'Headings', label: 'H2 size' },
  h3Size: { ...T, ...size, slider: [14, 48], group: 'Headings', label: 'H3 size' },
  h4Size: { ...T, ...size, slider: [12, 40], group: 'Headings', label: 'H4 size', hint: 'Also used for H5 and H6' },
  headingLineHeight: { ...T, ...ratio, slider: [1, 1.8], group: 'Headings', label: 'Line height' },
  headingLetterSpacing: { ...T, ...tracking, group: 'Headings', label: 'Letter spacing' },
  headingBefore: { ...T, ...space, slider: [0, 4], group: 'Headings', label: 'Space above' },
  headingAfter: { ...T, ...space, slider: [0, 2], group: 'Headings', label: 'Space below' },
  tableFont: { ...T, kind: 'font', role: 'ui', group: 'Tables', label: 'Font' },
  tableSize: { ...T, ...size, slider: [11, 26], group: 'Tables', label: 'Size' },
  tableLineHeight: { ...T, ...ratio, slider: [1, 2], group: 'Tables', label: 'Line height' },
  codeFont: { ...T, kind: 'font', role: 'code', group: 'Code', label: 'Font' },
  codeSize: { ...T, ...size, slider: [10, 24], group: 'Code', label: 'Block size' },
  codeLineHeight: { ...T, ...ratio, slider: [1, 2.2], group: 'Code', label: 'Block line height' },
  inlineCodeSize: { ...T, ...space, slider: [0.6, 1.2], css: [0, Infinity], group: 'Code', label: 'Inline size', hint: 'Relative to the text around it' },

  colorsOn: { section: 'colors', kind: 'toggle', group: 'switch', label: 'Colors' },
  background: { ...C, group: 'Page', label: 'Background' },
  text: { ...C, group: 'Page', label: 'Text' },
  textSecondary: { ...C, group: 'Page', label: 'Secondary text' },
  heading: { ...C, group: 'Page', label: 'Headings' },
  link: { ...C, group: 'Page', label: 'Links' },
  codeBackground: { ...C, group: 'Details', label: 'Code background' },
  border: { ...C, group: 'Details', label: 'Borders' },
  quoteText: { ...C, group: 'Details', label: 'Blockquote text' },
  quoteBorder: { ...C, group: 'Details', label: 'Blockquote border' },
  userBubble: { ...C, group: 'Your messages', label: 'Bubble' },
  userText: { ...C, group: 'Your messages', label: 'Text' },

  layoutOn: { ...L, kind: 'toggle', group: 'switch', label: 'Layout' },
  readingWidth: { ...L, ...size, slider: [480, 1400], step: 10, group: 'Column', label: 'Reading width' },
  fullWidth: { ...L, kind: 'toggle', group: 'Column', label: 'Full width', hint: 'Ignores the reading width' },
  marginX: { ...L, ...size, slider: [0, 120], group: 'Column', label: 'Side margins' },
  paddingX: { ...L, ...size, slider: [0, 80], group: 'Column', label: 'Inner padding' },
  textAlign: {
    ...L, kind: 'choice', group: 'Column', label: 'Text alignment',
    options: [['left', 'Left'], ['justify', 'Justified'], ['center', 'Centered'], ['right', 'Right']],
  },
  hideSidebar: { ...L, kind: 'toggle', group: 'Page', label: 'Hide sidebar', hint: 'Turn this off here to bring it back' },
};

export const APPEARANCE_KEYS = Object.keys(FIELDS) as AppearanceKey[];

export interface Preset {
  id: string;
  name: string;
  builtIn: boolean;
  appearance: Appearance;
}

export interface PlatformSettings {
  enabled: boolean;
  /** Preset applied to this site alone, or null when it follows the shared one. */
  presetId: string | null;
  overrides: Partial<Appearance>;
  customCss: string;
}

export interface Settings {
  version: 1;
  enabled: boolean;
  activePresetId: string;
  /** Shared appearance: the active preset plus any edits made on top of it. */
  appearance: Appearance;
  customPresets: Preset[];
  platforms: Record<PlatformId, PlatformSettings>;
  customCssOn: boolean;
  customCss: string;
  outlineSide: 'left' | 'right' | 'off';
  fullscreenFocus: boolean;
  shortcuts: Shortcuts;
}
