import type { AppData, ID, Task } from '../domain/types';
import { checkId, isRoutineDone } from '../domain/routines';

export const patchTask = (id: ID, patch: Partial<Task>) => (d: AppData, now: number): AppData => ({
  ...d, tasks: { ...d.tasks, [id]: { ...d.tasks[id], ...patch, updatedAt: now } },
});

export const putTask = (t: Task) => (d: AppData, now: number): AppData => ({
  ...d, tasks: { ...d.tasks, [t.id]: { ...t, updatedAt: now } },
});

export const toggleTask = (id: ID) => (d: AppData, now: number): AppData => {
  const done = !d.tasks[id].done;
  return patchTask(id, { done, doneAt: done ? now : undefined })(d, now);
};

export const toggleRoutine = (routineId: ID, date: string) => (d: AppData, now: number): AppData => {
  const id = checkId(routineId, date);
  return {
    ...d,
    routineChecks: { ...d.routineChecks, [id]: { id, routineId, date, done: !isRoutineDone(d, routineId, date), updatedAt: now } },
  };
};
