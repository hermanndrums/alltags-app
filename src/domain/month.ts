import { addDays, toISODate, weekdayIndex } from './dates';
import { practiceLog } from './practice';
import { isRoutineDone, liveRoutines } from './routines';
import { history } from './sport';
import type { AppData, ID } from './types';

export interface MonthOverview {
  practice: { minutes: number; days: number; pieces: { title: string; minutes: number }[] };
  /** Übezeit für jeden Tag des Monats */
  perDay: { date: string; minutes: number }[];
  training: { count: number; minutes: number; plans: { title: string; count: number }[] };
  routines: { id: ID; title: string; done: number; due: number }[];
}

/** 'YYYY-MM' um n Monate verschoben. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return toISODate(new Date(y, m - 1 + n, 1)).slice(0, 7);
}

/** Summe je Name, größte zuerst. */
function sums(list: [string, number][]): [string, number][] {
  const out = new Map<string, number>();
  for (const [k, n] of list) out.set(k, (out.get(k) ?? 0) + n);
  return [...out].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'));
}
const total = (list: { minutes: number }[]) => list.reduce((s, x) => s + x.minutes, 0);

export function monthOverview(d: AppData, month: string, today: string): MonthOverview {
  const days: string[] = [];
  for (let x = `${month}-01`; x.startsWith(month); x = addDays(x, 1)) days.push(x);
  const practice = practiceLog(d).filter((p) => p.date.startsWith(month));
  const workouts = history(d).filter((w) => w.date.startsWith(month));

  const routines = liveRoutines(d).flatMap((r) => {
    // Wann eine Routine angelegt wurde, ist nicht gespeichert. Davor soll nichts als verpasst gelten.
    const first = Object.values(d.routineChecks).filter((c) => c.routineId === r.id && c.done && !c.deleted).map((c) => c.date).sort()[0];
    if (!first) return [];
    const doneOn = days.filter((x) => isRoutineDone(d, r.id, x));
    const due = days.filter((x) => doneOn.includes(x) || (x >= first && x < today && r.weekdays.includes(weekdayIndex(x))));
    return due.length ? [{ id: r.id, title: r.title, done: doneOn.length, due: due.length }] : [];
  });

  return {
    practice: {
      minutes: total(practice),
      days: new Set(practice.map((p) => p.date)).size,
      pieces: sums(practice.flatMap((p): [string, number][] => { const t = p.pieceId && d.pieces[p.pieceId]?.title; return t ? [[t, p.minutes]] : []; })).map(([title, minutes]) => ({ title, minutes })),
    },
    perDay: days.map((date) => ({ date, minutes: total(practice.filter((p) => p.date === date)) })),
    training: { count: workouts.length, minutes: total(workouts), plans: sums(workouts.map((w) => [w.title, 1])).map(([title, count]) => ({ title, count })) },
    routines,
  };
}
