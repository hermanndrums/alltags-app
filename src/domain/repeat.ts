import { addDays, parseISODate, toISODate } from './dates';
import type { AppData, ID, Repeat, Task } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Der k-te Termin ab `from`; ein 31. rutscht in kurzen Monaten auf den letzten Tag. */
function slotAt(r: Repeat, k: number): string {
  if (r.unit !== 'month') return addDays(r.from, k * r.every * (r.unit === 'week' ? 7 : 1));
  const [y, m, d] = r.from.split('-').map(Number);
  const first = new Date(y, m - 1 + k * r.every, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(Math.min(d, last))}`;
}

/** Nächster Termin nach dem aktuellen; längst Verpasstes wird übersprungen, heute zählt noch. */
export function nextSlot(r: Repeat, today: string): string {
  const goal = today > r.slot ? today : r.slot;
  const days = (parseISODate(goal).getTime() - parseISODate(r.from).getTime()) / 86_400_000;
  const len = r.every * { day: 1, week: 7, month: 31 }[r.unit];
  let k = Math.max(1, Math.floor(days / len) - 1);
  while (slotAt(r, k) <= r.slot || slotAt(r, k) < today) k++;
  return slotAt(r, k);
}

export function repeatLabel(r: Pick<Repeat, 'every' | 'unit'>): string {
  if (r.unit === 'month' && r.every === 12) return 'jedes Jahr';
  if (r.every === 1) return { day: 'jeden Tag', week: 'jede Woche', month: 'jeden Monat' }[r.unit];
  return `alle ${r.every} ${{ day: 'Tage', week: 'Wochen', month: 'Monate' }[r.unit]}`;
}

/** Schließt diese Aufgabe ab (`patch`) und legt bei Wiederholung die nächste an. */
const finish = (id: ID, patch: (now: number) => Partial<Task>) => (d: AppData, now: number): AppData => {
  const t = d.tasks[id];
  const tasks = { ...d.tasks };
  let nextId: ID | undefined;
  if (t.repeat) {
    const slot = nextSlot(t.repeat, toISODate(new Date(now)));
    // Feste ID: Abhaken auf zwei Geräten ergibt trotzdem nur eine neue Aufgabe.
    nextId = `${id.split('~')[0]}~${slot}`;
    const old = tasks[nextId];
    if (!old || old.deleted) {
      const { calendarEventId: _e, doneAt: _d, nextId: _n, ...rest } = t;
      // Neu angelegt mit altem Zeitstempel, damit eine Bearbeitung vom anderen Gerät gewinnt.
      tasks[nextId] = { ...rest, id: nextId, date: slot, done: false, deleted: undefined, repeat: { ...t.repeat, slot }, updatedAt: old ? now : t.updatedAt };
    }
  }
  tasks[id] = { ...t, ...patch(now), nextId, updatedAt: now };
  return { ...d, tasks };
};

export const completeTask = (id: ID) => finish(id, (now) => ({ done: true, doneAt: now }));
export const skipTask = (id: ID) => finish(id, () => ({ deleted: true, calendarEventId: undefined }));

/** Nimmt Abhaken oder Auslassen zurück, samt der dabei angelegten Aufgabe. */
export const reopenTask = (id: ID) => (d: AppData, now: number): AppData => {
  const t = d.tasks[id];
  const next = t.nextId ? d.tasks[t.nextId] : undefined;
  const tasks = { ...d.tasks, [id]: { ...t, done: false, doneAt: undefined, deleted: undefined, nextId: undefined, updatedAt: now } };
  if (next && !next.deleted && !next.done && !next.calendarEventId) tasks[next.id] = { ...next, deleted: true, updatedAt: now };
  return { ...d, tasks };
};
