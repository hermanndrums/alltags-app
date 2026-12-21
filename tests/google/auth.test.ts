import { createAuth, AuthRequiredError, SCOPES, type GisLike } from '../../src/google/auth';

function fakeGis(tokens: (string | null)[]) {
  const prompts: (string | undefined)[] = [];
  const gis: GisLike = {
    initTokenClient(cfg) {
      return {
        requestAccessToken(o) {
          prompts.push(o?.prompt);
          const t = tokens.shift();
          setTimeout(() => (t ? cfg.callback({ access_token: t, expires_in: 3600 }) : cfg.error_callback?.({ type: 'popup_failed_to_open' })), 0);
        },
      };
    },
  };
  return { gis, prompts };
}

const res = (status: number) => new Response('{}', { status });

test('SCOPES enthält genau die drei Berechtigungen', () => {
  expect(SCOPES.split(' ').sort()).toEqual([
    'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/drive.appdata',
  ]);
});

test('signIn holt ein Token und meldet die Anmeldung', async () => {
  const { gis } = fakeGis(['t1']);
  const auth = createAuth({ loadGis: async () => gis, fetchFn: vi.fn(), storage: localStorage });
  const changes: boolean[] = [];
  auth.onAuthChange((s) => changes.push(s));
  auth.initAuth('client');
  await auth.signIn();
  expect(auth.isSignedIn()).toBe(true);
  expect(changes).toEqual([true]);
});

test('googleFetch hängt das Token an und wiederholt nach 401 mit neuem Token', async () => {
  const { gis, prompts } = fakeGis(['t1', 't2']);
  const fetchFn = vi.fn().mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
  const auth = createAuth({ loadGis: async () => gis, fetchFn, storage: localStorage });
  auth.initAuth('client');
  await auth.signIn();
  const r = await auth.googleFetch('https://x.test/a');
  expect(r.status).toBe(200);
  expect(fetchFn.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer t1');
  expect(fetchFn.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer t2');
  expect(prompts[1]).toBe('');
});

test('scheitert die Erneuerung, gibt es AuthRequiredError und eine Abmelde-Meldung', async () => {
  const { gis } = fakeGis(['t1', null]);
  const fetchFn = vi.fn().mockResolvedValue(res(401));
  const auth = createAuth({ loadGis: async () => gis, fetchFn, storage: localStorage });
  const changes: boolean[] = [];
  auth.onAuthChange((s) => changes.push(s));
  auth.initAuth('client');
  await auth.signIn();
  await expect(auth.googleFetch('https://x.test/a')).rejects.toBeInstanceOf(AuthRequiredError);
  expect(auth.isSignedIn()).toBe(false);
  expect(changes).toEqual([true, false]);
});

test('ohne Anmeldung wirft googleFetch AuthRequiredError', async () => {
  const { gis } = fakeGis([]);
  const auth = createAuth({ loadGis: async () => gis, fetchFn: vi.fn(), storage: localStorage });
  auth.initAuth('client');
  await expect(auth.googleFetch('https://x.test/a')).rejects.toBeInstanceOf(AuthRequiredError);
});
