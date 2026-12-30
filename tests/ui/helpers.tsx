import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ServicesContext, type Services } from '../../src/ui/useStore';
import { emptyData, type AppData } from '../../src/domain/types';
import type { Store, SyncStatus } from '../../src/sync/store';
import type { CalEvent } from '../../src/domain/schedule';

export const TODAY = new Date(2026, 11, 21, 12, 0);

export function memoryStore(initial: AppData = emptyData(0), opts: { readOnly?: boolean; status?: SyncStatus } = {}): Store {
  let data = initial;
  const ls = new Set<() => void>();
  return {
    get: () => data,
    status: () => opts.status ?? 'idle',
    readOnly: () => !!opts.readOnly,
    subscribe(cb) { ls.add(cb); return () => ls.delete(cb); },
    update(fn) { if (opts.readOnly) return; data = fn(data, 1000); ls.forEach((cb) => cb()); },
    load: async () => {},
    flush: async () => {},
  };
}

export function makeServices(o: { data?: AppData; events?: CalEvent[]; signedIn?: boolean; session?: boolean; readOnly?: boolean; status?: SyncStatus } = {}) {
  let signedIn = o.signedIn ?? true;
  let session = o.session ?? false;
  const authLs = new Set<(s: boolean) => void>();
  const calendar = {
    listCalendars: vi.fn(async () => [{ id: 'primary', name: 'Ich', color: '#2F5BD3', selected: true }]),
    listEvents: vi.fn(async () => o.events ?? []),
    createTaskEvent: vi.fn(async () => 'ev-neu'),
    moveTaskEvent: vi.fn(async (): Promise<'ok' | 'gone'> => 'ok'),
    deleteTaskEvent: vi.fn(async (): Promise<'ok' | 'gone'> => 'ok'),
  };
  const services: Services = {
    store: memoryStore(o.data, { readOnly: o.readOnly, status: o.status ?? (o.readOnly ? 'offline' : 'idle') }),
    auth: ({
      isSignedIn: () => signedIn,
      hasSession: () => session || signedIn,
      signIn: vi.fn(async () => { signedIn = true; session = true; authLs.forEach((cb) => cb(true)); }),
      signOut: vi.fn(() => { signedIn = false; session = false; authLs.forEach((cb) => cb(false)); }),
      onAuthChange(cb: (s: boolean) => void) { authLs.add(cb); return () => authLs.delete(cb); },
      expire() { signedIn = false; authLs.forEach((cb) => cb(false)); },
    } as Services['auth']),
    calendar,
    today: () => TODAY,
  };
  return { services, calendar };
}

export function renderWith(ui: ReactNode, services: Services) {
  return render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
}
