import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/ui/App';
import { emptyData, type AppData } from '../../src/domain/types';
import { START_PLANS, exercises, plans } from '../../src/domain/sport';
import { atTime } from '../../src/domain/dates';
import { makeServices, renderWith } from './helpers';

const D = '2026-12-21'; // Montag
const click = (name: string | RegExp, root: HTMLElement = document.body) => userEvent.click(within(root).getByRole('button', { name }));
const dialog = () => screen.getAllByRole('dialog').at(-1)!;

function withMonday(): AppData {
  const d = emptyData(0);
  d.plans['start-ganz'] = { ...START_PLANS[0], updatedAt: 1, weekdays: [0] };
  return d;
}
function open(data = withMonday(), events: any[] = []) {
  const s = makeServices({ data, events });
  const view = renderWith(<App />, s.services);
  return { ...s, ...view, get: () => s.services.store.get() };
}
beforeEach(() => localStorage.clear());

test('Übung antippen: Bilder, Schritte und YouTube-Link', async () => {
  open();
  await click('Sport');
  await click(/^Goblet-Kniebeuge/);
  const box = dialog();
  expect(within(box).getByRole('img', { name: /Start/ })).toBeInTheDocument();
  expect(within(box).getByRole('img', { name: /Ende/ })).toBeInTheDocument();
  expect(within(within(box).getByRole('list', { name: 'Schritt für Schritt' })).getAllByRole('listitem')).toHaveLength(4);
  expect(within(box).getByRole('link', { name: /YouTube/ })).toHaveAttribute('href', expect.stringContaining('youtube.com/results?search_query=Goblet-Kniebeuge'));
  await click(/^Kniebeuge mit Band/, box);
  expect(within(dialog()).getByRole('heading', { name: 'Kniebeuge mit Band' })).toBeInTheDocument();
});

test('eigenen YouTube-Link hinterlegen, ungültiger wird abgelehnt', async () => {
  const { get } = open();
  await click('Sport');
  await click(/^Goblet-Kniebeuge/);
  await click('Bearbeiten', dialog());
  const field = within(dialog()).getByLabelText(/YouTube-Link/);
  await userEvent.type(field, 'quatsch');
  await click('Speichern', dialog());
  expect(within(dialog()).getByRole('alert')).toHaveTextContent('https://');
  await userEvent.clear(field);
  await userEvent.type(field, 'https://youtu.be/abc');
  await click('Speichern', dialog());
  expect(get().exercises['kniebeuge-kh'].video).toBe('https://youtu.be/abc');
  expect(within(dialog()).getByRole('link', { name: /YouTube/ })).toHaveAttribute('href', 'https://youtu.be/abc');
});

test('Übungen nach Gerät filtern und suchen', async () => {
  open();
  await click('Sport');
  const lib = screen.getByRole('region', { name: 'Übungen' });
  await click('Bänder', lib);
  expect(within(lib).queryByRole('button', { name: /^Goblet-Kniebeuge/ })).not.toBeInTheDocument();
  expect(within(lib).getByRole('button', { name: /^Kniebeuge mit Band/ })).toBeInTheDocument();
  await userEvent.type(within(lib).getByRole('searchbox'), 'gibtsnicht');
  expect(within(lib).getByText('Keine Übung gefunden.')).toBeInTheDocument();
});

test('eigene Übung anlegen', async () => {
  const { get } = open();
  await click('Sport');
  await click('Eigene Übung anlegen');
  await userEvent.type(within(dialog()).getByLabelText('Name'), 'Wandsitz');
  await userEvent.type(within(dialog()).getByLabelText(/Schritte/), 'An die Wand lehnen{enter}Halten');
  await click('Speichern', dialog());
  const e = exercises(get()).find((x) => x.name === 'Wandsitz')!;
  expect(e.steps).toEqual(['An die Wand lehnen', 'Halten']);
});

