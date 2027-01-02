import { useId, useRef, useState } from 'react';
import { useServices, useStore } from './useStore';
import { DEFAULT_DURATION_MIN, newId, type Task } from '../domain/types';
import { addDays, parseISODate, toISODate } from '../domain/dates';
import { parseQuick } from '../domain/quick';
import { repeatLabel } from '../domain/repeat';
import { patchTask, putNote, putTask } from './actions';
import TaskEditor from './TaskEditor';
import { ColorPicker } from './ColorPicker';
import { Icon } from './Icon';

/** undefined = dem Text folgen, null = „Irgendwann“ */
type Pick = string | null | undefined;

/** Eine Zeile zum Aufschreiben; Tag und Uhrzeit kommen aus dem Text oder von den Knöpfen. „compact“ zeigt die Knöpfe erst beim Schreiben. */
export default function QuickEntry({ defaultDate, autoFocus, compact, onDone }: { defaultDate: string; autoFocus?: boolean; compact?: boolean; onDone?: () => void }) {
  const { calendar, today } = useServices();
  const { update, readOnly } = useStore();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const saved = useRef(false);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(!compact);
  const [pick, setPick] = useState<Pick>(undefined);
  const [otherDay, setOtherDay] = useState(false);
  const [note, setNote] = useState(false);
  const [cal, setCal] = useState(false);
  const [colorId, setColorId] = useState<string>();
  const [once, setOnce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState<Partial<Task> | null>(null);

  const todayIso = toISODate(today());
  const tomorrow = addDays(todayIso, 1);
  const auto = parseQuick(text, todayIso);
  const parts = once ? parseQuick(text, todayIso, false) : auto;
  const date = pick !== undefined ? pick : parts.date !== undefined ? parts.date : defaultDate;
  const time = date === null ? undefined : parts.time;
  // Bei „Irgendwann“ per Knopf bliebe sonst ein genannter Tag unbemerkt auf der Strecke.
  const title = pick === null ? text.trim() : parts.title;
  const repeat = parts.repeat && date ? { ...parts.repeat, from: date, slot: date } : undefined;
  const other = !note && date !== null && (otherDay || (date !== todayIso && date !== tomorrow));
  const day = (iso: string) => (iso ? parseISODate(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }) : '');
  const withTime = (label: string) => (time ? `${label}, ${time}` : label);

  function choose(next: Pick, o: { other?: boolean; note?: boolean } = {}) {
    setPick(next);
    setOtherDay(!!o.other);
    setNote(!!o.note);
    setError('');
  }
  function reset() {
    setText('');
    choose(undefined);
    setCal(false);
    setOnce(false);
    setColorId(undefined);
    if (compact) setOpen(false);
  }
  const refuse = (msg: string) => { setError(msg); input.current?.focus(); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || readOnly) return;
    setError('');
    setMessage('');
    if (note) {
      if (!text.trim()) return refuse('Bitte zuerst etwas aufschreiben.');
      update(putNote(text.trim()));
      setMessage('Im Eingang notiert.');
      reset();
      return onDone?.();
    }
    if (!title) return refuse(text.trim() ? 'Bitte noch dazuschreiben, worum es geht.' : 'Bitte zuerst etwas aufschreiben.');
    if (date === '') return setError('Bitte einen Tag auswählen.');
    const withCal = cal && date !== null;
    if (withCal && !time) return refuse('Für den Kalender fehlt die Uhrzeit. Schreib sie einfach dazu, z. B. „14 Uhr“.');
    const t: Task = { id: newId(), updatedAt: 0, title, date, time, durationMin: parts.durationMin ?? DEFAULT_DURATION_MIN, done: false, ...(withCal && colorId && { colorId }), ...(repeat && { repeat }) };
    update(putTask(t));
    reset();
    if (withCal) {
      setBusy(true);
      try {
        const calendarEventId = await calendar.createTaskEvent(t);
        update(patchTask(t.id, { calendarEventId }));
      } catch {
        return setError(`„${title}“ ist gespeichert, aber Google Kalender hat nicht geantwortet. Über die Aufgabe kannst du es später noch einmal eintragen.`);
      } finally { setBusy(false); }
    }
    setMessage(`Eingetragen: ${title}, ${date === null ? 'irgendwann' : day(date)}${time ? `, ${time} Uhr` : ''}${repeat ? `, ${repeatLabel(repeat)}` : ''}${withCal ? ', auch im Kalender' : ''}`);
    onDone?.();
  }

  const chip = (label: string, on: boolean, onClick: () => void, icon = false, disabled = false) => (
    <button type="button" className={`qchip${on ? ' on' : ''}`} aria-pressed={on} disabled={readOnly || disabled} onClick={onClick}>
      {icon && <Icon name={on ? 'check' : 'cal'} size={18} />}{label}
    </button>
  );
  const isToday = !note && !other && date === todayIso;
  const isTomorrow = !note && !other && date === tomorrow;

  return (
    <div className="quick">
      <form onSubmit={save} aria-busy={busy}>
        <label htmlFor={id} className={compact ? 'sr-only' : 'quick-label'}>Was möchtest du festhalten?</label>
        <div className="quick-line">
          <input id={id} ref={input} value={text} autoFocus={autoFocus} disabled={readOnly} autoComplete="off" enterKeyHint="done"
            placeholder={compact ? 'Was möchtest du festhalten? Zum Beispiel: Saiten kaufen morgen 9 Uhr' : 'z. B. Saiten kaufen morgen 9 Uhr'}
            onFocus={() => setOpen(true)} onChange={(e) => { setOpen(true); setText(e.target.value); setError(''); setMessage(''); }} />
          <button type="submit" className="btn primary" disabled={readOnly || busy}>Eintragen</button>
        </div>
        {open && <div className="qchips" role="group" aria-label="Wann und wohin">
          {chip(isToday ? withTime('Heute') : 'Heute', isToday, () => choose(todayIso))}
          {chip(isTomorrow ? withTime('Morgen') : 'Morgen', isTomorrow, () => choose(tomorrow))}
          {chip(other && date ? withTime(day(date)) : 'Anderer Tag', other, () => choose(date || defaultDate, { other: true }))}
          {chip('Irgendwann', !note && date === null, () => choose(null))}
          {chip('Nur Notiz', note, () => choose(undefined, { note: true }))}
          {chip('In Google Kalender', cal && !note && date !== null, () => { setCal(!cal); setError(''); }, true, note || date === null)}
          {!note && <button type="button" className="qmore" disabled={readOnly} onClick={() => { saved.current = false; setDetails({ title, date, time, durationMin: parts.durationMin ?? DEFAULT_DURATION_MIN, colorId: cal ? colorId : undefined, repeat }); }}>Mehr Angaben</button>}
          {auto.repeat && !note && date !== null && <button type="button" className={`qchip${once ? '' : ' on'}`} aria-pressed={!once} aria-label={`Wiederholt sich: ${repeatLabel(auto.repeat)}`} disabled={readOnly} onClick={() => setOnce(!once)}><Icon name="repeat" size={18} />{repeatLabel(auto.repeat)}</button>}
        </div>}
        {open && other && <label className="field quick-day">Tag auswählen<input type="date" value={date ?? ''} onChange={(e) => choose(e.target.value, { other: true })} /></label>}
        {cal && !note && date !== null && <ColorPicker value={colorId} onChange={setColorId} />}
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="quick-status" role="status">{message}</p>
      {details && (
        <TaskEditor initial={details} onSaved={() => { saved.current = true; reset(); }}
          onClose={() => { setDetails(null); if (saved.current) onDone?.(); }} />
      )}
    </div>
  );
}
