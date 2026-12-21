import type { AppData, Task } from './types';

const CLEANUP_MS = 30 * 86_400_000;
const live = (d: AppData) => Object.values(d.tasks).filter((t) => !t.deleted);

/** Aufgaben eines Tages: mit Uhrzeit (nach Zeit), dann ohne, erledigte zuletzt. */
export function tasksForDay(data: AppData, date: string): Task[] {
  const rank = (t: Task) => (t.done ? 2 : t.time ? 0 : 1);
  return live(data)
    .filter((t) => t.date === date)
    .sort((a, b) => rank(a) - rank(b) || (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title));
}

export function overdueTasks(data: AppData, today: string): Task[] {
  return live(data)
    .filter((t) => !t.done && t.date !== null && t.date < today)
    .sort((a, b) => a.date!.localeCompare(b.date!));
}

export function somedayTasks(data: AppData): Task[] {
  return live(data).filter((t) => t.date === null && !t.done);
}

export function cleanupDone(data: AppData, now: number): AppData {
  const tasks = { ...data.tasks };
  for (const t of Object.values(tasks)) {
    if (!t.deleted && t.done && t.doneAt !== undefined && t.doneAt < now - CLEANUP_MS) {
      tasks[t.id] = { ...t, deleted: true, updatedAt: now };
    }
  }
  return { ...data, tasks };
}
