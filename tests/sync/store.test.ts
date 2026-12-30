import { createStore } from '../../src/sync/store';
import { AuthRequiredError } from '../../src/google/auth';
import { emptyData, type AppData } from '../../src/domain/types';
import type { DataFile } from '../../src/google/drive';

const DAY = 86_400_000;

function fakeFile(initial: AppData | null) {
  let remote = initial ? structuredClone(initial) : null;
  let version = 1;
  const f = {
    writes: 0,
    failWrite: null as Error | null,
    setRemote(d: AppData) { remote = structuredClone(d); version++; },
    get remote() { return remote; },
    find: vi.fn(async () => (remote ? { id: 'f', version: String(version) } : null)),
    create: vi.fn(async (d: AppData) => { remote = structuredClone(d); return { id: 'f', version: String(version) }; }),
    read: vi.fn(async () => ({ data: structuredClone(remote!), version: String(version) })),
    version: vi.fn(async () => String(version)),
    write: vi.fn(async (_id: string, d: AppData) => {
      if (f.failWrite) throw f.failWrite;
      f.writes++; remote = structuredClone(d); version++; return String(version);
    }),
  };
  return f satisfies DataFile & Record<string, unknown>;
}

const addInbox = (text: string, at: number) => (d: AppData) => ({
  ...d, inbox: { ...d.inbox, [text]: { id: text, updatedAt: at, text, createdAt: at, boardNote: false } },
});

let now = 1000;
beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); now = 1000; });
afterEach(() => vi.useRealTimers());
const mk = (file: ReturnType<typeof fakeFile>, online = true) =>
  createStore({ file, storage: localStorage, now: () => now, isOnline: () => online });

test('ohne Datei wird eine leere angelegt', async () => {
  const file = fakeFile(null);
  const s = mk(file);
  await s.load();
  expect(file.create).toHaveBeenCalledTimes(1);
  expect(s.status()).toBe('idle');
});

test('zwei Änderungen innerhalb einer Sekunde ergeben genau einen Schreibvorgang', async () => {
  const file = fakeFile(emptyData(0));
  const s = mk(file);
  await s.load();
  s.update(addInbox('a', 1));
  await vi.advanceTimersByTimeAsync(500);
  s.update(addInbox('b', 2));
  await vi.advanceTimersByTimeAsync(999);
  expect(file.writes).toBe(0);
  await vi.advanceTimersByTimeAsync(10);
  expect(file.writes).toBe(1);
  expect(Object.keys(file.remote!.inbox).sort()).toEqual(['a', 'b']);
});

test('geänderte Datei auf Drive wird vor dem Schreiben zusammengeführt', async () => {
  const file = fakeFile(emptyData(0));
  const s = mk(file);
  await s.load();
  file.setRemote(addInbox('vomHandy', 5)(file.remote!));
  s.update(addInbox('vomPC', 6));
  await s.flush();
  expect(file.read).toHaveBeenCalledTimes(2);
  expect(Object.keys(file.remote!.inbox).sort()).toEqual(['vomHandy', 'vomPC']);
  expect(Object.keys(s.get().inbox).sort()).toEqual(['vomHandy', 'vomPC']);
});

test('abgelaufene Anmeldung beim Speichern verliert keine Daten', async () => {
  const file = fakeFile(emptyData(0));
  const s = mk(file);
  await s.load();
  file.failWrite = new AuthRequiredError();
  s.update(addInbox('wichtig', 1));
  await s.flush();
  expect(s.status()).toBe('auth');
  expect(JSON.parse(localStorage.getItem('alltag.cache.v1')!).inbox.wichtig.text).toBe('wichtig');
  file.failWrite = null;
  await s.flush();
  expect(s.status()).toBe('idle');
  expect(file.remote!.inbox.wichtig.text).toBe('wichtig');
});

test('ungespeicherte Änderungen überleben einen Neustart', async () => {
  const file = fakeFile(emptyData(0));
  const s1 = mk(file);
  await s1.load();
  file.failWrite = new Error('Netz weg');
  s1.update(addInbox('offen', 1));
  await s1.flush();
  file.failWrite = null;
  const s2 = mk(file);
  await s2.load();
  await s2.flush();
  expect(file.remote!.inbox.offen.text).toBe('offen');
});

