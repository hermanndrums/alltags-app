import { createDriveDataFile } from '../../src/google/drive';
import { emptyData } from '../../src/domain/types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test('find sucht im App-Ordner nach alltag-data.json', async () => {
  const f = vi.fn().mockResolvedValue(json({ files: [{ id: 'abc', version: '7' }] }));
  const r = await createDriveDataFile(f).find();
  expect(r).toEqual({ id: 'abc', version: '7' });
  const url = new URL(f.mock.calls[0][0]);
  expect(url.origin + url.pathname).toBe('https://www.googleapis.com/drive/v3/files');
  expect(url.searchParams.get('spaces')).toBe('appDataFolder');
  expect(url.searchParams.get('q')).toBe("name='alltag-data.json'");
  expect(url.searchParams.get('fields')).toBe('files(id,version)');
});

test('find ohne Treffer liefert null', async () => {
  const f = vi.fn().mockResolvedValue(json({ files: [] }));
  expect(await createDriveDataFile(f).find()).toBeNull();
});

test('create legt die Datei im App-Ordner an', async () => {
  const f = vi.fn().mockResolvedValue(json({ id: 'new', version: '1' }));
  const r = await createDriveDataFile(f).create(emptyData(1));
  expect(r).toEqual({ id: 'new', version: '1' });
  const [url, init] = f.mock.calls[0];
  expect(url).toBe('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version');
  expect(init.method).toBe('POST');
  expect(init.body).toContain('"parents":["appDataFolder"]');
  expect(init.body).toContain('"name":"alltag-data.json"');
  expect(init.body).toContain('"schemaVersion":1');
});

test('write ersetzt den Inhalt per PATCH und liefert die neue Version', async () => {
  const f = vi.fn().mockResolvedValue(json({ version: '9' }));
  expect(await createDriveDataFile(f).write('abc', emptyData(1))).toBe('9');
  const [url, init] = f.mock.calls[0];
  expect(url).toBe('https://www.googleapis.com/upload/drive/v3/files/abc?uploadType=media&fields=version');
  expect(init.method).toBe('PATCH');
});

test('read liefert Daten und Version', async () => {
  const d = emptyData(3);
  const f = vi.fn().mockResolvedValueOnce(json({ version: '4' })).mockResolvedValueOnce(json(d));
  const r = await createDriveDataFile(f).read('abc');
  expect(r.version).toBe('4');
  expect(r.data.settings.updatedAt).toBe(3);
});

test('Fehlerantwort wird zur Ausnahme', async () => {
  const f = vi.fn().mockResolvedValue(json({}, 500));
  await expect(createDriveDataFile(f).version('abc')).rejects.toThrow('Drive 500');
});
