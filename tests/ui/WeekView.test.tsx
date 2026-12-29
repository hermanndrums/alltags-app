import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WeekView from '../../src/ui/WeekView';
import { emptyData, type AppData, type Task } from '../../src/domain/types';
import { atTime, parseISODate } from '../../src/domain/dates';
import type { CalEvent } from '../../src/domain/schedule';
import { makeServices, renderWith } from './helpers';

let n = 0;
const ev = (date: string, from: string, to: string, title: string): CalEvent => ({ id: String(n++), calendarId: 'primary', title, start: atTime(date, from), end: atTime(date, to), allDay: false });
const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, updatedAt: 1, title: id, date: '2026-12-21', durationMin: 30, done: false, ...extra });

function setup(data: AppData = emptyData(0), events: CalEvent[] = []) {
  const s = makeServices({ data, events });
  renderWith(<WeekView />, s.services);
  return s;
}
const day = (label: RegExp) => screen.getByRole('region', { name: label });

test('Unterricht wird pro Tag zusammengefasst, Absagen zählen nicht', async () => {
  const D = '2026-12-21';
  setup(emptyData(0), [
    ev(D, '14:00', '14:45', 'Unterricht: A'), ev(D, '14:45', '15:30', 'Unterricht: B'),
    ev(D, '16:15', '16:45', 'Probestunde: C'), ev(D, '17:00', '17:45', 'Schüler abgesagt – Unterricht: D'),
    ev(D, '17:45', '18:30', 'Unterricht: E'), ev(D, '09:00', '09:30', 'Zahnarzt'),
  ]);
  const mo = day(/Montag/);
  expect(await within(mo).findByText('Unterricht · 4 Stunden · 14:00–18:30')).toBeInTheDocument();
  expect(within(mo).getByText('09:00 Zahnarzt')).toBeInTheDocument();
});

test('eine Stunde in der Einzahl', async () => {
  setup(emptyData(0), [ev('2026-12-22', '15:00', '15:45', 'Unterricht: A')]);
  expect(await within(day(/Dienstag/)).findByText('Unterricht · 1 Stunde · 15:00–15:45')).toBeInTheDocument();
});

test('ganztägiger Termin erscheint an jedem seiner Tage', async () => {
  const e: CalEvent = { id: 'x', calendarId: 'p', title: 'Weihnachten', allDay: true, start: parseISODate('2026-12-25'), end: parseISODate('2026-12-27') };
  setup(emptyData(0), [e]);
  expect(await within(day(/Freitag/)).findByText('Weihnachten')).toBeInTheDocument();
  expect(within(day(/Samstag/)).getByText('Weihnachten')).toBeInTheDocument();
  expect(within(day(/Sonntag/)).queryByText('Weihnachten')).not.toBeInTheDocument();
});

test('„Verschieben auf…“ legt die Aufgabe auf einen anderen Tag', async () => {
  const d = emptyData(0);
  d.tasks.a = task('Paket abholen', { id: 'a' });
  const { services } = setup(d);
  await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Paket abholen' }));
  await userEvent.click(screen.getByRole('button', { name: /^Mi/ }));
  expect(services.store.get().tasks.a.date).toBe('2026-12-23');
  expect(within(day(/Mittwoch/)).getByText('Paket abholen')).toBeInTheDocument();
});

