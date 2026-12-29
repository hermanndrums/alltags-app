import { useRef, useState } from 'react';
import { useServices, useStore } from './useStore';
import { DEFAULT_DURATION_MIN, newId, type ID, type Task } from '../domain/types';
import { toISODate } from '../domain/dates';
import { patchTask, putTask } from './actions';

type Phase = 'edit' | 'askMove' | 'askDelete' | 'gone' | 'busy';

export default function TaskEditor({ taskId, initial, onClose, onSaved }: { taskId?: ID; initial?: Partial<Task>; onClose(): void; onSaved?: (t: Task) => void }) {
  const { calendar, today } = useServices();
  const { data, update } = useStore();
  // Feste ID auch für neue Aufgaben: ein zweiter Versuch nach einem Fehler legt keine Kopie an.
  const [ownId] = useState(() => taskId ?? newId());
  const stored = data.tasks[ownId];
  const existing = stored && !stored.deleted ? stored : undefined;
  const start: Task = existing ?? {
    id: ownId, updatedAt: 0, title: '', date: toISODate(today()), durationMin: DEFAULT_DURATION_MIN, done: false, ...initial,
  };
  const [title, setTitle] = useState(start.title);
  const [someday, setSomeday] = useState(start.date === null);
  const [date, setDate] = useState(start.date ?? toISODate(today()));
  const [time, setTime] = useState(start.time ?? '');
  const [duration, setDuration] = useState(String(start.durationMin));
  const [note, setNote] = useState(start.note ?? '');
  const [phase, setPhase] = useState<Phase>('edit');
  const [error, setError] = useState('');
  const timeRef = useRef<HTMLInputElement>(null);

  const draft = (): Task => ({
    ...start,
    title: title.trim(),
    date: someday ? null : date,
    time: !someday && time ? time : undefined,
    durationMin: Math.max(5, Number(duration) || DEFAULT_DURATION_MIN),
    note: note.trim() || undefined,
  });
  const linked = !!existing?.calendarEventId;
  const timeChanged = (t: Task) => t.date !== existing?.date || t.time !== existing?.time || t.durationMin !== existing?.durationMin;

  const fail = () => { setError('Google Kalender hat gerade nicht geantwortet. Bitte später noch einmal versuchen.'); setPhase('edit'); };

  /** Speichert die Aufgabe immer zuerst auf dem Gerät; erst danach wird der Kalendertermin angepasst. */
  async function syncCalendar(t: Task) {
    const eventId = existing!.calendarEventId!;
    update(putTask(t));
    setPhase('busy');
    try {
      if (!t.time) {
        await calendar.deleteTaskEvent(eventId);
        update(patchTask(t.id, { calendarEventId: undefined }));
        return onClose();
      }
      const r = await calendar.moveTaskEvent(eventId, t);
      if (r === 'gone') {
        update(patchTask(t.id, { calendarEventId: undefined }));
        return setPhase('gone');
      }
      onClose();
    } catch {
      setError('Die Aufgabe ist gespeichert, aber der Kalendertermin ließ sich gerade nicht anpassen. Später noch einmal auf „Speichern“ tippen.');
      setPhase('edit');
    }
  }

  async function save(withCalendar = false) {
    const t = draft();
    setError('');
    if (!t.title) return setError('Bitte einen Titel eingeben.');
    if (!someday) {
      if (!date) return setError('Bitte einen vollständigen Tag eingeben oder „Irgendwann“ anhaken.');
      // „14:--“ liefert der Browser als leeren Wert; ohne diese Prüfung ginge die Uhrzeit still verloren.
      const incomplete = !!timeRef.current?.validity.badInput;
      if (incomplete || (withCalendar && !t.time)) {
        setError(incomplete ? 'Die Uhrzeit ist unvollständig. Bitte auch die Minuten eingeben, z. B. 14:00.' : 'Für den Kalender bitte eine Uhrzeit eingeben, z. B. 14:00.');
        return timeRef.current?.focus();
      }
    }
    if (linked) {
      if (timeChanged(t)) return setPhase('askMove');
      return syncCalendar(t);
    }
    update(putTask(t));
    onSaved?.(t);
    if (withCalendar && t.time) {
      setPhase('busy');
      try {
        const eventId = await calendar.createTaskEvent(t);
        update(patchTask(t.id, { calendarEventId: eventId }));
      } catch { return fail(); }
    }
    onClose();
  }

  async function remove(alsoCalendar: boolean) {
    if (alsoCalendar) {
      setPhase('busy');
      try { await calendar.deleteTaskEvent(existing!.calendarEventId!); } catch { return fail(); }
    }
    update(patchTask(start.id, { deleted: true, calendarEventId: undefined }));
    onClose();
  }

  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="te-title">
        <div className="sheet-head">
          <h2 id="te-title">{existing ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}</h2>
          <button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
        </div>

        {phase === 'gone' ? (
          <div className="confirm">
            <span>Termin war im Kalender schon gelöscht.</span>
            <span className="hint">Die Aufgabe ist gespeichert, aber nicht mehr mit dem Kalender verknüpft.</span>
            <div className="actions"><button className="btn primary" onClick={onClose}>OK</button></div>
          </div>
        ) : (
          <>
            <label className="field">Titel
              <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!existing} />
            </label>
            <label className="row plain"><input type="checkbox" checked={someday} onChange={(e) => setSomeday(e.target.checked)} /> Irgendwann</label>
            {!someday && (
              <div className="fields">
                <label className="field">Tag<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <label className="field">Uhrzeit<input ref={timeRef} type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
                <label className="field">Dauer (min)<input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
              </div>
            )}
            <label className="field">Notiz<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}

            {phase === 'askMove' && (
              <div className="confirm">
                <span>{draft().time ? 'Termin im Kalender auch verschieben?' : 'Termin im Kalender auch löschen?'}</span>
                <div className="actions">
                  <button className="btn primary" onClick={() => syncCalendar(draft())}>Ja</button>
                  <button className="btn" onClick={() => { update(putTask(draft())); onClose(); }}>Nein</button>
                </div>
              </div>
            )}
            {phase === 'askDelete' && (
              <div className="confirm">
                <span>Termin im Kalender auch löschen?</span>
                <div className="actions">
                  <button className="btn primary" onClick={() => remove(true)}>Ja</button>
                  <button className="btn" onClick={() => remove(false)}>Nein</button>
                </div>
              </div>
            )}
            {(phase === 'edit' || phase === 'busy') && (
              <div className="actions">
                <button className="btn primary" disabled={phase === 'busy'} onClick={() => save()}>Speichern</button>
                {!linked && !someday && (
                  <button className="btn event" disabled={phase === 'busy'} onClick={() => save(true)}>Speichern + in Kalender</button>
                )}
                {existing && (
                  <button className="btn danger" disabled={phase === 'busy'} onClick={() => (linked ? setPhase('askDelete') : remove(false))}>Löschen</button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
