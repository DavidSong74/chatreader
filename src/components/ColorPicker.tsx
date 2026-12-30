import { useEffect, useState } from 'react';
import { formatColor, parseColor } from '@/settings/color';
import { isColor } from '@/settings/validate';

interface Props { label: string; value: string; onChange: (v: string) => void }

/** Swatch, opacity and a text box that takes any CSS color. */
export function ColorPicker({ label, value, onChange }: Props) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const color = parseColor(value);
  const bad = !isColor(draft);

  return (
    <div className="color">
      <label className="swatch" style={{ '--swatch': value } as React.CSSProperties}>
        <input
          type="color" aria-label={`${label}, pick a color`} value={color ? formatColor({ ...color, a: 1 }) : '#000000'}
          onChange={(e) => onChange(formatColor({ ...parseColor(e.target.value)!, a: color?.a ?? 1 }))}
        />
      </label>
      <input
        className="color-text" type="text" aria-label={`${label}, CSS color`} aria-invalid={bad} spellCheck={false} value={draft}
        onChange={(e) => { setDraft(e.target.value); if (isColor(e.target.value)) onChange(e.target.value.trim()); }}
        onBlur={() => { if (bad) setDraft(value); }}
      />
      <input
        className="alpha" type="range" aria-label={`${label}, opacity`} title="Opacity" min={0} max={1} step={0.01}
        value={color?.a ?? 1} disabled={!color}
        style={{ '--fill': `${(color?.a ?? 1) * 100}%` } as React.CSSProperties}
        onChange={(e) => color && onChange(formatColor({ ...color, a: Number(e.target.value) }))}
      />
    </div>
  );
}
