import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings } from '@/settings/schema';
import { isWriting, loadSettings, saveSettings, watchSettings } from '@/settings/storage';

export type Update = (change: (s: Settings) => Settings) => void;

/** Settings held in memory for instant feedback and written through to storage. */
export function useSettings(): [Settings | null, Update] {
  const [settings, setSettings] = useState<Settings | null>(null);
  const latest = useRef<Settings | null>(null);

  const adopt = useCallback((s: Settings) => {
    latest.current = s;
    setSettings(s);
  }, []);

  useEffect(() => {
    void loadSettings().then(adopt);
    // While this page is writing, changes coming back are its own echoes.
    return watchSettings((s) => { if (!isWriting()) adopt(s); });
  }, [adopt]);

  const update = useCallback<Update>((change) => {
    if (!latest.current) return;
    const next = change(latest.current);
    adopt(next);
    void saveSettings(next);
  }, [adopt]);

  return [settings, update];
}
