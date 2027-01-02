import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/components/ui.css';
import { ADAPTERS } from '@/adapters';
import { download } from '@/components/download';
import { FieldRow } from '@/components/FieldRow';
import { LivePreview } from '@/components/LivePreview';
import { onMac, ShortcutRecorder } from '@/components/ShortcutRecorder';
import { ThemeManager } from '@/components/ThemeManager';
import { Toggle } from '@/components/Toggle';
import { useSettings, type Update } from '@/components/useSettings';
import {
  clearOverrides, exportSettings, findPreset, importJson, patchPlatform, resolveAppearance, setShortcut, setValues, type Scope,
} from '@/settings/operations';
import { APPEARANCE_KEYS, FIELDS, type AppearanceKey, type Section, type Settings } from '@/settings/schema';
import { SHORTCUT_LABELS, SHORTCUT_IDS } from '@/settings/shortcuts';

const TABS = [
  ['themes', 'Themes'], ['typography', 'Typography'], ['colors', 'Colors'], ['layout', 'Layout'],
  ['sites', 'Sites'], ['css', 'Custom CSS'], ['shortcuts', 'Shortcuts'], ['backup', 'Backup'],
] as const;
type Tab = (typeof TABS)[number][0];
interface PaneProps { scope: Scope; settings: Settings; update: Update }

const labelOf = (scope: Scope) => ADAPTERS.find((a) => a.id === scope)?.label ?? 'All sites';

function Fields({ section, ...props }: PaneProps & { section: Section }) {
  const { scope, settings, update } = props;
  const master = `${section}On` as AppearanceKey;
  const on = resolveAppearance(settings, scope)[master] as boolean;
  const groups = Map.groupBy(APPEARANCE_KEYS.filter((k) => FIELDS[k].section === section && k !== master), (k) => FIELDS[k].group);
  return (
    <>
      <div className="master">
        <p className="lede">{on ? 'Applied to pages.' : `Off. Sites keep their own ${section}.`}</p>
        <Toggle label={`Apply ${section}`} checked={on} onChange={(v) => update((s) => setValues(s, scope, { [master]: v }))} />
      </div>
      {section === 'layout' && (
        <section>
          <h3>Reading tools · All sites</h3>
          <label className="row">
            <span>Side outline</span>
            <select value={settings.outlineSide} onChange={(e) => update((s) => ({ ...s, outlineSide: e.target.value as Settings['outlineSide'] }))}>
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="off">Popup only</option>
            </select>
          </label>
          <div className="row site-row">
            <div className="row-label">
              <span>Fullscreen in focus mode</span>
              <small>Ask the browser to hide tabs and the address bar. Press Esc to exit.</small>
            </div>
            <Toggle label="Fullscreen in focus mode" checked={settings.fullscreenFocus}
              onChange={(fullscreenFocus) => update((s) => ({ ...s, fullscreenFocus }))} />
          </div>
        </section>
      )}
      <fieldset disabled={!on}>
        {[...groups].map(([group, keys]) => (
          <section key={group}>
            <h3>{group}</h3>
            {keys.map((k) => <FieldRow key={k} name={k} {...props} />)}
          </section>
        ))}
      </fieldset>
    </>
  );
}

function Sites({ settings, update, edit }: PaneProps & { edit: (s: Scope) => void }) {
  return (
    <>
      <p className="lede">Each site follows the shared settings until you give it its own.</p>
      {ADAPTERS.map(({ id, label }) => {
        const p = settings.platforms[id];
        const changes = Object.keys(p.overrides).length;
        const own = p.presetId ? `Own theme: ${findPreset(settings, p.presetId)?.name}` : changes ? `${changes} own ${changes === 1 ? 'setting' : 'settings'}` : 'Shared settings';
        return (
          <section className="row site-row" key={id}>
            <div className="row-label"><span>{label}</span><small>{own}</small></div>
            <div className="site-tools">
              <button type="button" onClick={() => edit(id)}>Edit for {label} only</button>
              {(changes > 0 || p.presetId) && <button type="button" onClick={() => update((s) => clearOverrides(s, id))}>Use shared</button>}
              <Toggle label={`Style ${label}`} checked={p.enabled} onChange={(enabled) => update((s) => patchPlatform(s, id, { enabled }))} />
            </div>
          </section>
        );
      })}
    </>
  );
}

function CustomCss({ scope, settings, update }: PaneProps) {
  const css = scope === 'all' ? settings.customCss : settings.platforms[scope].customCss;
  const set = (value: string) => update((s) => (scope === 'all' ? { ...s, customCss: value } : patchPlatform(s, scope, { customCss: value })));
  return (
    <>
      <div className="master">
        <p className="lede">Added after everything else{scope === 'all' ? ', on every site' : `, on ${labelOf(scope)} only`}. Most rules need <code>!important</code>.</p>
        <Toggle label="Apply custom CSS" checked={settings.customCssOn} onChange={(customCssOn) => update((s) => ({ ...s, customCssOn }))} />
      </div>
      <textarea
        className="editor" aria-label="Custom CSS" spellCheck={false} value={css} onChange={(e) => set(e.target.value)}
        placeholder={'$prose p {\n  hyphens: auto !important;\n}'}
      />
      <h3>Shorthands</h3>
      <p className="lede">These stand for the right selector on each site, so a rule survives when a site changes its markup.</p>
      <dl className="shorthands">
        <dt>$prose</dt><dd>The assistant’s answer</dd>
        <dt>$heading</dt><dd>Headings in answers</dd>
        <dt>$code</dt><dd>Text in code blocks</dd>
        <dt>$user</dt><dd>Your message bubbles</dd>
      </dl>
    </>
  );
}

