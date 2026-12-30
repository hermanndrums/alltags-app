import { completeTask, nextSlot, reopenTask, repeatLabel, skipTask } from '../../src/domain/repeat';
import { parseQuick } from '../../src/domain/quick';
import { mergeData } from '../../src/domain/merge';
import { emptyData, type AppData, type Repeat, type Task } from '../../src/domain/types';

const at = (iso: string) => new Date(`${iso}T12:00:00`).getTime();
const rep = (every: number, unit: Repeat['unit'], from: string, slot = from): Repeat => ({ every, unit, from, slot });
const mk = (repeat: Repeat, x: Partial<Task> = {}): AppData => {
  const d = emptyData(0);
  d.tasks.t = { id: 't', updatedAt: 5, title: 'Rechnungen', date: repeat.slot, durationMin: 30, done: false, repeat, ...x };
  return d;
};
const open = (d: AppData) => Object.values(d.tasks).filter((t) => !t.deleted && !t.done);

test.each([
  [rep(1, 'month', '2026-12-01'), '2026-12-03', '2027-01-01'],
  [rep(1, 'month', '2027-01-31'), '2027-01-31', '2027-02-28'],
  [rep(1, 'month', '2027-01-31', '2027-02-28'), '2027-02-28', '2027-03-31'],
  [rep(8, 'week', '2026-12-21'), '2026-12-21', '2027-02-15'],
  [rep(1, 'day', '2026-12-21'), '2026-12-24', '2026-12-24'],
  [rep(1, 'week', '2026-12-21'), '2026-12-19', '2026-12-28'],
  [rep(12, 'month', '2028-02-29'), '2028-02-29', '2029-02-28'],
])('nächster Termin %#', (r, today, want) => expect(nextSlot(r, today)).toBe(want));

test('Abhaken legt genau eine neue Aufgabe an, ohne Kalenderverknüpfung', () => {
  const d = completeTask('t')(mk(rep(1, 'week', '2026-12-21'), { calendarEventId: 'ev', time: '10:00' }), at('2026-12-21'));
  expect(d.tasks.t.done).toBe(true);
  expect(open(d)).toEqual([expect.objectContaining({ title: 'Rechnungen', date: '2026-12-28', time: '10:00', repeat: rep(1, 'week', '2026-12-21', '2026-12-28') })]);
  expect(open(d)[0].calendarEventId).toBeUndefined();
});

test('einmal verschoben: der Takt bleibt', () => {
  const d = completeTask('t')(mk(rep(1, 'month', '2027-01-01'), { date: '2026-12-30' }), at('2026-12-30'));
  expect(open(d)[0].date).toBe('2027-02-01');
});

test('Haken zurücknehmen entfernt die neue Aufgabe, erneutes Abhaken bringt sie wieder', () => {
  const now = at('2026-12-21');
  let d = reopenTask('t')(completeTask('t')(mk(rep(1, 'week', '2026-12-21')), now), now + 1);
  expect(open(d).map((t) => t.id)).toEqual(['t']);
  d = completeTask('t')(d, now + 2);
  expect(open(d)).toHaveLength(1);
  expect(open(d)[0].date).toBe('2026-12-28');
});

test('auslassen: diese weg, nächste da', () => {
  const d = skipTask('t')(mk(rep(1, 'week', '2026-12-21')), at('2026-12-21'));
  expect(d.tasks.t.deleted).toBe(true);
  expect(open(d).map((t) => t.date)).toEqual(['2026-12-28']);
});

test('auf zwei Geräten abgehakt: keine Kopie, spätere Bearbeitung gewinnt', () => {
  const base = mk(rep(1, 'week', '2026-12-21'));
  const a = completeTask('t')(base, at('2026-12-21'));
  const id = open(a)[0].id;
  a.tasks[id] = { ...a.tasks[id], title: 'Geändert', updatedAt: at('2026-12-21') + 5 };
  const b = completeTask('t')(base, at('2026-12-22'));
  expect(open(mergeData(a, b)).map((t) => t.title)).toEqual(['Geändert']);
});

test('ohne Wiederholung bleibt Abhaken wie bisher', () => {
  const d = mk(rep(1, 'week', '2026-12-21'), { repeat: undefined });
  expect(open(completeTask('t')(d, 1))).toEqual([]);
});

test('Beschriftung', () => {
  expect([rep(1, 'day', ''), rep(1, 'week', ''), rep(8, 'week', ''), rep(1, 'month', ''), rep(12, 'month', '')].map(repeatLabel))
    .toEqual(['jeden Tag', 'jede Woche', 'alle 8 Wochen', 'jeden Monat', 'jedes Jahr']);
});

const T = '2026-12-21'; // Montag
test.each([
  ['jeden Freitag üben', { title: 'üben', date: '2026-12-25', repeat: { every: 1, unit: 'week' } }],
  ['Rechnungen schreiben jeden Monatsersten', { title: 'Rechnungen schreiben', date: '2027-01-01', repeat: { every: 1, unit: 'month' } }],
  ['Saiten wechseln alle 8 Wochen', { title: 'Saiten wechseln', repeat: { every: 8, unit: 'week' } }],
  ['Filter reinigen alle 3 Monate', { title: 'Filter reinigen', repeat: { every: 3, unit: 'month' } }],
  ['Gießen alle 3 Tage', { title: 'Gießen', repeat: { every: 3, unit: 'day' } }],
  ['Blumen gießen täglich 9 Uhr', { title: 'Blumen gießen', time: '09:00', repeat: { every: 1, unit: 'day' } }],
  ['Steuer jedes Jahr am 31.5.', { title: 'Steuer', date: '2027-05-31', repeat: { every: 12, unit: 'month' } }],
])('Schnelleingabe erkennt %s', (text, want) => expect(parseQuick(text, T)).toEqual(want));
test('Schnelleingabe: Wiederholung abgewählt lässt den Text stehen', () => {
  expect(parseQuick('jeden Freitag üben', T, false)).toEqual({ title: 'jeden Freitag üben' });
});
