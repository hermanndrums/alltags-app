import { useRef, useState } from 'react';
import { useServices, useStore } from './useStore';
import { DEFAULT_DURATION_MIN, newId, type ID, type Repeat, type Task } from '../domain/types';
import { toISODate } from '../domain/dates';
import { skipTask } from '../domain/repeat';
import { RepeatField, type Rhythm } from './RepeatField';
import { ColorPicker } from './ColorPicker';
import { Dialog } from './Dialog';
import { patchTask, putTask } from './actions';

type Phase = 'edit' | 'askMove' | 'askDelete' | 'gone' | 'busy';

export default function TaskEditor({ taskId, initial, asEvent, onClose, onSaved }: { taskId?: ID; /** Neuer Termin: nur zusammen mit dem Kalender speichern. */ asEvent?: boolean; initial?: Partial<Task>; onClose(): void; onSaved?: (t: Task) => void }) {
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
  const [colorId, setColorId] = useState(start.colorId);
  const [rhythm, setRhythm] = useState<Rhythm | undefined>(start.repeat);
  const [skipping, setSkipping] = useState(false);
  const [phase, setPhase] = useState<Phase>('edit');
  const [error, setError] = useState('');
  const timeRef = useRef<HTMLInputElement>(null);

  /** Ein neuer Tag oder Abstand legt den Takt neu fest, sonst bleibt er. */
  const repeat = (): Repeat | undefined => {
    if (!rhythm || someday || !date) return undefined;
    const old = start.repeat;
    const same = old && existing && date === existing.date && old.every === rhythm.every && old.unit === rhythm.unit;
    return same ? old : { every: rhythm.every, unit: rhythm.unit, from: date, slot: date };
  };
  const draft = (): Task => ({
    ...start,
    title: title.trim(),
    date: someday ? null : date,
    time: !someday && time ? time : undefined,
    durationMin: Math.max(5, Number(duration) || DEFAULT_DURATION_MIN),
    note: note.trim() || undefined,
    colorId,
    repeat: repeat(),
  });
  const linked = !!existing?.calendarEventId;
  const timeChanged = (t: Task) => t.date !== existing?.date || t.time !== existing?.time || t.durationMin !== existing?.durationMin;

  const fail = () => { setError('Google Kalender hat gerade nicht geantwortet. Bitte später noch einmal versuchen.'); setPhase('edit'); };

  /** Speichert die Aufgabe immer zuerst auf dem Gerät; erst danach wird der Kalendertermin angepasst. */
  async function syncCalendar(t: Task) {
    const eventId = existing!.calendarEventId!;
    const before = existing!.colorId;
    update(putTask(t));
    setPhase('busy');
    try {
      if (!t.time) {
        await calendar.deleteTaskEvent(eventId);
        update(patchTask(t.id, { calendarEventId: undefined }));
        return onClose();
      }
      const r = await (colorId !== before ? calendar.moveTaskEvent(eventId, t, { color: true }) : calendar.moveTaskEvent(eventId, t));
      if (r === 'gone') {
        update(patchTask(t.id, { calendarEventId: undefined }));
        return setPhase('gone');
      }
      onClose();
    } catch {
      // Google hat die neue Farbe nicht: alte merken, damit der nächste Versuch sie wieder mitschickt.
      update(patchTask(t.id, { colorId: before }));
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

  async function remove(alsoCalendar: boolean, skip = skipping) {
    if (alsoCalendar) {
      setPhase('busy');
      try { await calendar.deleteTaskEvent(existing!.calendarEventId!); } catch { return fail(); }
    }
    update(skip ? skipTask(start.id) : patchTask(start.id, { deleted: true, calendarEventId: undefined }));
    onClose();
  }

  return (
    <Dialog onClose={onClose} aria-labelledby="te-title">
        <div className="sheet-head">
          <h2 id="te-title">{existing ? 'Aufgabe bearbeiten' : asEvent ? 'Neuer Termin' : 'Neue Aufgabe'}</h2>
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
            {!asEvent && <label className="row plain"><input type="checkbox" checked={someday} onChange={(e) => setSomeday(e.target.checked)} /> Irgendwann</label>}
            {!someday && (
              <div className="fields">
                <label className="field">Tag<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <label className="field">Uhrzeit<input ref={timeRef} type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
                <label className="field">Dauer (min)<input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
              </div>
            )}
            {!someday && !asEvent && <RepeatField value={rhythm} onChange={setRhythm} base={repeat()} today={toISODate(today())} />}
            {!someday && <ColorPicker value={colorId} onChange={setColorId} />}
            <label className="field">Notiz<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}

            {phase === 'askMove' && (
              <div className="confirm">
                <span>{draft().time ? 'Termin im Kalender auch verschieben?' : 'Termin im Kalender auch löschen?'}</span>
                <div className="actions">
                  <button className="btn primary" onClick={() => syncCalendar(draft())}>Ja</button>
                  <button className="btn" onClick={() => { update(putTask({ ...draft(), colorId: existing?.colorId })); onClose(); }}>Nein</button>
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
                {!asEvent && <button className="btn primary" disabled={phase === 'busy'} onClick={() => save()}>Speichern</button>}
                {!linked && !someday && (
                  <button className={`btn ${asEvent ? 'primary' : 'event'}`} disabled={phase === 'busy'} onClick={() => save(true)}>Speichern + in Kalender</button>
                )}
                {existing?.repeat && !existing.done && (
                  <button className="btn" disabled={phase === 'busy'} onClick={() => { if (linked) { setSkipping(true); setPhase('askDelete'); } else remove(false, true); }}>Dieses Mal auslassen</button>
                )}
                {existing && (
                  <button className="btn danger" disabled={phase === 'busy'} onClick={() => { if (linked) { setSkipping(false); setPhase('askDelete'); } else remove(false, false); }}>{existing.repeat ? 'Ganz löschen' : 'Löschen'}</button>
                )}
              </div>
            )}
          </>
        )}
    </Dialog>
  );
}
