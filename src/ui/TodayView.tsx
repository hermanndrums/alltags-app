import { useMemo, useState } from 'react';
import { useEvents, useServices, useStore } from './useStore';
import { addDays, hhmm, mondayOf, parseISODate, toISODate, weekDates } from '../domain/dates';
import { tasksForDay, overdueTasks } from '../domain/tasks';
import { routinesDueOn, isRoutineDone } from '../domain/routines';
import { eventsOn, freeGaps, isCancelledLesson, parseLesson, type CalEvent, type Gap } from '../domain/schedule';
import { dueOn, estimateMinutes, isDone, plans } from '../domain/sport';
import type { Plan, Task } from '../domain/types';
import { colorHex } from '../domain/colors';
import { noteToTask, patchTask, toggleRoutine } from './actions';
import { openInbox } from './inbox';
import { TrainingToday } from './TrainingToday';
import { Area } from './Area';
import { ReviewArea } from './Review';
import { TaskRow } from './TaskRow';
import TaskEditor from './TaskEditor';
import QuickEntry from './QuickEntry';
import { Icon } from './Icon';

const NOTES_SHOWN = 3;
type Item = { at: number; ev?: CalEvent; gap?: Gap };
type Editor = { taskId?: string; initial?: Partial<Task>; asEvent?: boolean };

const long = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

/** Übersicht: Tagesleiste, Schnelleingabe und alle Bereiche eines Tages auf einer Seite. */
export default function TodayView({ onOpen = () => {}, onStart = () => {} }: { onOpen?: (page: 'routinen' | 'eingang' | 'tagebuch' | 'monat') => void; onStart?: (p: Plan, date: string) => void }) {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const todayIso = toISODate(today());
  // null = heute; so wandert die Übersicht um Mitternacht mit.
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? todayIso;
  const isToday = date === todayIso;
  const show = (iso: string) => setPicked(iso === todayIso ? null : iso);

  const days = weekDates(mondayOf(parseISODate(date)));
  const from = useMemo(() => parseISODate(days[0]), [days[0]]);
  const to = useMemo(() => parseISODate(addDays(days[6], 1)), [days[6]]);
  const { events: weekEvents, error, reload } = useEvents(from, to);
  const [editor, setEditor] = useState<Editor | null>(null);

  const linked = new Set(Object.values(data.tasks).filter((t) => !t.deleted && t.calendarEventId).map((t) => t.calendarEventId));
  const planned = (iso: string) =>
    eventsOn(weekEvents, iso).filter((e) => !linked.has(e.id) && !isCancelledLesson(e)).length + tasksForDay(data, iso).filter((t) => !t.done).length
    + dueOn(data, iso).filter((p) => !isDone(data, p.id, iso)).length;

  const events = eventsOn(weekEvents, date);
  const timed = events.filter((e) => !e.allDay);
  const items: Item[] = [
    ...timed.map((ev) => ({ at: ev.start.getTime(), ev })),
    ...freeGaps(timed).map((gap) => ({ at: gap.start.getTime() + 1, gap })),
  ].sort((a, b) => a.at - b.at);
  const overdue = isToday ? overdueTasks(data, todayIso) : [];
  const routines = routinesDueOn(data, date);
  const doneCount = routines.filter((r) => isRoutineDone(data, r.id, date)).length;
  const todos = tasksForDay(data, date);
  const notes = openInbox(data);
  // Abends steht der Rückblick oben, bis der Tag abgeschlossen ist.
  const evening = today().getHours() >= 18 && !data.journal[todayIso]?.closed;
  const review = isToday && <ReviewArea key="review" onDiary={() => onOpen('tagebuch')} onMonth={() => onOpen('monat')} />;
  const short = isToday ? plans(data).find((p) => p.short) : undefined;
  const shortMin = short ? estimateMinutes(data, short) : 0;

  return (
    <>
      <div className="day-title">
        <h1>{isToday ? `Heute, ${parseISODate(date).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` : long(date)}</h1>
        {!isToday && <button className="btn" onClick={() => setPicked(null)}>Zurück zu heute</button>}
      </div>

      <div className="daybar" role="group" aria-label="Tag auswählen">
        <button className="iconbtn" aria-label="Vorige Woche" onClick={() => show(addDays(days[0], -7))}><Icon name="left" /><span>Vorige Woche</span></button>
        {days.map((d) => {
          const n = planned(d);
          const text = n ? `${n} geplant` : 'frei';
          return (
            <button key={d} className={`daybtn${d === date ? ' on' : ''}${d === todayIso ? ' today' : ''}`} aria-pressed={d === date} aria-current={d === todayIso ? 'date' : undefined}
              aria-label={`${long(d)}, ${text}`} onClick={() => show(d)}>
              <span>{parseISODate(d).toLocaleDateString('de-DE', { weekday: 'short' })}</span>
              <b>{parseISODate(d).getDate()}</b>
              <span className="cnt">{text}</span>
            </button>
          );
        })}
        <button className="iconbtn" aria-label="Nächste Woche" onClick={() => show(addDays(days[0], 7))}><span>Nächste Woche</span><Icon name="right" /></button>
      </div>

      <div className="quick-inline"><QuickEntry defaultDate={date} onDone={reload} /></div>

      {evening && review}

      {overdue.length > 0 && (
        <section className="card warn" aria-labelledby="h-overdue">
          <h2 id="h-overdue">Überfällig</h2>
          {overdue.map((t) => (
            <div className="row" key={t.id}>
              <div className="grow"><span>{t.title}</span><span className="hint">vom {parseISODate(t.date!).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })}</span></div>
              <button className="btn small" disabled={readOnly} onClick={() => update(patchTask(t.id, { date: todayIso }))}>Auf heute</button>
            </div>
          ))}
        </section>
      )}

      <TrainingToday date={date} onStart={onStart} />

      <div className="areas">
        <Area kind="events" icon="cal" title="Termine" action="Termin hinzufügen" disabled={readOnly} onAction={() => setEditor({ initial: { date }, asEvent: true })}>
          {error && <p className="hint">Termine konnten nicht geladen werden.</p>}
          {!error && events.length === 0 && <p className="hint">Keine Termine.</p>}
          {events.filter((e) => e.allDay).map((e) => <EventRow key={e.id} ev={e} boardUrl={data.settings.boardUrl} />)}
          {items.map((it) => it.ev ? (
            <EventRow key={it.ev.id} ev={it.ev} boardUrl={data.settings.boardUrl} />
          ) : (
            <div className="ev gap" key={`gap-${it.at}`}>
              <span>frei {hhmm(it.gap!.start)}–{hhmm(it.gap!.end)}</span>
              <button className="btn small" disabled={readOnly} onClick={() => setEditor({ initial: { date, time: hhmm(it.gap!.start), durationMin: Math.min(30, it.gap!.minutes) } })}>Hier einplanen</button>
              {short && it.gap!.end > today() && it.gap!.minutes >= shortMin && <button className="btn small" onClick={() => onStart(short, date)}>{shortMin} min {short.title}</button>}
            </div>
          ))}
        </Area>

        <Area kind="tasks" icon="check" title="Aufgaben" action="Aufgabe hinzufügen" disabled={readOnly} onAction={() => setEditor({ initial: { date } })}>
          {todos.length === 0 && <p className="hint">Nichts eingetragen.</p>}
          {todos.map((t) => <TaskRow key={t.id} task={t} onOpen={(x) => setEditor({ taskId: x.id })} />)}
        </Area>

        <Area kind="routines" icon="repeat" title="Routinen" action="Routinen bearbeiten" actionIcon="edit" onAction={() => onOpen('routinen')}>
          {routines.length === 0 && <p className="hint">Keine Routinen an diesem Tag.</p>}
          {routines.map((r) => {
            const done = isRoutineDone(data, r.id, date);
            return (
              <button key={r.id} className="row plain" aria-pressed={done} disabled={readOnly || date > todayIso} onClick={() => update(toggleRoutine(r.id, date))}>
                <span className={`box round${done ? ' done' : ''}`}>{done && <Icon name="check" size={18} />}</span>
                <span className={done ? 'done-text' : ''}>{r.title}</span>
              </button>
            );
          })}
          {routines.length > 0 && <p className="hint">{doneCount} von {routines.length} geschafft</p>}
        </Area>
      </div>

      <Area kind="notes" icon="inbox" title={notes.length ? `Eingang: ${notes.length} ${notes.length === 1 ? 'Notiz' : 'Notizen'}` : 'Eingang'}>
        {notes.length === 0 && <p className="hint">Alles einsortiert.</p>}
        {notes.slice(0, NOTES_SHOWN).map((n) => (
          <div className="row note" key={n.id}>
            <span className="grow">{n.text}</span>
            <div className="actions">
              <button className="btn small" aria-label={`Heute erledigen: ${n.text}`} disabled={readOnly} onClick={() => update(noteToTask(n.id, todayIso))}>Heute</button>
              <button className="btn small" aria-label={`Morgen erledigen: ${n.text}`} disabled={readOnly} onClick={() => update(noteToTask(n.id, addDays(todayIso, 1)))}>Morgen</button>
            </div>
          </div>
        ))}
        <button className="more" onClick={() => onOpen('eingang')}>Alle Notizen</button>
      </Area>

      {!evening && review}

      {editor && <TaskEditor {...editor} onClose={() => { setEditor(null); reload(); }} />}
    </>
  );
}

