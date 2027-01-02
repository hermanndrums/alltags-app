import { useEffect, useState } from 'react';
import { parseISODate, toISODate } from '../domain/dates';
import { STATUSES, finishPractice, livePieces, minutesLabel, practiceLog, practiceWeek } from '../domain/practice';
import { newId, type ID, type Piece, type PieceStatus } from '../domain/types';
import { Area } from './Area';
import { Dialog } from './Dialog';
import { Expand } from './Expand';
import { Icon } from './Icon';
import { useServices, useStore } from './useStore';

/** Laufende Übezeit; liegt auf dem Gerät und übersteht Neuladen. */
export interface PracticeDraft { date: string; before: number; since: number | null; pieceId?: ID; note: string }
const KEY = 'alltag.practice';
export function loadPractice(): PracticeDraft | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}
export function savePractice(d: PracticeDraft | null) {
  if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
}
const elapsed = (d: PracticeDraft) => d.before + (d.since === null ? 0 : Date.now() - d.since);
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (ms: number) => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); return `${h ? `${h}:` : ''}${h ? pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${pad(s % 60)}`; };

export default function PracticeView({ draft, setDraft }: { draft: PracticeDraft | null; setDraft: (d: PracticeDraft | null) => void }) {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const iso = toISODate(today());
  const [form, setForm] = useState<{ date: string; minutes: string; note: string; pieceId: string; timed: boolean } | null>(null);
  const [error, setError] = useState('');
  const [piece, setPiece] = useState<Piece | 'new' | null>(null);
  const [, tick] = useState(0);
  const running = draft !== null && draft.since !== null;
  useEffect(() => {
    if (!running) return;
    const h = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(h);
  }, [running]);

  const pieces = livePieces(data);
  const week = practiceWeek(data, iso);
  const log = practiceLog(data).slice(0, 8);
  const titleOf = (id?: ID) => (id ? data.pieces[id]?.title : undefined);
  const start = (pieceId?: ID) => { setForm(null); setDraft({ date: iso, before: 0, since: Date.now(), pieceId, note: '' }); window.scrollTo(0, 0); };
  const pause = (d: PracticeDraft): PracticeDraft => ({ ...d, before: elapsed(d), since: null });
  function stop() {
    const d = pause(draft!);
    setDraft(d);
    setError('');
    setForm({ date: d.date, minutes: String(Math.max(1, Math.round(d.before / 60_000))), note: d.note, pieceId: d.pieceId ?? '', timed: true });
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    const minutes = Math.round(Number(form!.minutes));
    if (!form!.date || !(minutes >= 1 && minutes <= 1440)) return setError('Bitte Tag und Minuten eingeben.');
    update(finishPractice({ date: form!.date, minutes, note: form!.note.trim(), pieceId: form!.pieceId || undefined }));
    if (form!.timed) setDraft(null);
    setForm(null);
  }

  return (
    <>
      <Area kind="practice hero" icon="timer" title="Übe-Timer">
        <p className="total"><b>{minutesLabel(week.minutes)}</b> <span>diese Woche, an {week.days} {week.days === 1 ? 'Tag' : 'Tagen'}</span></p>
        {form ? (
          <form className="pform" onSubmit={save}>
            <div className="fields">
              <label className="field">Tag<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
              <label className="field">Minuten<input type="number" min={1} max={1440} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /></label>
            </div>
            <label className="field">Stück<select value={form.pieceId} onChange={(e) => setForm({ ...form, pieceId: e.target.value })}><option value="">Kein bestimmtes</option>{pieces.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
            <label className="field">Woran hast du gearbeitet?<textarea value={form.note} onChange={(e) => { setForm({ ...form, note: e.target.value }); if (form.timed && draft) setDraft({ ...draft, note: e.target.value }); }} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {readOnly && <p className="hint">Speichern geht erst wieder mit Verbindung.</p>}
            <div className="actions">
              <button className="btn practice" disabled={readOnly}>Speichern</button>
              <button type="button" className="btn" onClick={() => setForm(null)}>Zurück</button>
              {form.timed && <button type="button" className="btn danger" onClick={() => { setDraft(null); setForm(null); }}>Verwerfen</button>}
            </div>
          </form>
        ) : draft ? (
          <div className="clock practice">
            <b>{titleOf(draft.pieceId) ?? 'Üben'}{running ? '' : ' (Pause)'}</b>
            <span role="timer" className="time">{clock(elapsed(draft))}</span>
            <div className="actions">
              <button className="btn" onClick={() => setDraft(running ? pause(draft) : { ...draft, since: Date.now() })}>{running ? 'Pause' : 'Weiter'}</button>
              <button className="btn practice" onClick={stop}>Fertig</button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button className="btn practice big" onClick={() => start()}><Icon name="play" />Jetzt üben</button>
            <button className="btn" disabled={readOnly} onClick={() => { setError(''); setForm({ date: iso, minutes: '30', note: '', pieceId: '', timed: false }); }}>Zeit nachtragen</button>
          </div>
        )}
      </Area>

      <Area kind="practice" icon="music" title="Repertoire" action="Stück hinzufügen" disabled={readOnly} onAction={() => setPiece('new')}>
        {pieces.length === 0 && <p className="hint">Noch keine Stücke. Mit dem Plus legst du dein erstes an.</p>}
        {STATUSES.map((s) => {
          const list = pieces.filter((p) => p.status === s.id);
          return list.length > 0 && (
            <div key={s.id} className="group">
              <h3>{s.label} <span className="count">{list.length}</span></h3>
              {list.map((p) => (
                <Expand key={p.id} arrow head={<><span>{p.title}</span> {p.composer && <span className="hint">{p.composer}</span>}</>}>
                    {p.note && <p className="hint wide">{p.note}</p>}
                    {!draft && <button className="btn small" aria-label={`Üben: ${p.title}`} onClick={() => start(p.id)}>Üben</button>}
                    <select className="input" aria-label={`Stand: ${p.title}`} value={p.status} disabled={readOnly} onChange={(e) => update((d, now) => ({ ...d, pieces: { ...d.pieces, [p.id]: { ...p, status: e.target.value as PieceStatus, updatedAt: now } } }))}>{STATUSES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
                    <button className="btn small" aria-label={`Bearbeiten: ${p.title}`} disabled={readOnly} onClick={() => setPiece(p)}>Bearbeiten</button>
                </Expand>
              ))}
            </div>
          );
        })}
      </Area>

      {log.length > 0 && (
        <Area kind="practice" icon="check" title="Zuletzt geübt">
          {log.map((p) => (
            <div className="row" key={p.id}>
              <div className="grow"><span>{minutesLabel(p.minutes)}{titleOf(p.pieceId) ? ` · ${titleOf(p.pieceId)}` : ''}</span><span className="hint">{parseISODate(p.date).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })}{p.note ? ` · ${p.note}` : ''}</span></div>
              <button className="iconbtn tiny" aria-label={`Übezeit vom ${p.date} entfernen`} disabled={readOnly} onClick={() => update((d, now) => ({ ...d, practice: { ...d.practice, [p.id]: { ...p, deleted: true, updatedAt: now } } }))}>×</button>
            </div>
          ))}
        </Area>
      )}
      {piece && <PieceEditor piece={piece === 'new' ? undefined : piece} onClose={() => setPiece(null)} />}
    </>
  );
}

