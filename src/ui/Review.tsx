import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, hhmm, parseISODate, toISODate, weekDates } from '../domain/dates';
import { diary, openUntil, putJournal, reviewWeek } from '../domain/review';
import { isRoutineDone, routinesDueOn } from '../domain/routines';
import { eventsOn, parseLesson } from '../domain/schedule';
import { reopenTask, skipTask } from '../domain/repeat';
import { dueOn, history } from '../domain/sport';
import { minutesLabel, practiceLog } from '../domain/practice';
import { somedayTasks, tasksForDay } from '../domain/tasks';
import type { AppData, Task } from '../domain/types';
import { patchTask, toggleRoutine } from './actions';
import { Dialog } from './Dialog';
import { Fold } from './Expand';
import { Icon } from './Icon';
import { InboxItems } from './InboxView';
import TaskEditor from './TaskEditor';
import { useEvents, useServices, useStore } from './useStore';

const long = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const brief = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric' });
const span = (monday: string) => [monday, addDays(monday, 6)].map((d) => parseISODate(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })).join(' bis ');

/** Was in diesen Tagen geschafft wurde, als kurze Zeilen. */
function doneLines(d: AppData, days: string[], lessons: number): string[] {
  const tasks = days.flatMap((x) => tasksForDay(d, x)).filter((t) => t.done).map((t) => t.title);
  const routines = days.flatMap((x) => routinesDueOn(d, x).filter((r) => isRoutineDone(d, r.id, x)).map((r) => r.title));
  const count = [...new Set(routines)].map((r) => { const n = routines.filter((x) => x === r).length; return n > 1 ? `${r} (${n}×)` : r; });
  const sport = history(d).filter((w) => days.includes(w.date)).map((w) => `Training: ${w.title}, ${w.minutes} min`);
  const practice = practiceLog(d).filter((p) => days.includes(p.date)).reduce((s, p) => s + p.minutes, 0);
  return [...(lessons ? [`${lessons} ${lessons === 1 ? 'Unterrichtsstunde' : 'Unterrichtsstunden'}`] : []), ...tasks, ...count, ...sport, ...(practice ? [`Geübt: ${minutesLabel(practice)}`] : [])];
}

function useLessons(from: string, to: string) {
  const a = useMemo(() => parseISODate(from), [from]);
  const b = useMemo(() => parseISODate(to), [to]);
  const { today } = useServices();
  const { events } = useEvents(a, b);
  return { events, held: (before: string) => events.filter((e) => { const l = parseLesson(e.title); return l && !l.cancelledBy && e.end <= today() && toISODate(e.start) < before; }).length };
}

function Done({ lines }: { lines: string[] }) {
  return (
    <>
      <h3>Geschafft</h3>
      {lines.length ? <ul className="done-list" aria-label="Geschafft">{lines.map((l, i) => <li key={i}><Icon name="check" size={18} />{l}</li>)}</ul> : <p className="hint">Hier ist noch nichts eingetragen.</p>}
    </>
  );
}

/** Offene Aufgaben mit einem Tipp verteilen; Verknüpfte öffnen den Editor, damit der Kalendertermin nicht still wandert. */
function Sort({ tasks, days, none }: { tasks: Task[]; days: { date: string | null; label: string; name: string }[]; none: string }) {
  const { data, update, readOnly } = useStore();
  const [struck, setStruck] = useState<string | null>(null);
  const [editor, setEditor] = useState<string | null>(null);
  const gone = struck ? data.tasks[struck] : undefined;
  return (
    <>
      {tasks.length === 0 && <p className="hint">{none}</p>}
      {tasks.map((t) => (
        <div className="sort" key={t.id}>
          <b>{t.title}</b>
          <div className="actions">
            {t.calendarEventId
              ? <button className="btn small" aria-label={`Bearbeiten: ${t.title}`} disabled={readOnly} onClick={() => setEditor(t.id)}>Bearbeiten (steht im Kalender)</button>
              : <>
                  {days.filter((d) => d.date !== t.date).map((d) => <button key={d.name} className="btn small" aria-label={`${d.name}: ${t.title}`} disabled={readOnly} onClick={() => update(patchTask(t.id, { date: d.date, ...(d.date ? {} : { time: undefined }) }))}>{d.label}</button>)}
                  <button className="btn small danger" aria-label={`${t.repeat ? 'Auslassen' : 'Streichen'}: ${t.title}`} disabled={readOnly} onClick={() => { update(t.repeat ? skipTask(t.id) : patchTask(t.id, { deleted: true })); setStruck(t.id); }}>{t.repeat ? 'Auslassen' : 'Streichen'}</button>
                </>}
          </div>
        </div>
      ))}
      {gone?.deleted && <div className="confirm"><span>„{gone.title}“ {gone.repeat ? 'ausgelassen' : 'gestrichen'}.</span><button className="btn small" aria-label={`Rückgängig: ${gone.title}`} onClick={() => { update(reopenTask(gone.id)); setStruck(null); }}>Rückgängig</button></div>}
      {editor && <TaskEditor taskId={editor} onClose={() => setEditor(null)} />}
    </>
  );
}

