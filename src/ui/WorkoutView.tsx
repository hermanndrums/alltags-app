import { useEffect, useRef, useState } from 'react';
import { amountLabel, findExercise, finishWorkout, lastSets, suggest, switchExercise, switchGear, variants, videoUrl } from '../domain/sport';
import type { Exercise, Gear } from '../domain/types';
import { Dialog } from './Dialog';
import { ExerciseGuide, gearLabel } from './Exercises';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { Stepper } from './PlanEditor';
import { useStore } from './useStore';
import type { Draft } from './workoutDraft';

const WITH: Record<Gear, string> = { hanteln: 'Hanteln', baender: 'Bändern', eigengewicht: 'Eigengewicht', laufband: 'Laufband' };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const seconds = (e: Exercise, n: number) => (e.unit === 'min' ? n * 60 : n);

/** Eine Übung nach der anderen: Bild, Sätze, Pause und Wechsel auf ein anderes Gerät. */
export default function WorkoutView({ draft, setDraft, onPause }: { draft: Draft; setDraft: (d: Draft | null) => void; onPause: () => void }) {
  const { data, update, readOnly } = useStore();
  const [guide, setGuide] = useState(false);
  const [ending, setEnding] = useState(false);
  const [entry, setEntry] = useState<{ key: string; amount?: number; weight?: string }>({ key: '' });
  const [now, setNow] = useState(Date.now());
  const items = draft.items.filter((i) => findExercise(data, i.exerciseId));
  const at = Math.min(draft.at, items.length - 1);
  const item = items[at];
  const e = item && findExercise(data, item.exerciseId)!;

  const last = e ? lastSets(data, e.id) : [];
  const next = e ? suggest(e, last) : null;
  const done = item ? draft.sets.filter((s) => s.itemId === item.id) : [];
  const key = item ? `${item.id}|${e.id}` : '';
  const own = entry.key === key ? entry : { key };
  const before = [...done].reverse().find((s) => s.exerciseId === e?.id);
  const target = next?.amount ?? item?.target ?? 1;
  const amount = own.amount ?? target;
  const weight = own.weight ?? String(before?.weight ?? next?.weight ?? '').replace('.', ',');
  const allDone = !!item && done.length >= item.sets;

  function log(at2 = Date.now()) {
    const kg = Number(weight.replace(',', '.'));
    setDraft({
      ...draft,
      sets: [...draft.sets, { itemId: item.id, exerciseId: e.id, name: e.name, target, amount, ...(e.gear === 'hanteln' && kg > 0 ? { weight: kg } : {}) }],
      timer: item.rest && done.length + 1 < item.sets ? { kind: 'rest', end: at2 + item.rest * 1000, total: item.rest } : undefined,
    });
    setNow(Date.now());
  }
  const startWork = () => { const total = seconds(e, amount); setNow(Date.now()); setDraft({ ...draft, timer: { kind: 'work', end: Date.now() + total * 1000, total } }); };

  // Uhr läuft über die Endzeit, nicht über gezählte Sekunden: so stimmt sie auch nach Sperrbildschirm.
  const timer = draft.timer;
  const left = timer ? Math.min(timer.total, Math.max(0, Math.ceil((timer.end - now) / 1000))) : 0;
  const onEnd = useRef(() => {});
  onEnd.current = () => {
    navigator.vibrate?.([200, 100, 200]);
    if (timer?.kind === 'work') log(); else setDraft({ ...draft, timer: undefined });
  };
  useEffect(() => {
    if (!timer) return;
    const tick = () => { setNow(Date.now()); if (Date.now() >= timer.end) { clearInterval(h); onEnd.current(); } };
    const h = setInterval(tick, 250);
    return () => clearInterval(h);
  }, [timer?.end, timer?.kind]);

  // Bildschirm während des Trainings anlassen, wo der Browser das kann.
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined, off = false;
    (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { if (off) void l?.release(); else lock = l; }).catch(() => {});
    return () => { off = true; lock?.release().catch(() => {}); };
  }, []);

  const go = (n: number) => setDraft({ ...draft, at: n, timer: undefined });
  const change = (fn: (i: typeof item, n: number) => typeof item) => setDraft({ ...draft, items: items.map(fn), at, timer: undefined });
  function finish() {
    update(finishWorkout({
      planId: draft.planId, title: draft.title, date: draft.date, short: draft.short,
      minutes: Math.max(1, Math.round((Date.now() - draft.startedAt) / 60_000)),
      sets: draft.sets.map(({ itemId: _, ...s }) => s),
    }));
    setDraft(null);
  }

  if (!item) {
    return (
      <Dialog onClose={onPause} aria-label="Training">
        <p>In diesem Plan sind keine Übungen mehr.</p>
        <button className="btn sport" onClick={() => setDraft(null)}>Schließen</button>
      </Dialog>
    );
  }
  const options = variants(data, e.id);
  const rest = items.slice(at + 1);
  const canSwitchRest = rest.some((i) => switchGear(data, i, e.gear) !== i);
  const upcoming = rest[0] && findExercise(data, rest[0].exerciseId);

  return (
    <Dialog onClose={onPause} aria-label={`Training: ${draft.title}`}>
      <div className="sheet-head">
        <b>Übung {at + 1} von {items.length}</b>
        <span className="wo-head"><button className="btn" onClick={onPause}>Später weiter</button><button className="btn" onClick={() => setEnding(true)}>Beenden</button></span>
      </div>
      {ending && (
        <div className="confirm sport">
          <span>{draft.sets.length ? `${draft.sets.length} ${draft.sets.length === 1 ? 'Satz' : 'Sätze'} geschafft. Training beenden?` : 'Noch kein Satz geschafft. Training verwerfen?'}</span>
          <div className="actions">
            {draft.sets.length > 0 && <button className="btn sport" disabled={readOnly} onClick={finish}>Speichern und beenden</button>}
            <button className="btn danger" onClick={() => setDraft(null)}>Verwerfen</button>
            <button className="btn" onClick={() => setEnding(false)}>Weiter trainieren</button>
          </div>
          {readOnly && draft.sets.length > 0 && <p className="hint">Speichern geht erst wieder mit Verbindung. Dein Training bleibt solange auf dem Gerät.</p>}
        </div>
      )}
      <div className="bars" aria-hidden="true">{items.map((i, n) => <span key={i.id} className={n < at ? 'full' : n === at ? 'now' : ''} />)}</div>
      <h2 className="wo-title">{e.name}</h2>
      <p className="wo-goal">{item.sets} {item.sets === 1 ? 'Satz' : 'Sätze'} mit {e.unit === 'wdh' ? `${target} Wiederholungen` : amountLabel(e.unit, target)}</p>
      {last.length > 0 && <p className="hint">Letztes Mal: {last.map((s) => amountLabel(e.unit, s.amount) + (s.weight ? ` × ${String(s.weight).replace('.', ',')} kg` : '')).join(', ')}</p>}

      <button className="wo-pic" aria-label={`Anleitung: ${e.name}`} onClick={() => setGuide(true)}>
        {e.art.length > 0 && <span className="poses">{e.art.map((a, i) => <Figure key={i} art={a} />)}</span>}
        <span className="wo-more">Schritt für Schritt ansehen</span>
      </button>

      <div className="sets">
        {Array.from({ length: Math.max(item.sets, done.length) }, (_, n) => n < done.length
          ? <button key={n} className="set done" aria-label={`Satz ${n + 1} zurücknehmen`} disabled={n !== done.length - 1} onClick={() => setDraft({ ...draft, sets: draft.sets.filter((s) => s !== done[n]), timer: undefined })}><Icon name="check" size={18} />{amountLabel(e.unit, done[n].amount)}</button>
          : <span key={n} className="set">Satz {n + 1}</span>)}
      </div>

      {timer && (
        <div className={`clock ${timer.kind}`}>
          <b>{timer.kind === 'rest' ? 'Pause' : 'Los geht’s'}</b>
          <span role="timer" className="time">{clock(left)}</span>
          <div className="actions">
            {timer.kind === 'rest' && <button className="btn" onClick={() => setDraft({ ...draft, timer: { ...timer, end: timer.end + 15_000, total: timer.total + 15 } })}>+15 s</button>}
            <button className="btn" onClick={() => setDraft({ ...draft, timer: undefined })}>{timer.kind === 'rest' ? 'Überspringen' : 'Abbrechen'}</button>
          </div>
        </div>
      )}
      {timer?.kind !== 'work' && !allDone && (
        <div className="log">
          <Stepper label={e.unit === 'wdh' ? `${amount} Wdh.` : amountLabel(e.unit, amount)} less="Weniger" more="Mehr" by={e.unit === 'sek' ? 5 : 1} value={amount} onChange={(n) => setEntry({ ...own, amount: n })} />
          {e.gear === 'hanteln' && <label className="kg"><span className="kg-long">Gewicht in </span>kg<input aria-label="Gewicht in kg" inputMode="decimal" className="input" value={weight} onChange={(x) => setEntry({ ...own, weight: x.target.value.replace(/[^\d.,]/g, '') })} /></label>}
          {e.unit !== 'wdh' && <button className="btn sport big" onClick={startWork}><Icon name="play" />Zeit starten</button>}
          <button className={`btn big ${e.unit === 'wdh' ? 'sport' : 'sport-line'}`} onClick={() => log()}>Satz {done.length + 1} geschafft</button>
        </div>
      )}

      <div className="actions wo-nav">
        {at > 0 && <button className="btn" onClick={() => go(at - 1)}>Zurück</button>}
        {upcoming
          ? <button className={`btn big ${allDone ? 'sport' : ''}`} onClick={() => go(at + 1)}>Nächste Übung: {upcoming.name}</button>
          : <button className={`btn big ${allDone ? 'sport' : ''}`} onClick={() => setEnding(true)}>Training abschließen</button>}
      </div>
      {options.length > 1 && (
        <div className="gear" role="group" aria-label="Womit trainierst du?">
          {options.map((o) => (
            <button key={o.id} className={`qchip${o.id === e.id ? ' on' : ''}`} aria-pressed={o.id === e.id} onClick={() => change((i) => (i.id === item.id ? switchExercise(data, i, o.id) : i))}>
              <b>{gearLabel(o.gear)}</b><span>{o.name}</span>
            </button>
          ))}
        </div>
      )}
      {canSwitchRest && <button className="qmore" onClick={() => change((i, n) => (n > at ? switchGear(data, i, e.gear) : i))}>Alle weiteren Übungen auch mit {WITH[e.gear]}</button>}

      <a className="btn sport-line" href={videoUrl(e)} target="_blank" rel="noreferrer"><Icon name="play" />{e.video ? 'Video auf YouTube ansehen' : 'Videos auf YouTube suchen'}</a>
      {guide && <ExerciseGuide id={e.id} onClose={() => setGuide(false)} useLabel="Damit weitertrainieren" onUse={(id) => { setGuide(false); change((i) => (i.id === item.id ? switchExercise(data, i, id) : i)); }} />}
    </Dialog>
  );
}
