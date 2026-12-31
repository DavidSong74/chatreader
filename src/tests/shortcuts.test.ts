import { describe, expect, it } from 'vitest';
import { createDefaults } from '@/settings/defaults';
import { applyPreset, applyShortcut, availableShortcuts, resolveAppearance, saveAsPreset, setShortcut, setValues } from '@/settings/operations';
import { comboOf, describeShortcut, isShortcut } from '@/settings/shortcuts';
import { cleanSettings } from '@/settings/validate';

const keys = (code: string, held = '') => ({
  code, ctrlKey: held.includes('c'), altKey: held.includes('a'), shiftKey: held.includes('s'), metaKey: held.includes('m'),
});

describe('shortcuts', () => {
  it('reads physical keys, in one order', () => {
    expect(comboOf(keys('KeyR', 'as'))).toBe('Alt+Shift+KeyR');
    expect(comboOf(keys('Digit1', 'mc'))).toBe('Ctrl+Meta+Digit1');
    expect(comboOf(keys('AltLeft', 'a'))).toBeNull();
  });
  it('refuses what people type', () => {
    for (const ok of ['Alt+KeyR', 'Ctrl+Alt+Shift+Meta+Slash', 'F8', 'Shift+F8']) expect(isShortcut(ok), ok).toBe(true);
    for (const bad of ['KeyR', 'Shift+KeyR', 'Shift+Alt+KeyR', 'Alt+', 'Alt', 'Alt+Alt+KeyR', '', null, 7]) expect(isShortcut(bad), String(bad)).toBe(false);
  });
  it('shows them as each computer does', () => {
    expect(describeShortcut('Ctrl+Alt+Shift+Meta+KeyR', true)).toBe('⌃⌥⇧⌘R');
    expect(describeShortcut('Ctrl+Shift+Comma', false)).toBe('Ctrl+Shift+,');
  });
  it('gives a combination to one action only', () => {
    const s = setShortcut(setShortcut(createDefaults(), 'panel', 'Alt+KeyR'), 'toggle', 'Alt+KeyR');
    expect(s.shortcuts).toEqual({ ...createDefaults().shortcuts, panel: null, toggle: 'Alt+KeyR' });
    expect(setShortcut(s, 'toggle', null).shortcuts).toEqual({ ...createDefaults().shortcuts, panel: null, toggle: null });
    expect(cleanSettings({ shortcuts: { panel: 'Alt+KeyR', toggle: 'Alt+KeyR' } }).shortcuts).toEqual({ ...createDefaults().shortcuts, panel: 'Alt+KeyR', toggle: null });
    expect(cleanSettings({ shortcuts: { panel: 'x' } }).shortcuts.panel).toBeNull();
  });
});

describe('reading actions', () => {
  it('reserves only usable shortcuts on the active site', () => {
    const s = cleanSettings({ shortcuts: { panel: 'F8', toggle: 'F9', focus: 'F10', larger: 'Alt+KeyL', wider: 'Alt+KeyW' } });
    expect(availableShortcuts({ ...s, enabled: false }, 'chatgpt')).toEqual({ toggle: 'F9' });
    s.platforms.claude.enabled = false;
    expect(availableShortcuts(s, 'claude')).toEqual({});
    const native = applyPreset(s, 'gemini', 'native');
    expect(availableShortcuts(native, 'gemini')).toMatchObject({ larger: null, wider: null, focus: 'F10' });
    expect(availableShortcuts(native, 'chatgpt')).toEqual(s.shortcuts);
  });

  it('preserves earlier key assignments and removes duplicates on import', () => {
    const s = cleanSettings({ shortcuts: { panel: 'F9', toggle: 'F8', larger: 'F9', focus: 'Alt+KeyF' } });
    expect(s.shortcuts).toEqual({ ...createDefaults().shortcuts, panel: 'F9', toggle: 'F8', focus: 'Alt+KeyF' });
    expect(setShortcut(s, 'wider', 'Alt+KeyF').shortcuts.focus).toBeNull();
  });

  it('follows global edits and respects site-specific sizing', () => {
    const s = setValues(createDefaults(), 'claude', { bodySize: 34 });
    const next = applyShortcut(applyShortcut(s, 'claude', 'larger'), 'chatgpt', 'smaller');
    expect(resolveAppearance(next, 'claude').bodySize).toBe(35);
    expect(next.appearance.bodySize).toBe(22);
    expect(applyShortcut(next, 'gemini', 'narrower').appearance.readingWidth).toBe(680);
  });

  it('exits full width without changing another site’s layout', () => {
    const s = setValues(createDefaults(), 'gemini', { fullWidth: true });
    const next = applyShortcut(s, 'gemini', 'wider');
    expect(resolveAppearance(next, 'gemini')).toMatchObject({ fullWidth: false, readingWidth: 760 });
    expect(next.appearance).toEqual(s.appearance);
  });

  it('cycles through saved presets and wraps within a site', () => {
    const s = saveAsPreset(createDefaults(), 'all', 'Home');
    const native = applyPreset(s, 'claude', 'native');
    const home = applyShortcut(native, 'claude', 'nextTheme');
    expect(home.platforms.claude.presetId).toBe(s.activePresetId);
    const again = applyShortcut(home, 'claude', 'nextTheme');
    expect(again.platforms.claude.presetId).toBe('medium-dark');
    expect(again.activePresetId).toBe(s.activePresetId);
  });

  it('respects disabled groups, switches and minimum readable values', () => {
    const s = applyPreset(createDefaults(), 'all', 'native');
    expect(applyShortcut(s, 'chatgpt', 'larger')).toBe(s);
    expect(applyShortcut(s, 'chatgpt', 'narrower')).toBe(s);
    const off = { ...s, enabled: false };
    expect(applyShortcut(off, 'chatgpt', 'nextTheme')).toBe(off);
    const small = setValues(createDefaults(), 'all', { readingWidth: 310, bodySize: 10 });
    expect(applyShortcut(small, 'gemini', 'smaller')).toBe(small);
    expect(applyShortcut(small, 'gemini', 'narrower')).toBe(small);
  });
});
