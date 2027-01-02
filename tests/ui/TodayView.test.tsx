import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TodayView from '../../src/ui/TodayView';
import { emptyData, type AppData, type Task } from '../../src/domain/types';
import { addDays, atTime } from '../../src/domain/dates';
import type { CalEvent } from '../../src/domain/schedule';
import { makeServices, renderWith } from './helpers';

const D = '2026-12-21';
const ev = (id: string, from: string, to: string, title: string): CalEvent => ({ id, calendarId: 'primary', title, start: atTime(D, from), end: atTime(D, to), allDay: false });
const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date: D, durationMin: 30, done: false, ...extra });

function setup(data: AppData = emptyData(0), events: CalEvent[] = []) {
  const s = makeServices({ data, events });
  renderWith(<TodayView />, s.services);
  return s;
}

test('Unterrichtsstunde verlinkt aufs Unterrichtsboard', async () => {
  setup(emptyData(0), [ev('1', '14:00', '14:45', 'Unterricht: Lena')]);
  const link = await screen.findByRole('link', { name: /Lena/ });
  expect(link).toHaveAttribute('href', 'https://claude.ai/artifact/Qv6x2wu9nzC1MyHmeJDmEY');
  expect(link).toHaveTextContent('Unterricht');
});

test('abgesagte Stunde zeigt „Schüler abgesagt“', async () => {
  setup(emptyData(0), [ev('1', '17:00', '17:45', 'Schüler abgesagt – Unterricht: Jonas')]);
  const link = await screen.findByRole('link', { name: /Jonas/ });
  expect(link).toHaveTextContent('Schüler abgesagt');
});

