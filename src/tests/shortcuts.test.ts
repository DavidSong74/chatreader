import { describe, expect, it } from 'vitest';
import { createDefaults } from '@/settings/defaults';
import { setShortcut } from '@/settings/operations';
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
    expect(s.shortcuts).toEqual({ panel: null, toggle: 'Alt+KeyR' });
    expect(setShortcut(s, 'toggle', null).shortcuts).toEqual({ panel: null, toggle: null });
    expect(cleanSettings({ shortcuts: { panel: 'Alt+KeyR', toggle: 'Alt+KeyR' } }).shortcuts).toEqual({ panel: 'Alt+KeyR', toggle: null });
    expect(cleanSettings({ shortcuts: { panel: 'x' } }).shortcuts.panel).toBeNull();
  });
});
