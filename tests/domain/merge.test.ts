import { mergeData, purgeTombstones } from '../../src/domain/merge';
import { emptyData, type AppData, type Task } from '../../src/domain/types';

const task = (id: string, updatedAt: number, extra: Partial<Task> = {}): Task => ({
  id, updatedAt, title: id, date: null, durationMin: 30, done: false, ...extra,
});
const withTasks = (...ts: Task[]): AppData => ({ ...emptyData(0), tasks: Object.fromEntries(ts.map((t) => [t.id, t])) });
const DAY = 86_400_000;

test('Einträge, die nur auf einer Seite existieren, bleiben erhalten', () => {
  const r = mergeData(withTasks(task('a', 1)), withTasks(task('b', 1)));
  expect(Object.keys(r.tasks).sort()).toEqual(['a', 'b']);
});

test('jüngere lokale Änderung gewinnt', () => {
  const r = mergeData(withTasks(task('a', 200, { title: 'lokal' })), withTasks(task('a', 100, { title: 'entfernt' })));
  expect(r.tasks.a.title).toBe('lokal');
});

test('jüngere entfernte Änderung gewinnt', () => {
  const r = mergeData(withTasks(task('a', 100, { title: 'lokal' })), withTasks(task('a', 200, { title: 'entfernt' })));
  expect(r.tasks.a.title).toBe('entfernt');
});

test('bei gleichem Zeitstempel gewinnt die entfernte Version', () => {
  const r = mergeData(withTasks(task('a', 100, { title: 'lokal' })), withTasks(task('a', 100, { title: 'entfernt' })));
  expect(r.tasks.a.title).toBe('entfernt');
});

test('entfernte Löschung wird nicht durch ältere lokale Bearbeitung wiederbelebt', () => {
  const r = mergeData(withTasks(task('a', 250, { title: 'bearbeitet' })), withTasks(task('a', 300, { deleted: true })));
  expect(r.tasks.a.deleted).toBe(true);
});

test('jüngere Bearbeitung schlägt ältere Löschung', () => {
  const r = mergeData(withTasks(task('a', 300, { deleted: true })), withTasks(task('a', 350, { title: 'neu' })));
  expect(r.tasks.a.deleted).toBeFalsy();
  expect(r.tasks.a.title).toBe('neu');
});

test('alle Sammlungen werden zusammengeführt', () => {
  const local = emptyData(0);
  local.inbox.x = { id: 'x', updatedAt: 1, text: 'Notiz', createdAt: 1, boardNote: false };
  const remote = emptyData(0);
  remote.routines.r = { id: 'r', updatedAt: 1, title: 'Sport', weekdays: [0], order: 0 };
  const r = mergeData(local, remote);
  expect(r.inbox.x.text).toBe('Notiz');
  expect(r.routines.r.title).toBe('Sport');
});

test('Einstellungen: jüngeres updatedAt gewinnt als Ganzes', () => {
  const local = emptyData(10);
  local.settings.boardUrl = 'lokal';
  const remote = emptyData(5);
  remote.settings.boardUrl = 'entfernt';
  expect(mergeData(local, remote).settings.boardUrl).toBe('lokal');
  expect(mergeData(remote, local).settings.boardUrl).toBe('lokal');
});

test('purgeTombstones entfernt nur alte Löschmarken', () => {
  const now = 100 * DAY;
  const d = withTasks(task('alt', now - 91 * DAY, { deleted: true }), task('jung', now - 89 * DAY, { deleted: true }), task('lebt', 0));
  const r = purgeTombstones(d, now, 90 * DAY);
  expect(Object.keys(r.tasks).sort()).toEqual(['jung', 'lebt']);
});
