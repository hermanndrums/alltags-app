import { watchForUpdates } from '../../src/ui/update';

function setup({ controlled = true } = {}) {
  vi.useFakeTimers();
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    register: vi.fn(async () => ({ update })),
  });
  const update = vi.fn(async () => {});
  const reload = vi.fn();
  const stop = watchForUpdates({ sw: sw as unknown as ServiceWorkerContainer, url: '/app/sw.js', scope: '/app/', reload });
  return { sw, update, reload, stop, newVersion: () => sw.dispatchEvent(new Event('controllerchange')) };
}
let s: ReturnType<typeof setup>;
const back = () => document.dispatchEvent(new Event('visibilitychange'));
afterEach(() => { s.stop(); vi.useRealTimers(); document.body.innerHTML = ''; });

test('sucht beim Zurückkehren und stündlich nach einer neuen Version', async () => {
  s = setup();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.sw.register).toHaveBeenCalledWith('/app/sw.js', { scope: '/app/' });
  back();
  expect(s.update).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(s.update).toHaveBeenCalledTimes(2);
});

test('ohne Netz bleibt die Suche folgenlos', async () => {
  s = setup();
  await vi.advanceTimersByTimeAsync(0);
  s.update.mockRejectedValueOnce(new Error('offline'));
  back();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.reload).not.toHaveBeenCalled();
});

test('neue Version: lädt genau einmal neu', () => {
  s = setup();
  s.newVersion();
  s.newVersion();
  vi.advanceTimersByTime(60_000);
  expect(s.reload).toHaveBeenCalledTimes(1);
});

test('beim allerersten Besuch wird nicht neu geladen', () => {
  s = setup({ controlled: false });
  s.newVersion();
  vi.advanceTimersByTime(60_000);
  expect(s.reload).not.toHaveBeenCalled();
  s.newVersion(); // die nächste ist eine echte neue Version
  expect(s.reload).toHaveBeenCalledTimes(1);
});

test.each([
  ['offenes Fenster', '<div role="dialog"></div>'],
  ['Text in der Schnelleingabe', '<div class="quick-line"><input value="Saiten"></div>'],
  ['laufendes Eintragen', '<form aria-busy="true"></form>'],
  ['Cursor in einem Textfeld', '<input id="f">'],
])('wartet: %s', (_, html) => {
  s = setup();
  document.body.innerHTML = html;
  document.getElementById('f')?.focus();
  s.newVersion();
  vi.advanceTimersByTime(60_000);
  expect(s.reload).not.toHaveBeenCalled();
  document.body.innerHTML = '';
  vi.advanceTimersByTime(5_000);
  expect(s.reload).toHaveBeenCalledTimes(1);
});
