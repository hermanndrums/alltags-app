import { mondayOf, parseISODate, weekDates } from './dates';
import { checkMatching } from './routines';
import { newId, type AppData, type Piece, type PieceStatus, type Practice } from './types';

export const STATUSES: { id: PieceStatus; label: string }[] = [
  { id: 'lerne', label: 'Lerne ich' }, { id: 'kann', label: 'Kann ich' }, { id: 'vorspiel', label: 'Vorspielbereit' },
];

export const livePieces = (d: AppData): Piece[] => Object.values(d.pieces).filter((p) => !p.deleted).sort((a, b) => a.title.localeCompare(b.title, 'de'));

export const practiceLog = (d: AppData): Practice[] =>
  Object.values(d.practice).filter((p) => !p.deleted).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);

export function practiceWeek(d: AppData, date: string): { minutes: number; days: number } {
  const week = weekDates(mondayOf(parseISODate(date)));
  const list = practiceLog(d).filter((p) => week.includes(p.date));
  return { minutes: list.reduce((s, p) => s + p.minutes, 0), days: new Set(list.map((p) => p.date)).size };
}

/** Speichert eine Übezeit und hakt eine Routine mit „üben“ im Namen ab. */
export const finishPractice = (p: Omit<Practice, 'id' | 'updatedAt'>) => (d: AppData, now: number): AppData => {
  const id = newId();
  return { ...d, routineChecks: checkMatching(d, p.date, /(^|\s)üben(\s|$)/i, now), practice: { ...d.practice, [id]: { ...p, id, updatedAt: now } } };
};

export function minutesLabel(n: number): string {
  const h = Math.floor(n / 60), m = n % 60;
  return !h ? `${m} min` : m ? `${h} h ${m} min` : `${h} h`;
}
