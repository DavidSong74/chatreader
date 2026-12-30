import { useEffect, useState } from 'react';
import { FONT_GROUPS, isInstalled, toStack, type FontGroup } from '@/settings/fonts';
import type { FontField } from '@/settings/schema';
import { isSafeCssValue } from '@/settings/validate';

const ORDER: Record<FontField['role'], FontGroup[]> = {
  body: ['Serif', 'Sans', 'Mono'],
  ui: ['Sans', 'Serif', 'Mono'],
  code: ['Mono'],
};
const OTHER = '__other';

interface Props { field: FontField; label: string; value: string; onChange: (v: string) => void }

export function FontSelector({ field, label, value, onChange }: Props) {
  const groups = ORDER[field.role];
  const listed = groups.some((g) => FONT_GROUPS[g].some((f) => f.stack === value));
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const custom = typing || !listed;

  const commit = () => {
    const stack = toStack(draft);
    if (isSafeCssValue(stack)) onChange(stack);
    else setDraft(value);
  };

  return (
    <div className="font">
      <select
        aria-label={label} value={custom ? OTHER : value} style={{ fontFamily: value }}
        onChange={(e) => {
          setTyping(e.target.value === OTHER);
          if (e.target.value !== OTHER) onChange(e.target.value);
        }}
      >
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {FONT_GROUPS[g].map((f) => (
              <option key={f.stack} value={f.stack}>{f.name}{isInstalled(f.name) ? '' : ' (not installed)'}</option>
            ))}
          </optgroup>
        ))}
        <option value={OTHER}>Type a font name…</option>
      </select>
      {custom && (
        <input
          type="text" aria-label={`${label}, font name`} placeholder="Any installed font" spellCheck={false} value={draft}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        />
      )}
    </div>
  );
}
