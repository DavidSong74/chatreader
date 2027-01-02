import { readingFont } from '@/engine/bundled-fonts';
import { useState } from 'react';
import {
  allPresets, applyPreset, deletePreset, duplicatePreset, exportPreset, findPreset, isEdited, presetIdFor,
  renamePreset, restoreNative, revertToPreset, saveAsPreset, updatePreset, type Scope,
} from '@/settings/operations';
import type { Preset, Settings } from '@/settings/schema';
import { download } from './download';
import type { Update } from './useSettings';

interface Props { scope: Scope; settings: Settings; update: Update }

export function ThemeManager({ scope, settings, update }: Props) {
  const activeId = presetIdFor(settings, scope);
  const active = findPreset(settings, activeId);
  const edited = isEdited(settings, scope);
  const [name, setName] = useState('');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    update((s) => saveAsPreset(s, scope, name || `${active?.name ?? 'Theme'} edited`));
    setName('');
  };

  return (
    <>
      <div className="themes">
        {allPresets(settings).map((p) => (
          <ThemeCard key={p.id} preset={p} active={p.id === activeId} edited={p.id === activeId && edited} scope={scope} update={update} />
        ))}
      </div>

      <h3>Current look</h3>
      <p className="lede">
        {edited
          ? `${active?.name ?? 'This theme'}, with changes you haven't saved as a theme. They stay in effect either way.`
          : `${active?.name ?? 'This theme'}, unchanged. Adjust anything and you can save the result as a theme.`}
      </p>
      <form className="save" onSubmit={save}>
        <input type="text" aria-label="New theme name" placeholder="Name a new theme" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="primary">Save as theme</button>
      </form>
      <div className="actions">
        {edited && active && !active.builtIn && <button type="button" onClick={() => update((s) => updatePreset(s, scope))}>Update “{active.name}”</button>}
        {edited && active && <button type="button" onClick={() => update((s) => revertToPreset(s, scope))}>Reset to {active.name}</button>}
        <button type="button" onClick={() => update(restoreNative)}>Restore native look everywhere</button>
      </div>
    </>
  );
}

interface CardProps { preset: Preset; active: boolean; edited: boolean; scope: Scope; update: Update }

function ThemeCard({ preset, active, edited, scope, update }: CardProps) {
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const a = preset.appearance;
  const native = !a.typographyOn && !a.colorsOn && !a.layoutOn;
  const rename = (value: string) => {
    setRenaming(false);
    if (value.trim() && value.trim() !== preset.name) update((s) => renamePreset(s, preset.id, value));
  };

  return (
    <article className="theme" data-active={active || undefined}>
      <button type="button" className="sample" aria-pressed={active} aria-label={`Use ${preset.name}`} onClick={() => update((s) => applyPreset(s, scope, preset.id))}
        style={native || !a.colorsOn ? undefined : { background: a.background, color: a.text }}>
        <b style={a.typographyOn ? { fontFamily: readingFont(a.headingFont), fontWeight: a.headingWeight, color: a.colorsOn ? a.heading : undefined } : undefined}>
          {native ? 'As shipped' : 'The measure of a line'}
        </b>
        <span style={a.typographyOn ? { fontFamily: readingFont(a.bodyFont) } : undefined}>
          {native ? 'No changes to the site.' : 'Your eye doesn’t glide across a page. It jumps, rests, and jumps again.'}
        </span>
      </button>
      <footer>
        {renaming ? (
          <input type="text" autoFocus aria-label="Theme name" defaultValue={preset.name} maxLength={60}
            onBlur={(e) => rename(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') rename(e.currentTarget.value); if (e.key === 'Escape') setRenaming(false); }} />
        ) : (
          <span className="theme-name">{preset.name}{edited && <em> edited</em>}</span>
        )}
        <span className="theme-tools">
          <button type="button" onClick={() => update((s) => duplicatePreset(s, preset.id))}>Duplicate</button>
          {!preset.builtIn && <button type="button" onClick={() => setRenaming(true)}>Rename</button>}
          <button type="button" onClick={() => download(`${preset.name}.chatreader.json`, exportPreset(preset))}>Export</button>
          {!preset.builtIn && (
            <button type="button" className="danger" onBlur={() => setConfirming(false)}
              onClick={() => (confirming ? update((s) => deletePreset(s, preset.id)) : setConfirming(true))}>
              {confirming ? 'Confirm delete' : 'Delete'}
            </button>
          )}
        </span>
      </footer>
    </article>
  );
}
