import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsView from '../../src/ui/SettingsView';
import { backupText } from '../../src/domain/backup';
import { emptyData, type AppData } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

const mk = (...ids: string[]): AppData => { const d = emptyData(0); for (const id of ids) d.tasks[id] = { id, updatedAt: 5, title: id, date: null, durationMin: 30, done: false }; return d; };
function open(data: AppData, o = {}) {
  const s = makeServices({ data, ...o });
  renderWith(<SettingsView />, s.services);
  return () => Object.values(s.services.store.get().tasks).filter((t) => !t.deleted).map((t) => t.id).sort();
}
const box = () => within(screen.getByRole('region', { name: 'Sicherungskopie' }));
const click = (name: string) => userEvent.click(box().getByRole('button', { name }));
const pick = (text: string) => userEvent.upload(box().getByLabelText('Kopie einlesen'), new File([text], 'kopie.json', { type: 'application/json' }));
beforeEach(() => localStorage.clear());

test('Kopie speichern lädt eine Datei mit Datum herunter und merkt sich den Tag', async () => {
  let blob: Blob | undefined; let name = '';
  URL.createObjectURL = vi.fn((b: Blob) => { blob = b; return 'blob:x'; }) as any;
  URL.revokeObjectURL = vi.fn();
  const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
  open(mk('a'));
  expect(box().getByText(/noch keine Kopie/)).toBeInTheDocument();
  await click('Kopie speichern');
  expect(name).toBe('mein-alltag-2026-12-21.json');
  expect(blob!.size).toBeGreaterThan(50);
  expect(box().getByText(/21. Dezember 2026/)).toBeInTheDocument();
  spy.mockRestore();
});

test('Fehlendes ergänzen nach Vorschau, mit Rückgängig', async () => {
  const ids = open(mk('neu'));
  await pick(backupText(mk('a', 'b'), new Date(2026, 11, 20, 9).getTime()));
  expect(await box().findByText(/Kopie vom 20. Dezember 2026/)).toBeInTheDocument();
  expect(box().getByText(/2 Aufgaben/)).toBeInTheDocument();
  expect(ids()).toEqual(['neu']);
  await click('Fehlendes ergänzen');
  expect(ids()).toEqual(['a', 'b', 'neu']);
  await click('Rückgängig');
  expect(ids()).toEqual(['neu']);
});

test('Alles ersetzen fragt nach', async () => {
  const ids = open(mk('neu'));
  await pick(backupText(mk('a'), 1));
  await userEvent.click(await box().findByRole('button', { name: 'Alles ersetzen' }));
  expect(ids()).toEqual(['neu']);
  await click('Ja, alles ersetzen');
  expect(ids()).toEqual(['a']);
});

test('falsche Datei wird abgelehnt', async () => {
  const ids = open(mk('neu'));
  await pick('hallo');
  expect(await box().findByRole('alert')).toHaveTextContent('keine Sicherungskopie');
  expect(ids()).toEqual(['neu']);
});
