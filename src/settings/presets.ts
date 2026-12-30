import type { Appearance, Preset } from './schema';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const mediumDark: Appearance = {
  typographyOn: true,
  bodyFont: 'Charter, Georgia, "Times New Roman", serif',
  bodySize: 23,
  bodyWeight: 400,
  lineHeight: 1.7,
  letterSpacing: -0.003,
  paragraphSpacing: 1.45,
  listSpacing: 0.65,
  quoteItalic: true,
  headingFont: SANS,
  headingWeight: 700,
  h1Size: 36,
  h2Size: 29,
  h3Size: 25,
  h4Size: 21,
  headingLineHeight: 1.25,
  headingLetterSpacing: -0.014,
  headingBefore: 1.7,
  headingAfter: 0.55,
  tableFont: SANS,
  tableSize: 16,
  tableLineHeight: 1.5,
  codeFont: MONO,
  codeSize: 15,
  codeLineHeight: 1.6,
  inlineCodeSize: 0.8,

  colorsOn: true,
  background: '#191919',
  text: 'rgba(255, 255, 255, 0.90)',
  textSecondary: 'rgba(255, 255, 255, 0.60)',
  heading: 'rgba(255, 255, 255, 0.95)',
  link: 'rgba(255, 255, 255, 0.90)',
  codeBackground: '#242424',
  border: '#333333',
  quoteText: 'rgba(255, 255, 255, 0.75)',
  quoteBorder: 'rgba(255, 255, 255, 0.45)',
  userBubble: '#2a2a2a',
  userText: 'rgba(255, 255, 255, 0.90)',

  layoutOn: true,
  readingWidth: 720,
  fullWidth: false,
  marginX: 24,
  paddingX: 0,
  textAlign: 'left',
  hideSidebar: false,
};

const paper: Appearance = {
  ...mediumDark,
  bodyFont: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", serif',
  bodySize: 21,
  lineHeight: 1.65,
  letterSpacing: 0,
  paragraphSpacing: 1.1,
  listSpacing: 0.5,
  headingFont: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", serif',
  headingLetterSpacing: 0,
  h1Size: 34,
  h2Size: 28,
  h3Size: 24,
  background: '#f4ecd8',
  text: '#433422',
  textSecondary: '#7a6850',
  heading: '#33261a',
  link: '#7a4a1e',
  codeBackground: '#eadfc6',
  border: '#d8c9a9',
  quoteText: '#5f4d38',
  quoteBorder: '#b39b74',
  userBubble: '#e8dcc0',
  userText: '#433422',
  readingWidth: 660,
};

const lightEditorial: Appearance = {
  ...mediumDark,
  bodySize: 21,
  lineHeight: 1.6,
  background: '#ffffff',
  text: '#242424',
  textSecondary: '#6b6b6b',
  heading: '#1a1a1a',
  link: '#1a6b3c',
  codeBackground: '#f5f5f5',
  border: '#e2e2e2',
  quoteText: '#4a4a4a',
  quoteBorder: '#242424',
  userBubble: '#f2f2f2',
  userText: '#242424',
  readingWidth: 680,
};

/** Everything off: the site renders exactly as shipped. */
const native: Appearance = { ...mediumDark, typographyOn: false, colorsOn: false, layoutOn: false };

export const DEFAULT_PRESET_ID = 'medium-dark';
export const NATIVE_PRESET_ID = 'native';

export const BUILT_IN_PRESETS: readonly Preset[] = [
  { id: DEFAULT_PRESET_ID, name: 'Medium Dark', builtIn: true, appearance: mediumDark },
  { id: 'paper', name: 'Paper', builtIn: true, appearance: paper },
  { id: 'light-editorial', name: 'Light Editorial', builtIn: true, appearance: lightEditorial },
  { id: NATIVE_PRESET_ID, name: 'Native', builtIn: true, appearance: native },
];
