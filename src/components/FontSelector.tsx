import { useEffect, useState } from 'react';
import { bundledNames, readingFont } from '@/engine/bundled-fonts';
import { FONT_GROUPS, isInstalled, toStack, type FontGroup } from '@/settings/fonts';
import type { FontField } from '@/settings/schema';
import { isFont } from '@/settings/validate';

const ORDER: Record<FontField['role'], FontGroup[]> = {
  body: ['Serif', 'Sans', 'Mono'],
  ui: ['Sans', 'Serif', 'Mono'],
  code: ['Mono'],
};
const OTHER = '__other';

interface Props { field: FontField; label: string; value: string; onChange: (v: string) => void }

export function FontSelector({ field, label, value, onChange }: Props) {
  const groups = ORDER[field.role];
  const fonts = groups.flatMap((g) => FONT_GROUPS[g]);
  const included = fonts.filter((f) => bundledNames.includes(f.name));
  const selected = fonts.find((f) => f.stack === value);
  const fallback = selected && !bundledNames.includes(selected.name) && !isInstalled(selected.name);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
    setTyping(false);
  }, [value]);
  const custom = typing || !selected;

  const commit = () => {
    const stack = toStack(draft, field.role);
    if (isFont(stack)) onChange(stack);
    else setDraft(value);
  };

  return (
    <div className="font">
      <select
        aria-label={label} value={custom ? OTHER : value} style={{ fontFamily: readingFont(value) }}
        onChange={(e) => {
          setTyping(e.target.value === OTHER);
          if (e.target.value !== OTHER) onChange(e.target.value);
        }}
      >
        <optgroup label="Included with chatreader">
          {included.map((f) => <option key={f.stack} value={f.stack}>{f.name}</option>)}
        </optgroup>
        {fallback && <option value={value}>
          {selected.name === 'Iowan Old Style' ? 'Source Serif 4 (Paper)' : selected.name + ' (fallback)'}
        </option>}
        {groups.map((g) => {
          const local = FONT_GROUPS[g].filter((f) =>
            !bundledNames.includes(f.name) && isInstalled(f.name));
          return local.length > 0 && (
            <optgroup key={g} label={g + ' on this device'}>
              {local.map((f) => <option key={f.stack} value={f.stack}>{f.name}</option>)}
            </optgroup>
          );
        })}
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
