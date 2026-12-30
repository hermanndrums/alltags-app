import type { AppData, ID, Task } from '../domain/types';
import { DEFAULT_DURATION_MIN, newId } from '../domain/types';
import { completeTask, reopenTask } from '../domain/repeat';
import { checkId, isRoutineDone } from '../domain/routines';

export const patchTask = (id: ID, patch: Partial<Task>) => (d: AppData, now: number): AppData => ({
  ...d, tasks: { ...d.tasks, [id]: { ...d.tasks[id], ...patch, updatedAt: now } },
});

export const putTask = (t: Task) => (d: AppData, now: number): AppData => ({
  ...d, tasks: { ...d.tasks, [t.id]: { ...t, updatedAt: now } },
});

/** Neue Notiz im Eingang. */
export const putNote = (text: string) => (d: AppData, now: number): AppData => {
  const id = newId();
  return { ...d, inbox: { ...d.inbox, [id]: { id, text, createdAt: now, updatedAt: now, boardNote: false } } };
};

/** Macht aus einer Notiz eine Aufgabe an diesem Tag. */
export const noteToTask = (noteId: ID, date: string) => (d: AppData, now: number): AppData => {
  const id = newId();
  const note = d.inbox[noteId];
  return {
    ...d,
    tasks: { ...d.tasks, [id]: { id, title: note.text, date, durationMin: DEFAULT_DURATION_MIN, done: false, updatedAt: now } },
    inbox: { ...d.inbox, [noteId]: { ...note, deleted: true, updatedAt: now } },
  };
};

export const toggleTask = (id: ID) => (d: AppData, now: number): AppData =>
  (d.tasks[id].done ? reopenTask(id) : completeTask(id))(d, now);

export const toggleRoutine = (routineId: ID, date: string) => (d: AppData, now: number): AppData => {
  const id = checkId(routineId, date);
  return {
    ...d,
    routineChecks: { ...d.routineChecks, [id]: { id, routineId, date, done: !isRoutineDone(d, routineId, date), updatedAt: now } },
  };
};
