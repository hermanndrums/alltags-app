import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import { ServicesContext, type Services } from './ui/useStore';
import * as auth from './google/auth';
import { createCalendar } from './google/calendar';
import { createDriveDataFile } from './google/drive';
import { createStore } from './sync/store';
import { initTheme } from './ui/theme';
import './ui/styles.css';

initTheme();

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
if (clientId) auth.initAuth(clientId);

const store = createStore({ file: createDriveDataFile(), storage: localStorage, now: Date.now });
const services: Services = { store, auth, calendar: createCalendar(), today: () => new Date() };

auth.onAuthChange((signedIn) => { if (signedIn) void store.load().then(() => store.flush()); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && auth.isSignedIn()) void store.load();
  if (document.visibilityState === 'hidden') void store.flush();
});
window.addEventListener('online', () => { if (auth.isSignedIn()) void store.load().then(() => store.flush()); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicesContext.Provider value={services}>
      {clientId ? <App /> : <p style={{ padding: 24 }}>Es fehlt die Google-Client-ID (VITE_GOOGLE_CLIENT_ID). Siehe docs/EINRICHTUNG-GOOGLE.md.</p>}
    </ServicesContext.Provider>
  </StrictMode>,
);
