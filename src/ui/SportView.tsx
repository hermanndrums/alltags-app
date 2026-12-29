import { useState } from 'react';
import { parseISODate, toISODate } from '../domain/dates';
import { DEFAULT_GOAL, dueOn, estimateMinutes, history, isDone, plans, weekCount } from '../domain/sport';
import type { ID, Plan } from '../domain/types';
import { ExerciseEditor, ExerciseGrid, ExerciseGuide } from './Exercises';
import { Icon } from './Icon';
import PlanEditor, { Stepper } from './PlanEditor';
import { ProgressArea } from './Progress';
import ScheduleDialog from './ScheduleDialog';
import { TrainingToday } from './TrainingToday';
import { useServices, useStore } from './useStore';

const SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export default function SportView({ onStart }: { onStart: (p: Plan, date: string) => void }) {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const iso = toISODate(today());
  const [guide, setGuide] = useState<ID | null>(null);
  const [creating, setCreating] = useState(false);
  const [plan, setPlan] = useState<Plan | 'new' | null>(null);
  const [schedule, setSchedule] = useState<Plan | null>(null);
  const goal = data.settings.sportGoal ?? DEFAULT_GOAL;
  const count = weekCount(data, iso);
  const past = history(data).slice(0, 5);
  const due = dueOn(data, iso);

  return (
    <>
      <TrainingToday date={iso} onStart={onStart} />
      {!due.length && <p className="hint">Heute ist kein Training geplant. Wähle unten einen Plan oder lege in „Bearbeiten“ feste Tage fest.</p>}
      <div className="goal">
        <b>Diese Woche: {count} von {goal}</b>
        <div className="bars" aria-hidden="true">{Array.from({ length: goal }, (_, i) => <span key={i} className={i < count ? 'full' : ''} />)}</div>
        <Stepper label={`Ziel ${goal}`} less="Ziel senken" more="Ziel erhöhen" value={goal} onChange={(n) => { if (!readOnly && n <= 7) update((d, now) => ({ ...d, settings: { ...d.settings, sportGoal: n, updatedAt: now } })); }} />
      </div>

      <section className="area sport" aria-labelledby="h-plans">
        <div className="area-head"><Icon name="repeat" size={24} /><h2 id="h-plans">Meine Pläne</h2><button className="area-add" aria-label="Neuer Plan" title="Neuer Plan" disabled={readOnly} onClick={() => setPlan('new')}><Icon name="plus" size={24} /></button></div>
        <div className="area-body plans">
          {plans(data).map((p) => (
            <div className="plan" key={p.id}>
              <div className="grow"><b>{p.title}</b><span className="hint">{p.items.length} {p.items.length === 1 ? 'Übung' : 'Übungen'} · ca. {estimateMinutes(data, p)} min{p.weekdays.length ? ` · ${p.weekdays.map((w) => SHORT[w]).join(', ')}` : ''}</span></div>
              <div className="actions">
                <button className="btn sport" aria-label={`Start: ${p.title}`} onClick={() => onStart(p, iso)}><Icon name="play" />Start</button>
                <button className="btn small" aria-label={`Einplanen: ${p.title}`} disabled={readOnly} onClick={() => setSchedule(p)}>Einplanen</button>
                <button className="btn small" aria-label={`Bearbeiten: ${p.title}`} disabled={readOnly} onClick={() => setPlan(p)}>Bearbeiten</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="area sport" aria-labelledby="h-ex">
        <div className="area-head"><Icon name="sport" size={24} /><h2 id="h-ex">Übungen</h2><button className="area-add" aria-label="Eigene Übung anlegen" title="Eigene Übung anlegen" disabled={readOnly} onClick={() => setCreating(true)}><Icon name="plus" size={24} /></button></div>
        <div className="area-body"><ExerciseGrid onPick={(e) => setGuide(e.id)} /></div>
      </section>

      <ProgressArea />

      {past.length > 0 && (
        <section className="area sport" aria-labelledby="h-past">
          <div className="area-head"><Icon name="check" size={24} /><h2 id="h-past">Letzte Trainings</h2></div>
          <div className="area-body">
            {past.map((w) => (
              <div className="row" key={w.id}><div className="grow"><span>{w.title}</span><span className="hint">{parseISODate(w.date).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })} · {w.minutes} min · {w.sets.length} {w.sets.length === 1 ? 'Satz' : 'Sätze'}</span></div></div>
            ))}
          </div>
        </section>
      )}
      <p className="hint">Die Übungen sind allgemeine Vorschläge. Bei Schmerzen oder Verletzungen besprich sie bitte vorher ärztlich.</p>

      {guide && <ExerciseGuide id={guide} onClose={() => setGuide(null)} />}
      {creating && <ExerciseEditor onClose={() => setCreating(false)} />}
      {plan && <PlanEditor plan={plan === 'new' ? undefined : plan} onClose={() => setPlan(null)} />}
      {schedule && <ScheduleDialog plan={schedule} from={due.some((p) => p.id === schedule.id && !isDone(data, p.id, iso)) ? iso : undefined} onClose={() => setSchedule(null)} />}
    </>
  );
}
