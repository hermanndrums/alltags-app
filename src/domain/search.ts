import { minutesLabel } from './practice';
import type { AppData, Entry, ID } from './types';

export type HitKind = 'task' | 'note' | 'list' | 'diary' | 'piece' | 'practice';
export interface Hit { kind: HitKind; id: ID; title: string; sub: string; date?: string | null; done?: boolean }

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').toLowerCase();
const live = <T extends Entry>(r: Record<ID, T>) => Object.values(r).filter((x) => !x.deleted);
const latest = (a: Hit, b: Hit) => Number(!!a.done) - Number(!!b.done) || (b.date ?? '').localeCompare(a.date ?? '');

/** Alle Wörter müssen vorkommen; Groß- und Kleinschreibung und Umlautpunkte sind egal. */
export function search(d: AppData, query: string): Hit[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.join('').length < 2) return [];
  const has = (...texts: (string | undefined)[]) => { const all = plain(texts.filter(Boolean).join(' ')); return words.every((w) => all.includes(w)); };
  const piece = (id?: ID) => (id ? d.pieces[id]?.title : undefined);
  return [
    ...live(d.tasks).filter((t) => has(t.title, t.note)).map((t): Hit => ({ kind: 'task', id: t.id, title: t.title, sub: t.note ?? '', date: t.date, done: t.done })).sort(latest),
    ...live(d.inbox).filter((n) => has(n.text)).map((n): Hit => ({ kind: 'note', id: n.id, title: n.text, sub: n.boardNote ? 'Fürs Unterrichtsboard' : '' })),
    ...live(d.lists).filter((l) => has(l.text, l.listName)).map((l): Hit => ({ kind: 'list', id: l.id, title: l.text, sub: l.listName, done: l.done })).sort(latest),
    ...live(d.journal).filter((j) => j.text && has(j.text)).map((j): Hit => ({ kind: 'diary', id: j.id, title: j.text, sub: '', date: j.date })).sort(latest),
    ...live(d.pieces).filter((p) => has(p.title, p.composer, p.note)).map((p): Hit => ({ kind: 'piece', id: p.id, title: p.title, sub: [p.composer, p.note].filter(Boolean).join(' · ') })),
    ...live(d.practice).filter((p) => p.note && has(p.note)).map((p): Hit => ({ kind: 'practice', id: p.id, title: p.note, sub: [minutesLabel(p.minutes), piece(p.pieceId)].filter(Boolean).join(' · '), date: p.date })).sort(latest),
  ];
}
