import { parseQuick } from '../../src/domain/quick';

// Montag, 21. Dezember 2026
const T = '2026-12-21';
const p = (s: string) => parseQuick(s, T);

test.each([
  ['Saiten kaufen morgen 9 Uhr', { title: 'Saiten kaufen', date: '2026-12-22', time: '09:00' }],
  ['Morgen um 9 Saiten kaufen', { title: 'Saiten kaufen', date: '2026-12-22', time: '09:00' }],
  ['Zahnarzt übermorgen 14:30', { title: 'Zahnarzt', date: '2026-12-23', time: '14:30' }],
  ['Zahnarzt am Freitag um 9.30 Uhr', { title: 'Zahnarzt', date: '2026-12-25', time: '09:30' }],
  ['Probe Montag', { title: 'Probe', date: '2026-12-28' }],
  ['Steuer am 3.1.', { title: 'Steuer', date: '2027-01-03' }],
  ['Steuer 24.12.2026 halb 10', { title: 'Steuer', date: '2026-12-24', time: '09:30' }],
  ['Konzert, Samstag, 2. Januar, 19 Uhr', { title: 'Konzert', date: '2027-01-02', time: '19:00' }],
  ['Bandprobe heute 18-20 Uhr', { title: 'Bandprobe', date: T, time: '18:00', durationMin: 120 }],
  ['Probe von 14:15 bis 15:00', { title: 'Probe', time: '14:15', durationMin: 45 }],
  ['Keller aufräumen irgendwann', { title: 'Keller aufräumen', date: null }],
])('erkennt %s', (text, want) => {
  expect(p(text)).toEqual(want);
});

test.each([
  'Mama anrufen', 'Montagsprobe vorbereiten', 'Morgenroutine planen', 'Guten Morgen Karte kaufen',
  '1.5 Liter Milch', 'jeden Freitag üben', 'Rabatt um 3 Euro', 'Kapitel 2 bis 3 lesen', 'Treffen 31.2.', 'Code 25:70',
])('lässt „%s“ unverändert', (text) => {
  expect(p(text)).toEqual({ title: text });
});
