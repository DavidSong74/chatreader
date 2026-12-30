import { useEffect, useId, useState } from 'react';
import type { NumberField } from '@/settings/schema';

interface Props { field: NumberField; label: string; value: number; onChange: (v: number) => void }

/** A slider over the recommended range beside a box that takes any valid number. */
export function NumericSlider({ field, label, value, onChange }: Props) {
  const id = useId();
  const [min, max] = field.slider;
  const [draft, setDraft] = useState(String(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setDraft((d) => (d.trim() !== '' && Number(d) === value ? d : String(value)));
    setBad(false);
  }, [value]);

  const type = (text: string) => {
    setDraft(text);
    const n = Number(text);
    const [lo, hi] = field.css ?? [-Infinity, Infinity];
    const ok = text.trim() !== '' && Number.isFinite(n) && n >= lo && n <= hi;
    setBad(!ok);
    if (ok) onChange(n);
  };
  const leave = () => { if (bad) { setDraft(String(value)); setBad(false); } };
  const fill = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;

  return (
    <div className="slider">
      <input
        type="range" aria-label={label} min={min} max={max} step={field.step} value={value}
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <label className="number" data-bad={bad || undefined}>
        <input
          id={id} type="text" inputMode="decimal" aria-label={`${label}, exact value`} aria-invalid={bad} value={draft}
          onChange={(e) => type(e.target.value)} onBlur={leave}
          onKeyDown={(e) => {
            const dir = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
            if (!dir) return;
            e.preventDefault();
            type(String(Number((value + dir * field.step).toFixed(4))));
          }}
        />
        {field.unit && <span aria-hidden="true">{field.unit}</span>}
      </label>
    </div>
  );
}
