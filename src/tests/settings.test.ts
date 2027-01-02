import { describe, expect, it } from 'vitest';
import { formatColor, parseColor, schemeOf } from '@/settings/color';
import { createDefaults } from '@/settings/defaults';
import { toStack } from '@/settings/fonts';
import * as ops from '@/settings/operations';
import { BUILT_IN_PRESETS, mediumDark } from '@/settings/presets';
import { APPEARANCE_KEYS, FIELDS } from '@/settings/schema';
import { cleanAppearance, cleanSettings, isSafeCssValue, validValue } from '@/settings/validate';

describe('schema', () => {
  it('starts as the Medium Dark values from the brief', () => {
    expect(createDefaults().appearance).toMatchObject({
      background: '#191919', text: 'rgba(255, 255, 255, 0.90)', bodySize: 23, bodyWeight: 400, lineHeight: 1.7,
      paragraphSpacing: 1.45, listSpacing: 0.65, letterSpacing: -0.003, readingWidth: 720, textAlign: 'left',
      headingWeight: 700, h1Size: 36, h2Size: 29, h3Size: 25, h4Size: 21, tableSize: 16, codeSize: 15,
      codeBackground: '#242424', border: '#333333', quoteItalic: true,
    });
    expect(mediumDark.bodyFont).toBe('Charter, Georgia, "Times New Roman", serif');
  });

  it('gives every built-in a valid value for every field', () => {
    for (const { appearance } of BUILT_IN_PRESETS) {
      expect(Object.keys(appearance).sort()).toEqual([...APPEARANCE_KEYS].sort());
      for (const key of APPEARANCE_KEYS) expect(validValue(key, appearance[key]), key).toBe(appearance[key]);
    }
  });
});

describe('validation', () => {
  it('rejects broken font stacks and keeps the right fallback for each role', () => {
    expect(validValue('bodyFont', 'Georgia, [')).toBeUndefined();
    expect(validValue('codeFont', '"A [B]", monospace')).toBe('"A [B]", monospace');
    expect(toStack('Local Face', 'body')).toBe('"Local Face", Georgia, serif');
    expect(toStack('Local Face', 'ui')).toMatch(/system-ui, sans-serif$/);
    expect(toStack('Local Face', 'code')).toMatch(/Menlo, monospace$/);
  });

  it('accepts numbers past the slider but not past CSS', () => {
    expect(FIELDS.bodySize).toMatchObject({ slider: [13, 32] });
    expect(validValue('bodySize', 200)).toBe(200);
    expect(validValue('bodySize', -1)).toBeUndefined();
    expect(validValue('bodyWeight', 1001)).toBeUndefined();
    expect(validValue('letterSpacing', -2)).toBe(-2);
    expect(validValue('bodySize', NaN)).toBeUndefined();
    expect(validValue('bodySize', '20')).toBeUndefined();
  });

  it('refuses values that could break out of a declaration or load a file', () => {
    for (const bad of ['red; } body { display: none', 'url(https://x.test/a)', 'Charter /* ', '"Unclosed', 'rgb(1,2', 'a\\3b', '', 'x\ny']) {
      expect(isSafeCssValue(bad), bad).toBe(false);
    }
    for (const good of ['"Source Serif 4", serif', 'oklch(0.7 0.1 200 / 50%)', "'Iowan Old Style'"]) expect(isSafeCssValue(good), good).toBe(true);
  });

  it('enables fullscreen by default, preserving saved and legacy windowed preferences', () => {
    expect(createDefaults().fullscreenFocus).toBe(true);
    expect(cleanSettings(undefined).fullscreenFocus).toBe(true);
    expect(cleanSettings({ version: 1 })).toMatchObject({ outlineSide: 'right', fullscreenFocus: false });
    expect(cleanSettings({ outlineSide: 'invalid', fullscreenFocus: 'yes' })).toEqual(createDefaults());
    for (const fullscreenFocus of [false, true]) {
      const prior = { ...createDefaults(), fullscreenFocus };
      expect(cleanSettings(prior)).toEqual(prior);
      const backup = ops.exportSettings(ops.applyPreset(prior, 'all', 'paper'));
      expect(ops.importJson(createDefaults(), backup).settings.fullscreenFocus).toBe(fullscreenFocus);
    }
  });

  it('preserves the side outline across themes and backups', () => {
    for (const outlineSide of ['left', 'off'] as const) {
      const s = { ...createDefaults(), outlineSide };
      const saved = ops.exportSettings(ops.applyPreset(s, 'all', 'paper'));
      expect(ops.importJson(createDefaults(), saved).settings.outlineSide).toBe(outlineSide);
    }
  });

  it('turns damaged storage into complete settings', () => {
    for (const junk of [undefined, null, 7, 'x', [], {}, { appearance: 3, platforms: [], customPresets: 'no' }]) expect(cleanSettings(junk)).toEqual(createDefaults());
    const s = cleanSettings({
      enabled: false, activePresetId: 'gone', appearance: { bodySize: 30, text: 'x;y', extra: 1 },
      platforms: { claude: { overrides: { h1Size: 50, h2Size: 'big' } } },
      customPresets: [{ id: 'a', name: ' Mine ', appearance: {} }, { id: 'a', name: 'Twin', appearance: {} }, { name: 'No values' }, { id: 'paper', name: 'Fake', appearance: {} }],
    });
    expect(s.enabled).toBe(false);
    expect(s.activePresetId).toBe('medium-dark');
    expect(s.appearance).toEqual({ ...mediumDark, bodySize: 30 });
    expect(s.platforms.claude.overrides).toEqual({ h1Size: 50 });
    expect(s.customPresets.map((p) => p.name)).toEqual(['Mine']);
    expect(cleanAppearance({}).bodySize).toBe(23);
  });
});

