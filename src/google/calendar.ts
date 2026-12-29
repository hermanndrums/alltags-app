import { googleFetch } from './auth';
import { atTime, hhmm, parseISODate, toISODate } from '../domain/dates';
import type { CalEvent } from '../domain/schedule';
import type { Task } from '../domain/types';

const API = 'https://www.googleapis.com/calendar/v3';

export interface CalendarInfo { id: string; name: string; color: string; selected: boolean }

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

interface GEvent {
  id: string;
  summary?: string;
  status?: string;
  htmlLink?: string;
  colorId?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
}

const localDateTime = (d: Date) => `${toISODate(d)}T${hhmm(d)}:00`;

function eventBody(task: Task) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = atTime(task.date!, task.time!);
  const end = new Date(start.getTime() + task.durationMin * 60_000);
  return {
    summary: task.title,
    description: task.note,
    start: { dateTime: localDateTime(start), timeZone },
    end: { dateTime: localDateTime(end), timeZone },
  };
}

export function createCalendar(fetchFn: FetchFn = googleFetch) {
  async function call<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await fetchFn(url, init);
    if (!r.ok) throw new Error(`Kalender ${r.status}`);
    return r.json() as Promise<T>;
  }
  async function mutate(url: string, init: RequestInit): Promise<'ok' | 'gone'> {
    const r = await fetchFn(url, init);
    if (r.status === 404 || r.status === 410) return 'gone';
    if (!r.ok) throw new Error(`Kalender ${r.status}`);
    return 'ok';
  }
  const json = (method: string, body: unknown): RequestInit => ({
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });

  return {
    async listCalendars(): Promise<CalendarInfo[]> {
      const r = await call<{ items: { id: string; summary: string; backgroundColor: string; selected?: boolean }[] }>(
        `${API}/users/me/calendarList`,
      );
      return r.items.map((c) => ({ id: c.id, name: c.summary, color: c.backgroundColor, selected: !!c.selected }));
    },

    async listEvents(calendarIds: string[], from: Date, to: Date): Promise<CalEvent[]> {
      const out: CalEvent[] = [];
      for (const calendarId of calendarIds) {
        let pageToken: string | undefined;
        do {
          const q = new URLSearchParams({
            timeMin: from.toISOString(), timeMax: to.toISOString(),
            singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
          });
          if (pageToken) q.set('pageToken', pageToken);
          const r = await call<{ items: GEvent[]; nextPageToken?: string }>(
            `${API}/calendars/${encodeURIComponent(calendarId)}/events?${q}`,
          );
          for (const e of r.items) {
            if (e.status === 'cancelled') continue;
            const allDay = !!e.start.date;
            out.push({
              id: e.id,
              calendarId,
              title: e.summary ?? '(ohne Titel)',
              allDay,
              start: allDay ? parseISODate(e.start.date!) : new Date(e.start.dateTime!),
              end: allDay ? parseISODate(e.end.date!) : new Date(e.end.dateTime!),
              htmlLink: e.htmlLink,
              colorId: e.colorId,
              taskId: e.extendedProperties?.private?.alltagsTaskId,
            });
          }
          pageToken = r.nextPageToken;
        } while (pageToken);
      }
      return out.sort((a, b) => a.start.getTime() - b.start.getTime());
    },

    async createTaskEvent(task: Task): Promise<string> {
      const r = await call<{ id: string }>(`${API}/calendars/primary/events`, json('POST', {
        ...eventBody(task),
        ...(task.colorId && { colorId: task.colorId }),
        extendedProperties: { private: { alltagsTaskId: task.id } },
      }));
      return r.id;
    },

    /** Die Farbe geht nur auf Wunsch mit, sonst würde eine in Google gewählte Farbe überschrieben. */
    moveTaskEvent(eventId: string, task: Task, change: { color?: boolean } = {}) {
      return mutate(`${API}/calendars/primary/events/${encodeURIComponent(eventId)}`, json('PATCH', {
        ...eventBody(task),
        ...(change.color && { colorId: task.colorId ?? null }),
      }));
    },

    deleteTaskEvent(eventId: string) {
      return mutate(`${API}/calendars/primary/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
    },
  };
}

export type Calendar = ReturnType<typeof createCalendar>;
export const { listCalendars, listEvents, createTaskEvent, moveTaskEvent, deleteTaskEvent } = createCalendar();