function PieceEditor({ piece, onClose }: { piece?: Piece; onClose: () => void }) {
  const { update } = useStore();
  const [p, setP] = useState<Piece>(() => piece ?? { id: newId(), updatedAt: 0, title: '', composer: '', status: 'lerne', note: '' });
  const [error, setError] = useState('');
  const put = (x: Partial<Piece>) => { update((d, now) => ({ ...d, pieces: { ...d.pieces, [p.id]: { ...p, ...x, updatedAt: now } } })); onClose(); };
  return (
    <Dialog onClose={onClose} aria-labelledby="pc-title">
      <div className="sheet-head"><h2 id="pc-title">{piece ? 'Stück bearbeiten' : 'Neues Stück'}</h2><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
      <label className="field">Titel<input value={p.title} autoFocus={!piece} onChange={(e) => setP({ ...p, title: e.target.value })} /></label>
      <label className="field">Komponist oder Band<input value={p.composer} onChange={(e) => setP({ ...p, composer: e.target.value })} /></label>
      <label className="field">Stand<select value={p.status} onChange={(e) => setP({ ...p, status: e.target.value as PieceStatus })}>{STATUSES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      <label className="field">Notiz<textarea value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn practice" onClick={() => (p.title.trim() ? put({ title: p.title.trim(), composer: p.composer.trim(), note: p.note.trim() }) : setError('Bitte einen Titel eingeben.'))}>Speichern</button>
        {piece && <button className="btn danger" onClick={() => put({ deleted: true })}>Stück löschen</button>}
      </div>
    </Dialog>
  );
}
