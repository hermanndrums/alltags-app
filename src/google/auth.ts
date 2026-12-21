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

export function createAuth(deps: { loadGis: () => Promise<GisLike>; fetchFn: typeof fetch; storage: Storage }) {
  let clientP: Promise<TokenClient> | null = null;
  let token: string | null = null;
  let expiresAt = 0;
  let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;
  const listeners = new Set<(s: boolean) => void>();

  const setSignedIn = (t: string | null) => {
    const was = token !== null;
    token = t;
    if (was !== (t !== null)) listeners.forEach((cb) => cb(t !== null));
  };

  function initAuth(clientId: string) {
    clientP = deps.loadGis().then((gis) =>
      gis.initTokenClient({
        client_id: clientId,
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
  }

  async function requestToken(prompt: string): Promise<string> {
    if (!clientP) throw new AuthRequiredError();
    const client = await clientP;
    return new Promise<string>((resolve, reject) => {
      pending = { resolve, reject };
      client.requestAccessToken({ prompt });
    });
  }

  async function signIn(): Promise<void> {
    const consented = deps.storage.getItem(CONSENT_KEY) === '1';
    const t = await requestToken(consented ? '' : 'consent');
    deps.storage.setItem(CONSENT_KEY, '1');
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
    setSignedIn(null);
  }

  return {
    initAuth,
    signIn,
    signOut,
    isSignedIn: () => token !== null,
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
export const { initAuth, signIn, signOut, isSignedIn, onAuthChange, googleFetch } = defaultAuth;
