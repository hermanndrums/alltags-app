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

beforeEach(() => localStorage.clear());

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

describe('Sitzung bleibt über Neustart und abgelaufenes Token hinweg', () => {
  test('gescheiterte Erneuerung beendet die Sitzung nicht', async () => {
    const { gis } = fakeGis(['t1', null]);
    const auth = createAuth({ loadGis: async () => gis, fetchFn: vi.fn().mockResolvedValue(res(401)), storage: localStorage });
    auth.initAuth('client');
    await auth.signIn();
    await expect(auth.googleFetch('https://x.test/a')).rejects.toBeInstanceOf(AuthRequiredError);
    expect(auth.hasSession()).toBe(true);
  });

  const restart = (fetchFn: any = vi.fn()) => createAuth({ loadGis: async () => fakeGis([]).gis, fetchFn, storage: localStorage });
  async function signedIn() {
    const auth = createAuth({ loadGis: async () => fakeGis(['t1']).gis, fetchFn: vi.fn(), storage: localStorage });
    auth.initAuth('client');
    await auth.signIn();
    return auth;
  }

  test('nach dem Neuladen bleibt man angemeldet, solange das Token gilt', async () => {
    await signedIn();
    const fetchFn = vi.fn().mockResolvedValue(res(200));
    const auth = restart(fetchFn);
    expect(auth.isSignedIn()).toBe(true);
    await auth.googleFetch('https://x.test/a');
    expect(fetchFn.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer t1');
  });

  test('ein abgelaufenes Token wird nicht wiederverwendet, die Sitzung bleibt bekannt', async () => {
    await signedIn();
    vi.useFakeTimers({ now: Date.now() + 3600_000, toFake: ['Date'] });
    try {
      const auth = restart();
      expect(auth.isSignedIn()).toBe(false);
      expect(auth.hasSession()).toBe(true);
    } finally { vi.useRealTimers(); }
  });

  test('nach Abmelden ist kein Token mehr gespeichert', async () => {
    (await signedIn()).signOut();
    expect(restart().isSignedIn()).toBe(false);
    expect(JSON.stringify({ ...localStorage })).not.toContain('t1');
  });

  test('unlesbarer gespeicherter Wert stört den Start nicht', () => {
    localStorage.setItem('alltag.token', '{kaputt');
    expect(restart().isSignedIn()).toBe(false);
  });

  test('Abmelden beendet die Sitzung', async () => {
    const { gis } = fakeGis(['t1']);
    const auth = createAuth({ loadGis: async () => gis, fetchFn: vi.fn(), storage: localStorage });
    auth.initAuth('client');
    await auth.signIn();
    auth.signOut();
    expect(auth.hasSession()).toBe(false);
  });
});

test('gleichzeitige Erneuerungen teilen sich eine Anfrage', async () => {
  const { gis, prompts } = fakeGis(['t1', 't2', 't3']);
  const fetchFn = vi.fn(async (_u: string, init: RequestInit) =>
    res(new Headers(init.headers).get('Authorization') === 'Bearer t1' ? 401 : 200));
  const auth = createAuth({ loadGis: async () => gis, fetchFn: fetchFn as any, storage: localStorage });
  auth.initAuth('client');
  await auth.signIn();
  const [a, b] = await Promise.all([auth.googleFetch('https://x.test/a'), auth.googleFetch('https://x.test/b')]);
  expect([a.status, b.status]).toEqual([200, 200]);
  expect(prompts).toHaveLength(2);
});

test('antwortet Google nie, gibt die Erneuerung nach einer Minute auf', async () => {
  vi.useFakeTimers();
  try {
    let calls = 0;
    const gis: GisLike = { initTokenClient: (cfg) => ({ requestAccessToken() { if (calls++ === 0) setTimeout(() => cfg.callback({ access_token: 't1', expires_in: 3600 }), 0); } }) };
    const auth = createAuth({ loadGis: async () => gis, fetchFn: vi.fn().mockResolvedValue(res(401)), storage: localStorage });
    auth.initAuth('client');
    const s = auth.signIn();
    await vi.advanceTimersByTimeAsync(1);
    await s;
    const p = auth.googleFetch('https://x.test/a');
    const check = expect(p).rejects.toBeInstanceOf(AuthRequiredError);
    await vi.advanceTimersByTimeAsync(61_000);
    await check;
  } finally {
    vi.useRealTimers();
  }
});

test('offline gestartet: Anmeldung klappt später, sobald Google erreichbar ist', async () => {
  const { gis } = fakeGis(['t1']);
  const loadGis = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(gis);
  const auth = createAuth({ loadGis, fetchFn: vi.fn(), storage: localStorage });
  auth.initAuth('client');
  await expect(auth.signIn()).rejects.toBeTruthy();
  await auth.signIn();
  expect(auth.isSignedIn()).toBe(true);
});
