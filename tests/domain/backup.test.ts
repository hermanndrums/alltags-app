import { addMissing, backupText, contents, missingCount, readBackup, replaceAll } from '../../src/domain/backup';
import { mergeData } from '../../src/domain/merge';
import { emptyData, type AppData } from '../../src/domain/types';

const t = (id: string, x = {}) => ({ id, updatedAt: 5, title: id, date: null, durationMin: 30, done: false, ...x });
const mk = (...ids: string[]): AppData => { const d = emptyData(0); for (const id of ids) d.tasks[id] = t(id); return d; };
const live = (d: AppData) => Object.values(d.tasks).filter((x) => !x.deleted).map((x) => x.title).sort();
const read = (text: string) => { const r = readBackup(text); if ('error' in r) throw new Error(r.error); return r; };

test('hin und zurück: alles da, Gelöschtes bleibt draußen', () => {
  const d = mk('a', 'b');
  d.tasks.weg = t('weg', { deleted: true });
  d.journal['2026-12-30'] = { id: '2026-12-30', updatedAt: 1, date: '2026-12-30', text: 'Schön', closed: true };
  const b = read(backupText(d, 1234));
  expect(b.savedAt).toBe(1234);
  expect(live(b.data)).toEqual(['a', 'b']);
  expect(b.data.tasks.weg).toBeUndefined();
  expect(b.data.journal).toEqual(d.journal);
  expect(contents(b.data)).toEqual(['2 Aufgaben', '1 Tagebucheintrag']);
});

test.each([
  ['kein JSON', 'hallo'],
  ['fremde Datei', '{"a":1}'],
  ['Liste statt Daten', '[]'],
  ['kaputter Eintrag', JSON.stringify({ app: 'mein-alltag', format: 1, savedAt: 1, data: { ...emptyData(0), tasks: { a: null } } })],
  ['falsche ID', JSON.stringify({ app: 'mein-alltag', format: 1, savedAt: 1, data: { ...emptyData(0), tasks: { a: t('b') } } })],
  ['neueres Format', JSON.stringify({ app: 'mein-alltag', format: 2, savedAt: 1, data: emptyData(0) })],
])('lehnt ab: %s', (_n, text) => expect(readBackup(text)).toHaveProperty('error'));

test('ältere Kopie ohne neue Bereiche wird ergänzt, fremde Bereiche und Links nicht übernommen', () => {
  const { practice: _p, ...old } = mk('a');
  const b = read(JSON.stringify({ app: 'mein-alltag', format: 1, savedAt: 1, data: { ...old, quatsch: 1, settings: { ...old.settings, boardUrl: 'javascript:alert(1)' } } }));
  expect(b.data.practice).toEqual({});
  expect(b.data).not.toHaveProperty('quatsch');
  expect(b.data.settings.boardUrl).toBe(emptyData(0).settings.boardUrl);
});

test('Fehlendes ergänzen: Gelöschtes zurück, Vorhandenes und Ausgelassenes unberührt', () => {
  const now = mk('a', 'neu');
  now.tasks.a.title = 'a geändert';
  now.tasks.b = t('b', { deleted: true, updatedAt: 99 });
  now.tasks.aus = t('aus', { deleted: true, nextId: 'aus~x' });
  const b = mk('a', 'b', 'c', 'aus');
  expect(missingCount(now, b)).toBe(2);
  const r = addMissing(b)(now, 50);
  expect(live(r)).toEqual(['a geändert', 'b', 'c', 'neu']);
  expect(live(mergeData(r, now))).toEqual(live(r)); // setzt sich auch auf anderen Geräten durch
});

test('ersetzen: genau der Stand der Kopie, auch auf anderen Geräten, und rückgängig', () => {
  const before = mk('a', 'neu');
  before.tasks.a.title = 'a geändert';
  const r = replaceAll(mk('a', 'b'))(before, 50);
  expect(live(r)).toEqual(['a', 'b']);
  expect(live(mergeData(before, r))).toEqual(['a', 'b']);
  expect(live(replaceAll(before)(r, 60))).toEqual(['a geändert', 'neu']);
});