function Shortcuts({ settings, update }: PaneProps) {
  return (
    <>
      <p className="lede">Click a button, then press the keys you want. Shortcuts work on ChatGPT, Gemini and Claude pages, in place of anything the site uses them for.</p>
      {SHORTCUT_IDS.map((id) => (
        <section className="row site-row" key={id}>
          <span>{SHORTCUT_LABELS[id]}</span>
          <ShortcutRecorder label={SHORTCUT_LABELS[id]} value={settings.shortcuts[id]} onChange={(combo) => update((s) => setShortcut(s, id, combo))} />
        </section>
      ))}
      <p className="lede after">Escape exits focus mode. Size changes by 1 px and width by 40 px. Next theme replaces unsaved edits.</p>
      <p className="lede after">Chrome keeps a few combinations for itself, such as {onMac ? '⌘T and ⌘W' : 'Ctrl+T and Ctrl+W'}. Those can’t be used.</p>
    </>
  );
}

function Backup({ settings, update }: PaneProps) {
  const file = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const [pending, setPending] = useState<Settings>();
  const hasCss = pending && (pending.customCss.trim() || Object.values(pending.platforms).some((site) => site.customCss.trim()));
  const restore = () => {
    if (!pending) return;
    update(() => hasCss ? { ...pending, customCssOn: false } : pending);
    setPending(undefined);
    setResult({ ok: true, text: hasCss ? 'Settings restored. Review the imported rules in Custom CSS before enabling them.' : 'Settings restored.' });
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    setResult(undefined);
    setPending(undefined);
    try {
      const { kind, settings: next, message } = importJson(settings, await f.text());
      if (new TextEncoder().encode(JSON.stringify(next)).length + 'settings'.length > chrome.storage.local.QUOTA_BYTES) {
        throw new Error('These settings exceed the storage limit. Your settings have not changed.');
      }
      if (kind === 'settings') return setPending(next);
      update(() => next);
      setResult({ ok: true, text: message });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    }
  };
  return (
    <>
      <p className="lede">A backup holds your settings, themes and custom CSS. It never includes anything from your chats.</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => download('chatreader-settings.json', exportSettings(settings))}>Export all settings</button>
        <button type="button" onClick={() => file.current?.click()}>Import a file</button>
        <input ref={file} type="file" accept="application/json,.json" hidden data-testid="import" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <p className="lede">Importing a settings file replaces everything here. Importing a theme file only adds that theme.</p>
      {pending && (
        <section aria-label="Confirm restore">
          <h3>Replace all settings and saved themes?</h3>
          <p className="lede">This backup contains {pending.customPresets.length} custom themes. Export your current settings first to keep a copy.</p>
          {hasCss && <p className="lede after">Imported custom CSS can load remote files. It will stay off until you enable it in Custom CSS.</p>}
          <div className="actions">
            <button type="button" onClick={() => setPending(undefined)}>Cancel</button>
            <button type="button" className="primary" onClick={restore}>Replace all settings</button>
          </div>
        </section>
      )}
      {result && <p role="status" className="result" data-ok={result.ok}>{result.text}</p>}
    </>
  );
}

function Options() {
  const [settings, update] = useSettings();
  const [tab, setTab] = useState<Tab>(() => TABS.find(([id]) => id === location.hash.slice(1))?.[0] ?? 'themes');
  const [scope, setScope] = useState<Scope>('all');
  useEffect(() => { history.replaceState(null, '', `#${tab}`); }, [tab]);
  if (!settings) return null;
  const pane = { scope, settings, update };
  const scoped = !['sites', 'shortcuts', 'backup'].includes(tab);

  return (
    <div className="app">
      <nav aria-label="Settings">
        <h1 className="brand">chatreader</h1>
        {TABS.map(([id, label]) => (
          <button type="button" key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
        <div className="power">
          <span>{settings.enabled ? 'On' : 'Off'}</span>
          <Toggle label="Turn chatreader on or off" checked={settings.enabled} onChange={(enabled) => update((s) => ({ ...s, enabled }))} />
        </div>
      </nav>

      <main>
        <header>
          <h2>{TABS.find(([id]) => id === tab)![1]}</h2>
          {scoped && (
            <select aria-label="Apply changes to" value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
              <option value="all">All sites</option>
              {ADAPTERS.map((a) => <option key={a.id} value={a.id}>{a.label} only</option>)}
            </select>
          )}
        </header>
        {tab === 'themes' && <ThemeManager {...pane} />}
        {(tab === 'typography' || tab === 'colors' || tab === 'layout') && <Fields key={tab} section={tab} {...pane} />}
        {tab === 'sites' && <Sites {...pane} edit={(s) => { setScope(s); setTab('typography'); }} />}
        {tab === 'css' && <CustomCss {...pane} />}
        {tab === 'shortcuts' && <Shortcuts {...pane} />}
        {tab === 'backup' && <Backup {...pane} />}
      </main>

      <aside aria-label="Preview"><LivePreview appearance={resolveAppearance(settings, scope)} /></aside>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Options />);