export function DayReview({ date, onClose }: { date: string; onClose: () => void }) {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [text, setText] = useState(data.journal[date]?.text ?? '');
  const { held } = useLessons(date, addDays(date, 1));
  const isToday = date === toISODate(today());
  const next = addDays(toISODate(today()), 1);
  const open = openUntil(data, date);
  const free = open.filter((t) => !t.calendarEventId);
  const routines = routinesDueOn(data, date).filter((r) => !isRoutineDone(data, r.id, date));
  // Auch Esc und × behalten den Text, nur der Knopf schließt den Tag ab.
  const leave = (closed: boolean) => {
    if (closed || text.trim() !== (data.journal[date]?.text ?? '')) update(putJournal(date, { text: text.trim(), ...(closed && { closed: true }) }));
    onClose();
  };
  return (
    <Dialog onClose={() => leave(false)} aria-labelledby="dr-title">
      <div className="sheet-head"><h2 id="dr-title">{isToday ? 'Dein Tag' : long(date)}</h2><button className="iconbtn" aria-label="Schließen" onClick={() => leave(false)}>×</button></div>
      <Done lines={doneLines(data, [date], held(addDays(date, 1)))} />
      {routines.length > 0 && <>
        <h3>Routine noch abhaken?</h3>
        <div className="actions">{routines.map((r) => <button key={r.id} className="btn small" disabled={readOnly} onClick={() => update(toggleRoutine(r.id, date))}>{r.title}</button>)}</div>
      </>}
      <h3>Noch offen</h3>
      <Sort tasks={open} none="Alles erledigt." days={[{ date: next, label: 'Morgen', name: 'Morgen' }, { date: null, label: 'Irgendwann', name: 'Irgendwann' }]} />
      {free.length > 1 && <button className="btn" disabled={readOnly} onClick={() => update((d, now) => free.reduce((x, t) => patchTask(t.id, { date: next })(x, now), d))}>Alles auf morgen</button>}
      <label className="field">{isToday ? 'Was ist heute passiert?' : 'Was ist an dem Tag passiert?'}<textarea value={text} disabled={readOnly} onChange={(e) => setText(e.target.value)} /></label>
      <button className="btn primary big" disabled={readOnly} onClick={() => leave(true)}>{isToday ? 'Tag abschließen' : 'Speichern'}</button>
    </Dialog>
  );
}