describe('color', () => {
  it('parses and formats hex and rgb()', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('rgb(1 2 3 / 50%)')).toEqual({ r: 1, g: 2, b: 3, a: 0.5 });
    expect(parseColor('tomato')).toBeNull();
    expect(formatColor({ r: 25, g: 25, b: 25, a: 1 })).toBe('#191919');
    expect(formatColor({ r: 255, g: 255, b: 255, a: 0.9 })).toBe('rgba(255, 255, 255, 0.90)');
  });
  it('knows which mode a background needs', () => {
    expect([schemeOf('#191919'), schemeOf('#f4ecd8'), schemeOf('oklch(1 0 0)')]).toEqual(['dark', 'light', null]);
  });
});

describe('themes', () => {
  const start = createDefaults();

  it('tracks edits against the active preset', () => {
    const edited = ops.setValues(start, 'all', { bodySize: 30 });
    expect([ops.isEdited(start, 'all'), ops.isEdited(edited, 'all')]).toEqual([false, true]);
    expect(ops.revertToPreset(edited, 'all')).toEqual(start);
    expect(start.appearance.bodySize).toBe(23);
  });

  it('saves, updates, renames, duplicates and deletes', () => {
    let s = ops.saveAsPreset(ops.setValues(start, 'all', { bodySize: 30 }), 'all', 'Mine');
    const id = s.activePresetId;
    expect(ops.findPreset(s, id)).toMatchObject({ name: 'Mine', builtIn: false, appearance: { bodySize: 30 } });
    s = ops.updatePreset(ops.setValues(s, 'all', { bodySize: 31 }), 'all');
    expect(ops.isEdited(s, 'all')).toBe(false);
    s = ops.duplicatePreset(ops.duplicatePreset(s, id), id);
    expect(s.customPresets.map((p) => p.name)).toEqual(['Mine', 'Mine copy', 'Mine copy 2']);
    s = ops.renamePreset(s, id, 'Paper');
    expect(ops.findPreset(s, id)!.name).toBe('Paper 2');
    s = ops.deletePreset(s, id);
    expect(ops.findPreset(s, id)).toBeUndefined();
    expect(s.appearance.bodySize).toBe(31);
    expect(s.activePresetId).toBe('medium-dark');
  });

  it('never edits a built-in', () => {
    const s = ops.updatePreset(ops.setValues(start, 'all', { bodySize: 30 }), 'all');
    expect(ops.findPreset(s, 'medium-dark')!.appearance.bodySize).toBe(23);
  });
});