function EventRow({ ev, boardUrl }: { ev: CalEvent; boardUrl: string }) {
  const lesson = parseLesson(ev.title);
  // Farbstreifen zusätzlich zum Text, nur wenn der Termin eine eigene Farbe hat.
  const style = ev.colorId ? { boxShadow: `inset 6px 0 0 ${colorHex(ev.colorId)}`, paddingLeft: 16 } : undefined;
  const time = ev.allDay ? 'ganztägig' : hhmm(ev.start);
  if (!lesson) {
    return (
      <div className="ev" style={style}>
        <span className="time">{time}</span>
        <span className="title">{ev.title}</span>
      </div>
    );
  }
  const minutes = Math.round((ev.end.getTime() - ev.start.getTime()) / 60_000);
  const sub = lesson.cancelledBy === 'schueler' ? 'Schüler abgesagt' : lesson.cancelledBy === 'lehrer' ? 'Lehrer abgesagt' : `${lesson.kind} · ${minutes} min`;
  return (
    <a className={`ev lesson${lesson.cancelledBy ? ' cancelled' : ''}`} style={style} href={boardUrl} target="_blank" rel="noreferrer">
      <span className="time">{time}</span>
      <span className="grow"><span className="title">{lesson.student}</span><span className="sub">{sub}</span></span>
      <Icon name="out" size={18} />
    </a>
  );
}
