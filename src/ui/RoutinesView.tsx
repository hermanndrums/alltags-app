import { useState } from 'react';
import { useServices, useStore } from './useStore';
import { liveRoutines, routineWeekStat } from '../domain/routines';
import { toISODate } from '../domain/dates';
import { newId, type AppData, type ID, type Routine } from '../domain/types';
import { Icon } from './Icon';

const DAYS = [['Mo', 'Montag'], ['Di', 'Dienstag'], ['Mi', 'Mittwoch'], ['Do', 'Donnerstag'], ['Fr', 'Freitag'], ['Sa', 'Samstag'], ['So', 'Sonntag']];

const patchRoutine = (id: ID, patch: Partial<Routine>) => (d: AppData, now: number): AppData => ({
  ...d, routines: { ...d.routines, [id]: { ...d.routines[id], ...patch, updatedAt: now } },
});

export default function RoutinesView() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [name, setName] = useState('');
  const routines = liveRoutines(data);
  const todayIso = toISODate(today());

  function add(e: React.FormEvent) {
    e.preventDefault();
    const title = name.trim();
    if (!title) return;
    const id = newId();
    const order = routines.length ? Math.max(...routines.map((r) => r.order)) + 1 : 0;
    update((d, now) => ({ ...d, routines: { ...d.routines, [id]: { id, title, weekdays: [0, 1, 2, 3, 4, 5, 6], order, updatedAt: now } } }));
    setName('');
  }

  function swap(i: number, j: number) {
    const a = routines[i], b = routines[j];
    if (!a || !b) return;
    update((d, now) => patchRoutine(b.id, { order: a.order })(patchRoutine(a.id, { order: b.order === a.order ? a.order + (j > i ? 1 : -1) : b.order })(d, now), now));
  }

  return (
    <>
      {routines.length === 0 && <div className="empty">Noch keine Routinen. Lege unten deine erste an, z. B. „Morgenroutine“.</div>}
      {routines.map((r, i) => {
        const stat = routineWeekStat(data, r.id, todayIso);
        return (
          <section className="card" key={r.id} aria-label={r.title}>
            <div className="row">
              <input className="input grow" aria-label={`Name der Routine ${r.title}`} defaultValue={r.title} disabled={readOnly}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onBlur={(e) => { const t = e.currentTarget.value.trim(); if (t && t !== r.title) update(patchRoutine(r.id, { title: t })); }} />
              <span className="stat">{stat.done}/{stat.due} diese Woche</span>
            </div>
            <div className="chips">
              {DAYS.map(([short, long], wd) => {
                const on = r.weekdays.includes(wd);
                return (
                  <button key={wd} className={`chip${on ? ' on' : ''}`} aria-label={`${r.title}: ${long}`} aria-pressed={on} disabled={readOnly}
                    onClick={() => update(patchRoutine(r.id, { weekdays: on ? r.weekdays.filter((x) => x !== wd) : [...r.weekdays, wd].sort() }))}>{short}</button>
                );
              })}
            </div>
            <div className="actions">
              <button className="iconbtn tiny" aria-label={`${r.title} nach oben`} disabled={readOnly || i === 0} onClick={() => swap(i, i - 1)}><Icon name="up" /></button>
              <button className="iconbtn tiny" aria-label={`${r.title} nach unten`} disabled={readOnly || i === routines.length - 1} onClick={() => swap(i, i + 1)}><Icon name="down" /></button>
              <button className="btn small danger" aria-label={`${r.title} löschen`} disabled={readOnly} onClick={() => update(patchRoutine(r.id, { deleted: true }))}>Löschen</button>
            </div>
          </section>
        );
      })}
      <form className="card" onSubmit={add}>
        <label className="field">Neue Routine<input value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly} /></label>
        <div className="actions"><button className="btn primary" type="submit" disabled={readOnly}>Hinzufügen</button></div>
      </form>
    </>
  );
}
