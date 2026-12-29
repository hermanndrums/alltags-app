import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/ui/App';
import { emptyData } from '../../src/domain/types';
import { makeServices, renderWith } from './helpers';

test('nicht angemeldet: Anmeldeknopf statt Navigation', async () => {
  const { services } = makeServices({ signedIn: false });
  renderWith(<App />, services);
  expect(screen.getByText('Mein Alltag')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mit Google anmelden' }));
  expect(services.auth.signIn).toHaveBeenCalled();
  expect(await screen.findByRole('navigation')).toBeInTheDocument();
});

test('angemeldet: Tabs wechseln die Ansicht', async () => {
  const { services } = makeServices();
  renderWith(<App />, services);
  expect(screen.getByRole('heading', { level: 1, name: 'Heute, 21. Dezember' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Woche/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Woche' })).toBeInTheDocument();
});

test('ohne Verbindung erscheint der Hinweis „nur Ansicht“', () => {
  const { services } = makeServices({ readOnly: true });
  renderWith(<App />, services);
  expect(screen.getByText('Keine Verbindung – nur Ansicht')).toBeInTheDocument();
});

test('Eingang zeigt die Zahl offener Notizen', () => {
  const d = emptyData(0);
  for (const id of ['a', 'b', 'c']) d.inbox[id] = { id, updatedAt: 1, text: id, createdAt: 1, boardNote: false };
  d.inbox.board = { id: 'board', updatedAt: 1, text: 'x', createdAt: 1, boardNote: true };
  d.inbox.weg = { id: 'weg', updatedAt: 1, text: 'x', createdAt: 1, boardNote: false, deleted: true };
  const { services } = makeServices({ data: d });
  renderWith(<App />, services);
  expect(screen.getByRole('heading', { name: 'Eingang: 3 Notizen' })).toBeInTheDocument();
});

test('Tab-Wechsel springt nach oben', async () => {
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo as any;
  const { services } = makeServices();
  renderWith(<App />, services);
  scrollTo.mockClear();
  await userEvent.click(screen.getByRole('button', { name: 'Routinen bearbeiten' }));
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
});

test('bekannte Sitzung ohne Token: Daten sichtbar, Anmelde-Hinweis mit Knopf', async () => {
  const { services } = makeServices({ signedIn: false, session: true });
  renderWith(<App />, services);
  expect(screen.getByRole('navigation')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Bei Google anmelden' }));
  expect(services.auth.signIn).toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Bei Google anmelden' })).not.toBeInTheDocument();
});

test('abgelaufenes Token lässt offene Eingaben stehen', async () => {
  const { services } = makeServices({ session: true });
  renderWith(<App />, services);
  await userEvent.click(screen.getByRole('button', { name: /^Woche/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Schnell notieren' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' }), 'halb getippt');
  act(() => { (services.auth as any).expire(); });
  expect(screen.getByRole('textbox', { name: 'Was möchtest du festhalten?' })).toHaveValue('halb getippt');
  expect(screen.getByRole('button', { name: 'Bei Google anmelden' })).toBeInTheDocument();
});

test('der Einstellungen-Knopf ist beschriftet und öffnet die Einstellungen', async () => {
  renderWith(<App />, makeServices().services);
  await userEvent.click(screen.getByText('Einstellungen'));
  expect(screen.getByRole('radio', { name: 'Dunkel' })).toBeInTheDocument();
});

test('von der Übersicht in den Eingang und zurück', async () => {
  renderWith(<App />, makeServices().services);
  await userEvent.click(screen.getByRole('button', { name: 'Alle Notizen und Listen' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Eingang' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Übersicht' }));
  expect(screen.getByRole('heading', { level: 1, name: /^Heute/ })).toBeInTheDocument();
});
