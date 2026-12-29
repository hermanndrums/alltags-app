import { addDays, parseISODate, toISODate } from './dates';

export interface CalEvent {
  id: string;
  calendarId: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  htmlLink?: string;
  colorId?: string;
  /** Gesetzt, wenn die App den Termin aus einer Aufgabe angelegt hat. */
  taskId?: string;
}

export type LessonKind = 'Unterricht' | 'Probestunde' | 'Nachholstunde' | 'Ticket';

export interface LessonInfo {
  kind: LessonKind;
  student: string;
  cancelledBy: 'schueler' | 'lehrer' | null;
}

const LESSON_RE = /^\s*(?:(Schüler|Lehrer) abgesagt\s*[–-]\s*)?(Unterricht|Probestunde|Nachholstunde|Ticket):\s*(.+?)\s*$/;

/** Erkennt Termine, die das Unterrichtsboard in Google Kalender einträgt. */
export function parseLesson(title: string): LessonInfo | null {
  const m = LESSON_RE.exec(title);
  if (!m) return null;
  return {
    kind: m[2] as LessonKind,
    student: m[3],
    cancelledBy: m[1] === 'Schüler' ? 'schueler' : m[1] === 'Lehrer' ? 'lehrer' : null,
  };
}

export function isCancelledLesson(e: CalEvent): boolean {
  return !!parseLesson(e.title)?.cancelledBy;
}

export interface Gap {
  start: Date;
  end: Date;
  minutes: number;
}

/** Freie Zeit zwischen belegten Terminen; ganztägige und abgesagte Stunden belegen nichts. */
export function freeGaps(events: CalEvent[], minMinutes = 15): Gap[] {
  const busy = events
    .filter((e) => !e.allDay && !isCancelledLesson(e))
    .map((e) => [e.start.getTime(), e.end.getTime()] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const gaps: Gap[] = [];
  let end: number | null = null;
  for (const [s, e] of busy) {
    if (end !== null && s > end) {
      const minutes = Math.round((s - end) / 60_000);
      if (minutes >= minMinutes) gaps.push({ start: new Date(end), end: new Date(s), minutes });
    }
    end = end === null ? e : Math.max(end, e);
  }
  return gaps;
}

/** Termine eines Tages; ganztägige zählen an jedem Tag, den sie berühren. */
export function eventsOn(events: CalEvent[], iso: string): CalEvent[] {
  const start = parseISODate(iso).getTime();
  const end = parseISODate(addDays(iso, 1)).getTime();
  return events.filter((e) => (e.allDay ? e.start.getTime() < end && e.end.getTime() > start : toISODate(e.start) === iso));
}
