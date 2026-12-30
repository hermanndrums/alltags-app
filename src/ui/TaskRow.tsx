import { useState } from 'react';
import type { Task } from '../domain/types';
import { useServices, useStore } from './useStore';
import { patchTask, toggleTask } from './actions';
import { colorHex } from '../domain/colors';
import { repeatLabel } from '../domain/repeat';
import { Icon } from './Icon';

/** Eine Aufgabe mit Haken, Uhrzeit und Kalender-Knopf. Tippen auf den Titel öffnet den Editor. */
export function TaskRow({ task, onOpen }: { task: Task; onOpen?: (t: Task) => void }) {
  const { calendar } = useServices();
  const { update, readOnly } = useStore();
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

  return (
    <div className="row">
      <button className="check" aria-label={`Erledigt: ${task.title}`} aria-pressed={task.done} disabled={readOnly} onClick={() => update(toggleTask(task.id))}>
        <span className={`box${task.done ? ' done' : ''}`}>{task.done && <Icon name="check" size={14} />}</span>
      </button>
      <div className="grow">
        <button className={`linklike${task.done ? ' done-text' : ''}`} onClick={() => onOpen?.(task)} disabled={!onOpen || readOnly}>{task.title}</button>
        {task.repeat && <span className="hint rep"><Icon name="repeat" size={16} />{repeatLabel(task.repeat)}</span>}
        {task.time && (
          <span className="meta">
            {task.time} Uhr
            {task.calendarEventId ? <span className="cal">{task.colorId && <span className="dot" style={{ background: colorHex(task.colorId) }} />}✓ im Kalender</span> : (
              !task.done && <button className="btn small event" aria-busy={busy} disabled={busy || readOnly} onClick={addToCalendar}>In Kalender eintragen</button>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
