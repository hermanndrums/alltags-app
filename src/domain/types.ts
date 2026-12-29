export type ID = string;

export interface Entry {
  id: ID;
  updatedAt: number;
  deleted?: boolean;
}

export interface Task extends Entry {
  title: string;
  /** 'YYYY-MM-DD' oder null = „Irgendwann“ */
  date: string | null;
  /** 'HH:MM' */
  time?: string;
  durationMin: number;
  note?: string;
  done: boolean;
  doneAt?: number;
  calendarEventId?: string;
  /** Terminfarbe in Google Kalender ('1'–'11'); fehlt = Farbe des Kalenders. */
  colorId?: string;
}

export interface Routine extends Entry {
  title: string;
  /** 0 = Mo … 6 = So */
  weekdays: number[];
  order: number;
}

/** id = `${routineId}_${date}` */
export interface RoutineCheck extends Entry {
  routineId: ID;
  date: string;
  done: boolean;
}

export interface InboxItem extends Entry {
  text: string;
  createdAt: number;
  boardNote: boolean;
}

export interface ListEntry extends Entry {
  listName: string;
  text: string;
  done: boolean;
}

export interface Settings {
  updatedAt: number;
  visibleCalendarIds: string[] | null;
  boardUrl: string;
}

export interface AppData {
  schemaVersion: 1;
  tasks: Record<ID, Task>;
  routines: Record<ID, Routine>;
  routineChecks: Record<ID, RoutineCheck>;
  inbox: Record<ID, InboxItem>;
  lists: Record<ID, ListEntry>;
  settings: Settings;
}

export const COLLECTIONS = ['tasks', 'routines', 'routineChecks', 'inbox', 'lists'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

export const BOARD_URL = 'https://claude.ai/artifact/Qv6x2wu9nzC1MyHmeJDmEY';
export const DEFAULT_DURATION_MIN = 30;

export function emptyData(now: number): AppData {
  return {
    schemaVersion: 1,
    tasks: {},
    routines: {},
    routineChecks: {},
    inbox: {},
    lists: {},
    settings: { updatedAt: now, visibleCalendarIds: null, boardUrl: BOARD_URL },
  };
}

export function newId(): string {
  return crypto.randomUUID();
}
