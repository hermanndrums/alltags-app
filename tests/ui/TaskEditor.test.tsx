import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskEditor from '../../src/ui/TaskEditor';
import { emptyData, type Task } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

const linked: Task = { id: 'a', updatedAt: 1, title: 'Steuer', date: '2026-12-21', time: '11:00', durationMin: 30, done: false, calendarEventId: 'ev1' };

function setup(task?: Task, props: Partial<Parameters<typeof TaskEditor>[0]> = {}) {
  const d = emptyData(0);
  if (task) d.tasks[task.id] = task;
  const s = makeServices({ data: d });
  const onClose = vi.fn();
  renderWith(<TaskEditor taskId={task?.id} onClose={onClose} {...props} />, s.services);
  return { ...s, onClose };
}

test('neue Aufgabe speichern', async () => {
  const { services, onClose } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.type(screen.getByLabelText('Titel'), 'Mama anrufen');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  const tasks = Object.values(services.store.get().tasks);
  expect(tasks).toHaveLength(1);
  expect(tasks[0]).toMatchObject({ title: 'Mama anrufen', date: '2026-12-21', durationMin: 30, done: false });
  expect(onClose).toHaveBeenCalled();
});

test('leerer Titel wird nicht gespeichert', async () => {
  const { services } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(Object.values(services.store.get().tasks)).toHaveLength(0);
});

test('„Irgendwann“ speichert ohne Tag', async () => {
  const { services } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.type(screen.getByLabelText('Titel'), 'Fotos');
  await userEvent.click(screen.getByLabelText('Irgendwann'));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(Object.values(services.store.get().tasks)[0].date).toBeNull();
});

