import { parseLesson, freeGaps, type CalEvent } from '../../src/domain/schedule';
import { atTime, hhmm } from '../../src/domain/dates';

const D = '2026-12-21';
let n = 0;
const ev = (from: string, to: string, title = 'Termin', allDay = false): CalEvent => ({
  id: String(n++), calendarId: 'primary', title, start: atTime(D, from), end: atTime(D, to), allDay,
});
const gaps = (evs: CalEvent[]) => freeGaps(evs).map((g) => `${hhmm(g.start)}-${hhmm(g.end)}`);

describe('parseLesson', () => {
  test('normale Stunde', () => {
    expect(parseLesson('Unterricht: Lena')).toEqual({ kind: 'Unterricht', student: 'Lena', cancelledBy: null });
  });
  test('vom Schüler abgesagt', () => {
    expect(parseLesson('Schüler abgesagt – Unterricht: Jonas')).toEqual({ kind: 'Unterricht', student: 'Jonas', cancelledBy: 'schueler' });
  });
  test('vom Lehrer abgesagte Probestunde', () => {
    expect(parseLesson('Lehrer abgesagt – Probestunde: Mia')).toEqual({ kind: 'Probestunde', student: 'Mia', cancelledBy: 'lehrer' });
  });
  test('tolerant bei Leerzeichen', () => {
    expect(parseLesson('  Nachholstunde:  Paul ')?.student).toBe('Paul');
  });
  test('Ticket', () => {
    expect(parseLesson('Ticket: Anna B.')?.kind).toBe('Ticket');
  });
  test('kein Unterricht', () => {
    expect(parseLesson('Zahnarzt')).toBeNull();
    expect(parseLesson('Unterrichtsplanung')).toBeNull();
  });
});

describe('freeGaps', () => {
  test('Lücke zwischen zwei Stunden', () => {
    expect(gaps([ev('14:00', '14:45'), ev('14:45', '15:30'), ev('16:15', '16:45')])).toEqual(['15:30-16:15']);
    expect(freeGaps([ev('14:00', '14:45'), ev('15:30', '16:00')])[0].minutes).toBe(45);
  });
  test('Lücke unter 15 Minuten zählt nicht', () => {
    expect(gaps([ev('14:00', '14:45'), ev('14:55', '15:30')])).toEqual([]);
  });
  test('genau 15 Minuten zählt', () => {
    expect(gaps([ev('14:00', '14:45'), ev('15:00', '15:30')])).toEqual(['14:45-15:00']);
  });
  test('ganztägige Termine werden ignoriert', () => {
    const allDay: CalEvent = { ...ev('00:00', '00:00', 'Heiligabend', true), end: atTime('2026-12-22', '00:00') };
    expect(gaps([allDay, ev('14:00', '14:45'), ev('16:00', '17:00')])).toEqual(['14:45-16:00']);
  });
  test('überlappende Termine ergeben keine falsche Lücke', () => {
    expect(gaps([ev('14:00', '15:00'), ev('14:30', '16:00'), ev('16:30', '17:00')])).toEqual(['16:00-16:30']);
  });
  test('Termin innerhalb eines anderen', () => {
    expect(gaps([ev('14:00', '17:00'), ev('15:00', '15:30'), ev('17:30', '18:00')])).toEqual(['17:00-17:30']);
  });
  test('abgesagte Stunde zählt als frei', () => {
    expect(gaps([ev('14:00', '14:45'), ev('14:45', '15:30', 'Schüler abgesagt – Unterricht: X'), ev('15:30', '16:00')])).toEqual(['14:45-15:30']);
  });
  test('unsortierte Eingabe', () => {
    expect(gaps([ev('16:15', '16:45'), ev('14:00', '15:30')])).toEqual(['15:30-16:15']);
  });
});