test('offline: weiterarbeiten, später mit Änderungen vom anderen Gerät abgleichen', async () => {
  localStorage.setItem('alltag.cache.v1', JSON.stringify(addInbox('alt', 1)(emptyData(0))));
  const file = fakeFile(addInbox('alt', 1)(emptyData(0)));
  let online = false;
  const s = createStore({ file, storage: localStorage, now: () => now, isOnline: () => online });
  await s.load();
  expect(s.status()).toBe('offline');
  expect(s.readOnly()).toBe(false);
  s.update(addInbox('unterwegs', 2));
  await vi.advanceTimersByTimeAsync(2000);
  expect(s.status()).toBe('offline');
  expect(file.find).not.toHaveBeenCalled();
  file.setRemote(addInbox('vomPC', 3)(file.remote!));
  online = true;
  await s.load();
  await s.flush();
  expect(s.status()).toBe('idle');
  expect(Object.keys(file.remote!.inbox).sort()).toEqual(['alt', 'unterwegs', 'vomPC']);
});

test('offline eingetragen und App neu gestartet: nichts geht verloren', async () => {
  const file = fakeFile(emptyData(0));
  const s0 = mk(file);
  await s0.load();
  const s1 = mk(file, false);
  await s1.load();
  s1.update(addInbox('unterwegs', 2));
  const s2 = mk(file);
  await s2.load();
  await s2.flush();
  expect(file.remote!.inbox.unterwegs).toBeDefined();
});

test('offline ganz ohne bekannten Stand: nur Ansicht', async () => {
  const s = mk(fakeFile(emptyData(0)), false);
  await s.load();
  expect(s.readOnly()).toBe(true);
  s.update(addInbox('neu', 2));
  expect(s.get().inbox.neu).toBeUndefined();
});

test('WLAN ohne Internet zählt als offline', async () => {
  const file = fakeFile(emptyData(0));
  const s = mk(file);
  await s.load();
  file.failWrite = new TypeError('Failed to fetch');
  s.update(addInbox('a', 1));
  await s.flush();
  expect(s.status()).toBe('offline');
  expect(s.readOnly()).toBe(false);
});

test('load räumt alte erledigte Aufgaben und alte Löschmarken auf', async () => {
  now = 200 * DAY;
  const d = emptyData(0);
  d.tasks.alt = { id: 'alt', updatedAt: 1, title: 'x', date: null, durationMin: 30, done: true, doneAt: now - 31 * DAY };
  d.inbox.weg = { id: 'weg', updatedAt: now - 91 * DAY, text: 'x', createdAt: 0, boardNote: false, deleted: true };
  const s = mk(fakeFile(d));
  await s.load();
  expect(s.get().tasks.alt.deleted).toBe(true);
  expect(s.get().inbox.weg).toBeUndefined();
});

test('subscribe meldet Änderungen', async () => {
  const s = mk(fakeFile(emptyData(0)));
  await s.load();
  const cb = vi.fn();
  s.subscribe(cb);
  s.update(addInbox('x', 1));
  expect(cb).toHaveBeenCalled();
});

test('Laden während eines laufenden Speicherns zeigt keinen veralteten Stand', async () => {
  const file = fakeFile(emptyData(0));
  const s = mk(file);
  await s.load();
  s.update(addInbox('a', 1));
  // Das Laden liest den Stand von vor dem Speichern, bekommt ihn aber erst danach.
  const old = { data: structuredClone(file.remote!), version: '1' };
  let open!: () => void;
  const gate = new Promise<void>((r) => { open = r; });
  file.read.mockImplementationOnce(async () => { await gate; return old; });
  const l = s.load();
  const f = s.flush();
  await vi.advanceTimersByTimeAsync(10);
  open();
  await Promise.all([l, f]);
  await vi.advanceTimersByTimeAsync(2000);
  expect(s.get().inbox.a).toBeDefined();
  expect(file.remote!.inbox.a).toBeDefined();
});
