import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsView from '../../src/ui/SettingsView';
import { makeServices, renderWith } from './helpers';

function setup() {
  const s = makeServices();
  s.calendar.listCalendars.mockResolvedValue([
    { id: 'me', name: 'Ich', color: '#1', selected: true },
    { id: 'ub', name: 'Unterricht', color: '#2', selected: true },
    { id: 'fei', name: 'Feiertage', color: '#3', selected: false },
  ]);
  renderWith(<SettingsView />, s.services);
  return s;
}

test('Standard: in Google sichtbare Kalender sind angehakt', async () => {
  setup();
  expect(await screen.findByLabelText('Ich')).toBeChecked();
  expect(screen.getByLabelText('Feiertage')).not.toBeChecked();
});

test('Häkchen entfernen speichert die Auswahl', async () => {
  const { services } = setup();
  await userEvent.click(await screen.findByLabelText('Ich'));
  expect(services.store.get().settings.visibleCalendarIds).toEqual(['ub']);
  await userEvent.click(screen.getByLabelText('Feiertage'));
  expect(services.store.get().settings.visibleCalendarIds).toEqual(['ub', 'fei']);
  expect(services.store.get().settings.updatedAt).toBe(1000);
});

test('Board-Link ändern', async () => {
  const { services } = setup();
  const input = screen.getByLabelText('Link zum Unterrichtsboard');
  await userEvent.clear(input);
  await userEvent.type(input, 'https://claude.ai/artifact/neu');
  await userEvent.tab();
  expect(services.store.get().settings.boardUrl).toBe('https://claude.ai/artifact/neu');
});

test('Abmelden', async () => {
  const { services } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }));
  expect(services.auth.signOut).toHaveBeenCalled();
});
