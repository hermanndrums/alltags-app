import { useRef, useState } from 'react';
import { toISODate } from '../domain/dates';
import { movePlanDay, planDayId } from '../domain/sport';
import type { Plan, PlanDay } from '../domain/types';
import { Dialog } from './Dialog';
import { useServices, useStore } from './useStore';

/** Training an einem Tag einplanen oder verschieben (`from`). Bleibt in der App, nichts geht an Google Kalender. */
export default function ScheduleDialog({ plan, from, onClose }: { plan: Plan; from?: string; onClose: () => void }) {
  const { today } = useServices();
  const { data, update } = useStore();
  const [date, setDate] = useState(from ?? toISODate(today()));
  const [time, setTime] = useState((from && data.planDays[planDayId(plan.id, from)]?.time) || '');
  const [error, setError] = useState('');
  const timeRef = useRef<HTMLInputElement>(null);

  const patch = (iso: string, x: Partial<PlanDay>) => update((d, now) => {
    const id = planDayId(plan.id, iso);
    return { ...d, planDays: { ...d.planDays, [id]: { ...d.planDays[id], id, planId: plan.id, date: iso, on: true, ...x, updatedAt: now } } };
  });

  function save() {
    if (!date) return setError('Bitte einen vollständigen Tag eingeben.');
    if (timeRef.current?.validity.badInput) {
      setError('Die Uhrzeit ist unvollständig. Bitte auch die Minuten eingeben, z. B. 17:00.');
      return timeRef.current.focus();
    }
    if (from) update(movePlanDay(plan.id, from, date));
    patch(date, { time: time || undefined });
    onClose();
  }

  return (
    <Dialog onClose={onClose} aria-labelledby="sd-title">
      <div className="sheet-head"><h2 id="sd-title">{plan.title} {from ? 'verschieben' : 'einplanen'}</h2><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
      <div className="fields">
        <label className="field">Tag<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field">Uhrzeit (freiwillig)<input ref={timeRef} type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn sport" onClick={save}>{from ? 'Speichern' : 'Einplanen'}</button>
        {from && <button className="btn danger" onClick={() => { patch(from, { on: false }); onClose(); }}>Diesmal ausfallen lassen</button>}
      </div>
    </Dialog>
  );
}
