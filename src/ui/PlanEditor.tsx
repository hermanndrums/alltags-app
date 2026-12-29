import { useState } from 'react';
import { amountLabel, exercises, findExercise, plans, switchExercise, variants } from '../domain/sport';
import { newId, type Exercise, type ID, type Plan, type PlanItem } from '../domain/types';
import { Dialog } from './Dialog';
import { ExerciseGrid, ExerciseGuide, Thumb, gearLabel } from './Exercises';
import { Icon } from './Icon';
import { useStore } from './useStore';

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const step = (unit: Exercise['unit']) => (unit === 'sek' ? 5 : 1);

export function Stepper({ label, less, more, value, onChange, min = 1, by = 1 }: { label: string; less: string; more: string; value: number; onChange: (n: number) => void; min?: number; by?: number }) {
  return (
    <span className="stepper">
      <button className="iconbtn" aria-label={less} disabled={value <= min} onClick={() => onChange(Math.max(min, value - by))}>−</button>
      <b>{label}</b>
      <button className="iconbtn" aria-label={more} onClick={() => onChange(value + by)}>+</button>
    </span>
  );
}

export default function PlanEditor({ plan, onClose }: { plan?: Plan; onClose: () => void }) {
  const { data, update } = useStore();
  const [p, setP] = useState<Plan>(() => plan ?? { id: newId(), updatedAt: 0, title: '', weekdays: [], items: [], order: Math.max(0, ...plans(data).map((x) => x.order)) + 1 });
  const [adding, setAdding] = useState(false);
  const [guide, setGuide] = useState<ID | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  // Einträge gelöschter eigener Übungen fallen beim Speichern weg.
  const items = p.items.filter((i) => findExercise(data, i.exerciseId));
  const setItems = (next: PlanItem[]) => setP({ ...p, items: next });
  const patch = (id: ID, x: Partial<PlanItem>) => setItems(items.map((i) => (i.id === id ? { ...i, ...x } : i)));
  const swap = (a: number, b: number) => { const n = [...items]; [n[a], n[b]] = [n[b], n[a]]; setItems(n); };

  function save() {
    if (!p.title.trim()) return setError('Bitte einen Namen eingeben.');
    if (!items.length) return setError('Bitte mindestens eine Übung hinzufügen.');
    update((d, now) => ({ ...d, plans: { ...d.plans, [p.id]: { ...p, items, title: p.title.trim(), updatedAt: now } } }));
    onClose();
  }
  function remove() {
    // Mitgelieferte Pläne nur ausblenden: eine Löschmarke wird nach 90 Tagen aufgeräumt, dann käme der Plan zurück.
    const mark = p.id.startsWith('start-') ? { hidden: true } : { deleted: true };
    update((d, now) => ({ ...d, plans: { ...d.plans, [p.id]: { ...p, ...mark, updatedAt: now } } }));
    onClose();
  }

  if (adding) {
    return (
      <Dialog onClose={() => setAdding(false)} aria-labelledby="pa-title">
        <div className="sheet-head"><h2 id="pa-title">Übung hinzufügen</h2><button className="iconbtn" aria-label="Zurück" onClick={() => setAdding(false)}>×</button></div>
        <ExerciseGrid onPick={(e) => { setItems([...items, { id: newId(), exerciseId: e.id, sets: e.unit === 'min' ? 1 : 3, target: e.target, rest: 60 }]); setAdding(false); }} />
      </Dialog>
    );
  }

  return (
    <>
      <Dialog onClose={onClose} aria-labelledby="pe-title">
        <div className="sheet-head"><h2 id="pe-title">{plan ? 'Plan bearbeiten' : 'Neuer Plan'}</h2><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
        <label className="field">Name<input value={p.title} autoFocus={!plan} onChange={(e) => setP({ ...p, title: e.target.value })} /></label>
        <div className="chips" role="group" aria-label="Trainingstage">
          {DAYS.map((d, i) => {
            const on = p.weekdays.includes(i);
            return <button key={d} className={`chip sport${on ? ' on' : ''}`} aria-label={d} aria-pressed={on} onClick={() => setP({ ...p, weekdays: on ? p.weekdays.filter((x) => x !== i) : [...p.weekdays, i].sort() })}>{d.slice(0, 2)}</button>;
          })}
        </div>
        {items.map((it, n) => {
          const e = findExercise(data, it.exerciseId)!;
          const all = variants(data, e.id);
          return (
            <div className="plan-item" key={it.id}>
              <button className="thumbbtn" aria-label={`Anleitung: ${e.name}`} onClick={() => setGuide(e.id)}><Thumb e={e} /></button>
              <div className="grow">
                {all.length > 1
                  ? <select className="input" aria-label={`Variante für Übung ${n + 1}`} value={e.id} onChange={(x) => setItems(items.map((i) => (i.id === it.id ? switchExercise(data, i, x.target.value) : i)))}>{all.map((v) => <option key={v.id} value={v.id}>{gearLabel(v.gear)}: {v.name}</option>)}</select>
                  : <b>{e.name}</b>}
                <Stepper label={`${it.sets} ${it.sets === 1 ? 'Satz' : 'Sätze'}`} less={`Weniger Sätze: ${e.name}`} more={`Mehr Sätze: ${e.name}`} value={it.sets} onChange={(sets) => patch(it.id, { sets })} />
                <Stepper label={e.unit === 'wdh' ? `${it.target} Wdh.` : amountLabel(e.unit, it.target)} less={`Weniger: ${e.name}`} more={`Mehr: ${e.name}`} by={step(e.unit)} value={it.target} onChange={(target) => patch(it.id, { target })} />
                <Stepper label={`${it.rest} s Pause`} less={`Kürzere Pause: ${e.name}`} more={`Längere Pause: ${e.name}`} min={0} by={5} value={it.rest} onChange={(rest) => patch(it.id, { rest })} />
              </div>
              <div className="order">
                <button className="iconbtn" aria-label={`Nach oben: ${e.name}`} disabled={n === 0} onClick={() => swap(n, n - 1)}><Icon name="up" /></button>
                <button className="iconbtn" aria-label={`Nach unten: ${e.name}`} disabled={n === items.length - 1} onClick={() => swap(n, n + 1)}><Icon name="down" /></button>
                <button className="iconbtn" aria-label={`Entfernen: ${e.name}`} onClick={() => setItems(items.filter((i) => i.id !== it.id))}>×</button>
              </div>
            </div>
          );
        })}
        <button className="btn sport-line" disabled={!exercises(data).length} onClick={() => setAdding(true)}><Icon name="plus" />Übung hinzufügen</button>
        {error && <p className="form-error" role="alert">{error}</p>}
        {asking ? (
          <div className="confirm">
            <span>Diesen Plan löschen? Gespeicherte Trainings bleiben.</span>
            <div className="actions"><button className="btn danger" onClick={remove}>Ja, löschen</button><button className="btn" onClick={() => setAsking(false)}>Nein</button></div>
          </div>
        ) : (
          <div className="actions">
            <button className="btn sport" onClick={save}>Speichern</button>
            {plan && <button className="btn danger" onClick={() => setAsking(true)}>Plan löschen</button>}
          </div>
        )}
      </Dialog>
      {guide && <ExerciseGuide id={guide} onClose={() => setGuide(null)} />}
    </>
  );
}
