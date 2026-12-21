import { useMemo, useState } from 'react';
import { useEvents, useServices, useStore } from './useStore';
import { addDays, hhmm, mondayOf, parseISODate, toISODate, weekDates } from '../domain/dates';
import { tasksForDay, somedayTasks } from '../domain/tasks';
import { parseLesson, type CalEvent } from '../domain/schedule';
import type { Task } from '../domain/types';
import { patchTask, toggleTask } from './actions';
import TaskEditor from './TaskEditor';
import { Icon } from './Icon';

const SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const fmt = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });

function eventsOn(events: CalEvent[], iso: string): CalEvent[] {
  const start = parseISODate(iso).getTime();
  const end = parseISODate(addDays(iso, 1)).getTime();
  return events.filter((e) => (e.allDay ? e.start.getTime() < end && e.end.getTime() > start : toISODate(e.start) === iso));
}

function lessonSummary(evs: CalEvent[]): string | null {
  const held = evs.filter((e) => { const l = parseLesson(e.title); return l && !l.cancelledBy; });
  if (!held.length) return null;
  const first = Math.min(...held.map((e) => e.start.getTime()));
  const last = Math.max(...held.map((e) => e.end.getTime()));
  return `Unterricht · ${held.length} ${held.length === 1 ? 'Stunde' : 'Stunden'} · ${hhmm(new Date(first))}–${hhmm(new Date(last))}`;
}

export default function WeekView() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const todayIso = toISODate(today());
  const [offset, setOffset] = useState(0);
  const monday = useMemo(() => { const m = mondayOf(today()); m.setDate(m.getDate() + offset * 7); return m; }, [offset, todayIso]);
  const days = weekDates(monday);
  const from = useMemo(() => parseISODate(days[0]), [days[0]]);
  const to = useMemo(() => parseISODate(addDays(days[6], 1)), [days[6]]);
  const { events } = useEvents(from, to);
  const [editId, setEditId] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);

  const move = (taskId: string, date: string | null) => { update(patchTask(taskId, { date })); setMenuFor(null); };
  const dropProps = (target: string | null) => ({
    onDragOver: (e: React.DragEvent) => { if (!readOnly) { e.preventDefault(); setDropOn(target ?? 'someday'); } },
    onDragLeave: () => setDropOn(null),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDropOn(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, target); },
  });

  const taskItem = (t: Task) => (
    <div key={t.id}>
      <div className="wtask" draggable={!readOnly} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}>
        <button className="check small" aria-label={`Erledigt: ${t.title}`} aria-pressed={t.done} disabled={readOnly} onClick={() => update(toggleTask(t.id))}>
          <span className={`box sm${t.done ? ' done' : ''}`}>{t.done && <Icon name="check" size={12} />}</span>
        </button>
        <button className={`linklike t${t.done ? ' done-text' : ''}`} disabled={readOnly} onClick={() => setEditId(t.id)}>{t.time ? `${t.time} ` : ''}{t.title}</button>
        <button className="iconbtn tiny" aria-label={`Verschieben: ${t.title}`} aria-expanded={menuFor === t.id} disabled={readOnly} onClick={() => setMenuFor(menuFor === t.id ? null : t.id)}><Icon name="more" size={16} /></button>
      </div>
      {menuFor === t.id && (
        <div className="menu" role="group" aria-label="Verschieben auf">
          {days.map((d, i) => (
            <button key={d} className="btn small" aria-label={`${SHORT[i]} ${fmt(d)}`} disabled={d === t.date} onClick={() => move(t.id, d)}>{SHORT[i]}</button>
          ))}
          <button className="btn small" disabled={t.date === null} onClick={() => move(t.id, null)}>Irgendwann</button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="week-nav">
        <button className="iconbtn" aria-label="Vorige Woche" onClick={() => setOffset(offset - 1)}>‹</button>
        <span>{fmt(days[0])} – {fmt(days[6])}</span>
        <button className="iconbtn" aria-label="Nächste Woche" onClick={() => setOffset(offset + 1)}>›</button>
      </div>
      <div className="week-wrap">
        <div className="week">
          {days.map((d, i) => {
            const evs = eventsOn(events, d);
            const lessons = lessonSummary(evs);
            const others = evs.filter((e) => !parseLesson(e.title));
            const tasks = tasksForDay(data, d);
            const name = parseISODate(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <section key={d} aria-label={name} className={`day${d === todayIso ? ' today' : ''}${dropOn === d ? ' drop' : ''}`} {...dropProps(d)}>
                <div className="day-head"><span className="wd">{SHORT[i]}</span><span className="dn">{parseISODate(d).getDate()}</span></div>
                <div className="day-body">
                  {lessons && <span className="pill lesson">{lessons}</span>}
                  {others.map((e) => <span key={e.id + d} className="pill">{e.allDay ? e.title : `${hhmm(e.start)} ${e.title}`}</span>)}
                  {tasks.map(taskItem)}
                  {!lessons && !others.length && !tasks.length && <span className="hint">Nichts geplant</span>}
                </div>
              </section>
            );
          })}
        </div>
        <section aria-label="Irgendwann" className={`card someday${dropOn === 'someday' ? ' drop' : ''}`} {...dropProps(null)}>
          <h2>Irgendwann</h2>
          <p className="hint">Aufgaben ohne festen Tag. Auf einen Tag ziehen oder über ⋯ verschieben.</p>
          {somedayTasks(data).map(taskItem)}
        </section>
      </div>
      {editId && <TaskEditor taskId={editId} onClose={() => setEditId(null)} />}
    </>
  );
}
