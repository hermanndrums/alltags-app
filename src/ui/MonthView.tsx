import { useState } from 'react';
import { parseISODate, toISODate } from '../domain/dates';
import { monthOverview, shiftMonth, type MonthOverview } from '../domain/month';
import { minutesLabel } from '../domain/practice';
import { Area } from './Area';
import { Icon } from './Icon';
import { useServices, useStore } from './useStore';

const name = (month: string, year = true) => parseISODate(`${month}-01`).toLocaleDateString('de-DE', { month: 'long', ...(year && { year: 'numeric' }) });
const day = (iso: string) => parseISODate(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
const trainings = (n: number) => `${n} ${n === 1 ? 'Training' : 'Trainings'}`;

export default function MonthView() {
  const { today } = useServices();
  const { data } = useStore();
  const iso = toISODate(today());
  const now = iso.slice(0, 7);
  const [month, setMonth] = useState(now);
  const m = monthOverview(data, month, iso);
  const before = shiftMonth(month, -1);
  const b = monthOverview(data, before, iso);
  const { practice, training, routines } = m;

  return (
    <>
      <div className="week-nav">
        <button className="iconbtn" aria-label="Voriger Monat" onClick={() => setMonth(before)}><Icon name="left" /></button>
        <span role="status">{name(month)}</span>
        <button className="iconbtn" aria-label="Nächster Monat" disabled={month >= now} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" /></button>
      </div>

      <div className="areas">
        <Area kind="practice" icon="music" title="Üben">
          {practice.minutes === 0 ? <p className="hint">Keine Übezeit eingetragen.</p> : <>
            <p className="total"><b>{minutesLabel(practice.minutes)}</b> <span>an {practice.days} {practice.days === 1 ? 'Tag' : 'Tagen'}</span></p>
            <DayBars key={month} days={m.perDay} month={name(month)} />
            {practice.pieces.length > 0 && <>
              <h3>Nach Stück</h3>
              <ul className="values" aria-label="Übezeit nach Stück">{practice.pieces.map((p) => <li key={p.title}><span>{p.title}</span><b>{minutesLabel(p.minutes)}</b></li>)}</ul>
            </>}
            <details className="alldays"><summary>Alle Übetage als Liste</summary>
              <ul className="values" aria-label="Übezeit je Tag">{m.perDay.filter((x) => x.minutes).map((x) => <li key={x.date}><span>{day(x.date)}</span><b>{minutesLabel(x.minutes)}</b></li>)}</ul>
            </details>
          </>}
          {b.practice.minutes > 0 && <p className="hint">Im {name(before, false)}: {minutesLabel(b.practice.minutes)}</p>}
        </Area>

        <Area kind="sport" icon="sport" title="Training">
          {training.count === 0 ? <p className="hint">Kein Training eingetragen.</p> : <>
            <p className="total"><b>{trainings(training.count)}</b> <span>zusammen {minutesLabel(training.minutes)}</span></p>
            <ul className="values" aria-label="Trainings nach Plan">{training.plans.map((p) => <li key={p.title}><span>{p.title}</span><b>{p.count}×</b></li>)}</ul>
          </>}
          {b.training.count > 0 && <p className="hint">Im {name(before, false)}: {trainings(b.training.count)}</p>}
        </Area>

        <Area kind="routines" icon="repeat" title="Routinen">
          {routines.length === 0 ? <p className="hint">Keine Routinen abgehakt.</p> : <>
            {routines.map((r) => (
              <div className="rate" key={r.id}>
                <div><span>{r.title}</span><b>{r.done} von {r.due}</b></div>
                <div className="track" aria-hidden="true"><i style={{ width: `${(r.done / r.due) * 100}%` }} /></div>
              </div>
            ))}
            <p className="hint">Gezählt wird ab dem Tag, an dem du eine Routine zum ersten Mal abgehakt hast.</p>
          </>}
        </Area>
      </div>
    </>
  );
}

const W = 340, H = 150, T = 30, B = 26, X = 6;

/** Ein Balken je Tag; beschriftet ist nur der längste, Antippen zeigt jeden Wert. */
function DayBars({ days, month }: { days: MonthOverview['perDay']; month: string }) {
  const [on, setOn] = useState<number | null>(null);
  const max = Math.max(...days.map((d) => d.minutes));
  const top = days.findIndex((d) => d.minutes === max);
  const step = (W - 2 * X) / days.length;
  const h = (n: number) => (n ? Math.max(3, (n / max) * (H - T - B)) : 0);
  const base = H - B;
  const labelX = Math.min(W - X - 50, Math.max(X + 50, X + (top + 0.5) * step));
  return (
    <figure className="chart">
      <figcaption>{on === null ? 'Übezeit je Tag' : `${day(days[on].date)}: ${days[on].minutes ? minutesLabel(days[on].minutes) : 'nicht geübt'}`}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Übezeit je Tag im ${month}, am meisten am ${day(days[top].date)} mit ${minutesLabel(max)}`} onPointerLeave={() => setOn(null)}>
        {days.map((d, i) => {
          const x = X + i * step + 1, w = step - 2, y = base - h(d.minutes), r = Math.min(3, h(d.minutes));
          return (
            <g key={d.date} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
              <rect x={X + i * step} y={0} width={step} height={H} fill="transparent" />
              {d.minutes > 0 && <path className={`bar${on === null || on === i ? '' : ' dim'}`} d={`M${x} ${base}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${base}z`} />}
            </g>
          );
        })}
        <path className="axis" d={`M${X} ${base}H${W - X}`} />
        <text x={labelX} y={base - h(max) - 8} textAnchor="middle">{minutesLabel(max)}</text>
        {[1, 10, 20, days.length].map((n) => <text key={n} className="ax" x={X + (n - 0.5) * step} y={H - 6} textAnchor={n === 1 ? 'start' : n === days.length ? 'end' : 'middle'}>{n}.</text>)}
      </svg>
    </figure>
  );
}
