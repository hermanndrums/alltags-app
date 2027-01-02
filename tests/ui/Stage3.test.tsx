import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/ui/App';
import { emptyData, type AppData, type Task } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

const D = '2026-12-21'; // Montag
const click = (name: string | RegExp, root: HTMLElement = document.body) => userEvent.click(within(root).getByRole('button', { name }));
const dialog = () => screen.getAllByRole('dialog').at(-1)!;
const task = (id: string, date: string | null, x: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date, durationMin: 30, done: false, ...x });
function open(fill: (d: AppData) => void = () => {}, now?: Date) {
  const d = emptyData(0);
  fill(d);
  const s = makeServices({ data: d });
  if (now) s.services.today = () => now;
  const view = renderWith(<App />, s.services);
  return { ...s, ...view, get: () => s.services.store.get() };
}
beforeEach(() => localStorage.clear());

test('Tagesrückblick: verschieben, streichen, rückgängig, Tagebuch speichern', async () => {
  const { get } = open((d) => { for (const t of [task('Noten', D), task('Mails', D), task('Post', D), task('Fertig', D, { done: true })]) d.tasks[t.id] = t; });
  await click(/^Rückblick/);
  await click('Tag abschließen');
  expect(within(dialog()).getByRole('list', { name: 'Geschafft' })).toHaveTextContent('Fertig');
  await click('Morgen: Noten', dialog());
  expect(get().tasks.Noten.date).toBe('2026-12-22');
  await click('Streichen: Mails', dialog());
  expect(get().tasks.Mails.deleted).toBe(true);
  await click('Rückgängig: Mails', dialog());
  expect(get().tasks.Mails.deleted).toBeFalsy();
  await click('Alles auf morgen', dialog());
  expect([get().tasks.Mails.date, get().tasks.Post.date]).toEqual(['2026-12-22', '2026-12-22']);
  await userEvent.type(within(dialog()).getByLabelText('Was ist heute passiert?'), 'Guter Tag');
  await click('Tag abschließen', dialog());
  expect(get().journal[D]).toMatchObject({ text: 'Guter Tag', closed: true });
  await click('Tagebuch');
  expect(screen.getByText('Guter Tag')).toBeInTheDocument();
});

test('Tagebuchtext bleibt auch beim Schließen mit Esc erhalten', async () => {
  const { get } = open();
  await click(/^Rückblick/);
  await click('Tag abschließen');
  await userEvent.type(within(dialog()).getByLabelText('Was ist heute passiert?'), 'Probe');
  await userEvent.keyboard('{Escape}');
  expect(get().journal[D]).toMatchObject({ text: 'Probe', closed: false });
});

test('mit dem Kalender verknüpfte Aufgaben werden nicht still verschoben', async () => {
  const { get } = open((d) => { d.tasks.T = task('T', D, { time: '14:00', calendarEventId: 'ev' }); });
  await click(/^Rückblick/);
  await click('Tag abschließen');
  expect(within(dialog()).queryByRole('button', { name: 'Morgen: T' })).not.toBeInTheDocument();
  expect(within(dialog()).queryByRole('button', { name: 'Alles auf morgen' })).not.toBeInTheDocument();
  await click('Bearbeiten: T', dialog());
  expect(within(dialog()).getByLabelText('Titel')).toHaveValue('T');
  expect(get().tasks.T.date).toBe(D);
});

