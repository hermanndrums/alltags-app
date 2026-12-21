import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RoutinesView from '../../src/ui/RoutinesView';
import { emptyData, type AppData } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

function data(): AppData {
  const d = emptyData(0);
  d.routines.a = { id: 'a', updatedAt: 1, title: 'Sport', weekdays: [0], order: 0 };
  d.routines.b = { id: 'b', updatedAt: 1, title: 'Üben', weekdays: [0, 1, 2, 3, 4], order: 1 };
  d.routineChecks['a_2026-12-21'] = { id: 'a_2026-12-21', updatedAt: 1, routineId: 'a', date: '2026-12-21', done: true };
  return d;
}

test('Wochentag umschalten', async () => {
  const s = makeServices({ data: data() });
  renderWith(<RoutinesView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Sport: Dienstag' }));
  expect(s.services.store.get().routines.a.weekdays).toEqual([0, 1]);
  await userEvent.click(screen.getByRole('button', { name: 'Sport: Montag' }));
  expect(s.services.store.get().routines.a.weekdays).toEqual([1]);
});

test('Wochenstatistik', () => {
  const s = makeServices({ data: data() });
  renderWith(<RoutinesView />, s.services);
  expect(screen.getByText('1/1 diese Woche')).toBeInTheDocument();
  expect(screen.getByText('0/1 diese Woche')).toBeInTheDocument();
});

test('neue Routine anlegen, täglich und hinten angehängt', async () => {
  const s = makeServices({ data: data() });
  renderWith(<RoutinesView />, s.services);
  await userEvent.type(screen.getByLabelText('Neue Routine'), 'Tagesrückblick');
  await userEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
  const r = Object.values(s.services.store.get().routines).find((x) => x.title === 'Tagesrückblick')!;
  expect(r.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(r.order).toBe(2);
});

test('Reihenfolge ändern und löschen', async () => {
  const s = makeServices({ data: data() });
  renderWith(<RoutinesView />, s.services);
  await userEvent.click(screen.getByRole('button', { name: 'Üben nach oben' }));
  const d = s.services.store.get();
  expect(d.routines.b.order).toBeLessThan(d.routines.a.order);
  await userEvent.click(screen.getByRole('button', { name: 'Sport löschen' }));
  expect(s.services.store.get().routines.a.deleted).toBe(true);
});

test('umbenennen', async () => {
  const s = makeServices({ data: data() });
  renderWith(<RoutinesView />, s.services);
  const input = screen.getByLabelText('Name der Routine Sport');
  await userEvent.clear(input);
  await userEvent.type(input, 'Training{Enter}');
  expect(s.services.store.get().routines.a.title).toBe('Training');
});
