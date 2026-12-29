import { useId } from 'react';
import { EVENT_COLORS } from '../domain/colors';

/** Farbe des Termins in Google Kalender; ohne Auswahl gilt die Farbe des Kalenders. */
export function ColorPicker({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const name = useId();
  const chosen = EVENT_COLORS.find((c) => c.id === value);
  const option = (label: string, checked: boolean, pick: () => void, hex?: string) => (
    <label key={label} className={`swatch${hex ? '' : ' none'}`} title={label}>
      <input type="radio" name={name} aria-label={label} checked={checked} onChange={pick} />
      <span style={hex ? { background: hex } : undefined} aria-hidden="true" />
    </label>
  );
  return (
    <fieldset className="colors">
      <legend>Farbe im Kalender: <b>{chosen?.name ?? 'Kalenderfarbe'}</b></legend>
      <div className="swatches">
        {option('Kalenderfarbe', !chosen, () => onChange(undefined))}
        {EVENT_COLORS.map((c) => option(c.name, c.id === value, () => onChange(c.id), c.hex))}
      </div>
    </fieldset>
  );
}
