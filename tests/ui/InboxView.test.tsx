import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InboxView from '../../src/ui/InboxView';
import CaptureSheet from '../../src/ui/CaptureSheet';
import { emptyData, type AppData } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

function withNote(text = 'Saiten nachbestellen'): AppData {
  const d = emptyData(0);
  d.inbox.n = { id: 'n', updatedAt: 1, text, createdAt: 1, boardNote: false };
  return d;
}

test('Schnell-Notiz landet im Eingang und schließt', async () => {
  const s = makeServices();
  const onClose = vi.fn();
  renderWith(<CaptureSheet onClose={onClose} />, s.services);
  await userEvent.type(screen.getByLabelText('Was möchtest du festhalten?'), 'Saiten nachbestellen');
  await userEvent.click(screen.getByRole('button', { name: 'Nur Notiz' }));
  await userEvent.click(screen.getByRole('button', { name: 'Eintragen' }));
  const items = Object.values(s.services.store.get().inbox);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ text: 'Saiten nachbestellen', boardNote: false, createdAt: 1000 });
  expect(onClose).toHaveBeenCalled();
});

test('leere Schnell-Notiz wird nicht gespeichert', async () => {
  const s = makeServices();
  renderWith(<CaptureSheet onClose={vi.fn()} />, s.services);
  await userEvent.type(screen.getByLabelText('Was möchtest du festhalten?'), '   ');
  await userEvent.click(screen.getByRole('button', { name: 'Eintragen' }));
  expect(Object.values(s.services.store.get().inbox)).toHaveLength(0);
});

test('Liste → Einkauf legt einen Listeneintrag an und leert die Notiz', async () => {
  const s = makeServices({ data: withNote() });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Liste' }));
  await userEvent.click(screen.getByRole('button', { name: 'Einkauf' }));
  const d = s.services.store.get();
  expect(Object.values(d.lists)[0]).toMatchObject({ listName: 'Einkauf', text: 'Saiten nachbestellen', done: false });
  expect(d.inbox.n.deleted).toBe(true);
  expect(within(screen.getByRole('region', { name: 'Einkauf' })).getByText('Saiten nachbestellen')).toBeInTheDocument();
});

test('neue Liste anlegen', async () => {
  const s = makeServices({ data: withNote('Vorspielabend') });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Liste' }));
  await userEvent.type(screen.getByLabelText('Neue Liste'), 'Unterrichtsideen');
  await userEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
  expect(Object.values(s.services.store.get().lists)[0].listName).toBe('Unterrichtsideen');
});

test('„Fürs Unterrichtsboard“ markiert die Notiz und zeigt den Link', async () => {
  const s = makeServices({ data: withNote('Lena braucht neue Noten') });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Fürs Unterrichtsboard' }));
  expect(s.services.store.get().inbox.n.boardNote).toBe(true);
  const board = screen.getByRole('region', { name: 'Fürs Unterrichtsboard' });
  expect(within(board).getByText('Lena braucht neue Noten')).toBeInTheDocument();
  expect(within(board).getByRole('link', { name: 'Unterrichtsboard öffnen' })).toHaveAttribute('href', 'https://claude.ai/artifact/Qv6x2wu9nzC1MyHmeJDmEY');
  await userEvent.click(within(board).getByRole('button', { name: 'Erledigt: Lena braucht neue Noten' }));
  expect(s.services.store.get().inbox.n.deleted).toBe(true);
});

test('„Aufgabe“ öffnet den Editor mit dem Text; Speichern leert die Notiz', async () => {
  const s = makeServices({ data: withNote('Steuerberater anrufen') });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Aufgabe' }));
  expect(screen.getByLabelText('Titel')).toHaveValue('Steuerberater anrufen');
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  const d = s.services.store.get();
  expect(Object.values(d.tasks)[0]).toMatchObject({ title: 'Steuerberater anrufen', date: '2026-12-21' });
  expect(d.inbox.n.deleted).toBe(true);
});

test('Editor abbrechen behält die Notiz', async () => {
  const s = makeServices({ data: withNote() });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Termin' }));
  await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
  expect(s.services.store.get().inbox.n.deleted).toBeFalsy();
});

test('Löschen entfernt die Notiz; leerer Eingang zeigt Hinweis', async () => {
  const s = makeServices({ data: withNote() });
  renderWith(<InboxView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Notiz löschen' }));
  expect(screen.getByText('Eingang leer – alles einsortiert.')).toBeInTheDocument();
});
