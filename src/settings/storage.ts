import type { Settings } from './schema';
import { cleanSettings } from './validate';

const KEY = 'settings';

export async function loadSettings(): Promise<Settings> {
  return cleanSettings((await chrome.storage.local.get(KEY))[KEY]);
}

/** Calls back whenever any extension page changes the settings. Returns an unsubscribe. */
export function watchSettings(onChange: (s: Settings) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[KEY]) onChange(cleanSettings(changes[KEY].newValue));
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

let queued: Settings | null = null;
let writing = false;

export const isWriting = () => writing;

/**
 * Writes at once when idle and otherwise keeps only the newest value, so a
 * dragged slider never builds a backlog and a closing popup loses nothing.
 */
export async function saveSettings(settings: Settings): Promise<void> {
  queued = settings;
  if (writing) return;
  writing = true;
  try {
    while (queued) {
      const next: Settings = queued;
      queued = null;
      await chrome.storage.local.set({ [KEY]: next });
    }
  } finally {
    writing = false;
  }
}
