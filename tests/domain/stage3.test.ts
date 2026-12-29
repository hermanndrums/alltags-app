import { emptyData, type AppData, type Task } from '../../src/domain/types';
import { addListItem, deleteList, listNames } from '../../src/domain/lists';
import { finishPractice, minutesLabel, practiceWeek } from '../../src/domain/practice';
import { openUntil, reviewWeek } from '../../src/domain/review';
import { exerciseHistory, trainedExercises } from '../../src/domain/sport';

const MO = '2026-12-21';
const task = (id: string, date: string | null, x: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date, durationMin: 30, done: false, ...x });

test('Listen: leere bleiben sichtbar, gelöschte kommen nur mit neuem Eintrag wieder', () => {
  let d: AppData = emptyData(0);
  expect(listNames(d)).toEqual(['Einkauf', 'Ideen']);
  d = addListItem('Einkauf', 'Saiten')(d, 1);
  d = deleteList('Einkauf')(d, 2);
  expect(listNames(d)).toEqual(['Ideen']);
  expect(Object.values(d.lists).every((l) => l.deleted)).toBe(true);
  d = addListItem('Einkauf', 'Plektren')(d, 3);
  expect(listNames(d)).toEqual(['Einkauf', 'Ideen']);
});

test('Wochenrückblick: Mo–Mi gilt die letzte Woche, ab Do die laufende', () => {
  expect(reviewWeek('2026-12-23')).toEqual({ week: '2026-12-14', next: '2026-12-21' });
  expect(reviewWeek('2026-12-24')).toEqual({ week: '2026-12-21', next: '2026-12-28' });
  expect(reviewWeek('2026-12-27')).toEqual({ week: '2026-12-21', next: '2026-12-28' });
});

test('offen bis zu einem Tag: ohne erledigte, künftige und „irgendwann“', () => {
  const d = emptyData(0);
  for (const t of [task('alt', '2026-12-18'), task('heute', MO), task('morgen', '2026-12-22'), task('egal', null), task('fertig', MO, { done: true })]) d.tasks[t.id] = t;
  expect(openUntil(d, MO).map((t) => t.id)).toEqual(['alt', 'heute']);
});

test('Üben speichern zählt für die Woche und hakt die Routine „Üben“ ab', () => {
  const d = emptyData(0);
  d.routines.u = { id: 'u', updatedAt: 1, title: 'Schlagzeug üben', weekdays: [0], order: 0 };
  d.routines.x = { id: 'x', updatedAt: 1, title: 'Aufräumen', weekdays: [0], order: 1 };
  const r = finishPractice({ date: MO, minutes: 50, note: 'Rudiments' })(d, 5);
  expect(practiceWeek(r, '2026-12-24')).toEqual({ minutes: 50, days: 1 });
  expect(practiceWeek(r, '2026-12-28')).toEqual({ minutes: 0, days: 0 });
  expect(r.routineChecks[`u_${MO}`].done).toBe(true);
  expect(r.routineChecks[`x_${MO}`]).toBeUndefined();
  expect([5, 60, 80].map(minutesLabel)).toEqual(['5 min', '1 h', '1 h 20 min']);
});

test('Verlauf: bester Satz je Tag, mit Gewicht das Gewicht, sonst die Menge', () => {
  const d = emptyData(0);
  const w = (id: string, date: string, sets: [string, number, number?][]) => {
    d.workouts[id] = { id, updatedAt: 1, planId: 'p', title: 'P', date, minutes: 1, short: false, sets: sets.map(([exerciseId, amount, weight]) => ({ exerciseId, name: exerciseId, target: 10, amount, weight })) };
  };
  w('b', '2026-12-28', [['kniebeuge-kh', 8, 10], ['kniebeuge-kh', 12, 8]]);
  w('a', MO, [['kniebeuge-kh', 10, 8], ['stuetz', 30], ['stuetz', 40]]);
  const h = exerciseHistory(d, 'kniebeuge-kh');
  expect(h.unit).toBe('kg');
  expect(h.points.map((p) => [p.date, p.value])).toEqual([[MO, 8], ['2026-12-28', 10]]);
  expect(exerciseHistory(d, 'stuetz')).toMatchObject({ unit: 's', points: [{ value: 40 }] });
  expect(trainedExercises(d)).toEqual(['kniebeuge-kh', 'stuetz']);
});
