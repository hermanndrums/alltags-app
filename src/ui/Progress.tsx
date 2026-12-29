import { useState } from 'react';
import { parseISODate } from '../domain/dates';
import { exerciseHistory, findExercise, trainedExercises, type HistoryPoint } from '../domain/sport';
import type { AppData, ID } from '../domain/types';
import { Area } from './Area';
import { Dialog } from './Dialog';
import { useStore } from './useStore';

const num = (n: number) => String(n).replace('.', ',');
const day = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: '2-digit' });
const nameOf = (d: AppData, id: ID) => findExercise(d, id)?.name ?? Object.values(d.workouts).flatMap((w) => w.sets).find((s) => s.exerciseId === id)?.name ?? 'Übung';

const W = 340, H = 180, L = 14, R = 14, T = 34, B = 30;

/** Eine Linie, Abstand nach Datum; nur Anfang und Ende sind beschriftet, alle Werte stehen darunter. */
function Chart({ points, unit, name }: { points: HistoryPoint[]; unit: string; name: string }) {
  const [on, setOn] = useState<number | null>(null);
  const t = points.map((p) => parseISODate(p.date).getTime());
  const v = points.map((p) => p.value);
  const lo = Math.min(...v), hi = Math.max(...v);
  const x = (i: number) => L + 10 + ((t[i] - t[0]) / (t[t.length - 1] - t[0] || 1)) * (W - L - R - 20);
  const y = (i: number) => (hi === lo ? (T + H - B) / 2 : H - B - 12 - ((v[i] - lo) / (hi - lo)) * (H - T - B - 12));
  const end = points.length - 1;
  const shown = on ?? end;
  return (
    <figure className="chart">
      <figcaption>{on === null ? `Bester Satz je Training, in ${unit}` : `${day(points[on].date)}: ${points[on].label}`}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name}: von ${num(v[0])} auf ${num(v[end])} ${unit}, ${points.length} Trainings`} onPointerLeave={() => setOn(null)}>
        <path className="axis" d={`M${L} ${H - B}H${W - R}`} />
        <path className="line" d={points.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(i).toFixed(1)}`).join('')} />
        {points.map((p, i) => (
          <g key={p.date} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
            <circle cx={x(i)} cy={y(i)} r={18} fill="transparent" />
            <circle className="pt" cx={x(i)} cy={y(i)} r={i === shown ? 7 : 5} />
          </g>
        ))}
        <text x={x(0) - 6} y={y(0) - 13}>{num(v[0])}</text>
        <text x={x(end) + 6} y={y(end) - 13} textAnchor="end">{num(v[end])}</text>
        <text className="ax" x={L} y={H - 8}>{day(points[0].date)}</text>
        <text className="ax" x={W - R} y={H - 8} textAnchor="end">{day(points[end].date)}</text>
      </svg>
    </figure>
  );
}

function ProgressDialog({ id, onClose }: { id: ID; onClose: () => void }) {
  const { data } = useStore();
  const { unit, points } = exerciseHistory(data, id);
  const name = nameOf(data, id);
  return (
    <Dialog onClose={onClose} aria-labelledby="pg-title">
      <div className="sheet-head"><h2 id="pg-title">{name}</h2><button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button></div>
      {points.length > 1 ? <Chart points={points} unit={unit} name={name} /> : <p className="hint">Ab dem zweiten Training siehst du hier deine Kurve.</p>}
      <h3>Alle Werte</h3>
      <ul className="values" aria-label="Alle Werte">{[...points].reverse().map((p) => <li key={p.date}><span>{day(p.date)}</span><b>{p.label}</b></li>)}</ul>
    </Dialog>
  );
}

const SHOWN = 6;

/** Fortschritt aller trainierten Übungen: erster und letzter Wert, ein Tipp öffnet die Kurve. */
export function ProgressArea() {
  const { data } = useStore();
  const [open, setOpen] = useState<ID | null>(null);
  const [all, setAll] = useState(false);
  const ids = trainedExercises(data).filter((id) => findExercise(data, id)?.area !== 'Ausgleich');
  if (!ids.length) return null;
  return (
    <Area kind="sport" icon="chart" title="Dein Fortschritt">
      {(all ? ids : ids.slice(0, SHOWN)).map((id) => {
        const { unit, points } = exerciseHistory(data, id);
        const a = points[0].value, b = points[points.length - 1].value;
        return (
          <div className="row" key={id}>
            <div className="grow"><span>{nameOf(data, id)}</span><span className="hint">{points.length > 1 ? `${num(a)} → ${num(b)} ${unit}` : `${num(b)} ${unit}`} · {points.length} {points.length === 1 ? 'Training' : 'Trainings'}</span></div>
            <button className="btn small" aria-label={`Verlauf: ${nameOf(data, id)}`} onClick={() => setOpen(id)}>Verlauf</button>
          </div>
        );
      })}
      {ids.length > SHOWN && <button className="more" onClick={() => setAll(!all)}>{all ? 'Weniger zeigen' : `Alle ${ids.length} Übungen zeigen`}</button>}
      {open && <ProgressDialog id={open} onClose={() => setOpen(null)} />}
    </Area>
  );
}
