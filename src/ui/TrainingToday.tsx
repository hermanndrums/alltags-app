import { useState } from 'react';
import { addDays, toISODate } from '../domain/dates';
import { dueOn, estimateMinutes, isDone, movePlanDay, planDayId } from '../domain/sport';
import type { Plan } from '../domain/types';
import { Expand } from './Expand';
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
        <section className="tint sport" aria-label="Training">
          {list.map((p) => {
            const day = data.planDays[planDayId(p.id, date)];
            const done = isDone(data, p.id, date);
            const head = <><b>{p.title}</b> <span className="hint">{day?.time ? `${day.time} Uhr · ` : ''}{p.items.length} {p.items.length === 1 ? 'Übung' : 'Übungen'}, {estimateMinutes(data, p)} min</span></>;
            if (done) return <div className="xrow" key={p.id}><div className="xline"><Icon name="sport" size={26} /><span className="grow">{head}</span><span className="stat">Geschafft</span></div></div>;
            return (
              <Expand key={p.id} head={head} before={<Icon name="sport" size={26} />}
                side={isToday && <button className="btn sport" aria-label={`Training starten: ${p.title}`} onClick={() => onStart(p, date)}>Starten</button>}>
                {isToday && <button className="btn small" aria-label={`Auf morgen: ${p.title}`} disabled={readOnly} onClick={() => update(movePlanDay(p.id, date, addDays(date, 1)))}>Auf morgen</button>}
                <button className="btn small" aria-label={`Verschieben: ${p.title}`} disabled={readOnly} onClick={() => setMoving(p)}>Anderer Tag</button>
              </Expand>
            );
          })}
        </section>
      )}
      {moving && <ScheduleDialog plan={moving} from={date} onClose={() => setMoving(null)} />}
    </>
  );
}
