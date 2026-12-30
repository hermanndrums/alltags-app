import { useState } from 'react';
import { parseISODate } from '../domain/dates';
import { search, type Hit, type HitKind } from '../domain/search';
import { Dialog } from './Dialog';
import { DayReview } from './Review';
import TaskEditor from './TaskEditor';
import { useStore } from './useStore';

const GROUPS: { kind: HitKind; label: string; page?: 'eingang' | 'listen' | 'ueben' }[] = [
  { kind: 'task', label: 'Aufgaben' },
  { kind: 'note', label: 'Notizen', page: 'eingang' },
  { kind: 'list', label: 'Listen', page: 'listen' },
  { kind: 'diary', label: 'Tagebuch' },
  { kind: 'piece', label: 'Repertoire', page: 'ueben' },
  { kind: 'practice', label: 'Übenotizen', page: 'ueben' },
];
const SHOWN = 20;
const day = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const info = (h: Hit) => [h.kind === 'task' && h.date === null ? 'Irgendwann' : h.date && day(h.date), h.done && 'erledigt', h.sub].filter(Boolean).join(' · ');

export default function SearchDialog({ onOpen, onClose }: { onOpen: (page: 'eingang' | 'listen' | 'ueben') => void; onClose: () => void }) {
  const { data, readOnly } = useStore();
  const [query, setQuery] = useState('');
  const [hit, setHit] = useState<Hit | null>(null);
  const hits = search(data, query);
  const asked = query.trim().length > 1;
  return (
    <>
      <Dialog onClose={onClose} aria-labelledby="se-title">
        <div className="sheet-head"><h2 id="se-title">Suchen</h2><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
        <label className="field">Wonach suchst du?<input type="search" value={query} autoFocus autoComplete="off" enterKeyHint="search" onChange={(e) => setQuery(e.target.value)} /></label>
        <p className="hint" role="status">{!asked ? 'Durchsucht Aufgaben, Notizen, Listen, Tagebuch und Repertoire.' : hits.length ? `${hits.length} Treffer` : 'Nichts gefunden. Versuch es mit einem kürzeren Wort.'}</p>
        {GROUPS.map((g) => {
          const list = hits.filter((h) => h.kind === g.kind);
          return list.length > 0 && (
            <section key={g.kind} className="group" aria-label={g.label}>
              <h3>{g.label} ({list.length})</h3>
              {list.slice(0, SHOWN).map((h) => (
                <button key={h.id} className="hit" disabled={readOnly && h.kind === 'task'} onClick={() => { if (g.page) { onClose(); onOpen(g.page); } else setHit(h); }}>
                  <span className={h.done ? 'done-text' : ''}>{h.title}</span>{info(h) && <span className="hint">{info(h)}</span>}
                </button>
              ))}
              {list.length > SHOWN && <p className="hint">Und {list.length - SHOWN} weitere. Ein zusätzliches Wort grenzt die Suche ein.</p>}
            </section>
          );
        })}
      </Dialog>
      {hit?.kind === 'task' && <TaskEditor taskId={hit.id} onClose={() => setHit(null)} />}
      {hit?.kind === 'diary' && <DayReview date={hit.id} onClose={() => setHit(null)} />}
    </>
  );
}