describe('sites', () => {
  const start = createDefaults();

  it('layers a site over the shared look, one property at a time', () => {
    let s = ops.setValues(start, 'claude', { bodySize: 30 });
    s = ops.setValues(s, 'all', { lineHeight: 2, bodySize: 20 });
    expect(ops.resolveAppearance(s, 'claude')).toMatchObject({ bodySize: 30, lineHeight: 2 });
    expect(ops.resolveAppearance(s, 'gemini').bodySize).toBe(20);
    expect([ops.scopeForEdit(s, 'claude', 'bodySize'), ops.scopeForEdit(s, 'claude', 'lineHeight'), ops.scopeForEdit(s, null)]).toEqual(['claude', 'all', 'all']);
    s = ops.clearOverride(s, 'claude', 'bodySize');
    expect(ops.resolveAppearance(s, 'claude').bodySize).toBe(20);
  });

  it('can run its own theme', () => {
    const s = ops.applyPreset(start, 'gemini', 'paper');
    expect([ops.presetIdFor(s, 'gemini'), ops.presetIdFor(s, 'claude'), ops.isEdited(s, 'gemini')]).toEqual(['paper', 'medium-dark', false]);
    expect(ops.clearOverrides(s, 'gemini')).toEqual(start);
  });

  it('resets the shared reading appearance without touching saved themes, tools or site settings', () => {
    const edited = ops.setValues(start, 'all', { bodySize: 29, readingWidth: 860 });
    const saved = ops.saveAsPreset(edited, 'all', 'Wide');
    const s = {
      ...ops.setShortcut(ops.applyPreset(saved, 'claude', 'paper'), 'focus', 'Alt+KeyF'),
      fullscreenFocus: false, customCss: 'p {}',
    };
    expect(ops.resetAppearance(s, 'all')).toEqual({ ...s, activePresetId: start.activePresetId, appearance: start.appearance });
  });

  it('resets just the current site when the shared theme differs', () => {
    const shared = ops.applyPreset(start, 'all', 'paper');
    for (const s of [ops.setValues(shared, 'claude', { bodySize: 31 }), ops.applyPreset(shared, 'claude', 'native')]) {
      const reset = ops.resetAppearance(s, 'claude');
      expect(ops.resolveAppearance(reset, 'claude')).toEqual(mediumDark);
      expect(ops.clearOverrides(reset, 'claude')).toEqual(shared);
    }
  });

  it('resumes following shared defaults after resetting a single-site adjustment', () => {
    const s = ops.setValues(start, 'chatgpt', { readingWidth: 800 });
    expect(ops.resetAppearance(s, 'chatgpt')).toEqual(start);
  });

  it('restores native everywhere, custom CSS included', () => {
    let s = ops.setValues(ops.applyPreset(start, 'gemini', 'paper'), 'claude', { bodySize: 30 });
    s = ops.restoreNative({ ...s, customCss: 'p{}' });
    for (const id of ['chatgpt', 'gemini', 'claude'] as const) {
      expect(ops.resolveAppearance(s, id)).toMatchObject({ typographyOn: false, colorsOn: false, layoutOn: false });
    }
    expect([s.customCssOn, s.customCss]).toEqual([false, 'p{}']);
  });
});

describe('backup', () => {
  const start = createDefaults();
  const mine = ops.saveAsPreset(ops.setValues(start, 'all', { bodySize: 30 }), 'all', 'Mine');

  it('round-trips settings and themes', () => {
    expect(ops.importJson(start, ops.exportSettings(mine)).settings).toEqual(mine);
    const twice = ops.importJson(mine, ops.exportPreset(mine.customPresets[0]!));
    expect(twice.settings.customPresets.map((p) => p.name)).toEqual(['Mine', 'Mine 2']);
    expect(twice.settings.customPresets[1]!.appearance.bodySize).toBe(30);
    expect(twice.settings.activePresetId).toBe(mine.activePresetId);
  });

  it('rejects partial settings and damaged nested values instead of filling them with defaults', () => {
    for (const settings of [
      null, [], {}, { ...mine, appearance: {} }, { ...mine, shortcuts: {} },
      { ...mine, platforms: { ...mine.platforms, claude: { ...mine.platforms.claude, overrides: { h2Size: -2 } } } },
      { ...mine, customPresets: [...mine.customPresets, ...mine.customPresets] },
      { ...mine, activePresetId: 'unknown' }, { ...mine, appearance: { ...mine.appearance, bodyFont: 'Georgia, [' } },
    ]) {
      const json = JSON.stringify({ format: 'chatreader', version: 1, kind: 'settings', settings });
      expect(() => ops.importJson(mine, json)).toThrow('incomplete or invalid');
    }
    expect(mine.customPresets).toHaveLength(1);
  });

  it('reads original exports before the reading tools were introduced', () => {
    const v1 = JSON.parse(ops.exportSettings(mine));
    delete v1.settings.outlineSide;
    delete v1.settings.fullscreenFocus;
    v1.settings.shortcuts = { panel: 'F8', toggle: null };
    expect(ops.importJson(start, JSON.stringify(v1)).settings).toEqual({
      ...ops.setShortcut(mine, 'panel', 'F8'), fullscreenFocus: false,
    });
  });

  it('explains what is wrong with a bad file', () => {
    expect(() => ops.importJson(start, '{')).toThrow("isn't valid JSON");
    expect(() => ops.importJson(start, 'null')).toThrow("wasn't exported from chatreader");
    expect(() => ops.importJson(start, '{"format":"chatreader","version":2}')).toThrow('newer version');
    expect(() => ops.importJson(start, '{"format":"chatreader","version":1,"kind":"preset"}')).toThrow('missing');
  });
});
