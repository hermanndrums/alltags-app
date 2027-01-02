import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/ui/App';
import { emptyData, type AppData, type Task } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

const D = '2026-12-21';
const click = (name: string | RegExp, root: HTMLElement = document.body) => userEvent.click(within(root).getAllByRole('button', { name })[0]);
const dialog = () => screen.getAllByRole('dialog').at(-1)!;
const task = (id: string, x: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date: D, durationMin: 30, done: false, ...x });
const weekly = { every: 1, unit: 'week' as const, from: D, slot: D };
function open(fill: (d: AppData) => void = () => {}, o: Parameters<typeof makeServices>[0] = {}) {
  const d = emptyData(0);
  fill(d);
  const s = makeServices({ data: d, ...o });
  renderWith(<App />, s.services);
  return { ...s, tasks: () => Object.values(s.services.store.get().tasks), get: () => s.services.store.get() };
}
beforeEach(() => localStorage.clear());

test('ohne Verbindung lässt sich weiter eintragen und abhaken', async () => {
  const { tasks } = open((d) => { d.tasks.Noten = task('Noten'); }, { status: 'offline', signedIn: false, session: true });
  expect(screen.getByText(/Keine Verbindung.*weiterarbeiten/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Bei Google anmelden' })).not.toBeInTheDocument();
  await click('Erledigt: Noten');
  await userEvent.type(screen.getByLabelText('Was möchtest du festhalten?'), 'Becken putzen{enter}');
  expect(tasks().map((t) => [t.title, t.done])).toEqual([['Noten', true], ['Becken putzen', false]]);
});

test('Schnelleingabe legt eine wiederkehrende Aufgabe an, abwählbar', async () => {
  const { tasks } = open();
  const input = screen.getByLabelText('Was möchtest du festhalten?');
  await userEvent.type(input, 'Rechnungen jeden Monat');
  expect(screen.getByRole('button', { name: 'Wiederholt sich: jeden Monat' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.type(input, '{enter}');
  expect(tasks()[0]).toMatchObject({ title: 'Rechnungen', date: D, repeat: { every: 1, unit: 'month', from: D, slot: D } });
  await userEvent.type(input, 'Lied jeden Tag');
  await click('Wiederholt sich: jeden Tag');
  await userEvent.type(input, '{enter}');
  expect(tasks()[1].title).toBe('Lied jeden Tag');
  expect(tasks()[1].repeat).toBeUndefined();
});

test('Editor: Wiederholung mit eigenem Abstand, Vorschau und Abhaken', async () => {
  const { tasks } = open((d) => { d.tasks.Saiten = task('Saiten'); });
  await click('Saiten');
  await click('Bearbeiten: Saiten');
  await userEvent.selectOptions(within(dialog()).getByLabelText('Wiederholen'), 'Eigener Takt');
  const n = within(dialog()).getByLabelText('Alle');
  await userEvent.clear(n);
  await userEvent.type(n, '8');
  await userEvent.selectOptions(within(dialog()).getByLabelText('Einheit'), 'Wochen');
  expect(within(dialog()).getByText(/Danach wieder am 15. Februar 2027/)).toBeInTheDocument();
  await click('Speichern', dialog());
  expect(screen.getByText('alle 8 Wochen')).toBeInTheDocument();
  await click('Erledigt: Saiten');
  expect(tasks().filter((t) => !t.done).map((t) => t.date)).toEqual(['2027-02-15']);
});

test('Editor: neuer Tag verlegt den Takt, nur Titel ändern nicht', async () => {
  const { get } = open((d) => { d.tasks.T = task('T', { repeat: { ...weekly, from: '2026-12-20', slot: '2026-12-20' } }); });
  await click('T');
  await click('Bearbeiten: T');
  await userEvent.type(within(dialog()).getByLabelText('Titel'), 'x');
  await click('Speichern', dialog());
  expect(get().tasks.T.repeat!.slot).toBe('2026-12-20');
});

test('Editor: dieses Mal auslassen oder Serie löschen', async () => {
  const { get, tasks } = open((d) => { d.tasks.T = task('T', { repeat: weekly }); });
  await click('T');
  await click('Bearbeiten: T');
  await click('Dieses Mal auslassen', dialog());
  expect(get().tasks.T.deleted).toBe(true);
  expect(tasks().filter((t) => !t.deleted).map((t) => t.date)).toEqual(['2026-12-28']);
});

test('Tagesrückblick: Wiederkehrendes auslassen und rückgängig', async () => {
  const { tasks } = open((d) => { d.tasks.T = task('T', { repeat: weekly }); });
  const live = () => tasks().filter((t) => !t.deleted).map((t) => t.date);
  await click(/^Rückblick/);
  await click('Tag abschließen');
  await click('Auslassen: T', dialog());
  expect(live()).toEqual(['2026-12-28']);
  await click('Rückgängig: T', dialog());
  expect(live()).toEqual([D]);
});

test('Suche findet und öffnet', async () => {
  open((d) => {
    d.tasks.a = task('a', { title: 'Prüfung vorbereiten' });
    d.lists.l = { id: 'l', updatedAt: 1, listName: 'Konzert', text: 'Prüfungsnoten', done: false };
  });
  await click('Suchen');
  await userEvent.type(within(dialog()).getByLabelText('Wonach suchst du?'), 'prufung');
  expect(within(dialog()).getByRole('status')).toHaveTextContent('2 Treffer');
  await click(/Prüfung vorbereiten/, dialog());
  expect(within(dialog()).getByLabelText('Titel')).toHaveValue('Prüfung vorbereiten');
  await click('Schließen', dialog());
  await click(/Prüfungsnoten/, dialog());
  expect(screen.getByRole('heading', { level: 1, name: 'Listen' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('Suche ohne Treffer sagt das', async () => {
  open();
  await click('Suchen');
  await userEvent.type(within(dialog()).getByLabelText('Wonach suchst du?'), 'xyz');
  expect(within(dialog()).getByRole('status')).toHaveTextContent('Nichts gefunden');
});
