import { useEffect, useRef, useState } from 'react';
import { AREAS, GEARS, MOVEMENTS } from '../domain/exercises';
import { exercises, variants, videoUrl } from '../domain/sport';
import { newId, type Exercise, type Gear, type ID } from '../domain/types';
import { Dialog } from './Dialog';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { useStore } from './useStore';

export const gearLabel = (g: Gear) => GEARS.find((x) => x.id === g)!.label;

export function Thumb({ e }: { e: Exercise }) {
  const art = e.art[1] ?? e.art[0];
  return <span className="thumb">{art ? <Figure art={art} /> : <Icon name="sport" size={36} />}</span>;
}

function Card({ e, onClick }: { e: Exercise; onClick: () => void }) {
  return (
    <button className="excard" onClick={onClick}>
      <Thumb e={e} />
      <b>{e.name}</b>
      <span className="hint">{gearLabel(e.gear)} · {e.area}</span>
    </button>
  );
}

/** Übungen als Bilder, nach Gerät und Bereich gefiltert. */
export function ExerciseGrid({ onPick }: { onPick: (e: Exercise) => void }) {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [gear, setGear] = useState<Gear | null>(null);
  const [area, setArea] = useState('');
  const s = q.trim().toLowerCase();
  const list = exercises(data).filter((e) => (!gear || e.gear === gear) && (!area || e.area === area) && (!s || `${e.name} ${e.area} ${e.tools}`.toLowerCase().includes(s)));
  return (
    <>
      <div className="exfilter">
        <input className="input" type="search" aria-label="Übung suchen" placeholder="Übung suchen" value={q} onChange={(x) => setQ(x.target.value)} />
        <select className="input" aria-label="Bereich" value={area} onChange={(x) => setArea(x.target.value)}>
          <option value="">Ganzer Körper</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      <div className="qchips" role="group" aria-label="Gerät">
        <button className={`qchip${gear ? '' : ' on'}`} aria-pressed={!gear} onClick={() => setGear(null)}>Alle</button>
        {GEARS.map((g) => <button key={g.id} className={`qchip${gear === g.id ? ' on' : ''}`} aria-pressed={gear === g.id} onClick={() => setGear(g.id)}>{g.label}</button>)}
      </div>
      {list.length === 0 && <p className="hint">Keine Übung gefunden.</p>}
      <div className="exgrid">{list.map((e) => <Card key={e.id} e={e} onClick={() => onPick(e)} />)}</div>
    </>
  );
}

