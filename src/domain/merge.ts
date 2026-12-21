import { COLLECTIONS, type AppData, type Entry } from './types';

function mergeRecords<T extends Entry>(local: Record<string, T>, remote: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = { ...remote };
  for (const [id, l] of Object.entries(local)) {
    const r = remote[id];
    if (!r || l.updatedAt > r.updatedAt) out[id] = l;
  }
  return out;
}

/** Führt zwei Stände pro Eintrag zusammen: jüngeres updatedAt gewinnt, bei Gleichstand die entfernte Seite. */
export function mergeData(local: AppData, remote: AppData): AppData {
  const out = { ...remote } as AppData;
  for (const c of COLLECTIONS) {
    (out as any)[c] = mergeRecords((local as any)[c] ?? {}, (remote as any)[c] ?? {});
  }
  out.settings = local.settings.updatedAt > remote.settings.updatedAt ? local.settings : remote.settings;
  return out;
}

/** Entfernt Löschmarken, die älter als maxAgeMs sind. */
export function purgeTombstones(data: AppData, now: number, maxAgeMs: number): AppData {
  const out = { ...data } as AppData;
  for (const c of COLLECTIONS) {
    const rec = (data as any)[c] as Record<string, Entry>;
    (out as any)[c] = Object.fromEntries(
      Object.entries(rec).filter(([, e]) => !(e.deleted && e.updatedAt < now - maxAgeMs)),
    );
  }
  return out;
}