test('verknüpfte Aufgabe verschieben: Rückfrage, Ja verschiebt den Termin', async () => {
  const { services, calendar } = setup(linked);
  const time = screen.getByLabelText('Uhrzeit');
  await userEvent.clear(time);
  await userEvent.type(time, '14:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(screen.getByText('Termin im Kalender auch verschieben?')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
  expect(calendar.moveTaskEvent).toHaveBeenCalledWith('ev1', expect.objectContaining({ time: '14:00' }));
  expect(services.store.get().tasks.a.time).toBe('14:00');
});

test('verknüpfte Aufgabe verschieben: Nein lässt den Termin in Ruhe', async () => {
  const { services, calendar } = setup(linked);
  const time = screen.getByLabelText('Uhrzeit');
  await userEvent.clear(time);
  await userEvent.type(time, '14:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await userEvent.click(screen.getByRole('button', { name: 'Nein' }));
  expect(calendar.moveTaskEvent).not.toHaveBeenCalled();
  expect(services.store.get().tasks.a.time).toBe('14:00');
  expect(services.store.get().tasks.a.calendarEventId).toBe('ev1');
});

test('Titel ändern ohne Zeitänderung fragt nicht nach', async () => {
  const { calendar, onClose } = setup(linked);
  await userEvent.type(screen.getByLabelText('Titel'), '!');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(screen.queryByText('Termin im Kalender auch verschieben?')).not.toBeInTheDocument();
  expect(calendar.moveTaskEvent).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});

test('schon gelöschter Kalendertermin: Verknüpfung entfällt, Hinweis erscheint', async () => {
  const { services, calendar } = setup(linked);
  calendar.moveTaskEvent.mockResolvedValueOnce('gone');
  const time = screen.getByLabelText('Uhrzeit');
  await userEvent.clear(time);
  await userEvent.type(time, '14:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
  expect(await screen.findByText('Termin war im Kalender schon gelöscht.')).toBeInTheDocument();
  expect(services.store.get().tasks.a.calendarEventId).toBeUndefined();
});

test('verknüpfte Aufgabe löschen fragt nach dem Kalendertermin', async () => {
  const { services, calendar } = setup(linked);
  await userEvent.click(screen.getByRole('button', { name: 'Löschen' }));
  expect(screen.getByText('Termin im Kalender auch löschen?')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
  expect(calendar.deleteTaskEvent).toHaveBeenCalledWith('ev1');
  expect(services.store.get().tasks.a.deleted).toBe(true);
});

test('„Speichern + in Kalender“ ist immer da und fragt nach einer fehlenden Uhrzeit', async () => {
  const { services, calendar, onClose } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.type(screen.getByLabelText('Titel'), 'Zahnarzt');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Uhrzeit');
  expect(Object.values(services.store.get().tasks)).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText('Uhrzeit'), '11:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  expect(calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ title: 'Zahnarzt', time: '11:00' }));
  expect(Object.values(services.store.get().tasks)[0].calendarEventId).toBe('ev-neu');
});

test('halb eingetippte Uhrzeit (14:--) wird nicht stillschweigend verworfen', async () => {
  const { services, onClose } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.type(screen.getByLabelText('Titel'), 'Zahnarzt');
  // So meldet der Browser eine Uhrzeit ohne Minuten: Wert leer, badInput gesetzt.
  Object.defineProperty(screen.getByLabelText('Uhrzeit'), 'validity', { value: { badInput: true }, configurable: true });
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Minuten');
  expect(Object.values(services.store.get().tasks)).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
});

test('ohne gültigen Tag wird nicht gespeichert', async () => {
  const { services } = setup(undefined, { initial: { date: '2026-12-21' } });
  await userEvent.type(screen.getByLabelText('Titel'), 'Zahnarzt');
  await userEvent.clear(screen.getByLabelText('Tag'));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Tag');
  expect(Object.values(services.store.get().tasks)).toHaveLength(0);
});

test('erneuter Versuch nach Kalender-Fehler legt keine zweite Aufgabe an', async () => {
  const { services, calendar } = setup(undefined, { initial: { date: '2026-12-21' } });
  calendar.createTaskEvent.mockRejectedValueOnce(new Error('weg'));
  await userEvent.type(screen.getByLabelText('Titel'), 'Probe');
  await userEvent.type(screen.getByLabelText('Uhrzeit'), '10:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  const tasks = Object.values(services.store.get().tasks);
  expect(tasks).toHaveLength(1);
  expect(tasks[0].calendarEventId).toBe('ev-neu');
});

test('Titel ändern bei nicht erreichbarem Kalender: Änderung bleibt gespeichert', async () => {
  const { services, calendar } = setup(linked);
  calendar.moveTaskEvent.mockRejectedValueOnce(new Error('weg'));
  const input = screen.getByLabelText('Titel');
  await userEvent.clear(input);
  await userEvent.type(input, 'Steuererklärung');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(services.store.get().tasks.a.title).toBe('Steuererklärung');
  expect(await screen.findByRole('alert')).toHaveTextContent('gespeichert');
});

test('Uhrzeit entfernt: Rückfrage spricht vom Löschen des Termins', async () => {
  const { services, calendar } = setup(linked);
  await userEvent.clear(screen.getByLabelText('Uhrzeit'));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(screen.getByText('Termin im Kalender auch löschen?')).toBeInTheDocument();
  expect(screen.queryByText('Termin im Kalender auch verschieben?')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
  expect(calendar.deleteTaskEvent).toHaveBeenCalledWith('ev1');
  expect(services.store.get().tasks.a.calendarEventId).toBeUndefined();
});

test('Farbe wählen: neuer Termin bekommt sie, die Aufgabe merkt sie sich', async () => {
  const { services, calendar } = setup(undefined, { initial: { date: '2026-12-21', time: '09:00', title: 'Zahnarzt' } });
  expect(screen.getByRole('radio', { name: 'Kalenderfarbe' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: 'Tomate' }));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern + in Kalender' }));
  expect(calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ colorId: '11' }));
  expect(Object.values(services.store.get().tasks)[0].colorId).toBe('11');
});

test('Farbe eines eingetragenen Termins ändern braucht keine Rückfrage', async () => {
  const { calendar, onClose } = setup(linked);
  await userEvent.click(screen.getByRole('radio', { name: 'Basilikum' }));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(calendar.moveTaskEvent).toHaveBeenCalledWith('ev1', expect.objectContaining({ colorId: '10' }), { color: true });
  expect(onClose).toHaveBeenCalled();
});

test('Termin nicht mitverschieben: auch die neue Farbe bleibt weg', async () => {
  const { services, calendar } = setup(linked);
  await userEvent.click(screen.getByRole('radio', { name: 'Basilikum' }));
  await userEvent.clear(screen.getByLabelText('Uhrzeit'));
  await userEvent.type(screen.getByLabelText('Uhrzeit'), '12:00');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await userEvent.click(screen.getByRole('button', { name: 'Nein' }));
  expect(calendar.moveTaskEvent).not.toHaveBeenCalled();
  expect(services.store.get().tasks.a).toMatchObject({ time: '12:00' });
  expect(services.store.get().tasks.a.colorId).toBeUndefined();
});

test('Farbwechsel klappt nicht: der zweite Versuch überträgt die Farbe trotzdem', async () => {
  const { services, calendar } = setup(linked);
  calendar.moveTaskEvent.mockRejectedValueOnce(new Error('weg'));
  await userEvent.click(screen.getByRole('radio', { name: 'Basilikum' }));
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(calendar.moveTaskEvent).toHaveBeenLastCalledWith('ev1', expect.objectContaining({ colorId: '10' }), { color: true });
  expect(services.store.get().tasks.a.colorId).toBe('10');
});