/** Anleitung mit Bildern, Schritten, Video und den gleichwertigen Übungen. */
export function ExerciseGuide({ id, onClose, onUse, useLabel = 'Diese Übung nehmen' }: { id: ID; onClose: () => void; onUse?: (id: ID) => void; useLabel?: string }) {
  const { data, readOnly } = useStore();
  const [shown, setShown] = useState(id);
  const [edit, setEdit] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // Nach dem Wechsel zur gleichwertigen Übung wieder oben anfangen.
  useEffect(() => { if (shown !== id) { title.current?.focus(); title.current?.scrollIntoView?.({ block: 'center' }); } }, [shown, id]);
  const e = exercises(data).find((x) => x.id === shown);
  if (!e) return null;
  if (edit) return <ExerciseEditor exercise={e} onClose={() => setEdit(false)} onDeleted={onClose} />;
  const others = variants(data, e.id).filter((x) => x.id !== e.id);
  return (
    <Dialog onClose={onClose} aria-labelledby="ex-title">
      <div className="sheet-head">
        <h2 id="ex-title" ref={title} tabIndex={-1}>{e.name}</h2>
        <button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
      </div>
      <p className="hint">{e.area} · {e.tools || gearLabel(e.gear)}</p>
      {e.art.length > 0 && (
        <div className="poses">
          {e.art.map((a, i) => <figure key={i}><Figure art={a} label={`${e.name}: ${i ? 'Ende' : 'Start'}`} /><figcaption>{i ? 'Ende' : 'Start'}</figcaption></figure>)}
        </div>
      )}
      <ol className="steps" aria-label="Schritt für Schritt">{e.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      {e.watch && <p className="watch"><b>Achte auf:</b> {e.watch}</p>}
      <a className="btn sport-line" href={videoUrl(e)} target="_blank" rel="noreferrer"><Icon name="play" />{e.video ? 'Video auf YouTube ansehen' : 'Videos auf YouTube suchen'}</a>
      {onUse && <button className="btn sport" onClick={() => onUse(e.id)}>{useLabel}</button>}
      {others.length > 0 && (
        <>
          <h3>Gleichwertig, falls du anders trainieren willst</h3>
          <div className="exgrid">{others.map((x) => <Card key={x.id} e={x} onClick={() => setShown(x.id)} />)}</div>
        </>
      )}
      <button className="btn" disabled={readOnly} onClick={() => setEdit(true)}>Bearbeiten</button>
    </Dialog>
  );
}

export function ExerciseEditor({ exercise, onClose, onDeleted }: { exercise?: Exercise; onClose: () => void; onDeleted?: () => void }) {
  const { data, update } = useStore();
  const [e, setE] = useState<Exercise>(() => exercise ?? {
    id: newId(), updatedAt: 0, name: '', area: 'Beine', gear: 'eigengewicht', tools: '', movement: '', unit: 'wdh', target: 10, steps: [], watch: '', art: [],
  });
  const [steps, setSteps] = useState(e.steps.join('\n'));
  const [error, setError] = useState('');
  const set = (p: Partial<Exercise>) => setE({ ...e, ...p });
  const own = data.exercises[e.id];
  const shipped = e.art.length > 0;

  function save() {
    const name = e.name.trim();
    const video = e.video?.trim() || undefined;
    if (!name) return setError('Bitte einen Namen eingeben.');
    if (video && !/^https:\/\/\S+\.\S+/i.test(video)) return setError('Der Link muss mit https:// beginnen.');
    const clean = { ...e, name, video, target: Math.max(1, e.target || 1), movement: e.movement || e.id, steps: steps.split('\n').map((s) => s.trim()).filter(Boolean) };
    update((d, now) => ({ ...d, exercises: { ...d.exercises, [e.id]: { ...clean, updatedAt: now } } }));
    onClose();
  }
  function remove() {
    update((d, now) => ({ ...d, exercises: { ...d.exercises, [e.id]: { ...d.exercises[e.id], deleted: true, updatedAt: now } } }));
    (shipped ? onClose : onDeleted ?? onClose)();
  }

  return (
    <Dialog onClose={onClose} aria-labelledby="ee-title">
      <div className="sheet-head">
        <h2 id="ee-title">{exercise ? 'Übung bearbeiten' : 'Eigene Übung'}</h2>
        <button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
      </div>
      <label className="field">Name<input value={e.name} autoFocus={!exercise} onChange={(x) => set({ name: x.target.value })} /></label>
      <label className="field">Eigener YouTube-Link (leer = Suche)<input type="url" placeholder="https://" value={e.video ?? ''} onChange={(x) => set({ video: x.target.value })} /></label>
      <label className="field">Schritte, einer pro Zeile<textarea value={steps} onChange={(x) => setSteps(x.target.value)} /></label>
      <label className="field">Achte auf<input value={e.watch} onChange={(x) => set({ watch: x.target.value })} /></label>
      <div className="fields">
        <label className="field">Gerät<select value={e.gear} onChange={(x) => set({ gear: x.target.value as Gear })}>{GEARS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
        <label className="field">Bereich<select value={e.area} onChange={(x) => set({ area: x.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label className="field">Gemessen in<select value={e.unit} onChange={(x) => set({ unit: x.target.value as Exercise['unit'] })}><option value="wdh">Wiederholungen</option><option value="sek">Sekunden</option><option value="min">Minuten</option></select></label>
        <label className="field">Austauschbar mit<select value={e.movement in MOVEMENTS ? e.movement : ''} onChange={(x) => set({ movement: x.target.value })}><option value="">nichts</option>{Object.entries(MOVEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn sport" onClick={save}>Speichern</button>
        {own && !own.deleted && <button className="btn danger" onClick={remove}>{shipped ? 'Original wiederherstellen' : 'Übung löschen'}</button>}
      </div>
    </Dialog>
  );
}
