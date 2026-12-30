import { useState } from 'react';
import { addMissing, backupText, contents, missingCount, readBackup, replaceAll, type Backup } from '../domain/backup';
import { toISODate } from '../domain/dates';
import type { AppData } from '../domain/types';
import { useServices, useStore } from './useStore';

const KEY = 'alltag.backup';
const day = (ts: number) => new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const readFile = (f: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsText(f);
});

/** Alle Daten als Datei sichern und wieder einlesen. */
export default function BackupCard() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [last, setLast] = useState(() => Number(localStorage.getItem(KEY)) || 0);
  const [file, setFile] = useState<Backup | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [undo, setUndo] = useState<{ before: AppData; text: string } | null>(null);

  function save() {
    const now = today().getTime();
    const url = URL.createObjectURL(new Blob([backupText(data, now)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `mein-alltag-${toISODate(today())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    localStorage.setItem(KEY, String(now));
    setLast(now);
  }
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const f = input.files?.[0];
    if (!f) return;
    setFile(null); setAsking(false); setError(''); setUndo(null);
    try {
      const r = readBackup(await readFile(f));
      if ('error' in r) setError(r.error); else setFile(r);
    } catch { setError('Die Datei ließ sich nicht öffnen.'); }
    input.value = ''; // dieselbe Datei noch einmal wählen können
  }
  function restore(fn: (d: AppData, now: number) => AppData, text: string) {
    setUndo({ before: data, text });
    update(fn);
    setFile(null);
    setAsking(false);
  }
  const n = file ? missingCount(data, file.data) : 0;
  const things = file ? contents(file.data) : [];

  return (
    <section className="card" aria-label="Sicherungskopie">
      <h2>Sicherungskopie</h2>
      <p className="hint">{last ? `Letzte Kopie von diesem Gerät: ${day(last)}.` : 'Von diesem Gerät gibt es noch keine Kopie.'} Die Datei enthält alles aus der App, auch dein Tagebuch. Bewahre sie an einem sicheren Ort auf. Termine aus Google Kalender sind nicht dabei.</p>
      <div className="actions">
        <button className="btn primary" onClick={save}>Kopie speichern</button>
        <label className={`btn filebtn${readOnly ? ' off' : ''}`}>Kopie einlesen<input type="file" accept=".json,application/json" disabled={readOnly} onChange={pick} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {file && !asking && (
        <div className="confirm" role="status">
          <b>Kopie vom {day(file.savedAt)}</b>
          <span>{things.length ? `Darin: ${things.join(', ')}.` : 'Die Kopie enthält keine Einträge.'}</span>
          <span>{n ? `${n} ${n === 1 ? 'Eintrag fehlt' : 'Einträge fehlen'} hier oder ${n === 1 ? 'wurde' : 'wurden'} gelöscht.` : 'Hier fehlt nichts davon.'}</span>
          <div className="actions">
            {n > 0 && <button className="btn primary" onClick={() => restore(addMissing(file.data), `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} ergänzt.`)}>Fehlendes ergänzen</button>}
            <button className="btn" onClick={() => setAsking(true)}>Alles ersetzen</button>
            <button className="btn" onClick={() => setFile(null)}>Abbrechen</button>
          </div>
        </div>
      )}
      {file && asking && (
        <div className="confirm">
          <span>Wirklich alles auf den Stand vom {day(file.savedAt)} zurücksetzen? Was danach dazukam oder geändert wurde, verschwindet auf allen Geräten.</span>
          <div className="actions"><button className="btn danger" onClick={() => restore(replaceAll(file.data), `Stand vom ${day(file.savedAt)} ist wiederhergestellt.`)}>Ja, alles ersetzen</button><button className="btn" onClick={() => setAsking(false)}>Nein</button></div>
        </div>
      )}
      {undo && (
        <div className="confirm" role="status"><span>{undo.text}</span><span className="hint">Rückgängig geht, solange du auf dieser Seite bleibst.</span>
          <div className="actions"><button className="btn" onClick={() => { update(replaceAll(undo.before)); setUndo(null); }}>Rückgängig</button></div>
        </div>
      )}
    </section>
  );
}
