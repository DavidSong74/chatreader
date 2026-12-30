import { clearOverride, resolveAppearance, setValues, type Scope } from '@/settings/operations';
import { FIELDS, type AppearanceKey, type Settings } from '@/settings/schema';
import { ColorPicker } from './ColorPicker';
import { FontSelector } from './FontSelector';
import { NumericSlider } from './NumericSlider';
import { Toggle } from './Toggle';
import type { Update } from './useSettings';

interface Props { name: AppearanceKey; label?: string; scope: Scope; settings: Settings; update: Update }

/** One property, with whichever control its field calls for. */
export function FieldRow({ name, label, scope, settings, update }: Props) {
  const field = FIELDS[name];
  const value = resolveAppearance(settings, scope)[name];
  const text = label ?? field.label;
  const set = (v: unknown) => update((s) => setValues(s, scope, { [name]: v }));
  const own = scope !== 'all' && name in settings.platforms[scope].overrides && !settings.platforms[scope].presetId;

  return (
    <div className="row" data-kind={field.kind}>
      <div className="row-label">
        <span>{text}</span>
        {field.hint && <small>{field.hint}</small>}
        {own && (
          <button type="button" className="own" onClick={() => update((s) => clearOverride(s, scope, name))}>
            This site only. Use shared value
          </button>
        )}
      </div>
      {field.kind === 'number' && <NumericSlider field={field} label={text} value={value as number} onChange={set} />}
      {field.kind === 'font' && <FontSelector field={field} label={text} value={value as string} onChange={set} />}
      {field.kind === 'color' && <ColorPicker label={text} value={value as string} onChange={set} />}
      {field.kind === 'toggle' && <Toggle label={text} checked={value as boolean} onChange={set} />}
      {field.kind === 'choice' && (
        <select aria-label={text} value={value as string} onChange={(e) => set(e.target.value)}>
          {field.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
    </div>
  );
}
