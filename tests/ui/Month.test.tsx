import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/ui/App';
import { emptyData } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

beforeEach(() => localStorage.clear());
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

test('Monatsübersicht öffnen, blättern, leerer Monat', async () => {
  const d = emptyData(0);
  d.practice.a = { id: 'a', updatedAt: 1, date: '2026-12-01', minutes: 90, note: '' };
  d.practice.n = { id: 'n', updatedAt: 1, date: '2026-11-03', minutes: 20, note: '' };
  d.workouts.w = { id: 'w', updatedAt: 1, planId: 'x', title: 'Rücken', date: '2026-12-02', minutes: 25, short: false, sets: [] };
  d.routines.r = { id: 'r', updatedAt: 1, title: 'Lesen', weekdays: [0, 1, 2, 3, 4, 5, 6], order: 0 };
  d.routineChecks['r_2026-12-20'] = { id: 'r_2026-12-20', routineId: 'r', date: '2026-12-20', done: true, updatedAt: 1 };
  renderWith(<App />, makeServices({ data: d }).services);
  await click(/^Rückblick/);
  await click('Monatsübersicht');
  expect(screen.getByRole('heading', { level: 1, name: 'Monatsübersicht' })).toBeInTheDocument();
  expect(screen.getByText('Dezember 2026')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Üben' })).toHaveTextContent('1 h 30 min an 1 Tag');
  expect(screen.getByRole('region', { name: 'Üben' })).toHaveTextContent('Im November: 20 min');
  expect(screen.getByRole('img', { name: /Übezeit je Tag/ })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Training' })).toHaveTextContent('1 Training');
  expect(screen.getByRole('region', { name: 'Routinen' })).toHaveTextContent('1 von 1');
  expect(screen.getByRole('button', { name: 'Nächster Monat' })).toBeDisabled();
  await click('Voriger Monat');
  expect(screen.getByText('November 2026')).toBeInTheDocument();
  await click('Voriger Monat');
  expect(screen.getByRole('region', { name: 'Üben' })).toHaveTextContent('Keine Übezeit eingetragen');
  expect(screen.queryByRole('img', { name: /Übezeit je Tag/ })).not.toBeInTheDocument();
});
