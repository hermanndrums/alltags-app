import { newId, type AppData, type ID, type ListEntry } from './types';

const DEFAULTS = ['Einkauf', 'Ideen'];

export const listItems = (d: AppData, name: string): ListEntry[] =>
  Object.values(d.lists).filter((l) => !l.deleted && l.listName === name).sort((a, b) => Number(a.done) - Number(b.done) || a.updatedAt - b.updatedAt);

/** Alle sichtbaren Listen, auch leere. */
export function listNames(d: AppData): string[] {
  const known = [...DEFAULTS, ...Object.values(d.listInfo).filter((l) => !l.deleted).map((l) => l.id)].filter((n) => !d.listInfo[n]?.hidden);
  const used = Object.values(d.lists).filter((l) => !l.deleted).map((l) => l.listName);
  return [...new Set([...known, ...used])].sort((a, b) => a.localeCompare(b, 'de'));
}

export const addList = (name: string) => (d: AppData, now: number): AppData => ({ ...d, listInfo: { ...d.listInfo, [name]: { id: name, updatedAt: now } } });

export const addListItem = (listName: string, text: string) => (d: AppData, now: number): AppData => {
  const id = newId();
  return addList(listName)({ ...d, lists: { ...d.lists, [id]: { id, listName, text, done: false, updatedAt: now } } }, now);
};

export const patchListItem = (id: ID, x: Partial<ListEntry>) => (d: AppData, now: number): AppData => ({ ...d, lists: { ...d.lists, [id]: { ...d.lists[id], ...x, updatedAt: now } } });

const removeWhere = (d: AppData, now: number, hit: (l: ListEntry) => boolean): AppData => ({
  ...d, lists: Object.fromEntries(Object.entries(d.lists).map(([id, l]) => [id, !l.deleted && hit(l) ? { ...l, deleted: true, updatedAt: now } : l])),
});
export const clearDone = (name: string) => (d: AppData, now: number) => removeWhere(d, now, (l) => l.listName === name && l.done);

/** `hidden` statt Löschmarke: Marken werden nach 90 Tagen aufgeräumt, dann kämen „Einkauf“ und „Ideen“ zurück. */
export const deleteList = (name: string) => (d: AppData, now: number): AppData => {
  const next = removeWhere(d, now, (l) => l.listName === name);
  return { ...next, listInfo: { ...next.listInfo, [name]: { id: name, hidden: true, updatedAt: now } } };
};
