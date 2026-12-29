import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsView from '../../src/ui/SettingsView';
import { getThemeChoice, initTheme, setThemeChoice } from '../../src/ui/theme';
import { makeServices, renderWith } from './helpers';

let systemDark = false;
let listeners: (() => void)[] = [];
const shown = () => document.documentElement.dataset.theme;

beforeEach(() => {
  localStorage.clear();
  systemDark = false;
  listeners = [];
  document.head.innerHTML = '<meta name="theme-color" content="#F6F5F2">';
  vi.stubGlobal('matchMedia', () => ({ get matches() { return systemDark; }, addEventListener: (_: string, cb: () => void) => listeners.push(cb) }));
});
afterEach(() => { vi.unstubAllGlobals(); delete document.documentElement.dataset.theme; });

test('Automatisch folgt dem Gerät, auch wenn es später umschaltet', () => {
  initTheme();
  expect(shown()).toBe('light');
  systemDark = true;
  listeners.forEach((cb) => cb());
  expect(shown()).toBe('dark');
  expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#161514');
});

test('eigene Wahl hat Vorrang vor dem Gerät und bleibt gespeichert', () => {
  setThemeChoice('dark');
  expect(shown()).toBe('dark');
  setThemeChoice('light');
  systemDark = true;
  initTheme();
  expect(shown()).toBe('light');
  expect(getThemeChoice()).toBe('light');
});

test('unbekannter gespeicherter Wert gilt als Automatisch', () => {
  localStorage.setItem('alltag.theme', 'quatsch');
  expect(getThemeChoice()).toBe('auto');
});

test('Umschalten in den Einstellungen, auch ohne Verbindung', async () => {
  const s = makeServices({ readOnly: true });
  s.calendar.listCalendars.mockResolvedValue([]);
  renderWith(<SettingsView />, s.services);
  expect(screen.getByRole('radio', { name: 'Automatisch' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: 'Dunkel' }));
  expect(shown()).toBe('dark');
  expect(screen.getByRole('radio', { name: 'Dunkel' })).toBeChecked();
});
