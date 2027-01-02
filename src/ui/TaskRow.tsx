import { useState } from 'react';
import type { Task } from '../domain/types';
import { addDays, toISODate } from '../domain/dates';
import { useServices, useStore } from './useStore';
import { patchTask, toggleTask } from './actions';
import { colorHex } from '../domain/colors';
import { repeatLabel } from '../domain/repeat';
import { Expand } from './Expand';
import { Icon } from './Icon';

/** Eine Aufgabe mit Haken und Uhrzeit. Tippen auf den Titel zeigt Bearbeiten, „Auf morgen“ und den Kalender-Knopf. */
export function TaskRow({ task, onOpen }: { task: Task; onOpen?: (t: Task) => void }) {
  const { calendar, today } = useServices();
  const { update, readOnly } = useStore();
  const tomorrow = addDays(toISODate(today()), 1);
  const [busy, setBusy] = useState(false);

  async function addToCalendar() {
    setBusy(true);
    try {
      const eventId = await calendar.createTaskEvent(task);
      update(patchTask(task.id, { calendarEventId: eventId }));
    } catch {
      alert('Eintragen in Google Kalender hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  const info = task.time || task.repeat || task.calendarEventId;
  return (
    <Expand
      before={
        <button className="check" aria-label={`Erledigt: ${task.title}`} aria-pressed={task.done} disabled={readOnly} onClick={() => update(toggleTask(task.id))}>
          <span className={`box${task.done ? ' done' : ''}`}>{task.done && <Icon name="check" size={16} />}</span>
        </button>
      }
      head={<span className={task.done ? 'done-text' : ''}>{task.title}</span>}
      side={info && (
        <span className="side">
          {task.time && <span>{task.time}</span>}
          {task.calendarEventId && <span className="cal" title="im Kalender">{task.colorId && <span className="dot" style={{ background: colorHex(task.colorId) }} />}<Icon name="cal" size={18} /><span className="sr-only">im Kalender</span></span>}
          {task.repeat && <span>{repeatLabel(task.repeat)}</span>}
        </span>
      )}
    >
      {onOpen && <button className="btn small" aria-label={`Bearbeiten: ${task.title}`} disabled={readOnly} onClick={() => onOpen(task)}>Bearbeiten</button>}
      {!task.done && !task.calendarEventId && task.date !== tomorrow && <button className="btn small" aria-label={`Auf morgen: ${task.title}`} disabled={readOnly} onClick={() => update(patchTask(task.id, { date: tomorrow }))}>Auf morgen</button>}
      {!task.done && !task.calendarEventId && task.time && <button className="btn small" aria-busy={busy} disabled={busy || readOnly} onClick={addToCalendar}>In Kalender eintragen</button>}
    </Expand>
  );
}