export function WeekReview({ onClose }: { onClose: () => void }) {
  const { today } = useServices();
  const { data } = useStore();
  const iso = toISODate(today());
  // Beim Öffnen festhalten: der Rückblick soll um Mitternacht nicht die Woche wechseln.
  const [{ week, next }] = useState(() => reviewWeek(iso));
  const [step, setStep] = useState(1);
  const title = useRef<HTMLHeadingElement>(null);
  // Jeder Schritt beginnt oben.
  useEffect(() => { if (step > 1) { title.current?.focus(); title.current?.scrollIntoView?.({ block: 'center' }); } }, [step]);
  const past = weekDates(parseISODate(week));
  const coming = weekDates(parseISODate(next));
  const { events, held } = useLessons(week, addDays(next, 7));
  const days = coming.filter((d) => d >= iso).map((d) => ({ date: d, label: brief(d), name: long(d) }));
  const entries = diary(data).filter((j) => past.includes(j.date)).reverse();
  const titles = ['Rückschau', 'Offenes verteilen', 'Eingang leeren', 'Neue Woche planen'];
  return (
    <Dialog onClose={onClose} aria-labelledby="wr-title">
      <div className="sheet-head"><span className="hint">Schritt {step} von 4</span><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
      <h2 id="wr-title" ref={title} tabIndex={-1}>{titles[step - 1]}</h2>
      <p className="hint">{step === 4 ? span(next) : step === 3 ? 'Sortiere jede Notiz ein oder lösche sie.' : span(week)}</p>
      {step === 1 && <>
        <Done lines={doneLines(data, past, held(next))} />
        {entries.length > 0 && <><h3>Aus deinem Tagebuch</h3>{entries.map((j) => <p className="entry" key={j.id}><b>{brief(j.date)}</b> {j.text}</p>)}</>}
      </>}
      {step === 2 && <Sort tasks={openUntil(data, addDays(iso < next ? next : iso, -1))} none="Nichts offen geblieben." days={[...days, { date: null, label: 'Irgendwann', name: 'Irgendwann' }]} />}
      {step === 3 && <InboxItems />}
      {step === 4 && <>
        {coming.map((d) => {
          const evs = eventsOn(events, d);
          const taught = evs.filter((e) => parseLesson(e.title) && !parseLesson(e.title)!.cancelledBy).length;
          const lines = [
            ...(taught ? [`${taught} ${taught === 1 ? 'Stunde' : 'Stunden'} Unterricht`] : []),
            ...evs.filter((e) => !parseLesson(e.title)).map((e) => (e.allDay ? e.title : `${hhmm(e.start)} ${e.title}`)),
            ...tasksForDay(data, d).filter((t) => !t.done && !evs.some((e) => e.id === t.calendarEventId)).map((t) => t.title),
            ...dueOn(data, d).map((p) => `Training: ${p.title}`),
          ];
          return <div className="plan-day" key={d}><b>{brief(d)}</b><span className={lines.length ? '' : 'hint'}>{lines.join(', ') || 'frei'}</span></div>;
        })}
        <h3>Irgendwann-Aufgaben einplanen</h3>
        <Sort tasks={somedayTasks(data)} none="Keine Aufgaben ohne Tag." days={days} />
      </>}
      <div className="actions">
        {step > 1 && <button className="btn" onClick={() => setStep(step - 1)}>Zurück</button>}
        <button className="btn primary big" onClick={() => (step < 4 ? setStep(step + 1) : onClose())}>{step < 4 ? 'Weiter' : 'Fertig'}</button>
      </div>
    </Dialog>
  );
}

/** Bereich auf der Übersicht mit beiden Rückblicken. */
export function ReviewArea({ startOpen, onDiary, onMonth }: { startOpen?: boolean; onDiary: () => void; onMonth: () => void }) {
  const { today } = useServices();
  const { data } = useStore();
  const [show, setShow] = useState<'day' | 'week' | null>(null);
  const iso = toISODate(today());
  const closed = data.journal[iso]?.closed;
  return (
    <>
    <Fold kind="review" icon="book" title="Rückblick" sub={closed ? 'Heute abgeschlossen ✓' : 'Tag, Woche, Monat'} startOpen={startOpen}>
      <div className="actions">
        <button className="btn small" onClick={() => setShow('day')}>{closed ? 'Tag noch einmal ansehen' : 'Tag abschließen'}</button>
        <button className="btn small" onClick={() => setShow('week')}>Woche abschließen</button>
        <button className="btn small" onClick={onDiary}>Tagebuch</button>
        <button className="btn small" onClick={onMonth}>Monatsübersicht</button>
      </div>
    </Fold>
      {show === 'day' && <DayReview date={iso} onClose={() => setShow(null)} />}
      {show === 'week' && <WeekReview onClose={() => setShow(null)} />}
    </>
  );
}

export function DiaryView() {
  const { data } = useStore();
  const [date, setDate] = useState<string | null>(null);
  const list = diary(data);
  return (
    <>
      {list.length === 0 && <div className="empty">Noch keine Einträge. Schreib beim Tagesrückblick auf, was passiert ist.</div>}
      {list.map((j) => (
        <article className="card" key={j.id}>
          <h2>{long(j.date)}<button className="btn small" aria-label={`Bearbeiten: ${long(j.date)}`} onClick={() => setDate(j.date)}>Bearbeiten</button></h2>
          <p className="entry">{j.text}</p>
        </article>
      ))}
      {date && <DayReview date={date} onClose={() => setDate(null)} />}
    </>
  );
}
