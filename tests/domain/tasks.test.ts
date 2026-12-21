import { tasksForDay, overdueTasks, somedayTasks, cleanupDone } from '../../src/domain/tasks';
import { emptyData, type AppData, type Task } from '../../src/domain/types';

const t = (id: string, extra: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date: '2026-12-21', durationMin: 30, done: false, ...extra });
const data = (...ts: Task[]): AppData => ({ ...emptyData(0), tasks: Object.fromEntries(ts.map((x) => [x.id, x])) });
const DAY = 86_400_000;

test('overdueTasks: nur offene Aufgaben vor heute', () => {
  const d = data(t('offen', { date: '2026-12-19' }), t('erledigt', { date: '2026-12-19', done: true }), t('heute'));
  expect(overdueTasks(d, '2026-12-21').map((x) => x.id)).toEqual(['offen']);
});

test('tasksForDay sortiert: Uhrzeit, ohne Uhrzeit, erledigt', () => {
  const d = data(t('ohne'), t('16', { time: '16:00' }), t('09', { time: '09:00' }), t('fertig', { done: true, time: '08:00' }), t('morgen', { date: '2026-12-22' }));
  expect(tasksForDay(d, '2026-12-21').map((x) => x.id)).toEqual(['09', '16', 'ohne', 'fertig']);
});

test('gelöschte Aufgaben erscheinen nirgends', () => {
  const d = data(t('weg', { deleted: true }), t('alt', { date: '2026-12-01', deleted: true }), t('irgendwann', { date: null, deleted: true }));
  expect(tasksForDay(d, '2026-12-21')).toEqual([]);
  expect(overdueTasks(d, '2026-12-21')).toEqual([]);
  expect(somedayTasks(d)).toEqual([]);
});

test('somedayTasks: offene Aufgaben ohne Tag', () => {
  const d = data(t('a', { date: null }), t('b', { date: null, done: true }), t('c'));
  expect(somedayTasks(d).map((x) => x.id)).toEqual(['a']);
});

test('cleanupDone räumt erledigte Aufgaben nach 30 Tagen auf', () => {
  const now = 100 * DAY;
  const d = data(t('alt', { done: true, doneAt: now - 31 * DAY }), t('jung', { done: true, doneAt: now - 29 * DAY }));
  const r = cleanupDone(d, now);
  expect(r.tasks.alt.deleted).toBe(true);
  expect(r.tasks.alt.updatedAt).toBe(now);
  expect(r.tasks.jung.deleted).toBeFalsy();
});