test('freie Lücke wird angezeigt', async () => {
  setup(emptyData(0), [ev('1', '14:00', '15:30', 'Unterricht: A'), ev('2', '16:15', '17:00', 'Unterricht: B')]);
  expect(await screen.findByText('frei 15:30–16:15')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hier einplanen' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'frei 15:30–16:15' }));
  expect(screen.getByRole('button', { name: 'Hier einplanen' })).toBeInTheDocument();
});

test('privater Termin erscheint mit Uhrzeit', async () => {
  setup(emptyData(0), [ev('1', '09:00', '09:30', 'Zahnarzt')]);
  expect(await screen.findByText('Zahnarzt')).toBeInTheDocument();
  expect(screen.getByText('09:00')).toBeInTheDocument();
});

test('Routine abhaken setzt den Haken für heute', async () => {
  const d = emptyData(0);
  d.routines.r = { id: 'r', updatedAt: 1, title: 'Morgenroutine', weekdays: [0], order: 0 };
  const { services } = setup(d);
  await userEvent.click(screen.getByRole('button', { name: /Morgenroutine/ }));
  expect(services.store.get().routineChecks['r_2026-12-21'].done).toBe(true);
  expect(screen.getByText('1 von 1')).toBeInTheDocument();
});

test('„Auf heute“ holt eine überfällige Aufgabe auf heute', async () => {
  const d = emptyData(0);
  d.tasks.alt = task('Stromrechnung', { id: 'alt', date: '2026-12-19' });
  const { services } = setup(d);
  const box = screen.getByRole('heading', { name: /Überfällig/ }).closest('section')!;
  await userEvent.click(within(box).getByRole('button', { name: 'Auf heute' }));
  expect(services.store.get().tasks.alt.date).toBe(D);
  expect(screen.queryByRole('heading', { name: /Überfällig/ })).not.toBeInTheDocument();
});

test('Aufgabe abhaken setzt done und doneAt', async () => {
  const d = emptyData(0);
  d.tasks.a = task('Mama anrufen', { id: 'a' });
  const { services } = setup(d);
  await userEvent.click(screen.getByRole('button', { name: 'Erledigt: Mama anrufen' }));
  expect(services.store.get().tasks.a.done).toBe(true);
  expect(services.store.get().tasks.a.doneAt).toBe(1000);
});

test('„In Kalender eintragen“ legt den Termin an und merkt die ID', async () => {
  const d = emptyData(0);
  d.tasks.g = task('Geschenke', { id: 'g', time: '18:30' });
  d.tasks.k = task('Kalender', { id: 'k', time: '11:00', calendarEventId: 'x' });
  d.tasks.o = task('Ohne Zeit', { id: 'o' });
  const { services, calendar } = setup(d);
  expect(screen.getByText('im Kalender')).toBeInTheDocument();
  for (const n of ['Kalender', 'Ohne Zeit']) await userEvent.click(screen.getByRole('button', { name: n }));
  expect(screen.queryByRole('button', { name: 'In Kalender eintragen' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Geschenke' }));
  await userEvent.click(screen.getByRole('button', { name: 'In Kalender eintragen' }));
  expect(calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'g' }));
  expect(services.store.get().tasks.g.calendarEventId).toBe('ev-neu');
});

test('ohne Verbindung keine Bearbeitungsknöpfe', () => {
  const d = emptyData(0);
  d.tasks.a = task('Mama anrufen', { id: 'a' });
  const s = makeServices({ data: d, readOnly: true });
  renderWith(<TodayView />, s.services);
  expect(screen.getByRole('button', { name: 'Erledigt: Mama anrufen' })).toBeDisabled();
});

test('Wochentage zeigen, was geplant ist, und wechseln den Tag', async () => {
  const d = emptyData(0);
  d.tasks.a = task('Heute dran', { id: 'a' });
  d.tasks.b = task('Noten kopieren', { id: 'b', date: '2026-12-23' });
  d.tasks.c = task('Schon fertig', { id: 'c', date: '2026-12-23', done: true });
  d.tasks.k = task('Probe', { id: 'k', date: '2026-12-23', time: '18:00', calendarEventId: 'e2' });
  const mi = (id: string, h: string, title: string): CalEvent => ({ ...ev(id, h, '19:00', title), start: atTime('2026-12-23', h), end: atTime('2026-12-23', '19:00') });
  setup(d, [mi('e1', '09:00', 'Zahnarzt'), mi('e2', '18:00', 'Probe')]);
  // Zahnarzt, Noten kopieren, Probe: der verknüpfte Termin zählt nicht doppelt
  await userEvent.click(await screen.findByRole('button', { name: 'Mittwoch, 23. Dezember, 3 geplant' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Mittwoch, 23. Dezember' })).toBeInTheDocument();
  expect(screen.getByText('Noten kopieren')).toBeInTheDocument();
  expect(screen.getByText('Zahnarzt')).toBeInTheDocument();
  expect(screen.queryByText('Heute dran')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Zurück zu heute' }));
  expect(screen.getByText('Heute dran')).toBeInTheDocument();
  expect(screen.queryByText('Zahnarzt')).not.toBeInTheDocument();
});

test('Termin über mehrere Tage erscheint an jedem Tag', async () => {
  setup(emptyData(0), [{ ...ev('u', '00:00', '00:00', 'Urlaub'), allDay: true, start: atTime(addDays(D, -1), '00:00'), end: atTime(addDays(D, 2), '00:00') }]);
  expect(await screen.findByText('Urlaub')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dienstag, 22. Dezember, 1 geplant' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mittwoch, 23. Dezember, frei' })).toBeInTheDocument();
});

test('nächste Woche blättern', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Montag, 28. Dezember' })).toBeInTheDocument();
});

test('Routinen lassen sich nicht im Voraus abhaken', async () => {
  const d = emptyData(0);
  d.routines.r = { id: 'r', updatedAt: 1, title: 'Üben', weekdays: [0, 1], order: 0 };
  setup(d);
  await userEvent.click(screen.getByRole('button', { name: /^Dienstag, 22/ }));
  expect(screen.getByRole('button', { name: 'Üben' })).toBeDisabled();
});

test('Notiz wird mit einem Klick zur Aufgabe für morgen', async () => {
  const d = emptyData(0);
  d.inbox.n = { id: 'n', updatedAt: 1, text: 'Saiten bestellen', createdAt: 1, boardNote: false };
  const { services } = setup(d);
  await userEvent.click(screen.getByRole('button', { name: /^Eingang/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Morgen erledigen: Saiten bestellen' }));
  expect(Object.values(services.store.get().tasks)).toEqual([expect.objectContaining({ title: 'Saiten bestellen', date: '2026-12-22' })]);
  expect(services.store.get().inbox.n.deleted).toBe(true);
});

test('„Termin hinzufügen“ speichert nur zusammen mit dem Kalender', async () => {
  const { calendar } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Termin hinzufügen' }));
  expect(screen.getByRole('dialog', { name: 'Neuer Termin' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Titel'), 'Zahnarzt');
  await userEvent.type(screen.getByLabelText('Uhrzeit'), '09:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  expect(calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ title: 'Zahnarzt', date: D }));
});

test('Aufgabe antippen zeigt die Aktionen, „Auf morgen“ verschiebt', async () => {
  const d = emptyData(0);
  d.tasks.a = task('Mama anrufen', { id: 'a' });
  d.tasks.k = task('Probe', { id: 'k', time: '18:00', calendarEventId: 'x' });
  const { services } = setup(d);
  expect(screen.queryByRole('button', { name: 'Bearbeiten: Mama anrufen' })).not.toBeInTheDocument();
  const row = screen.getByRole('button', { name: 'Mama anrufen' });
  await userEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Bearbeiten: Mama anrufen' }));
  expect(screen.getByLabelText('Titel')).toHaveValue('Mama anrufen');
  await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
  await userEvent.click(screen.getByRole('button', { name: 'Auf morgen: Mama anrufen' }));
  expect(services.store.get().tasks.a.date).toBe('2026-12-22');
  // Verknüpfte Aufgaben nur über den Editor verschieben, sonst passt der Kalendertermin nicht mehr.
  await userEvent.click(screen.getByRole('button', { name: 'Probe' }));
  expect(screen.queryByRole('button', { name: 'Auf morgen: Probe' })).not.toBeInTheDocument();
});

test('Wischen über die Wochenleiste blättert, ein kurzer Tipp nicht', () => {
  setup();
  const bar = screen.getByRole('group', { name: 'Tag auswählen' });
  const swipe = (from: number, to: number, y = 0) => { fireEvent.touchStart(bar, { touches: [{ clientX: from, clientY: 0 }] }); fireEvent.touchEnd(bar, { changedTouches: [{ clientX: to, clientY: y }] }); };
  swipe(200, 180);
  swipe(200, 120, 200);
  expect(screen.getByRole('heading', { level: 1, name: 'Montag, 21. Dezember' })).toBeInTheDocument();
  swipe(250, 100);
  expect(screen.getByRole('heading', { level: 1, name: 'Montag, 28. Dezember' })).toBeInTheDocument();
  swipe(100, 250);
  expect(screen.getByRole('heading', { level: 1, name: 'Montag, 21. Dezember' })).toBeInTheDocument();
});

test('Schnelleingabe auf der Übersicht zeigt ihre Knöpfe erst beim Schreiben', async () => {
  setup();
  expect(screen.queryByRole('button', { name: 'Nur Notiz' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Was möchtest du festhalten?'), 'Saiten');
  await userEvent.click(screen.getByRole('button', { name: 'Nur Notiz' }));
  await userEvent.click(screen.getByRole('button', { name: 'Eintragen' }));
  expect(screen.queryByRole('button', { name: 'Nur Notiz' })).not.toBeInTheDocument();
  expect(screen.getByText('Im Eingang notiert.')).toBeInTheDocument();
});

test('abends ist der Rückblick schon offen, tagsüber zu', async () => {
  const s = makeServices();
  const { unmount } = renderWith(<TodayView />, s.services);
  expect(screen.queryByRole('button', { name: 'Tag abschließen' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Rückblick/ }));
  expect(screen.getByRole('button', { name: 'Tag abschließen' })).toBeInTheDocument();
  unmount();
  renderWith(<TodayView />, { ...s.services, today: () => new Date(2026, 11, 21, 19) });
  expect(screen.getByRole('button', { name: 'Tag abschließen' })).toBeInTheDocument();
});
