import { readShortcuts } from './shortcuts';
import { createDefaults } from './defaults';
import { BUILT_IN_PRESETS, mediumDark } from './presets';
import {
  APPEARANCE_KEYS, FIELDS, PLATFORM_IDS,
  type Appearance, type AppearanceKey, type Preset, type Settings,
} from './schema';

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Text that lands inside a declaration must not be able to end it. Quotes and
 * parentheses must balance, or the rest of the stylesheet is swallowed.
 */
export function isSafeCssValue(value: string): boolean {
  if (!value.trim() || value.length > 500 || /[;{}<>\\\n\r]|\/\*|url\s*\(|image-set|src\s*\(/i.test(value)) return false;
  let depth = 0;
  let quote = '';
  for (const c of value) {
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === ']') return false;
    else if (c === '(') depth++;
    else if (c === ')' && --depth < 0) return false;
  }
  return !quote && depth === 0;
}

export function isFont(value: string): boolean {
  return isSafeCssValue(value) && (typeof CSS === 'undefined' || !CSS.supports || CSS.supports('font-family', value));
}

export function isColor(value: string): boolean {
  if (!isSafeCssValue(value)) return false;
  if (typeof CSS !== 'undefined' && CSS.supports) return CSS.supports('color', value);
  return /^(#[0-9a-f]{3,8}|[a-z]+|[a-z-]+\(.+\))$/i.test(value.trim());
}

/** Returns the value if the field accepts it, otherwise undefined. */
export function validValue(key: AppearanceKey, value: unknown): unknown {
  const field = FIELDS[key];
  switch (field.kind) {
    case 'toggle':
      return typeof value === 'boolean' ? value : undefined;
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
      const [min, max] = field.css ?? [-Infinity, Infinity];
      return value >= min && value <= max ? value : undefined;
    }
    case 'choice':
      return field.options.some(([v]) => v === value) ? value : undefined;
    case 'font':
      return typeof value === 'string' && isFont(value) ? value.trim() : undefined;
    case 'color':
      return typeof value === 'string' && isColor(value) ? value.trim() : undefined;
  }
}

export function cleanPartial(input: unknown): Partial<Appearance> {
  const out: Json = {};
  if (isObject(input)) {
    for (const key of APPEARANCE_KEYS) {
      const value = validValue(key, input[key]);
      if (value !== undefined) out[key] = value;
    }
  }
  return out as Partial<Appearance>;
}

export const cleanAppearance = (input: unknown): Appearance => ({ ...mediumDark, ...cleanPartial(input) });

export function cleanPreset(input: unknown): Preset | null {
  if (!isObject(input) || typeof input.name !== 'string' || !isObject(input.appearance)) return null;
  const id = typeof input.id === 'string' && /^[\w-]{1,64}$/.test(input.id) ? input.id : crypto.randomUUID();
  return {
    id,
    name: input.name.trim().slice(0, 60) || 'Untitled',
    builtIn: false,
    appearance: cleanAppearance(input.appearance),
  };
}

const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Turns anything (old storage, a hand-edited import) into complete, valid settings. */
export function cleanSettings(input: unknown): Settings {
  const base = createDefaults();
  if (!isObject(input)) return base;

  const seen = new Set(BUILT_IN_PRESETS.map((p) => p.id));
  const customPresets = (Array.isArray(input.customPresets) ? input.customPresets : [])
    .map(cleanPreset)
    .filter((p): p is Preset => p !== null && !seen.has(p.id) && Boolean(seen.add(p.id)));

  const presetId = (v: unknown): string | null => (typeof v === 'string' && seen.has(v) ? v : null);
  const platforms = base.platforms;
  const given = isObject(input.platforms) ? input.platforms : {};
  for (const id of PLATFORM_IDS) {
    const p = given[id];
    if (!isObject(p)) continue;
    platforms[id] = {
      enabled: bool(p.enabled, true),
      presetId: presetId(p.presetId),
      overrides: cleanPartial(p.overrides),
      customCss: text(p.customCss),
    };
  }

  const keys = isObject(input.shortcuts) ? input.shortcuts : {};

  return {
    version: 1,
    enabled: bool(input.enabled, true),
    activePresetId: presetId(input.activePresetId) ?? base.activePresetId,
    appearance: cleanAppearance(input.appearance),
    customPresets,
    platforms,
    customCssOn: bool(input.customCssOn, true),
    customCss: text(input.customCss),
    outlineSide: input.outlineSide === 'left' || input.outlineSide === 'off' ? input.outlineSide : base.outlineSide,
    // Stored settings from 1.0 and 1.1 predate fullscreen. Keep their windowed behavior.
    fullscreenFocus: input.version === 1 && !('fullscreenFocus' in input)
      ? false : bool(input.fullscreenFocus, base.fullscreenFocus),
    shortcuts: readShortcuts(keys),
  };
}

// Storage recovery may discard bad fields. A restore must never do that
// silently, even for a single nested override or a duplicate preset ID.
function sameData(input: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return Array.isArray(input) && input.length === expected.length &&
      expected.every((value, i) => sameData(input[i], value));
  }
  if (!isObject(expected)) return input === expected;
  return isObject(input) && Object.keys(input).length === Object.keys(expected).length &&
    Object.keys(expected).every((key) => Object.hasOwn(input, key) && sameData(input[key], expected[key]));
}

export function validateBackup(input: unknown): Settings {
  const error = new Error('This backup is incomplete or invalid. Your settings have not changed.');
  if (!isObject(input) || !isObject(input.shortcuts)) throw error;
  // 1.0 had only panel and toggle. 1.0 and 1.1 both predate the side
  // outline and fullscreen preferences. All use the same file version.
  const candidate = { ...input };
  if (!('outlineSide' in input) && !('fullscreenFocus' in input)) {
    candidate.outlineSide = 'right';
    candidate.fullscreenFocus = false;
    if (Object.keys(input.shortcuts).length === 2 && 'panel' in input.shortcuts && 'toggle' in input.shortcuts) {
      candidate.shortcuts = { ...readShortcuts(), ...input.shortcuts };
    }
  }
  const settings = cleanSettings(candidate);
  if (!sameData(candidate, settings)) throw error;
  return settings;
}
