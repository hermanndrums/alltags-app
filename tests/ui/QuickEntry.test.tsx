import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuickEntry from '../../src/ui/QuickEntry';
import CaptureSheet from '../../src/ui/CaptureSheet';
import { makeServices, renderWith } from './helpers';

const T = '2026-12-21';
function setup(defaultDate = T) {
  const s = makeServices();
  const onDone = vi.fn();
  renderWith(<QuickEntry defaultDate={defaultDate} onDone={onDone} />, s.services);
  return { ...s, onDone, tasks: () => Object.values(s.services.store.get().tasks), notes: () => Object.values(s.services.store.get().inbox) };
}
const type = (t: string) => userEvent.type(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' }), t);
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

test('Text mit Tag und Uhrzeit wird mit Enter eingetragen', async () => {
  const s = setup();
  await type('Saiten kaufen morgen 9 Uhr');
  expect(screen.getByRole('button', { name: 'Morgen, 09:00' })).toHaveAttribute('aria-pressed', 'true');
  await type('{Enter}');
  expect(s.tasks()).toEqual([expect.objectContaining({ title: 'Saiten kaufen', date: '2026-12-22', time: '09:00', done: false })]);
  expect(s.calendar.createTaskEvent).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' })).toHaveValue('');
  expect(screen.getByRole('status')).toHaveTextContent('Saiten kaufen');
  expect(s.onDone).toHaveBeenCalled();
});

test('ohne Angabe gilt der angezeigte Tag', async () => {
  const s = setup('2026-12-24');
  await type('Baum schmücken');
  await click('Eintragen');
  expect(s.tasks()[0].date).toBe('2026-12-24');
});

test('ein Knopf geht vor dem erkannten Tag', async () => {
  const s = setup();
  await type('Saiten kaufen morgen 9 Uhr');
  await click(/^Heute/);
  await click('Eintragen');
  expect(s.tasks()[0]).toMatchObject({ title: 'Saiten kaufen', date: T, time: '09:00' });
});

test('„Irgendwann“ und „Nur Notiz“ behalten den ganzen Text', async () => {
  const s = setup();
  await type('Saiten kaufen morgen 9 Uhr');
  await click('Irgendwann');
  await click('Eintragen');
  expect(s.tasks()[0]).toMatchObject({ title: 'Saiten kaufen morgen 9 Uhr', date: null });
  expect(s.tasks()[0].time).toBeUndefined();
  await type('Lena kommt morgen später');
  await click('Nur Notiz');
  await click('Eintragen');
  expect(s.tasks()).toHaveLength(1);
  expect(s.notes()[0]).toMatchObject({ text: 'Lena kommt morgen später', boardNote: false });
});

test('„Anderer Tag“ fragt nach dem Datum', async () => {
  const s = setup();
  await type('Steuer');
  await click('Anderer Tag');
  const d = screen.getByLabelText('Tag auswählen');
  await userEvent.clear(d);
  await userEvent.type(d, '2027-01-05');
  await click('Eintragen');
  expect(s.tasks()[0].date).toBe('2027-01-05');
});

test('mit Kalender: legt den Termin an, fehlt die Uhrzeit, wird gefragt', async () => {
  const s = setup();
  await type('Zahnarzt morgen');
  await click('In Google Kalender');
  await click('Eintragen');
  expect(screen.getByRole('alert')).toHaveTextContent('Uhrzeit');
  expect(s.tasks()).toHaveLength(0);
  await type(' 9 Uhr{Enter}');
  expect(s.calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ title: 'Zahnarzt', date: '2026-12-22', time: '09:00' }));
  expect(s.tasks()[0].calendarEventId).toBe('ev-neu');
});

test('Kalender antwortet nicht: Aufgabe bleibt, Hinweis erscheint, Fenster bleibt offen', async () => {
  const s = setup();
  s.calendar.createTaskEvent.mockRejectedValueOnce(new Error('weg'));
  await type('Zahnarzt morgen 9 Uhr');
  await click('In Google Kalender');
  await click('Eintragen');
  expect(await screen.findByRole('alert')).toHaveTextContent('gespeichert');
  expect(s.tasks()).toHaveLength(1);
  expect(s.onDone).not.toHaveBeenCalled();
});

test('leerer Text oder nur eine Uhrzeit wird nicht gespeichert', async () => {
  const s = setup();
  await click('Eintragen');
  expect(screen.getByRole('alert')).toBeInTheDocument();
  await type('morgen 9 Uhr{Enter}');
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(s.tasks()).toHaveLength(0);
});

test('„Mehr Angaben“ öffnet das Formular vorausgefüllt', async () => {
  const s = setup();
  await type('Zahnarzt morgen 9 Uhr');
  await click('Mehr Angaben');
  expect(screen.getByLabelText('Titel')).toHaveValue('Zahnarzt');
  expect(screen.getByLabelText('Uhrzeit')).toHaveValue('09:00');
  await click('Speichern');
  expect(s.tasks()).toHaveLength(1);
  expect(s.onDone).toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' })).toHaveValue('');
});

test('Fenster: Esc schließt, Tab bleibt im Fenster', async () => {
  const onClose = vi.fn();
  renderWith(<><button>draußen</button><CaptureSheet onClose={onClose} /></>, makeServices().services);
  expect(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' })).toHaveFocus();
  for (let i = 0; i < 15; i++) {
    await userEvent.tab();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  }
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Esc schließt nur das oberste Fenster', async () => {
  const onClose = vi.fn();
  renderWith(<CaptureSheet onClose={onClose} />, makeServices().services);
  await type('Zahnarzt');
  await click('Mehr Angaben');
  expect(screen.getAllByRole('dialog')).toHaveLength(2);
  await userEvent.keyboard('{Escape}');
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(onClose).not.toHaveBeenCalled();
});

test('Farbauswahl erscheint erst mit „In Google Kalender“ und gilt für den Termin', async () => {
  const s = setup();
  await type('Zahnarzt morgen 9 Uhr');
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  await click('In Google Kalender');
  await userEvent.click(screen.getByRole('radio', { name: 'Banane' }));
  await click('Eintragen');
  expect(s.calendar.createTaskEvent).toHaveBeenCalledWith(expect.objectContaining({ colorId: '5' }));
});
