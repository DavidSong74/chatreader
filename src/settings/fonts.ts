import { mediumDark } from './presets';
import type { FontField } from './schema';

export interface FontOption { name: string; stack: string }

const o = (name: string, fallback: string): FontOption => ({ name, stack: `"${name}", ${fallback}` });
const serif = (name: string) => o(name, 'Georgia, serif');
const sans = (name: string) => o(name, 'system-ui, sans-serif');
const mono = (name: string) => o(name, 'ui-monospace, Menlo, monospace');

const SERIF = [
  { name: 'Charter', stack: mediumDark.bodyFont },
  { name: 'Iowan Old Style', stack: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", serif' },
  { name: 'New York', stack: 'ui-serif, "New York", Georgia, serif' },
  ...['Georgia', 'Cambria', 'Constantia', 'Palatino', 'Palatino Linotype', 'Athelas', 'Hoefler Text', 'Baskerville', 'Literata', 'Source Serif 4', 'Merriweather', 'Times New Roman'].map(serif),
];
const SANS = [
  { name: 'System sans', stack: mediumDark.headingFont },
  ...['Segoe UI', 'Calibri', 'Arial', 'Avenir Next', 'Seravek', 'Optima', 'Helvetica Neue', 'Inter', 'Atkinson Hyperlegible', 'Verdana', 'OpenDyslexic'].map(sans),
];
const MONO = [
  { name: 'System mono', stack: mediumDark.codeFont },
  ...['Consolas', 'SF Mono', 'Menlo', 'Monaco', 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'IBM Plex Mono', 'Courier New'].map(mono),
];

export const FONT_GROUPS = { Serif: SERIF, Sans: SANS, Mono: MONO } as const;
export type FontGroup = keyof typeof FONT_GROUPS;

/** Turns a typed name into a stack; anything that already looks like one is kept. */
export function toStack(input: string, role: FontField['role']): string {
  const v = input.trim();
  if (!v || v.includes(',') || /["']/.test(v)) return v;
  const family = /^[a-z-]+$/i.test(v) ? v : `"${v}"`;
  const fallback = { body: 'Georgia, serif', ui: 'system-ui, sans-serif', code: 'ui-monospace, Menlo, monospace' };
  return `${family}, ${fallback[role]}`;
}

const cache = new Map<string, boolean>();

/** Whether a font is installed, judged by it changing the width of some text. */
export function isInstalled(name: string): boolean {
  if (/^System /.test(name)) return true;
  const known = cache.get(name);
  if (known !== undefined) return known;
  const ctx = document.createElement('canvas').getContext('2d')!;
  const width = (family: string) => {
    ctx.font = `64px ${family}`;
    return ctx.measureText('mmmmmmmlli Quick 0123').width;
  };
  const found = ['monospace', 'serif', 'sans-serif'].some((f) => width(`"${name}", ${f}`) !== width(f));
  cache.set(name, found);
  return found;
}
