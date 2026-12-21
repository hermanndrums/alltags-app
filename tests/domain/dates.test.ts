import { mondayOf, toISODate, weekDates, weekdayIndex, addDays, parseISODate } from '../../src/domain/dates';
import { emptyData, BOARD_URL } from '../../src/domain/types';

test('Sonntag gehört zur Woche ab Montag', () => {
  expect(toISODate(mondayOf(new Date(2026, 11, 27)))).toBe('2026-12-21');
});

test('Montag bleibt Montag', () => {
  expect(toISODate(mondayOf(new Date(2026, 11, 21, 23, 30)))).toBe('2026-12-21');
});

test('weekDates liefert Mo bis So', () => {
  expect(weekDates(mondayOf(new Date(2026, 11, 21)))).toEqual([
    '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27',
  ]);
});

test('weekdayIndex: 0 = Montag, 6 = Sonntag', () => {
  expect(weekdayIndex('2026-12-21')).toBe(0);
  expect(weekdayIndex('2026-12-27')).toBe(6);
});

test('addDays über die Zeitumstellung', () => {
  expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
  expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
});

test('parseISODate ist lokale Mitternacht', () => {
  const d = parseISODate('2026-12-24');
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 24, 0]);
});

test('emptyData hat Board-Link und leere Sammlungen', () => {
  const d = emptyData(5);
  expect(d.settings.boardUrl).toBe('https://claude.ai/artifact/Qv6x2wu9nzC1MyHmeJDmEY');
  expect(BOARD_URL).toBe(d.settings.boardUrl);
  expect(d.schemaVersion).toBe(1);
  expect(d.tasks).toEqual({});
  expect(d.settings.visibleCalendarIds).toBeNull();
});
