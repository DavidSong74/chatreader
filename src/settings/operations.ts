/** Pure transitions over Settings. The UI calls these; nothing here touches the browser. */
import { SHORTCUT_IDS, type ShortcutId, type Shortcuts } from './shortcuts';
import { BUILT_IN_PRESETS, DEFAULT_PRESET_ID, NATIVE_PRESET_ID } from './presets';
import {
  APPEARANCE_KEYS,
  type Appearance, type AppearanceKey, type PlatformId, type PlatformSettings, type Preset, type Settings,
} from './schema';
import { cleanPreset, validateBackup } from './validate';

/** Where an edit lands: every site, or one. */
export type Scope = 'all' | PlatformId;

export const allPresets = (s: Settings): Preset[] => [...BUILT_IN_PRESETS, ...s.customPresets];
export const findPreset = (s: Settings, id: string | null) => allPresets(s).find((p) => p.id === id);

export const resolveAppearance = (s: Settings, scope: Scope): Appearance =>
  scope === 'all' ? s.appearance : { ...s.appearance, ...s.platforms[scope].overrides };

export const presetIdFor = (s: Settings, scope: Scope): string =>
  (scope !== 'all' && s.platforms[scope].presetId) || s.activePresetId;

export const sameAppearance = (a: Appearance, b: Appearance) => APPEARANCE_KEYS.every((k) => a[k] === b[k]);

/** True when the appearance has drifted from the preset it started as. */
export function isEdited(s: Settings, scope: Scope): boolean {
  const preset = findPreset(s, presetIdFor(s, scope));
  return !preset || !sameAppearance(preset.appearance, resolveAppearance(s, scope));
}

const patchPlatform = (s: Settings, id: PlatformId, patch: Partial<PlatformSettings>): Settings => ({
  ...s,
  platforms: { ...s.platforms, [id]: { ...s.platforms[id], ...patch } },
});
export { patchPlatform };

export function setValues(s: Settings, scope: Scope, patch: Partial<Appearance>): Settings {
  if (scope === 'all') return { ...s, appearance: { ...s.appearance, ...patch } };
  return patchPlatform(s, scope, { overrides: { ...s.platforms[scope].overrides, ...patch } });
}

/** Drops one site override so the property follows the shared value again. */
export function clearOverride(s: Settings, id: PlatformId, key: AppearanceKey): Settings {
  const { [key]: _, ...rest } = s.platforms[id].overrides;
  return patchPlatform(s, id, { overrides: rest });
}

export const clearOverrides = (s: Settings, id: PlatformId) => patchPlatform(s, id, { overrides: {}, presetId: null });

/**
 * The scope a quick edit from the popup should use: the site itself once it
 * runs its own theme or already overrides the property, else every site.
 */
export function scopeForEdit(s: Settings, id: PlatformId | null, key?: AppearanceKey): Scope {
  if (!id) return 'all';
  const p = s.platforms[id];
  return p.presetId || (key && key in p.overrides) ? id : 'all';
}

export function applyPreset(s: Settings, scope: Scope, presetId: string): Settings {
  const preset = findPreset(s, presetId);
  if (!preset) return s;
  const appearance = { ...preset.appearance };
  if (scope !== 'all') return patchPlatform(s, scope, { presetId, overrides: appearance });
  return { ...s, activePresetId: presetId, appearance };
}

export const revertToPreset = (s: Settings, scope: Scope) => applyPreset(s, scope, presetIdFor(s, scope));

export function resetAppearance(s: Settings, scope: Scope): Settings {
  // Removing a single-site adjustment should let that site follow shared
  // defaults again, without pinning every field to a separate theme.
  if (scope !== 'all' && !s.platforms[scope].presetId && s.activePresetId === DEFAULT_PRESET_ID && !isEdited(s, 'all')) {
    return clearOverrides(s, scope);
  }
  return applyPreset(s, scope, DEFAULT_PRESET_ID);
}

/** One click back to the site as shipped, on every site, custom CSS included. */
export function restoreNative(s: Settings): Settings {
  let next = applyPreset({ ...s, customCssOn: false }, 'all', NATIVE_PRESET_ID);
  for (const id of Object.keys(s.platforms) as PlatformId[]) next = clearOverrides(next, id);
  return next;
}