test('Plan bearbeiten: Tag wählen, Übung gegen Bandvariante tauschen, speichern', async () => {
  const { get } = open(emptyData(0));
  await click('Sport');
  await click(/^Ganzkörper/);
  await click('Bearbeiten: Ganzkörper');
  await click('Mittwoch', dialog());
  await userEvent.selectOptions(within(dialog()).getByLabelText('Variante für Übung 1'), 'kniebeuge-band');
  await click('Mehr Sätze: Kniebeuge mit Band', dialog());
  await click('Speichern', dialog());
  const p = get().plans['start-ganz'];
  expect(p.weekdays).toEqual([2]);
  expect(p.items[0]).toMatchObject({ exerciseId: 'kniebeuge-band', sets: 4 });
});

test('Plan ohne Übungen lässt sich nicht speichern; mitgelieferter Plan lässt sich entfernen', async () => {
  const { get } = open(emptyData(0));
  await click('Sport');
  await click('Neuer Plan');
  await userEvent.type(within(dialog()).getByLabelText('Name'), 'Leer');
  await click('Speichern', dialog());
  expect(within(dialog()).getByRole('alert')).toBeInTheDocument();
  await click('Schließen', dialog());
  await click(/^Laufband .*Übung/);
  await click('Bearbeiten: Laufband');
  await click('Plan löschen', dialog());
  await click('Ja, löschen', dialog());
  expect(plans(get()).some((p) => p.id === 'start-ausdauer')).toBe(false);
});

test('Training von der Übersicht: Sätze abhaken, Gerät wechseln, speichern', async () => {
  const d = withMonday();
  d.plans['start-ganz'].items = d.plans['start-ganz'].items.slice(0, 2);
  d.routines.s = { id: 's', updatedAt: 1, title: 'Sport', weekdays: [0], order: 0 };
  const { get } = open(d);
  await click('Training starten: Ganzkörper');
  expect(within(dialog()).getByText('Übung 1 von 2')).toBeInTheDocument();
  await userEvent.type(within(dialog()).getByLabelText(/Gewicht/), '8');
  await click('Satz 1 geschafft', dialog());
  expect(within(dialog()).getByRole('timer')).toHaveTextContent('1:00');
  await click('Überspringen', dialog());
  await click(/^Eigengewicht/, dialog());
  expect(within(dialog()).getByRole('heading', { name: 'Kniebeuge' })).toBeInTheDocument();
  await click('Satz 2 geschafft', dialog());
  await click('Beenden', dialog());
  await click('Speichern und beenden', dialog());
  const w = Object.values(get().workouts);
  expect(w).toHaveLength(1);
  expect(w[0].sets.map((s) => [s.exerciseId, s.weight])).toEqual([['kniebeuge-kh', 8], ['kniebeuge', undefined]]);
  expect(get().routineChecks[`s_${D}`].done).toBe(true);
  expect(screen.getByText('Geschafft')).toBeInTheDocument();
});

test('alle weiteren Übungen auf Bänder umstellen', async () => {
  open();
  await click('Training starten: Ganzkörper');
  await click(/^Bänder/, dialog());
  await click('Alle weiteren Übungen auch mit Bändern', dialog());
  await click(/^Nächste Übung/, dialog());
  expect(within(dialog()).getByRole('heading', { name: 'Brustdrücken mit Band' })).toBeInTheDocument();
});

test('laufendes Training übersteht Neuladen; ohne Satz wird nichts gespeichert', async () => {
  const { unmount, services, get } = open();
  await click('Training starten: Ganzkörper');
  await click('Satz 1 geschafft', dialog());
  unmount();
  renderWith(<App />, services);
  await click('Training fortsetzen');
  expect(within(dialog()).getByRole('button', { name: 'Satz 2 geschafft' })).toBeInTheDocument();
  await click('Satz 1 zurücknehmen', dialog());
  await click('Beenden', dialog());
  expect(within(dialog()).queryByRole('button', { name: 'Speichern und beenden' })).not.toBeInTheDocument();
  await click('Verwerfen', dialog());
  expect(get().workouts).toEqual({});
  expect(screen.queryByRole('button', { name: 'Training fortsetzen' })).not.toBeInTheDocument();
});

