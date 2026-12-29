import { mondayOf, parseISODate, weekDates, weekdayIndex } from './dates';
import { CATALOG } from './exercises';
import { checkMatching } from './routines';
import { newId, type AppData, type Exercise, type Gear, type ID, type Plan, type PlanItem, type Workout, type WorkoutSet } from './types';

export const DEFAULT_GOAL = 3;

const items = (planId: string, rest: number, list: [string, number, number][]): PlanItem[] =>
  list.map(([exerciseId, sets, target], i) => ({ id: `${planId}-${i}`, exerciseId, sets, target, rest }));

export const START_PLANS: Plan[] = [
  { id: 'start-ganz', updatedAt: 0, title: 'Ganzkörper', weekdays: [], order: 0, items: items('ganz', 60, [['kniebeuge-kh', 3, 10], ['druecken-kh', 3, 10], ['rudern-kh', 3, 10], ['hueft-sz', 2, 10], ['ueberkopf-kh', 2, 10], ['stuetz', 2, 30]]) },
  { id: 'start-ruecken', updatedAt: 0, title: 'Rücken und Rumpf', weekdays: [], order: 1, items: items('ruecken', 45, [['rudern-band', 3, 12], ['hintere-band', 3, 15], ['bruecke', 3, 15], ['stuetz', 3, 30], ['seitstuetz', 2, 20]]) },
  { id: 'start-ausdauer', updatedAt: 0, title: 'Laufband', weekdays: [], order: 2, items: items('ausdauer', 0, [['laufband-gehen', 1, 20]]) },
  { id: 'start-ausgleich', updatedAt: 0, title: 'Musiker-Ausgleich', weekdays: [], order: 3, short: true, items: items('ausgleich', 10, [['schulterkreisen', 1, 40], ['nacken', 1, 40], ['brustoeffner', 1, 40], ['aufdrehen', 1, 8], ['unterarme', 1, 60]]) },
];

/** Mitgelieferte und eigene Übungen; eine geänderte mitgelieferte ersetzt das Original. */
export function exercises(d: AppData): Exercise[] {
  const own = Object.values(d.exercises).filter((e) => !e.deleted);
  const ids = new Set(own.map((e) => e.id));
  return [...CATALOG.filter((e) => !ids.has(e.id)).map((e) => ({ ...e, updatedAt: 0 })), ...own]
    .sort((a, b) => order(a) - order(b));
}
const position = new Map(CATALOG.map((e, i) => [e.id, i]));
const order = (e: Exercise) => position.get(e.id) ?? CATALOG.length;

export const findExercise = (d: AppData, id: ID) => exercises(d).find((e) => e.id === id);

/** Alle gleichwertigen Übungen, die Übung selbst eingeschlossen. */
export function variants(d: AppData, id: ID): Exercise[] {
  const all = exercises(d);
  const e = all.find((x) => x.id === id);
  return e ? all.filter((x) => x.movement === e.movement) : [];
}

export function plans(d: AppData): Plan[] {
  return [...START_PLANS.filter((p) => !d.plans[p.id]), ...Object.values(d.plans)]
    .filter((p) => !p.deleted && !p.hidden).sort((a, b) => a.order - b.order);
}

/** Wechselt zu einer anderen Übung; bei anderer Einheit (Sekunden statt Wiederholungen) gilt deren Vorgabe. */
export function switchExercise(d: AppData, item: PlanItem, exerciseId: ID): PlanItem {
  const from = findExercise(d, item.exerciseId);
  const to = findExercise(d, exerciseId);
  if (!to || to.id === item.exerciseId) return item;
  return { ...item, exerciseId, target: from?.unit === to.unit ? item.target : to.target };
}

export function switchGear(d: AppData, item: PlanItem, gear: Gear): PlanItem {
  const all = variants(d, item.exerciseId);
  if (all.find((e) => e.id === item.exerciseId)?.gear === gear) return item;
  const to = all.find((e) => e.gear === gear);
  return to ? switchExercise(d, item, to.id) : item;
}

export const planDayId = (planId: ID, date: string) => `${planId}_${date}`;

export function dueOn(d: AppData, date: string): Plan[] {
  const wd = weekdayIndex(date);
  return plans(d).filter((p) => {
    const day = d.planDays[planDayId(p.id, date)];
    return day && !day.deleted ? day.on : p.weekdays.includes(wd);
  });
}

export const isDone = (d: AppData, planId: ID, date: string) =>
  Object.values(d.workouts).some((w) => !w.deleted && w.planId === planId && w.date === date);

/** Verschiebt ein Training; die Uhrzeit wandert mit. */
export const movePlanDay = (planId: ID, from: string, to: string) => (d: AppData, now: number): AppData => {
  if (from === to) return d;
  const a = planDayId(planId, from), b = planDayId(planId, to);
  const time = d.planDays[a]?.time;
  return {
    ...d,
    planDays: {
      ...d.planDays,
      [a]: { id: a, planId, date: from, on: false, updatedAt: now },
      [b]: { id: b, planId, date: to, on: true, time, updatedAt: now },
    },
  };
};

