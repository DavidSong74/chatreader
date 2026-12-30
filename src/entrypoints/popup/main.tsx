import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/components/ui.css';
import { FieldRow } from '@/components/FieldRow';
import { Toggle } from '@/components/Toggle';
import { useSettings } from '@/components/useSettings';
import type { Status } from '@/engine/lifecycle';
import { NATIVE_PRESET_ID } from '@/settings/presets';
import {
  allPresets, applyPreset, clearOverrides, isEdited, patchPlatform, presetIdFor, scopeForEdit,
} from '@/settings/operations';
import type { AppearanceKey } from '@/settings/schema';
import { listenForShortcuts, type Shortcuts } from '@/settings/shortcuts';

const QUICK: [AppearanceKey, string][] = [['bodyFont', 'Font'], ['bodySize', 'Size'], ['readingWidth', 'Width']];

/** Asks the open tab which site it is. Needs no permission to read its address. */
function useStatus(): Status | null | undefined {
  const [status, setStatus] = useState<Status | null>();
  useEffect(() => {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const reply = tab?.id === undefined ? null : await chrome.tabs.sendMessage(tab.id, 'chatreader:status').catch(() => null);
      setStatus((reply as Status | undefined) ?? null);
    })();
  }, []);
  return status;
}

function describe({ builds }: Status): string {
  const answers = builds.reduce((sum, b) => sum + b.answers, 0);
  if (!answers) return 'No answers recognized on this page';
  return `${answers} ${answers === 1 ? 'answer' : 'answers'} on this page`;
}

function Popup() {
  const [settings, update] = useSettings();
  const status = useStatus();
  const shortcuts = useRef<Shortcuts>(undefined);
  shortcuts.current = settings?.shortcuts;
  // The panel holds the keyboard while open, so the same keys must work in it.
  useEffect(() => listenForShortcuts(window, () => shortcuts.current, (id) => {
    if (id === 'panel') window.close();
    else update((s) => ({ ...s, enabled: !s.enabled }));
  }), [update]);
  if (!settings || status === undefined) return null;
  const site = status?.platform ?? null;
  const own = site && settings.platforms[site];
  const themeScope = scopeForEdit(settings, site);
  const hasOwn = own && (own.presetId || Object.keys(own.overrides).length > 0);

  return (
    <main className="pop">
      <header>
        <h1>chatreader</h1>
        <Toggle label="Turn chatreader on or off" checked={settings.enabled} onChange={(enabled) => update((s) => ({ ...s, enabled }))} />
      </header>

      <section className="site">
        {status && site ? (
          <>
            <div><strong>{status.label}</strong><small>{describe(status)}</small></div>
            <Toggle label={`Style ${status.label}`} checked={own!.enabled} onChange={(enabled) => update((s) => patchPlatform(s, site, { enabled }))} />
          </>
        ) : (
          <div>
            <strong>Not a supported page</strong>
            <small>Works on ChatGPT, Gemini and Claude. If one was already open when you installed chatreader, reload it once.</small>
          </div>
        )}
      </section>

      <fieldset disabled={!settings.enabled || own?.enabled === false}>
        <div className="row">
          <div className="row-label"><span>Theme</span>{isEdited(settings, themeScope) && <small>Edited</small>}</div>
          <select aria-label="Theme" value={presetIdFor(settings, themeScope)} onChange={(e) => update((s) => applyPreset(s, themeScope, e.target.value))}>
            {allPresets(settings).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {QUICK.map(([key, label]) => (
          <FieldRow key={key} name={key} label={label} scope={scopeForEdit(settings, site, key)} settings={settings} update={update} />
        ))}
        {hasOwn && (
          <button type="button" className="link" onClick={() => update((s) => clearOverrides(s, site!))}>
            {status!.label} has its own settings. Use the shared ones
          </button>
        )}
      </fieldset>

      <footer>
        <button type="button" onClick={() => update((s) => applyPreset(s, themeScope, NATIVE_PRESET_ID))}>Native look</button>
        <button type="button" className="primary" onClick={() => { void chrome.runtime.openOptionsPage(); window.close(); }}>All settings</button>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
