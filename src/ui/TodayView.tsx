import { useMemo, useState } from 'react';
import { useEvents, useServices, useStore } from './useStore';
import { hhmm, parseISODate, toISODate, addDays } from '../domain/dates';
import { tasksForDay, overdueTasks } from '../domain/tasks';
import { routinesDueOn, isRoutineDone } from '../domain/routines';
import { freeGaps, parseLesson, type CalEvent, type Gap } from '../domain/schedule';
import type { Task } from '../domain/types';
import { patchTask, toggleRoutine } from './actions';
import { TaskRow } from './TaskRow';
import TaskEditor from './TaskEditor';
import { Icon } from './Icon';

const KIND_LABEL = { Unterricht: 'Unterricht', Probestunde: 'Probestunde', Nachholstunde: 'Nachholstunde', Ticket: 'Ticket' };

type Item = { at: number; ev?: CalEvent; gap?: Gap };

export default function TodayView() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const date = toISODate(today());
  const from = useMemo(() => parseISODate(date), [date]);
  const to = useMemo(() => parseISODate(addDays(date, 1)), [date]);
  const { events, error } = useEvents(from, to);
  const [editor, setEditor] = useState<{ taskId?: string; initial?: Partial<Task> } | null>(null);

  const allDay = events.filter((e) => e.allDay);
  const timed = events.filter((e) => !e.allDay);
  const items: Item[] = [
    ...timed.map((ev) => ({ at: ev.start.getTime(), ev })),
    ...freeGaps(timed).map((gap) => ({ at: gap.start.getTime() + 1, gap })),
  ].sort((a, b) => a.at - b.at);

  const overdue = overdueTasks(data, date);
  const routines = routinesDueOn(data, date);
  const doneCount = routines.filter((r) => isRoutineDone(data, r.id, date)).length;
  const todos = tasksForDay(data, date);

  return (
    <>
      {overdue.length > 0 && (
        <section className="card warn" aria-labelledby="h-overdue">
          <h2 id="h-overdue">Überfällig</h2>
          {overdue.map((t) => (
            <div className="row" key={t.id}>
              <div className="grow"><span>{t.title}</span><span className="hint">vom {parseISODate(t.date!).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })}</span></div>
              <button className="btn small" disabled={readOnly} onClick={() => update(patchTask(t.id, { date }))}>Auf heute</button>
            </div>
          ))}
        </section>
      )}

      <section className="card" aria-labelledby="h-day">
        <h2 id="h-day">Tagesablauf</h2>
        {error && <p className="hint">Termine konnten nicht geladen werden.</p>}
        {!error && events.length === 0 && <p className="hint">Keine Termine heute.</p>}
        {allDay.map((e) => <EventRow key={e.id} ev={e} boardUrl={data.settings.boardUrl} />)}
        {items.map((it) => it.ev ? (
          <EventRow key={it.ev.id} ev={it.ev} boardUrl={data.settings.boardUrl} />
        ) : (
          <div className="ev gap" key={`gap-${it.at}`}>
            <span>frei {hhmm(it.gap!.start)}–{hhmm(it.gap!.end)}</span>
            <button className="btn small primary" disabled={readOnly} onClick={() => setEditor({ initial: { date, time: hhmm(it.gap!.start), durationMin: Math.min(30, it.gap!.minutes) } })}>Hier einplanen</button>
          </div>
        ))}
      </section>

      {routines.length > 0 && (
        <section className="card" aria-labelledby="h-routines">
          <h2 id="h-routines">Routinen <span className="stat">{doneCount}/{routines.length} geschafft</span></h2>
          <div className="progress"><div style={{ width: `${Math.round((doneCount / routines.length) * 100)}%` }} /></div>
          {routines.map((r) => {
            const done = isRoutineDone(data, r.id, date);
            return (
              <button key={r.id} className="row plain" aria-pressed={done} disabled={readOnly} onClick={() => update(toggleRoutine(r.id, date))}>
                <span className={`box round${done ? ' done' : ''}`}>{done && <Icon name="check" size={14} />}</span>
                <span className={done ? 'done-text' : ''}>{r.title}</span>
              </button>
            );
          })}
        </section>
      )}

      <section className="card" aria-labelledby="h-todos">
        <h2 id="h-todos">To-dos <button className="btn small" disabled={readOnly} onClick={() => setEditor({ initial: { date } })}>+ Aufgabe</button></h2>
        {todos.length === 0 && <p className="hint">Nichts für heute eingetragen.</p>}
        {todos.map((t) => <TaskRow key={t.id} task={t} onOpen={(x) => setEditor({ taskId: x.id })} />)}
      </section>

      {editor && <TaskEditor taskId={editor.taskId} initial={editor.initial} onClose={() => setEditor(null)} />}
    </>
  );
}

function EventRow({ ev, boardUrl }: { ev: CalEvent; boardUrl: string }) {
  const lesson = parseLesson(ev.title);
  const time = ev.allDay ? 'ganztägig' : hhmm(ev.start);
  if (!lesson) {
    return (
      <div className="ev">
        <span className="time">{time}</span>
        <span className="title">{ev.title}</span>
      </div>
    );
  }
  const minutes = Math.round((ev.end.getTime() - ev.start.getTime()) / 60_000);
  const sub = lesson.cancelledBy === 'schueler' ? 'Schüler abgesagt' : lesson.cancelledBy === 'lehrer' ? 'Lehrer abgesagt' : `${KIND_LABEL[lesson.kind]} · ${minutes} min`;
  return (
    <a className={`ev lesson${lesson.cancelledBy ? ' cancelled' : ''}`} href={boardUrl} target="_blank" rel="noreferrer">
      <span className="time">{time}</span>
      <span className="grow"><span className="title">{lesson.student}</span><span className="sub">{sub}</span></span>
      <Icon name="out" size={16} />
    </a>
  );
}
