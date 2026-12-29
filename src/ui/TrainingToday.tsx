import { useState } from 'react';
import { addDays, toISODate } from '../domain/dates';
import { dueOn, estimateMinutes, isDone, movePlanDay, planDayId } from '../domain/sport';
import type { Plan } from '../domain/types';
import { Icon } from './Icon';
import ScheduleDialog from './ScheduleDialog';
import { useServices, useStore } from './useStore';

/** Geplante Trainings eines Tages mit Startknopf; ohne Training bleibt der Bereich weg. */
export function TrainingToday({ date, onStart }: { date: string; onStart: (p: Plan, date: string) => void }) {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [moving, setMoving] = useState<Plan | null>(null);
  const list = dueOn(data, date);
  const isToday = date === toISODate(today());
  return (
    <>
      {list.length > 0 && (
        <section className="area sport" aria-labelledby="h-training">
          <div className="area-head"><Icon name="sport" size={24} /><h2 id="h-training">Training</h2></div>
          <div className="area-body plans">
            {list.map((p) => {
              const day = data.planDays[planDayId(p.id, date)];
              const done = isDone(data, p.id, date);
              return (
                <div className="plan" key={p.id}>
                  <div className="grow"><b>{p.title}</b><span className="hint">{day?.time ? `${day.time} Uhr · ` : ''}{p.items.length} {p.items.length === 1 ? 'Übung' : 'Übungen'} · ca. {estimateMinutes(data, p)} min</span></div>
                  {done ? <span className="stat">Geschafft</span> : (
                    <div className="actions">
                      {isToday && <button className="btn sport" aria-label={`Training starten: ${p.title}`} onClick={() => onStart(p, date)}><Icon name="play" />Training starten</button>}
                      {isToday && <button className="btn small" aria-label={`Auf morgen: ${p.title}`} disabled={readOnly} onClick={() => update(movePlanDay(p.id, date, addDays(date, 1)))}>Auf morgen</button>}
                      <button className="btn small" aria-label={`Verschieben: ${p.title}`} disabled={readOnly} onClick={() => setMoving(p)}>Anderer Tag</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {moving && <ScheduleDialog plan={moving} from={date} onClose={() => setMoving(null)} />}
    </>
  );
}
