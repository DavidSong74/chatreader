import { useState } from 'react';
import { comboOf, describeShortcut, isShortcut } from '@/settings/shortcuts';

interface Props { label: string; value: string | null; onChange: (v: string | null) => void }

export const onMac = /Mac/.test(navigator.platform);

/** Press the button, then the keys. Escape cancels. */
export function ShortcutRecorder({ label, value, onChange }: Props) {
  const [recording, setRecording] = useState(false);
  const [hint, setHint] = useState<string>();
  const stop = () => { setRecording(false); setHint(undefined); };
  const shown = recording ? hint ?? 'Press keys…' : value ? describeShortcut(value, onMac) : 'Set shortcut';

  return (
    <div className="shortcut">
      <button
        type="button" className="keys" data-recording={recording || undefined}
        aria-label={`${label}: ${shown}`}
        onClick={() => setRecording(true)} onBlur={stop}
        onKeyDown={(e) => {
          if (!recording || e.key === 'Tab') return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === 'Escape') return stop();
          const combo = comboOf(e.nativeEvent);
          if (!combo) return;
          if (!isShortcut(combo)) return setHint(onMac ? 'Add ⌘, ⌥ or ⌃' : 'Add Ctrl or Alt');
          onChange(combo);
          stop();
        }}
      >
        {shown}
      </button>
      <span role="status" className="sr">{recording && shown}</span>
      {value && !recording && <button type="button" aria-label={`Clear: ${label}`} onClick={() => onChange(null)}>Clear</button>}
    </div>
  );
}
