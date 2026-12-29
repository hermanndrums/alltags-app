import { mondayOf, parseISODate, weekDates, weekdayIndex } from './dates';
import type { AppData, ID, Routine } from './types';

export const checkId = (routineId: ID, date: string) => `${routineId}_${date}`;

export function liveRoutines(data: AppData): Routine[] {
  return Object.values(data.routines).filter((r) => !r.deleted).sort((a, b) => a.order - b.order);
}

export function routinesDueOn(data: AppData, date: string): Routine[] {
  const wd = weekdayIndex(date);
  return liveRoutines(data).filter((r) => r.weekdays.includes(wd));
}

export function isRoutineDone(data: AppData, routineId: ID, date: string): boolean {
  const c = data.routineChecks[checkId(routineId, date)];
  return !!c && !c.deleted && c.done;
}

/** Erledigt / fällig in der aktuellen Woche, Montag bis einschließlich heute. */
export function routineWeekStat(data: AppData, routineId: ID, today: string): { done: number; due: number } {
  const r = data.routines[routineId];
  if (!r) return { done: 0, due: 0 };
  const days = weekDates(mondayOf(parseISODate(today))).filter((d) => d <= today && r.weekdays.includes(weekdayIndex(d)));
  return { done: days.filter((d) => isRoutineDone(data, routineId, d)).length, due: days.length };
}

/** Hakt fällige Routinen mit passendem Namen ab, z. B. „Sport“ nach einem Training. */
export function checkMatching(data: AppData, date: string, name: RegExp, now: number): AppData['routineChecks'] {
  const out = { ...data.routineChecks };
  for (const r of routinesDueOn(data, date).filter((x) => name.test(x.title.trim()))) {
    const id = checkId(r.id, date);
    out[id] = { id, routineId: r.id, date, done: true, updatedAt: now };
  }
  return out;
}
