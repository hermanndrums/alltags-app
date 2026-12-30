export type ID = string;

export interface Entry {
  id: ID;
  updatedAt: number;
  deleted?: boolean;
}

/** Wiederholung: `from` gibt den Takt vor, `slot` ist der Termin dieser Aufgabe darin (bleibt beim Verschieben). */
export interface Repeat { every: number; unit: 'day' | 'week' | 'month'; from: string; slot: string }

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
  repeat?: Repeat;
  /** Beim Abhaken angelegte nächste Aufgabe. */
  nextId?: ID;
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

/** id = Name der Liste; hält auch leere Listen sichtbar. */
export interface ListInfo extends Entry { hidden?: boolean }

/** Tagebuch und Tagesrückblick; id = Datum */
export interface JournalDay extends Entry {
  date: string;
  text: string;
  /** Tag abgeschlossen */
  closed: boolean;
}

export type PieceStatus = 'lerne' | 'kann' | 'vorspiel';

export interface Piece extends Entry {
  title: string;
  composer: string;
  status: PieceStatus;
  note: string;
}

export interface Practice extends Entry {
  date: string;
  minutes: number;
  note: string;
  pieceId?: ID;
}

export type Gear = 'hanteln' | 'baender' | 'eigengewicht' | 'laufband';

export interface Exercise extends Entry {
  name: string;
  area: string;
  gear: Gear;
  /** Benötigtes Material, z. B. „Kurzhantel und Bank“ */
  tools: string;
  /** Übungen mit gleicher Bewegung sind gegeneinander austauschbar. */
  movement: ID;
  unit: 'wdh' | 'sek' | 'min';
  target: number;
  steps: string[];
  watch: string;
  /** Start- und Endbild (Kurzschrift, siehe Figure); leer bei eigenen Übungen. */
  art: string[];
  /** Eigener YouTube-Link */
  video?: string;
}

export interface PlanItem { id: ID; exerciseId: ID; sets: number; target: number; rest: number }

export interface Plan extends Entry {
  title: string;
  /** 0 = Mo … 6 = So */
  weekdays: number[];
  items: PlanItem[];
  order: number;
  /** Kurzer Ausgleich für zwischendurch; zählt nicht zum Wochenziel. */
  short?: boolean;
  /** Mitgelieferter Plan, den der Nutzer entfernt hat (Löschmarken würden irgendwann aufgeräumt). */
  hidden?: boolean;
}

/** Ausnahme vom Wochentag: an diesem Datum doch oder doch nicht. id = `${planId}_${date}` */
export interface PlanDay extends Entry {
  planId: ID;
  date: string;
  on: boolean;
  time?: string;
}

export interface WorkoutSet { exerciseId: ID; name: string; target: number; amount: number; weight?: number }

export interface Workout extends Entry {
  planId: ID;
  title: string;
  date: string;
  minutes: number;
  short: boolean;
  sets: WorkoutSet[];
}

export interface Settings {
  updatedAt: number;
  visibleCalendarIds: string[] | null;
  boardUrl: string;
  /** Trainings pro Woche */
  sportGoal?: number;
}

export interface AppData {
  schemaVersion: 1;
  tasks: Record<ID, Task>;
  routines: Record<ID, Routine>;
  routineChecks: Record<ID, RoutineCheck>;
  inbox: Record<ID, InboxItem>;
  lists: Record<ID, ListEntry>;
  exercises: Record<ID, Exercise>;
  plans: Record<ID, Plan>;
  planDays: Record<ID, PlanDay>;
  workouts: Record<ID, Workout>;
  listInfo: Record<ID, ListInfo>;
  journal: Record<ID, JournalDay>;
  pieces: Record<ID, Piece>;
  practice: Record<ID, Practice>;
  settings: Settings;
}

export const COLLECTIONS = ['tasks', 'routines', 'routineChecks', 'inbox', 'lists', 'exercises', 'plans', 'planDays', 'workouts', 'listInfo', 'journal', 'pieces', 'practice'] as const;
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
    exercises: {},
    plans: {},
    planDays: {},
    workouts: {},
    listInfo: {},
    journal: {},
    pieces: {},
    practice: {},
    settings: { updatedAt: now, visibleCalendarIds: null, boardUrl: BOARD_URL },
  };
}

/** Ergänzt Sammlungen, die es in älteren Dateien noch nicht gab. */
export function completeData(d: AppData): AppData {
  return { ...emptyData(0), ...d };
}

export function newId(): string {
  return crypto.randomUUID();
}
