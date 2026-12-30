import { AuthRequiredError } from '../google/auth';
import type { DataFile } from '../google/drive';
import { mergeData, purgeTombstones } from '../domain/merge';
import { cleanupDone } from '../domain/tasks';
import { completeData, emptyData, type AppData } from '../domain/types';

export type SyncStatus = 'idle' | 'saving' | 'offline' | 'auth' | 'error';

export interface Store {
  get(): AppData;
  status(): SyncStatus;
  readOnly(): boolean;
  subscribe(cb: () => void): () => void;
  update(fn: (d: AppData, now: number) => AppData): void;
  load(): Promise<void>;
  flush(): Promise<void>;
}

const CACHE_KEY = 'alltag.cache.v1';
const DIRTY_KEY = 'alltag.dirty';
const TOMBSTONE_MS = 90 * 86_400_000;

export function createStore(deps: {
  file: DataFile;
  storage: Storage;
  now: () => number;
  debounceMs?: number;
  isOnline?: () => boolean;
}): Store {
  const debounceMs = deps.debounceMs ?? 1000;
  const isOnline = deps.isOnline ?? (() => navigator.onLine);
  const cached = deps.storage.getItem(CACHE_KEY);
  let data: AppData = cached ? completeData(JSON.parse(cached)) : emptyData(deps.now());
  let dirty = deps.storage.getItem(DIRTY_KEY) === '1';
  let changeNo = 0;
  let fileId: string | null = null;
  let knownVersion: string | null = null;
  let status: SyncStatus = 'idle';
  let readOnly = false;
  let known = cached !== null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((cb) => cb());
  const persist = () => {
    deps.storage.setItem(CACHE_KEY, JSON.stringify(data));
    deps.storage.setItem(DIRTY_KEY, dirty ? '1' : '0');
  };
  const setStatus = (s: SyncStatus) => { status = s; emit(); };
  const tidy = (d: AppData) => purgeTombstones(cleanupDone(d, deps.now()), deps.now(), TOMBSTONE_MS);
  // fetch meldet fehlendes Netz als TypeError, auch bei WLAN ohne Internet.
  const fail = (e: unknown) => setStatus(e instanceof AuthRequiredError ? 'auth' : e instanceof TypeError ? 'offline' : 'error');

  // Laden und Speichern laufen nie gleichzeitig: sonst könnte ein veralteter Lesestand
  // eine gerade gespeicherte Änderung auf dem Bildschirm überschreiben.
  let queue: Promise<void> = Promise.resolve();
  const serial = (fn: () => Promise<void>) => () => (queue = queue.then(fn, fn));

  async function doLoad() {
    if (!isOnline()) {
      // Ohne bekannten Stand wäre jede Eingabe eine zweite, leere Datenbank.
      readOnly = !known;
      setStatus('offline');
      return;
    }
    try {
      const f = await deps.file.find();
      if (!f) {
        const created = await deps.file.create(data);
        fileId = created.id;
        knownVersion = created.version;
      } else {
        const remote = await deps.file.read(f.id);
        fileId = f.id;
        knownVersion = remote.version;
        const theirs = completeData(remote.data);
        data = dirty ? mergeData(data, theirs) : theirs;
      }
      data = tidy(data);
      readOnly = false;
      known = true;
      persist();
      setStatus('idle');
      if (dirty) schedule();
    } catch (e) {
      fail(e);
    }
  }

  async function doFlush() {
    if (!dirty || !fileId || readOnly) return;
    if (!isOnline()) return setStatus('offline');
    const startedAt = changeNo;
    setStatus('saving');
    try {
      if ((await deps.file.version(fileId)) !== knownVersion) {
        const remote = await deps.file.read(fileId);
        data = mergeData(data, completeData(remote.data));
        knownVersion = remote.version;
      }
      knownVersion = await deps.file.write(fileId, data);
      if (changeNo === startedAt) dirty = false;
      persist();
      setStatus('idle');
    } catch (e) {
      fail(e);
    }
  }

  const load = serial(doLoad);
  const serialFlush = serial(doFlush);
  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    return serialFlush();
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void flush(); }, debounceMs);
  }

  return {
    get: () => data,
    status: () => status,
    readOnly: () => readOnly,
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    update(fn) {
      if (readOnly) return;
      data = fn(data, deps.now());
      dirty = true;
      changeNo++;
      persist();
      emit();
      schedule();
    },
    load,
    flush,
  };
}