test('Zeitübung zählt herunter und hakt den Satz selbst ab', async () => {
  vi.useFakeTimers();
  try {
    const d = withMonday();
    d.plans['start-ganz'].items = [{ id: 'x', exerciseId: 'stuetz', sets: 2, target: 30, rest: 45 }];
    open(d);
    fireEvent.click(screen.getByRole('button', { name: 'Training starten: Ganzkörper' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Zeit starten' }));
    expect(within(dialog()).getByRole('timer')).toHaveTextContent('0:30');
    act(() => { vi.advanceTimersByTime(31_000); });
    expect(within(dialog()).getByRole('button', { name: 'Satz 1 zurücknehmen' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Pause')).toBeInTheDocument();
  } finally { vi.useRealTimers(); }
});

test('auf morgen verschieben', async () => {
  const { get } = open();
  await click(/^Ganzkörper/);
  await click('Auf morgen: Ganzkörper');
  expect(get().planDays[`start-ganz_${D}`].on).toBe(false);
  expect(get().planDays['start-ganz_2026-12-22'].on).toBe(true);
  expect(screen.queryByRole('button', { name: 'Training starten: Ganzkörper' })).not.toBeInTheDocument();
});

test('einplanen, verschieben und ausfallen lassen bleibt in der App, nichts geht an Google Kalender', async () => {
  const { get, calendar } = open(emptyData(0));
  await click('Sport');
  await click(/^Ganzkörper/);
  await click('Einplanen: Ganzkörper');
  expect(within(dialog()).queryByText(/Kalender/)).not.toBeInTheDocument();
  fireEvent.change(within(dialog()).getByLabelText(/Uhrzeit/), { target: { value: '17:00' } });
  await click('Einplanen', dialog());
  expect(get().planDays[`start-ganz_${D}`]).toMatchObject({ on: true, time: '17:00' });
  await click('Heute');
  await click(/^Ganzkörper/);
  await click('Verschieben: Ganzkörper');
  fireEvent.change(within(dialog()).getByLabelText('Tag'), { target: { value: '2026-12-23' } });
  await click('Speichern', dialog());
  expect(get().planDays['start-ganz_2026-12-23']).toMatchObject({ on: true, time: '17:00' });
  await click(/^Mittwoch, 23/);
  await click(/^Ganzkörper/);
  await click('Verschieben: Ganzkörper');
  await click('Diesmal ausfallen lassen', dialog());
  expect(get().planDays['start-ganz_2026-12-23'].on).toBe(false);
  for (const f of [calendar.createTaskEvent, calendar.moveTaskEvent, calendar.deleteTaskEvent]) expect(f).not.toHaveBeenCalled();
});

test('Lücke zwischen Stunden schlägt den kurzen Ausgleich vor', async () => {
  const ev = (id: string, a: string, b: string) => ({ id, calendarId: 'p', title: 'Unterricht: A', start: atTime(D, a), end: atTime(D, b), allDay: false });
  open(emptyData(0), [ev('1', '14:00', '14:45'), ev('2', '15:00', '15:45')]);
  await userEvent.click(await screen.findByRole('button', { name: 'frei 14:45–15:00' }));
  await click(/min Musiker-Ausgleich/);
  expect(within(dialog()).getByText('Übung 1 von 5')).toBeInTheDocument();
});

test('Wochenansicht zeigt das geplante Training', async () => {
  open();
  await click('Woche');
  const day = screen.getByRole('region', { name: /Montag, 21/ });
  expect(within(day).getByRole('button', { name: /Training: Ganzkörper/ })).toBeInTheDocument();
});

test('Wochenziel ändern', async () => {
  const { get } = open();
  await click('Sport');
  expect(screen.getByText('Diese Woche: 0 von 3')).toBeInTheDocument();
  await click('Ziel erhöhen');
  expect(get().settings.sportGoal).toBe(4);
});