export const finishWorkout = (w: Omit<Workout, 'id' | 'updatedAt'>) => (d: AppData, now: number): AppData => {
  const id = newId();
  const routineChecks = w.short ? d.routineChecks : checkMatching(d, w.date, /^(sport|training|workout)\b/i, now);
  return { ...d, routineChecks, workouts: { ...d.workouts, [id]: { ...w, id, updatedAt: now } } };
};

export function history(d: AppData): Workout[] {
  return Object.values(d.workouts).filter((w) => !w.deleted).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
}

export interface HistoryPoint { date: string; value: number; label: string }

/** Bester Satz je Trainingstag, ältester zuerst: Gewicht, sobald eines notiert wurde, sonst Wiederholungen oder Zeit. */
export function exerciseHistory(d: AppData, id: ID): { unit: string; points: HistoryPoint[] } {
  const u = findExercise(d, id)?.unit ?? 'wdh';
  const amountUnit = u === 'wdh' ? 'Wdh.' : u === 'sek' ? 's' : 'min';
  const days = new Map<string, WorkoutSet[]>();
  for (const w of history(d)) {
    const s = w.sets.filter((x) => x.exerciseId === id);
    if (s.length) days.set(w.date, [...(days.get(w.date) ?? []), ...s]);
  }
  const weighted = [...days.values()].some((s) => s.some((x) => x.weight));
  const points = [...days].map(([date, sets]) => {
    const best = [...sets].sort((a, b) => (weighted ? (b.weight ?? 0) - (a.weight ?? 0) : 0) || b.amount - a.amount)[0];
    const kg = best.weight ? ` × ${String(best.weight).replace('.', ',')} kg` : '';
    return { date, value: weighted ? best.weight ?? 0 : best.amount, label: `${best.amount} ${amountUnit}${kg}` };
  });
  return { unit: weighted ? 'kg' : amountUnit, points: points.sort((a, b) => a.date.localeCompare(b.date)) };
}

/** Alle trainierten Übungen, zuletzt gemachte zuerst. */
export const trainedExercises = (d: AppData): ID[] => [...new Set(history(d).flatMap((w) => w.sets.map((s) => s.exerciseId)))];

export function weekCount(d: AppData, date: string): number {
  const week = weekDates(mondayOf(parseISODate(date)));
  return history(d).filter((w) => !w.short && week.includes(w.date)).length;
}

/** Sätze dieser Übung aus dem letzten Training, in dem sie vorkam. */
export function lastSets(d: AppData, exerciseId: ID): WorkoutSet[] {
  for (const w of history(d)) {
    const s = w.sets.filter((x) => x.exerciseId === exerciseId);
    if (s.length) return s;
  }
  return [];
}

/** Kleine Steigerung gegenüber dem letzten Mal; nicht geschaffte Vorgaben bleiben stehen. */
export function suggest(e: Pick<Exercise, 'unit' | 'gear' | 'area'>, last: WorkoutSet[]): { amount: number; weight?: number } | null {
  if (!last.length || e.area === 'Ausgleich') return null;
  const amount = Math.min(...last.map((s) => s.amount));
  const target = Math.max(...last.map((s) => s.target));
  const weights = last.map((s) => s.weight ?? 0);
  const weight = Math.max(...weights) || undefined;
  const same = weight ? { weight } : {};
  if (amount < target) return { amount: target, ...same };
  if (e.unit === 'sek') return { amount: Math.max(amount, Math.min(amount + 5, 60)), ...same };
  if (e.unit === 'min') return { amount: Math.max(amount, Math.min(amount + 1, 40)), ...same };
  if (e.gear === 'hanteln' && weight && amount >= 15) return { amount: 10, weight: weight + 1 };
  return { amount: Math.max(amount, Math.min(amount + 2, e.gear === 'hanteln' ? 15 : 20)), ...same };
}

export function estimateMinutes(d: AppData, p: Plan): number {
  const secs = p.items.reduce((sum, i) => {
    const unit = findExercise(d, i.exerciseId)?.unit;
    if (!unit) return sum;
    return sum + i.sets * (i.target * (unit === 'min' ? 60 : unit === 'sek' ? 1 : 4) + i.rest) + 20;
  }, 0);
  return Math.max(1, Math.round(secs / 60));
}

export function videoUrl(e: Pick<Exercise, 'name' | 'video'>): string {
  if (e.video && /^https:\/\//i.test(e.video)) return e.video;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${e.name} richtige Ausführung`)}`;
}

export const amountLabel = (unit: Exercise['unit'], n: number) => (unit === 'wdh' ? `${n}` : unit === 'sek' ? `${n} s` : `${n} min`);
