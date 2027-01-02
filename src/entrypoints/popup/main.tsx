import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/components/ui.css';
import { Outline } from '@/components/Outline';
import { FieldRow } from '@/components/FieldRow';
import { Toggle } from '@/components/Toggle';
import { useSettings } from '@/components/useSettings';
import type { Status } from '@/engine/lifecycle';
import { DEFAULT_PRESET_ID } from '@/settings/presets';
import {
  allPresets, applyPreset, applyShortcut, availableShortcuts, clearOverrides, isEdited, patchPlatform, presetIdFor,
  resetAppearance, scopeForEdit,
} from '@/settings/operations';
import type { AppearanceKey, Settings } from '@/settings/schema';
import { listenForShortcuts } from '@/settings/shortcuts';

const QUICK: [AppearanceKey, string][] = [['bodyFont', 'Font'], ['bodySize', 'Size'], ['readingWidth', 'Width']];

/** Asks the open tab which site it is. Needs no permission to read its address. */
function useStatus(settings: Settings | null) {
  const [status, setStatus] = useState<(Status & { tabId: number }) | null>();
  const site = status && settings?.platforms[status.platform];
  useEffect(() => {
    let stale = false;
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const reply = tab?.id === undefined ? null : await chrome.tabs.sendMessage(tab.id, 'chatreader:status').catch(() => null);
      if (!stale) setStatus(reply ? { ...reply, tabId: tab!.id } : null);
    })();
    return () => { stale = true; };
  }, [settings?.enabled, settings?.activePresetId, site?.enabled, site?.presetId]);
  return [status, setStatus] as const;
}

function describe({ builds, warning }: Status): string {
  if (warning) return 'Answer layout not recognized';
  const answers = builds.reduce((sum, b) => sum + b.answers, 0);
  if (!answers) return 'No answers recognized on this page';
  return `${answers} ${answers === 1 ? 'answer' : 'answers'} on this page`;
}

function Popup() {
  const [settings, update] = useSettings();
  const [status, setStatus] = useStatus(settings);
  const [outline, setOutline] = useState(false);
  async function focus() {
    if (!status || !settings) return;
    // Include the current switch in case its storage event is still in flight.
    const focused = await chrome.tabs.sendMessage(status.tabId, {
      type: 'chatreader:focus', fullscreen: settings.fullscreenFocus,
    }).catch(() => null);
    setStatus(focused === null ? null : { ...status, focused });
    if (focused && settings?.fullscreenFocus) window.close();
  }
  // The panel holds the keyboard while open, so the same keys must work in it.
  useEffect(() => {
    if (!settings) return;
    const keys = availableShortcuts(settings, status?.platform ?? null);
    return listenForShortcuts(window, () => keys, (id) => {
      if (id === 'panel') window.close();
      else if (id === 'focus') void focus();
      else if (status) update((s) => applyShortcut(s, status.platform, id));
    }, () => Boolean(status?.focused || status?.canFocus));
  }, [settings, update, status]);
  if (!settings || status === undefined) return null;
  const site = status?.platform ?? null;
  const own = site && settings.platforms[site];
  if (outline && status && settings.enabled && own?.enabled) {
    return <Outline tabId={status.tabId} back={() => setOutline(false)} />;
  }
  const themeScope = scopeForEdit(settings, site);
  const hasOwn = own && (own.presetId || Object.keys(own.overrides).length > 0);
  const scope = site && hasOwn ? site : 'all';
  const themeId = presetIdFor(settings, scope);
  const edited = isEdited(settings, scope);

  return (
    <main className="pop">
      <header>
        <h1 className="brand">chatreader</h1>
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

      {status?.warning && <p className="warning" role="status">Reload this chat. If the warning stays, {status.label} may have changed its layout.</p>}
      <fieldset disabled={!settings.enabled || own?.enabled === false}>
        {status && (
          <div className="reading-tools">
            <button type="button" onClick={() => setOutline(true)}>
              <svg aria-hidden="true" viewBox="0 0 18 18"><path d="M2 4h2m3 0h9M2 9h2m3 0h9M2 14h2m3 0h9" /></svg>
              Outline
            </button>
            <button type="button" aria-pressed={status.focused} disabled={!status.canFocus && !status.focused}
              title={status.canFocus ? 'Hide the sidebar, header and message box. Press Esc to exit.' : 'Open a conversation to use focus mode.'}
              onClick={() => void focus()}>
              <svg aria-hidden="true" viewBox="0 0 18 18"><path d="M2 6V2h4m6 0h4v4m0 6v4h-4m-6 0H2v-4" /></svg>
              {status.focused ? 'Exit focus' : 'Focus mode'}
            </button>
          </div>
        )}
        {status && (
          <div className="row fullscreen-option">
            <div className="row-label"><span>Fullscreen in focus mode</span><small>Hide browser tabs and the address bar</small></div>
            <Toggle label="Fullscreen in focus mode" checked={settings.fullscreenFocus} onChange={(fullscreenFocus) => {
              update((s) => ({ ...s, fullscreenFocus }));
              if (fullscreenFocus && status.focused) {
                void chrome.tabs.sendMessage(status.tabId, 'chatreader:fullscreen').then(() => window.close()).catch(() => setStatus(null));
              }
            }} />
          </div>
        )}
        <div className="row">
          <div className="row-label"><span>Theme</span>{edited && <small>Edited</small>}</div>
          <select aria-label="Theme" value={themeId} onChange={(e) => update((s) => applyPreset(s, themeScope, e.target.value))}>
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
        <button type="button" disabled={themeId === DEFAULT_PRESET_ID && !edited}
          title={scope === 'all' ? 'Restore the shared Medium Dark defaults' : `Restore Medium Dark for ${status!.label} only`}
          onClick={() => update((s) => resetAppearance(s, scope))}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 4v6h6M3.3 10a9 9 0 1 1 1.8 7.8" />
          </svg>
          Reset to default
        </button>
        <button type="button" className="primary" aria-label="Settings" title="Settings"
          onClick={() => { void chrome.runtime.openOptionsPage(); window.close(); }}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M10.5 2h3l.5 2.3a8 8 0 0 1 2 .83l2-1.27L20.14 6l-1.27 2a8 8 0 0 1 .83 2l2.3.5v3l-2.3.5a8 8 0 0 1-.83 2l1.27 2L18 20.14l-2-1.27a8 8 0 0 1-2 .83l-.5 2.3h-3l-.5-2.3a8 8 0 0 1-2-.83l-2 1.27L3.86 18l1.27-2a8 8 0 0 1-.83-2L2 13.5v-3l2.3-.5a8 8 0 0 1 .83-2L3.86 6 6 3.86l2 1.27a8 8 0 0 1 2-.83Z" />
            <circle cx="12" cy="12" r="3.4" />
          </svg>
        </button>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
