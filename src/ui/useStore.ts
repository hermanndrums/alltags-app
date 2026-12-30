import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { Store, SyncStatus } from '../sync/store';
import type { Calendar } from '../google/calendar';
import type { CalEvent } from '../domain/schedule';
import type { AppData } from '../domain/types';

export interface AuthService {
  isSignedIn(): boolean;
  /** Einmal angemeldet und nicht abgemeldet – auch wenn gerade kein gültiges Token da ist. */
  hasSession(): boolean;
  signIn(): Promise<void>;
  signOut(): void;
  onAuthChange(cb: (s: boolean) => void): () => void;
}

export interface Services {
  store: Store;
  auth: AuthService;
  calendar: Calendar;
  /** „Jetzt“ – in Tests fest. */
  today: () => Date;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('ServicesContext fehlt');
  return s;
}

export function useStore(): { data: AppData; status: SyncStatus; readOnly: boolean; update: Store['update'] } {
  const { store } = useServices();
  const sub = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const data = useSyncExternalStore(sub, store.get);
  const status = useSyncExternalStore(sub, store.status);
  const readOnly = useSyncExternalStore(sub, store.readOnly);
  return { data, status, readOnly, update: store.update };
}

/** Termine der sichtbaren Kalender im Zeitraum [from, to). */
export function useEvents(from: Date, to: Date): { events: CalEvent[]; error: boolean; reload: () => void } {
  const { calendar, auth } = useServices();
  const { data } = useStore();
  const visible = data.settings.visibleCalendarIds;
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [error, setError] = useState(false);
  const [n, setN] = useState(0);
  // Zurück im Netz oder neu angemeldet: Termine gleich nachladen.
  useEffect(() => {
    const again = () => setN((x) => x + 1);
    window.addEventListener('online', again);
    const off = auth.onAuthChange((s) => { if (s) again(); });
    return () => { window.removeEventListener('online', again); off(); };
  }, [auth]);
  const key = `${from.getTime()}|${to.getTime()}|${visible?.join(',') ?? '*'}|${n}`;
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ids = visible ?? (await calendar.listCalendars()).filter((c) => c.selected).map((c) => c.id);
        const evs = await calendar.listEvents(ids.length ? ids : ['primary'], from, to);
        if (alive) { setEvents(evs); setError(false); }
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, calendar]);
  return { events, error, reload: () => setN((x) => x + 1) };
}