test('Wochenrückblick führt durch vier Schritte', async () => {
  const { get } = open((d) => {
    d.tasks.Alt = task('Alt', '2026-12-24');
    d.tasks.Wann = task('Wann', null);
    d.tasks.Ok = task('Ok', '2026-12-22', { done: true });
    d.inbox.n = { id: 'n', updatedAt: 1, text: 'Saiten', createdAt: 1, boardNote: false };
  }, new Date(2026, 11, 27, 18));
  await click('Woche abschließen');
  expect(within(dialog()).getByText('Schritt 1 von 4')).toBeInTheDocument();
  expect(within(dialog()).getByRole('list', { name: 'Geschafft' })).toHaveTextContent('Ok');
  await click('Weiter', dialog());
  await click('Dienstag, 29. Dezember: Alt', dialog());
  expect(get().tasks.Alt.date).toBe('2026-12-29');
  await click('Weiter', dialog());
  await click('Notiz löschen', dialog());
  expect(get().inbox.n.deleted).toBe(true);
  await click('Weiter', dialog());
  await click('Montag, 28. Dezember: Wann', dialog());
  expect(get().tasks.Wann.date).toBe('2026-12-28');
  await click('Fertig', dialog());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('Wochenrückblick unter der Woche zeigt auch Liegengebliebenes von gestern', async () => {
  open((d) => { d.tasks.Gestern = task('Gestern', D); d.tasks.Heute = task('Heute', '2026-12-22'); }, new Date(2026, 11, 22, 12));
  await click(/^Rückblick/);
  await click('Woche abschließen');
  await click('Weiter', dialog());
  expect(within(dialog()).getByText('Gestern')).toBeInTheDocument();
  expect(within(dialog()).queryByText('Heute')).not.toBeInTheDocument();
});

test('Listen: anlegen, Eintrag, abhaken, aufräumen, löschen', async () => {
  const { get } = open();
  await click('Listen');
  expect(screen.getByRole('region', { name: 'Einkauf' })).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Neue Liste'), 'Konzert');
  await click('Liste anlegen');
  const list = screen.getByRole('region', { name: 'Konzert' });
  await userEvent.type(within(list).getByLabelText('Neuer Eintrag für Konzert'), 'Becken{enter}Sticks{enter}');
  await click('Erledigt: Becken', list);
  await click('Erledigte entfernen', list);
  expect(Object.values(get().lists).filter((l) => !l.deleted).map((l) => l.text)).toEqual(['Sticks']);
  await click('Liste löschen: Konzert', list);
  await click('Ja, löschen', list);
  expect(screen.queryByRole('region', { name: 'Konzert' })).not.toBeInTheDocument();
});

test('Übe-Timer läuft weiter, übersteht Neuladen und speichert Zeit und Notiz', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date(2026, 11, 21, 12));
    const { get, unmount, services } = open((d) => { d.pieces.p = { id: 'p', updatedAt: 1, title: 'Rosanna', composer: 'Toto', status: 'lerne', note: '' }; });
    fireEvent.click(screen.getByRole('button', { name: 'Üben' }));
    fireEvent.click(screen.getByRole('button', { name: /^Rosanna/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Üben: Rosanna' }));
    vi.setSystemTime(new Date(2026, 11, 21, 12, 25));
    unmount();
    renderWith(<App />, services);
    fireEvent.click(screen.getByRole('button', { name: 'Zum Übe-Timer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(screen.getByLabelText('Minuten')).toHaveValue(25);
    fireEvent.change(screen.getByLabelText('Woran hast du gearbeitet?'), { target: { value: 'Shuffle' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(Object.values(get().practice)).toEqual([expect.objectContaining({ date: D, minutes: 25, note: 'Shuffle', pieceId: 'p' })]);
    expect(screen.getByRole('region', { name: 'Übe-Timer' })).toHaveTextContent('25 min diese Woche, an 1 Tag');
    expect(screen.queryByRole('button', { name: 'Fertig' })).not.toBeInTheDocument();
  } finally { vi.useRealTimers(); }
});

test('Repertoire: Stück anlegen und Stand ändern', async () => {
  const { get } = open();
  await click('Üben');
  await click('Stück hinzufügen');
  await userEvent.type(within(dialog()).getByLabelText('Titel'), 'Take Five');
  await click('Speichern', dialog());
  await click(/^Take Five/);
  await userEvent.selectOptions(screen.getByLabelText('Stand: Take Five'), 'vorspiel');
  expect(Object.values(get().pieces)[0]).toMatchObject({ title: 'Take Five', status: 'vorspiel' });
});

test('Sportverlauf: Fortschritt je Übung mit allen Werten', async () => {
  open((d) => {
    [['a', '2026-12-14', 8], ['b', D, 10]].forEach(([id, date, weight]: any) => {
      d.workouts[id] = { id, updatedAt: 1, planId: 'p', title: 'P', date, minutes: 20, short: false, sets: [{ exerciseId: 'kniebeuge-kh', name: 'Goblet-Kniebeuge', target: 10, amount: 10, weight }] };
    });
  });
  await click('Sport');
  const box = screen.getByRole('region', { name: 'Dein Fortschritt' });
  expect(box).toHaveTextContent('8 → 10 kg');
  await click('Verlauf: Goblet-Kniebeuge', box);
  expect(within(dialog()).getByRole('img', { name: /von 8 auf 10 kg/ })).toBeInTheDocument();
  expect(within(within(dialog()).getByRole('list', { name: 'Alle Werte' })).getAllByRole('listitem')).toHaveLength(2);
});
