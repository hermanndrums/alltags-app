import { search } from '../../src/domain/search';
import { emptyData } from '../../src/domain/types';

const d = emptyData(0);
d.tasks.a = { id: 'a', updatedAt: 1, title: 'Prüfung vorbereiten', note: 'mit Anna', date: '2026-12-21', durationMin: 30, done: false };
d.tasks.weg = { id: 'weg', updatedAt: 1, title: 'Prüfung alt', date: null, durationMin: 30, done: false, deleted: true };
d.inbox.n = { id: 'n', updatedAt: 1, text: 'Anna wegen Prüfung fragen', createdAt: 1, boardNote: false };
d.lists.l = { id: 'l', updatedAt: 1, listName: 'Konzert', text: 'Sticks', done: false };
d.journal['2026-12-20'] = { id: '2026-12-20', updatedAt: 1, date: '2026-12-20', text: 'Annas Prüfung lief gut', closed: true };
d.pieces.p = { id: 'p', updatedAt: 1, title: 'Take Five', composer: 'Paul Desmond', status: 'lerne', note: '' };
d.practice.x = { id: 'x', updatedAt: 1, date: '2026-12-19', minutes: 20, note: 'Shuffle', pieceId: 'p' };
const kinds = (q: string) => search(d, q).map((h) => `${h.kind}:${h.id}`);

test('findet in allen Bereichen, ohne Groß/Klein und Umlaute, alle Wörter', () => {
  expect(kinds('PRUFUNG anna')).toEqual(['task:a', 'note:n', 'diary:2026-12-20']);
  expect(kinds('desmond')).toEqual(['piece:p']);
  expect(kinds('konzert')).toEqual(['list:l']);
  expect(kinds('shuffle')).toEqual(['practice:x']);
});
test('leer oder nur ein Zeichen findet nichts', () => {
  expect(kinds(' ')).toEqual([]);
  expect(kinds('a')).toEqual([]);
});
