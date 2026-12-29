import { useEffect, useState } from 'react';
import { useServices, useStore } from './useStore';
import TodayView from './TodayView';
import WeekView from './WeekView';
import RoutinesView from './RoutinesView';
import InboxView from './InboxView';
import SettingsView from './SettingsView';
import CaptureSheet from './CaptureSheet';
import { Icon } from './Icon';

export type Tab = 'heute' | 'woche' | 'routinen' | 'eingang' | 'einstellungen';

const NAV: { id: Tab; label: string; icon: string }[] = [
  { id: 'heute', label: 'Übersicht', icon: 'home' },
  { id: 'woche', label: 'Woche', icon: 'cal' },
  { id: 'einstellungen', label: 'Einstellungen', icon: 'gear' },
];
const TITLES: Record<Tab, string> = { heute: 'Heute', woche: 'Woche', routinen: 'Routinen', eingang: 'Eingang', einstellungen: 'Einstellungen' };

export default function App() {
  const { auth } = useServices();
  const [signedIn, setSignedIn] = useState(auth.isSignedIn());
  const [session, setSession] = useState(auth.hasSession());
  useEffect(() => auth.onAuthChange((s) => { setSignedIn(s); setSession(auth.hasSession()); }), [auth]);
  const signIn = () => { auth.signIn().catch(() => {}); };
  // Mit bekannter Sitzung bleibt die App sichtbar (aus dem Zwischenspeicher), auch ohne gültiges Token.
  return signedIn || session ? <Main signedIn={signedIn} onSignIn={signIn} /> : <Login onSignIn={signIn} />;
}

function Login({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="login">
      <h1>Mein Alltag</h1>
      <p>Aufgaben, Routinen und deine Woche – mit Google Kalender. Deine Daten liegen in deinem eigenen Google Drive.</p>
      <button className="btn primary" onClick={onSignIn}>Mit Google anmelden</button>
    </div>
  );
}

function Main({ signedIn, onSignIn }: { signedIn: boolean; onSignIn: () => void }) {
  const { readOnly, status } = useStore();
  const [tab, setTabState] = useState<Tab>('heute');
  const setTab = (t: Tab) => { setTabState(t); window.scrollTo(0, 0); };
  const [capture, setCapture] = useState(false);

  return (
    <div className="app">
      <header className="top">
        <span className="brand">Mein Alltag</span>
        <nav aria-label="Bereiche">
          {NAV.map((n) => (
            <button key={n.id} className={`tab${tab === n.id ? ' active' : ''}`} aria-current={tab === n.id ? 'page' : undefined} onClick={() => setTab(n.id)}>
              <Icon name={n.icon} />{n.label}
            </button>
          ))}
        </nav>
      </header>
      <div className="page">
        {readOnly && <div className="banner" role="status">Keine Verbindung – nur Ansicht</div>}
        {!readOnly && (!signedIn || status === 'auth') && (
          <div className="banner" role="status">
            <span>Nicht mit Google verbunden – deine Änderungen bleiben auf dem Gerät und werden nach dem Anmelden übertragen.</span>
            <button className="btn small" onClick={onSignIn}>Bei Google anmelden</button>
          </div>
        )}
        {status === 'error' && <div className="banner" role="status">Speichern bei Google klappt gerade nicht – wird erneut versucht.</div>}
        <main className="content">
          {tab !== 'heute' && <h1>{TITLES[tab]}</h1>}
          {tab === 'heute' && <TodayView onOpen={setTab} />}
          {tab === 'woche' && <WeekView />}
          {tab === 'routinen' && <RoutinesView />}
          {tab === 'eingang' && <InboxView />}
          {tab === 'einstellungen' && <SettingsView />}
        </main>
      </div>
      {!readOnly && (
        <div className={`capture-bar${tab === 'heute' ? ' phone-only' : ''}`}>
          <button className="capture-btn" onClick={() => setCapture(true)}><Icon name="plus" size={24} />Schnell notieren</button>
        </div>
      )}
      {capture && <CaptureSheet onClose={() => setCapture(false)} />}
    </div>
  );
}
