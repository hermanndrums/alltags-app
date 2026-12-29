import { addDays, mondayOf, parseISODate, toISODate, weekdayIndex } from './dates';
import { overdueTasks } from './tasks';
import type { AppData, JournalDay, Task } from './types';

/** Alles, was bis einschließlich dieses Tages offen geblieben ist. */
export const openUntil = (d: AppData, date: string): Task[] => overdueTasks(d, addDays(date, 1));

/** Montag der Woche im Rückblick und der Woche, die geplant wird. Mo–Mi holt man die letzte Woche nach. */
export function reviewWeek(today: string): { week: string; next: string } {
  const monday = toISODate(mondayOf(parseISODate(today)));
  return weekdayIndex(today) < 3 ? { week: addDays(monday, -7), next: monday } : { week: monday, next: addDays(monday, 7) };
}

export const putJournal = (date: string, x: Partial<JournalDay>) => (d: AppData, now: number): AppData => ({
  ...d, journal: { ...d.journal, [date]: { ...d.journal[date], text: d.journal[date]?.text ?? '', closed: d.journal[date]?.closed ?? false, ...x, id: date, date, updatedAt: now } },
});

export const diary = (d: AppData): JournalDay[] => Object.values(d.journal).filter((j) => !j.deleted && j.text.trim()).sort((a, b) => b.date.localeCompare(a.date));
