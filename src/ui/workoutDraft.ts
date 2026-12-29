import type { ID, Plan, PlanItem, WorkoutSet } from '../domain/types';

/** Laufendes Training; liegt auf dem Gerät, damit es Neuladen und Schließen übersteht. */
export interface Draft {
  planId: ID;
  title: string;
  date: string;
  short: boolean;
  startedAt: number;
  at: number;
  items: PlanItem[];
  sets: (WorkoutSet & { itemId: ID })[];
  timer?: { kind: 'rest' | 'work'; end: number; total: number };
}

const KEY = 'alltag.workout';

export function loadDraft(): Draft | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}
export function saveDraft(d: Draft | null) {
  if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
}
export const newDraft = (p: Plan, date: string): Draft => ({
  planId: p.id, title: p.title, date, short: !!p.short, startedAt: Date.now(), at: 0, items: p.items, sets: [],
});
