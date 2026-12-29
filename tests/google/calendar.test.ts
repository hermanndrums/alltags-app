import { createCalendar } from '../../src/google/calendar';
import type { Task } from '../../src/domain/types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const task: Task = { id: 't1', updatedAt: 1, title: 'Geschenke einpacken', date: '2026-12-21', time: '18:30', durationMin: 30, done: false };
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

test('listEvents liest alle Seiten und erkennt ganztägige Termine', async () => {
  const f = vi.fn()
    .mockResolvedValueOnce(json({ items: [{ id: 'a', summary: 'Zahnarzt', start: { dateTime: '2026-12-21T09:00:00+01:00' }, end: { dateTime: '2026-12-21T09:30:00+01:00' } }], nextPageToken: 'p2' }))
    .mockResolvedValueOnce(json({ items: [
      { id: 'b', summary: 'Heiligabend', start: { date: '2026-12-24' }, end: { date: '2026-12-25' } },
      { id: 'c', summary: 'x', status: 'cancelled', start: { date: '2026-12-24' }, end: { date: '2026-12-25' } },
      { id: 'd', summary: 'Aufgabe', start: { dateTime: '2026-12-21T18:30:00+01:00' }, end: { dateTime: '2026-12-21T19:00:00+01:00' }, extendedProperties: { private: { alltagsTaskId: 't1' } } },
    ] }));
  const evs = await createCalendar(f).listEvents(['primary'], new Date(2026, 11, 21), new Date(2026, 11, 28));
  expect(evs.map((e) => e.id)).toEqual(['a', 'd', 'b']);
  const b = evs[2];
  expect(b.allDay).toBe(true);
  expect([b.start.getDate(), b.start.getHours()]).toEqual([24, 0]);
  expect(evs[1].taskId).toBe('t1');
  const url2 = new URL(f.mock.calls[1][0]);
  expect(url2.searchParams.get('pageToken')).toBe('p2');
  expect(url2.searchParams.get('singleEvents')).toBe('true');
  expect(url2.searchParams.get('orderBy')).toBe('startTime');
});

test('listEvents fragt jeden Kalender ab', async () => {
  const f = vi.fn().mockImplementation(async () => json({ items: [] }));
  await createCalendar(f).listEvents(['primary', 'a b@x'], new Date(2026, 11, 21), new Date(2026, 11, 22));
  expect(f.mock.calls[1][0]).toContain('/calendars/a%20b%40x/events');
});

test('createTaskEvent legt einen 30-Minuten-Termin mit Verknüpfung an', async () => {
  const f = vi.fn().mockResolvedValue(json({ id: 'ev1' }));
  expect(await createCalendar(f).createTaskEvent(task)).toBe('ev1');
  const [url, init] = f.mock.calls[0];
  expect(url).toBe('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  expect(init.method).toBe('POST');
  const body = JSON.parse(init.body);
  expect(body.summary).toBe('Geschenke einpacken');
  expect(body.start).toEqual({ dateTime: '2026-12-21T18:30:00', timeZone: tz });
  expect(body.end).toEqual({ dateTime: '2026-12-21T19:00:00', timeZone: tz });
  expect(body.extendedProperties.private.alltagsTaskId).toBe('t1');
});

test('Termin über Mitternacht endet am Folgetag', async () => {
  const f = vi.fn().mockResolvedValue(json({ id: 'ev1' }));
  await createCalendar(f).createTaskEvent({ ...task, time: '23:45', durationMin: 30 });
  expect(JSON.parse(f.mock.calls[0][1].body).end.dateTime).toBe('2026-12-22T00:15:00');
});

test('moveTaskEvent: gelöschter Termin ergibt gone', async () => {
  const c = createCalendar(vi.fn().mockResolvedValueOnce(json({}, 404)).mockResolvedValueOnce(json({}, 410)));
  expect(await c.moveTaskEvent('ev1', task)).toBe('gone');
  expect(await c.moveTaskEvent('ev1', task)).toBe('gone');
});

test('moveTaskEvent sendet PATCH mit neuer Zeit', async () => {
  const f = vi.fn().mockResolvedValue(json({ id: 'ev1' }));
  expect(await createCalendar(f).moveTaskEvent('ev1', { ...task, time: '10:00' })).toBe('ok');
  expect(f.mock.calls[0][1].method).toBe('PATCH');
  expect(JSON.parse(f.mock.calls[0][1].body).start.dateTime).toBe('2026-12-21T10:00:00');
});

test('deleteTaskEvent', async () => {
  const f = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(json({}, 410));
  const c = createCalendar(f);
  expect(await c.deleteTaskEvent('ev1')).toBe('ok');
  expect(await c.deleteTaskEvent('ev1')).toBe('gone');
  expect(f.mock.calls[0][1].method).toBe('DELETE');
});

test('listCalendars übernimmt Sichtbarkeit aus Google', async () => {
  const f = vi.fn().mockResolvedValue(json({ items: [
    { id: 'primary@x', summary: 'Ich', backgroundColor: '#123', selected: true },
    { id: 'feiertage', summary: 'Feiertage', backgroundColor: '#456' },
  ] }));
  expect(await createCalendar(f).listCalendars()).toEqual([
    { id: 'primary@x', name: 'Ich', color: '#123', selected: true },
    { id: 'feiertage', name: 'Feiertage', color: '#456', selected: false },
  ]);
});

test('Serverfehler wird zur Ausnahme', async () => {
  await expect(createCalendar(vi.fn().mockResolvedValue(json({}, 500))).listCalendars()).rejects.toThrow('Kalender 500');
});

test('Farbe: wird beim Anlegen mitgegeben, ohne Auswahl gilt die Kalenderfarbe', async () => {
  const f = vi.fn().mockImplementation(async () => json({ id: 'ev1' }));
  await createCalendar(f).createTaskEvent({ ...task, colorId: '11' });
  await createCalendar(f).createTaskEvent(task);
  expect(JSON.parse(f.mock.calls[0][1].body).colorId).toBe('11');
  expect(JSON.parse(f.mock.calls[1][1].body)).not.toHaveProperty('colorId');
});

test('Farbe: Verschieben lässt sie in Ruhe, nur eine geänderte Farbe wird übertragen', async () => {
  const f = vi.fn().mockImplementation(async () => json({ id: 'ev1' }));
  const c = createCalendar(f);
  await c.moveTaskEvent('ev1', { ...task, colorId: '11' });
  await c.moveTaskEvent('ev1', { ...task, colorId: '2' }, { color: true });
  await c.moveTaskEvent('ev1', task, { color: true });
  const bodies = f.mock.calls.map((x) => JSON.parse(x[1].body));
  expect(bodies[0]).not.toHaveProperty('colorId');
  expect(bodies[1].colorId).toBe('2');
  expect(bodies[2].colorId).toBeNull(); // zurück auf die Kalenderfarbe
});

test('listEvents liest die Terminfarbe', async () => {
  const f = vi.fn().mockResolvedValue(json({ items: [{ id: 'a', summary: 'x', colorId: '10', start: { date: '2026-12-24' }, end: { date: '2026-12-25' } }] }));
  expect((await createCalendar(f).listEvents(['primary'], new Date(2026, 11, 21), new Date(2026, 11, 28)))[0].colorId).toBe('10');
});
