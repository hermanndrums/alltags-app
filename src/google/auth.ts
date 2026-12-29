export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.appdata',
].join(' ');

export class AuthRequiredError extends Error {
  constructor() {
    super('Anmeldung bei Google nötig');
  }
}

interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface TokenClient { requestAccessToken(o?: { prompt?: string }): void }
export interface GisLike {
  initTokenClient(cfg: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string }) => void;
  }): TokenClient;
}

const CONSENT_KEY = 'alltag.consented';
const SESSION_KEY = 'alltag.session';
const TOKEN_KEY = 'alltag.token';
const TOKEN_TIMEOUT_MS = 60_000;

export function loadGisScript(): Promise<GisLike> {
  return new Promise((resolve, reject) => {
    const w = window as any;
    if (w.google?.accounts?.oauth2) return resolve(w.google.accounts.oauth2);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(w.google.accounts.oauth2);
    s.onerror = () => reject(new Error('Google-Anmeldung konnte nicht geladen werden'));
    document.head.appendChild(s);
  });
}

/** Gespeichertes Token, falls es noch gilt – so übersteht die Anmeldung ein Neuladen der Seite. */
function readToken(storage: Storage | undefined): { token: string; expiresAt: number } | null {
  try {
    const v = JSON.parse(storage?.getItem(TOKEN_KEY) ?? 'null');
    return typeof v?.token === 'string' && v.expiresAt > Date.now() ? v : null;
  } catch {
    return null;
  }
}

export function createAuth(deps: { loadGis: () => Promise<GisLike>; fetchFn: typeof fetch; storage: Storage }) {
  let clientP: Promise<TokenClient> | null = null;
  const saved = readToken(deps.storage);
  let token: string | null = saved?.token ?? null;
  let expiresAt = saved?.expiresAt ?? 0;
  let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;
  let inFlight: Promise<string> | null = null;
  const listeners = new Set<(s: boolean) => void>();

  const setSignedIn = (t: string | null) => {
    const was = token !== null;
    token = t;
    if (t) deps.storage.setItem(TOKEN_KEY, JSON.stringify({ token: t, expiresAt }));
    else deps.storage.removeItem(TOKEN_KEY);
    if (was !== (t !== null)) listeners.forEach((cb) => cb(t !== null));
  };

  let clientId: string | null = null;

  function initAuth(id: string) {
    clientId = id;
    getClient();
  }

  /** Lädt Googles Anmeldeskript; scheitert das (offline), wird es beim nächsten Versuch neu geladen. */
  function getClient(): Promise<TokenClient> | null {
    if (clientP || !clientId) return clientP;
    const id = clientId;
    const p = deps.loadGis().then((gis) =>
      gis.initTokenClient({
        client_id: id,
        scope: SCOPES,
        callback: (r) => {
          const p = pending; pending = null;
          if (r.access_token) {
            expiresAt = Date.now() + (r.expires_in ?? 3600) * 1000 - 60_000;
            p?.resolve(r.access_token);
          } else p?.reject(new AuthRequiredError());
        },
        error_callback: () => { const p = pending; pending = null; p?.reject(new AuthRequiredError()); },
      }),
    );
    p.catch(() => { if (clientP === p) clientP = null; });
    clientP = p;
    return p;
  }

  /** Nur eine Token-Anfrage gleichzeitig; Google antwortet manchmal nie, daher mit Zeitlimit. */
  function requestToken(prompt: string): Promise<string> {
    if (inFlight) return inFlight;
    const client = getClient();
    if (!client) return Promise.reject(new AuthRequiredError());
    inFlight = client.then((c) => new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => { pending = null; reject(new AuthRequiredError()); }, TOKEN_TIMEOUT_MS);
      pending = {
        resolve: (t) => { clearTimeout(timer); resolve(t); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      c.requestAccessToken({ prompt });
    }));
    const done = () => { inFlight = null; };
    inFlight.then(done, done);
    return inFlight;
  }

  async function signIn(): Promise<void> {
    const consented = deps.storage.getItem(CONSENT_KEY) === '1';
    const t = await requestToken(consented ? '' : 'consent');
    deps.storage.setItem(CONSENT_KEY, '1');
    deps.storage.setItem(SESSION_KEY, '1');
    setSignedIn(t);
  }

  async function refresh(): Promise<string> {
    try {
      const t = await requestToken('');
      setSignedIn(t);
      return t;
    } catch {
      setSignedIn(null);
      throw new AuthRequiredError();
    }
  }

  async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
    if (!token) throw new AuthRequiredError();
    if (Date.now() > expiresAt) await refresh();
    const send = (t: string) => {
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${t}`);
      return deps.fetchFn(url, { ...init, headers });
    };
    const r = await send(token!);
    if (r.status !== 401) return r;
    return send(await refresh());
  }

  function signOut() {
    deps.storage.removeItem(SESSION_KEY);
    setSignedIn(null);
  }

  return {
    initAuth,
    signIn,
    signOut,
    isSignedIn: () => token !== null,
    hasSession: () => token !== null || deps.storage.getItem(SESSION_KEY) === '1',
    onAuthChange(cb: (s: boolean) => void) { listeners.add(cb); return () => listeners.delete(cb); },
    googleFetch,
  };
}

export type Auth = ReturnType<typeof createAuth>;

const defaultAuth = createAuth({
  loadGis: loadGisScript,
  fetchFn: (...a) => fetch(...a),
  storage: typeof localStorage !== 'undefined' ? localStorage : (undefined as any),
});
export const { initAuth, signIn, signOut, isSignedIn, hasSession, onAuthChange, googleFetch } = defaultAuth;