export function uniqueName(s: Settings, wanted: string): string {
  const names = new Set(allPresets(s).map((p) => p.name));
  const base = wanted.trim().slice(0, 60) || 'Untitled';
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

function addPreset(s: Settings, name: string, appearance: Appearance): [Settings, Preset] {
  const preset: Preset = { id: crypto.randomUUID(), name: uniqueName(s, name), builtIn: false, appearance: { ...appearance } };
  return [{ ...s, customPresets: [...s.customPresets, preset] }, preset];
}

/** Saves the current look as a new preset and makes it the active one. */
export function saveAsPreset(s: Settings, scope: Scope, name: string): Settings {
  const [next, preset] = addPreset(s, name, resolveAppearance(s, scope));
  return applyPreset(next, scope, preset.id);
}

export function duplicatePreset(s: Settings, id: string): Settings {
  const source = findPreset(s, id);
  return source ? addPreset(s, `${source.name} copy`, source.appearance)[0] : s;
}

const editPreset = (s: Settings, id: string, edit: (p: Preset) => Preset): Settings => ({
  ...s,
  customPresets: s.customPresets.map((p) => (p.id === id ? edit(p) : p)),
});

/** Writes the current look into the active custom preset. Built-ins are read-only. */
export const updatePreset = (s: Settings, scope: Scope) =>
  editPreset(s, presetIdFor(s, scope), (p) => ({ ...p, appearance: { ...resolveAppearance(s, scope) } }));

export function renamePreset(s: Settings, id: string, name: string): Settings {
  const others = { ...s, customPresets: s.customPresets.filter((p) => p.id !== id) };
  return editPreset(s, id, (p) => ({ ...p, name: uniqueName(others, name) }));
}

/** Deleting a preset in use keeps the look on screen; only the saved copy goes. */
export function deletePreset(s: Settings, id: string): Settings {
  const fallback = BUILT_IN_PRESETS[0]!.id;
  let next: Settings = {
    ...s,
    customPresets: s.customPresets.filter((p) => p.id !== id),
    activePresetId: s.activePresetId === id ? fallback : s.activePresetId,
  };
  for (const pid of Object.keys(s.platforms) as PlatformId[]) {
    if (next.platforms[pid].presetId === id) next = patchPlatform(next, pid, { presetId: fallback });
  }
  return next;
}

const FORMAT = 'chatreader';

export const exportSettings = (s: Settings) =>
  JSON.stringify({ format: FORMAT, kind: 'settings', version: 1, settings: s }, null, 2);
export const exportPreset = (p: Preset) =>
  JSON.stringify({ format: FORMAT, kind: 'preset', version: 1, preset: { name: p.name, appearance: p.appearance } }, null, 2);

export interface ImportResult { kind: 'preset' | 'settings'; settings: Settings; message: string }

/** Throws an Error with a readable message when the file isn't usable. */
export function importJson(s: Settings, json: string): ImportResult {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (data?.format !== FORMAT) throw new Error("That file wasn't exported from chatreader.");
  if (data.version !== 1) throw new Error('That file comes from a newer version of chatreader.');
  if (data.kind === 'preset') {
    const preset = cleanPreset(data.preset);
    if (!preset) throw new Error('That theme file is missing its name or its values.');
    const [settings, added] = addPreset(s, preset.name, preset.appearance);
    return { kind: 'preset', settings, message: `Added the theme “${added.name}”.` };
  }
  if (data.kind === 'settings') {
    return { kind: 'settings', settings: validateBackup(data.settings), message: 'All settings replaced from the file.' };
  }
  throw new Error("That file doesn't contain settings or a theme.");
}

/** A combination does one thing, so giving it to one action takes it from the other. */
export function setShortcut(s: Settings, id: ShortcutId, combo: string | null): Settings {
  const free = SHORTCUT_IDS.map((k) => [k, combo && s.shortcuts[k] === combo ? null : s.shortcuts[k]]);
  return { ...s, shortcuts: { ...(Object.fromEntries(free) as Shortcuts), [id]: combo } };
}

/** Only reserve keys that can act. The master toggle can also turn us back on. */
export function availableShortcuts(s: Settings, site: PlatformId | null): Partial<Shortcuts> {
  if (!site || !s.platforms[site].enabled) return {};
  if (!s.enabled) return { toggle: s.shortcuts.toggle };
  const keys = { ...s.shortcuts };
  const look = resolveAppearance(s, site);
  if (!look.typographyOn) keys.larger = keys.smaller = null;
  if (!look.layoutOn) keys.wider = keys.narrower = null;
  if (look.bodySize <= 10) keys.smaller = null;
  if (look.readingWidth <= 320) keys.narrower = null;
  return keys;
}

/** The page and the popup use the same increments and the same scope as the sliders. */
export function applyShortcut(s: Settings, site: PlatformId, id: ShortcutId): Settings {
  if (id === 'toggle') return { ...s, enabled: !s.enabled };
  if (!s.enabled || !s.platforms[site].enabled) return s;
  if (id === 'nextTheme') {
    const scope = scopeForEdit(s, site);
    const presets = allPresets(s);
    const current = presets.findIndex((p) => p.id === presetIdFor(s, scope));
    return applyPreset(s, scope, presets[(current + 1) % presets.length]!.id);
  }
  const look = resolveAppearance(s, site);
  if (id === 'larger' || id === 'smaller') {
    if (!look.typographyOn) return s;
    if (id === 'smaller' && look.bodySize <= 10) return s;
    const bodySize = id === 'larger' ? look.bodySize + 1 : Math.max(10, look.bodySize - 1);
    return setValues(s, scopeForEdit(s, site, 'bodySize'), { bodySize });
  }
  if (id === 'wider' || id === 'narrower') {
    if (!look.layoutOn) return s;
    if (id === 'narrower' && look.readingWidth <= 320) return s;
    const readingWidth = id === 'wider' ? look.readingWidth + 40 : Math.max(320, look.readingWidth - 40);
    const scope = scopeForEdit(s, site, 'readingWidth');
    if (!look.fullWidth) return setValues(s, scope, { readingWidth });
    // Leaving a site's full-width mode must not change other sites.
    const local = scope === site || scopeForEdit(s, site, 'fullWidth') === site;
    return setValues(s, local ? site : 'all', { readingWidth, fullWidth: false });
  }
  return s;
}
