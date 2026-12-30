import { useState } from 'react';
import { parseISODate } from '../domain/dates';
import { nextSlot, repeatLabel } from '../domain/repeat';
import type { Repeat } from '../domain/types';

export type Rhythm = Pick<Repeat, 'every' | 'unit'>;
const PRESETS: Rhythm[] = [{ every: 1, unit: 'day' }, { every: 1, unit: 'week' }, { every: 2, unit: 'week' }, { every: 1, unit: 'month' }, { every: 3, unit: 'month' }, { every: 12, unit: 'month' }];
const key = (r: Rhythm) => `${r.every}-${r.unit}`;

/** Auswahl der Wiederholung; zeigt gleich, wann die Aufgabe wiederkommt. */
export function RepeatField({ value, onChange, base, today }: { value?: Rhythm; onChange: (r?: Rhythm) => void; /** Takt, wie er gespeichert würde */ base?: Repeat; today: string }) {
  const [own, setOwn] = useState(!!value && !PRESETS.some((p) => key(p) === key(value)));
  const [count, setCount] = useState(String(value?.every ?? 2));
  const put = (n: string, unit: Repeat['unit']) => { setCount(n); onChange({ every: Math.min(99, Math.max(1, Math.round(Number(n)) || 1)), unit }); };
  return (
    <>
      <div className="fields">
        <label className="field">Wiederholen
          <select value={own ? 'own' : value ? key(value) : ''} onChange={(e) => {
            const v = e.target.value;
            setOwn(v === 'own');
            if (v === 'own') put(String(value?.every ?? 2), value?.unit ?? 'week');
            else onChange(PRESETS.find((p) => key(p) === v));
          }}>
            <option value="">Nie</option>
            {PRESETS.map((p) => <option key={key(p)} value={key(p)}>{repeatLabel(p)}</option>)}
            <option value="own">Eigener Takt</option>
          </select>
        </label>
        {own && value && <>
          <label className="field">Alle<input type="number" min={1} max={99} value={count} onChange={(e) => put(e.target.value, value.unit)} /></label>
          <label className="field">Einheit<select value={value.unit} onChange={(e) => put(count, e.target.value as Repeat['unit'])}><option value="day">Tage</option><option value="week">Wochen</option><option value="month">Monate</option></select></label>
        </>}
      </div>
      {base && <p className="hint">Danach wieder am {parseISODate(nextSlot(base, today)).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}, sobald du sie abhakst.</p>}
    </>
  );
}
