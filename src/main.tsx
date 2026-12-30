import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import { ServicesContext, type Services } from './ui/useStore';
import * as auth from './google/auth';
import { createCalendar } from './google/calendar';
import { createDriveDataFile } from './google/drive';
import { createStore } from './sync/store';
import { initTheme } from './ui/theme';
import { watchForUpdates } from './ui/update';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './ui/styles.css';

initTheme();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const scope = import.meta.env.BASE_URL;
  watchForUpdates({ sw: navigator.serviceWorker, url: `${scope}sw.js`, scope, reload: () => location.reload() });
}

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
if (clientId) auth.initAuth(clientId);

const store = createStore({ file: createDriveDataFile(), storage: localStorage, now: Date.now });
const services: Services = { store, auth, calendar: createCalendar(), today: () => new Date() };

const sync = () => { if (auth.isSignedIn()) void store.load().then(() => store.flush()); };
auth.onAuthChange(sync);
sync(); // nach dem Neuladen noch angemeldet: gleich abgleichen
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && auth.isSignedIn()) void store.load();
  if (document.visibilityState === 'hidden') void store.flush();
});
// Auch ohne gültige Anmeldung laden: der Hinweis wechselt dann von „offline“ zu „anmelden“.
window.addEventListener('online', () => { if (auth.hasSession()) void store.load().then(() => store.flush()); });
window.addEventListener('offline', () => void store.load());
if (!navigator.onLine) void store.load();
// WLAN ohne Internet löst kein „online“ aus, deshalb regelmäßig nachsehen.
setInterval(() => {
  if (document.visibilityState === 'visible' && navigator.onLine && ['offline', 'error'].includes(store.status())) sync();
}, 30_000);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicesContext.Provider value={services}>
      {clientId ? <App /> : <p style={{ padding: 24 }}>Es fehlt die Google-Client-ID (VITE_GOOGLE_CLIENT_ID). Siehe docs/EINRICHTUNG-GOOGLE.md.</p>}
    </ServicesContext.Provider>
  </StrictMode>,
);
