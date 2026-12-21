import { routinesDueOn, isRoutineDone, routineWeekStat } from '../../src/domain/routines';
import { emptyData, type AppData, type Routine } from '../../src/domain/types';

const r = (id: string, weekdays: number[], order = 0, extra: Partial<Routine> = {}): Routine => ({ id, updatedAt: 1, title: id, weekdays, order, ...extra });
function data(routines: Routine[], checks: [string, string, boolean][] = []): AppData {
  const d = emptyData(0);
  for (const x of routines) d.routines[x.id] = x;
  for (const [rid, date, done] of checks) d.routineChecks[`${rid}_${date}`] = { id: `${rid}_${date}`, updatedAt: 1, routineId: rid, date, done };
  return d;
}

test('routinesDueOn beachtet die Wochentage', () => {
  const d = data([r('sport', [0, 2, 4])]);
  expect(routinesDueOn(d, '2026-12-22')).toEqual([]);
  expect(routinesDueOn(d, '2026-12-23').map((x) => x.id)).toEqual(['sport']);
});

test('routinesDueOn sortiert nach order und ohne gelöschte', () => {
  const d = data([r('b', [0], 2), r('a', [0], 1), r('weg', [0], 0, { deleted: true })]);
  expect(routinesDueOn(d, '2026-12-21').map((x) => x.id)).toEqual(['a', 'b']);
});

test('Haken gilt nur für seinen Tag', () => {
  const d = data([r('x', [0, 1])], [['x', '2026-12-21', true]]);
  expect(isRoutineDone(d, 'x', '2026-12-21')).toBe(true);
  expect(isRoutineDone(d, 'x', '2026-12-22')).toBe(false);
});

test('routineWeekStat zählt nur fällige Tage bis heute', () => {
  const d = data([r('sport', [0, 2, 4])], [['sport', '2026-12-21', true]]);
  expect(routineWeekStat(d, 'sport', '2026-12-23')).toEqual({ done: 1, due: 2 });
});

test('routineWeekStat zählt keine Haken der Vorwoche', () => {
  const d = data([r('x', [0, 1, 2, 3, 4, 5, 6])], [['x', '2026-12-20', true], ['x', '2026-12-21', true]]);
  expect(routineWeekStat(d, 'x', '2026-12-21')).toEqual({ done: 1, due: 1 });
});
