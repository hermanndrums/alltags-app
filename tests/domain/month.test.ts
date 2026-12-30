import { monthOverview, shiftMonth } from '../../src/domain/month';
import { emptyData } from '../../src/domain/types';

const d = emptyData(0);
const prac = (id: string, date: string, minutes: number, x = {}) => { d.practice[id] = { id, updatedAt: 1, date, minutes, note: '', ...x }; };
prac('a', '2026-12-01', 30, { pieceId: 'p' });
prac('b', '2026-12-01', 15);
prac('c', '2026-12-20', 60, { pieceId: 'p' });
prac('weg', '2026-12-05', 500, { deleted: true });
prac('nov', '2026-11-30', 40);
d.pieces.p = { id: 'p', updatedAt: 1, title: 'Rosanna', composer: '', status: 'lerne', note: '' };
const work = (id: string, date: string, title: string) => { d.workouts[id] = { id, updatedAt: 1, planId: 'x', title, date, minutes: 25, short: false, sets: [] }; };
work('1', '2026-12-02', 'Ganzkörper'); work('2', '2026-12-09', 'Ganzkörper'); work('3', '2026-12-10', 'Rücken'); work('4', '2026-11-10', 'Rücken');
d.routines.r = { id: 'r', updatedAt: 1, title: 'Lesen', weekdays: [0, 1, 2, 3, 4, 5, 6], order: 0 };
d.routines.nie = { id: 'nie', updatedAt: 1, title: 'Nie begonnen', weekdays: [0], order: 1 };
const check = (date: string, done = true) => { d.routineChecks[`r_${date}`] = { id: `r_${date}`, routineId: 'r', date, done, updatedAt: 1 }; };
check('2026-12-10', false); check('2026-12-14'); check('2026-12-15'); check('2026-12-19');

test('Monat zählt Üben, Training und Routinen', () => {
  const m = monthOverview(d, '2026-12', '2026-12-21');
  expect(m.practice).toEqual({ minutes: 105, days: 2, pieces: [{ title: 'Rosanna', minutes: 90 }] });
  expect(m.perDay).toHaveLength(31);
  expect([m.perDay[0], m.perDay[19], m.perDay[4]]).toEqual([{ date: '2026-12-01', minutes: 45 }, { date: '2026-12-20', minutes: 60 }, { date: '2026-12-05', minutes: 0 }]);
  expect(m.training).toEqual({ count: 3, minutes: 75, plans: [{ title: 'Ganzkörper', count: 2 }, { title: 'Rücken', count: 1 }] });
});

test('Routinen zählen ab dem ersten Haken, heute erst wenn erledigt', () => {
  expect(monthOverview(d, '2026-12', '2026-12-21').routines).toEqual([{ id: 'r', title: 'Lesen', done: 3, due: 7 }]);
  check('2026-12-21');
  expect(monthOverview(d, '2026-12', '2026-12-21').routines[0]).toMatchObject({ done: 4, due: 8 });
  expect(monthOverview(d, '2026-11', '2026-12-21').routines).toEqual([]);
});

test('Monate wechseln über das Jahr', () => {
  expect([shiftMonth('2026-12', 1), shiftMonth('2027-01', -1)]).toEqual(['2027-01', '2026-12']);
});
