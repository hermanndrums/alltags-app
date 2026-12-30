import { COLLECTIONS, emptyData, type AppData, type CollectionName, type Entry } from './types';

type Rec = Record<string, Entry & { nextId?: string }>;
export interface Backup { savedAt: number; data: AppData }

const APP = 'mein-alltag';
const FORMAT = 1;
const rec = (d: AppData, c: CollectionName) => d[c] as unknown as Rec;
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Neue Daten aus einer Regel je Sammlung. */
function mapData(d: AppData, fn: (c: CollectionName) => Rec): AppData {
  return { ...d, ...Object.fromEntries(COLLECTIONS.map((c) => [c, fn(c)])) } as AppData;
}
const alive = (r: Rec): Rec => Object.fromEntries(Object.entries(r).filter(([, e]) => !e.deleted));

export function backupText(d: AppData, now: number): string {
  return JSON.stringify({ app: APP, format: FORMAT, savedAt: now, data: mapData(d, (c) => alive(rec(d, c))) }, null, 1);
}

/** Prüft die Datei gründlich: ein kaputter Eintrag würde sonst auf alle Geräte übertragen. */
export function readBackup(text: string): Backup | { error: string } {
  const broken = { error: 'Die Datei ist beschädigt und wurde nicht eingelesen.' };
  let f: unknown;
  try { f = JSON.parse(text); } catch { f = null; }
  if (!isObject(f) || f.app !== APP) return { error: 'Das ist keine Sicherungskopie dieser App.' };
  if (typeof f.format !== 'number' || f.format > FORMAT) return { error: 'Die Kopie stammt aus einer neueren Version. Bitte die App erst neu laden.' };
  if (!isObject(f.data) || typeof f.savedAt !== 'number') return broken;
  const src = f.data;
  const out = emptyData(0);
  for (const c of COLLECTIONS) {
    const r = src[c] ?? {};
    if (!isObject(r)) return broken;
    for (const [id, e] of Object.entries(r)) if (!isObject(e) || e.id !== id || typeof e.updatedAt !== 'number') return broken;
    (out as any)[c] = alive(r as unknown as Rec);
  }
  if (isObject(src.settings)) {
    const { visibleCalendarIds: v, boardUrl: b, sportGoal: g } = src.settings;
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) out.settings.visibleCalendarIds = v;
    if (typeof b === 'string' && /^https?:\/\//.test(b)) out.settings.boardUrl = b;
    if (typeof g === 'number') out.settings.sportGoal = g;
  }
  return { savedAt: f.savedAt, data: out };
}

const NAMES: [CollectionName, string, string][] = [
  ['tasks', 'Aufgabe', 'Aufgaben'], ['routines', 'Routine', 'Routinen'], ['inbox', 'Notiz', 'Notizen'], ['lists', 'Listeneintrag', 'Listeneinträge'],
  ['journal', 'Tagebucheintrag', 'Tagebucheinträge'], ['workouts', 'Training', 'Trainings'], ['pieces', 'Stück', 'Stücke'], ['practice', 'Übezeit', 'Übezeiten'],
];
export function contents(d: AppData): string[] {
  return NAMES.flatMap(([c, one, many]) => { const n = Object.keys(alive(rec(d, c))).length; return n ? [`${n} ${n === 1 ? one : many}`] : []; });
}

/** Fehlt hier oder wurde gelöscht; ausgelassene Wiederholungen zählen nicht, dort gibt es schon die nächste. */
const missing = (here: Rec, there: Rec) => Object.values(there).filter((e) => !e.deleted && (!here[e.id] || (here[e.id].deleted && !here[e.id].nextId)));
const fresh = (e: Entry | undefined, now: number) => Math.max(now, (e?.updatedAt ?? 0) + 1);

export const missingCount = (d: AppData, b: AppData) => COLLECTIONS.reduce((n, c) => n + missing(rec(d, c), rec(b, c)).length, 0);

export const addMissing = (b: AppData) => (d: AppData, now: number): AppData => mapData(d, (c) => {
  const here = rec(d, c);
  return { ...here, ...Object.fromEntries(missing(here, rec(b, c)).map((e) => [e.id, { ...e, updatedAt: fresh(here[e.id], now) }])) };
});

/** Stellt genau diesen Stand her. Alles andere wird als gelöscht markiert, damit es auch auf den anderen Geräten verschwindet. */
export const replaceAll = (b: AppData) => (d: AppData, now: number): AppData => ({
  ...mapData(d, (c) => {
    const here = rec(d, c);
    const there = alive(rec(b, c));
    return {
      ...Object.fromEntries(Object.values(here).map((e) => [e.id, e.deleted ? e : { ...e, deleted: true, updatedAt: fresh(e, now) }])),
      ...Object.fromEntries(Object.values(there).map((e) => [e.id, { ...e, updatedAt: fresh(here[e.id], now) }])),
    };
  }),
  settings: { ...b.settings, updatedAt: fresh(d.settings as unknown as Entry, now) },
});