test('„Irgendwann“ zeigt Aufgaben ohne Tag und nimmt verschobene auf', async () => {
  const d = emptyData(0);
  d.tasks.f = task('Fotos sortieren', { id: 'f', date: null });
  d.tasks.p = task('Paket', { id: 'p' });
  const { services } = setup(d);
  expect(within(day(/Irgendwann/)).getByText('Fotos sortieren')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Paket' }));
  await userEvent.click(screen.getByRole('button', { name: 'Irgendwann' }));
  expect(services.store.get().tasks.p.date).toBeNull();
});

test('vor und zurück zwischen Wochen', async () => {
  setup();
  expect(screen.getByText('21. Dez. – 27. Dez.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }));
  expect(screen.getByText('28. Dez. – 3. Jan.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Vorige Woche' }));
  await userEvent.click(screen.getByRole('button', { name: 'Vorige Woche' }));
  expect(screen.getByText('14. Dez. – 20. Dez.')).toBeInTheDocument();
});

describe('verknüpfte Aufgabe in der Woche verschieben', () => {
  const linkedData = () => {
    const d = emptyData(0);
    d.tasks.s = task('Steuer', { id: 's', time: '11:00', calendarEventId: 'ev1' });
    return d;
  };

  test('Ja verschiebt auch den Kalendertermin', async () => {
    const { services, calendar } = setup(linkedData());
    await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Steuer' }));
    await userEvent.click(screen.getByRole('button', { name: /^Mi/ }));
    expect(screen.getByText('Termin im Kalender auch verschieben?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
    expect(calendar.moveTaskEvent).toHaveBeenCalledWith('ev1', expect.objectContaining({ date: '2026-12-23', time: '11:00' }));
    expect(services.store.get().tasks.s.date).toBe('2026-12-23');
  });

  test('Nein verschiebt nur die Aufgabe', async () => {
    const { services, calendar } = setup(linkedData());
    await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Steuer' }));
    await userEvent.click(screen.getByRole('button', { name: /^Mi/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Nein' }));
    expect(calendar.moveTaskEvent).not.toHaveBeenCalled();
    expect(services.store.get().tasks.s.date).toBe('2026-12-23');
  });

  test('nach „Irgendwann“: Rückfrage zum Löschen, Ja löscht den Termin', async () => {
    const { services, calendar } = setup(linkedData());
    await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Steuer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Irgendwann' }));
    expect(screen.getByText('Termin im Kalender auch löschen?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
    expect(calendar.deleteTaskEvent).toHaveBeenCalledWith('ev1');
    const t = services.store.get().tasks.s;
    expect(t.date).toBeNull();
    expect(t.calendarEventId).toBeUndefined();
  });

  test('Kalender nicht erreichbar: Aufgabe ist trotzdem verschoben, Hinweis erscheint', async () => {
    const { services, calendar } = setup(linkedData());
    calendar.moveTaskEvent.mockRejectedValueOnce(new Error('weg'));
    await userEvent.click(screen.getByRole('button', { name: 'Verschieben: Steuer' }));
    await userEvent.click(screen.getByRole('button', { name: /^Mi/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Ja' }));
    expect(services.store.get().tasks.s.date).toBe('2026-12-23');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

test('„+“ an einem Tag legt dort eine neue Aufgabe an', async () => {
  const { services } = setup();
  await userEvent.click(within(day(/Mittwoch/)).getByRole('button', { name: 'Aufgabe am Mittwoch, 23. Dezember anlegen' }));
  expect(screen.getByRole('dialog', { name: 'Neue Aufgabe' })).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Titel'), 'Noten kopieren');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(Object.values(services.store.get().tasks)).toMatchObject([{ title: 'Noten kopieren', date: '2026-12-23' }]);
  expect(within(day(/Mittwoch/)).getByText('Noten kopieren')).toBeInTheDocument();
});

test('„+“ bei Irgendwann legt eine Aufgabe ohne Tag an', async () => {
  const { services } = setup();
  await userEvent.click(within(day(/Irgendwann/)).getByRole('button', { name: 'Aufgabe ohne festen Tag anlegen' }));
  await userEvent.type(screen.getByLabelText('Titel'), 'Keller aufräumen');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(Object.values(services.store.get().tasks)).toMatchObject([{ title: 'Keller aufräumen', date: null }]);
});

test('ohne Verbindung ist das Anlegen in der Woche gesperrt', () => {
  renderWith(<WeekView />, makeServices({ readOnly: true }).services);
  expect(within(day(/Mittwoch/)).getByRole('button', { name: /anlegen/ })).toBeDisabled();
  expect(within(day(/Irgendwann/)).getByRole('button', { name: /anlegen/ })).toBeDisabled();
});
