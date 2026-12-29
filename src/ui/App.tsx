import { useEffect, useState } from 'react';
import { useServices, useStore } from './useStore';
import TodayView from './TodayView';
import WeekView from './WeekView';
import RoutinesView from './RoutinesView';
import InboxView from './InboxView';
import SettingsView from './SettingsView';
import CaptureSheet from './CaptureSheet';
import { openInboxCount } from './inbox';
import { Icon } from './Icon';

export type Tab = 'heute' | 'woche' | 'routinen' | 'eingang' | 'einstellungen';

const TABS: { id: Tab; label: string }[] = [
  { id: 'heute', label: 'Heute' },
  { id: 'woche', label: 'Woche' },
  { id: 'routinen', label: 'Routinen' },
  { id: 'eingang', label: 'Eingang' },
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
  const { today } = useServices();
  const { data, readOnly, status } = useStore();
  const [tab, setTabState] = useState<Tab>('heute');
  const setTab = (t: Tab) => { setTabState(t); window.scrollTo(0, 0); };
  const [capture, setCapture] = useState(false);
  const inboxCount = openInboxCount(data);
  const dateLabel = today().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="app">
      <nav className="tabs" aria-label="Bereiche">
        <span className="brand">Mein Alltag</span>
        {TABS.map((t) => (
          <button key={t.id} className={`tab${tab === t.id ? ' active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'eingang' && inboxCount > 0 && <span className="badge">{inboxCount}</span>}
          </button>
        ))}
        <button className="btn primary side-capture" onClick={() => setCapture(true)} disabled={readOnly}>+ Schnell-Notiz</button>
      </nav>
      <div className="page">
        <header className="top">
          <div>
            <span className="date">{dateLabel}</span>
            <h1>{TITLES[tab]}</h1>
          </div>
          <button className="iconbtn settings" aria-label="Einstellungen" onClick={() => setTab('einstellungen')}><Icon name="gear" /><span className="lbl">Einstellungen</span></button>
        </header>
        {readOnly && <div className="banner" role="status">Keine Verbindung – nur Ansicht</div>}
        {!readOnly && (!signedIn || status === 'auth') && (
          <div className="banner" role="status">
            <span>Nicht mit Google verbunden – deine Änderungen bleiben auf dem Gerät und werden nach dem Anmelden übertragen.</span>
            <button className="btn small" onClick={onSignIn}>Bei Google anmelden</button>
          </div>
        )}
        {status === 'error' && <div className="banner" role="status">Speichern bei Google klappt gerade nicht – wird erneut versucht.</div>}
        <main className="content">
          {tab === 'heute' && <TodayView />}
          {tab === 'woche' && <WeekView />}
          {tab === 'routinen' && <RoutinesView />}
          {tab === 'eingang' && <InboxView />}
          {tab === 'einstellungen' && <SettingsView />}
        </main>
      </div>
      {!readOnly && (
        <button className="fab" aria-label="Schnell-Notiz" onClick={() => setCapture(true)}><Icon name="plus" /></button>
      )}
      {capture && <CaptureSheet onClose={() => setCapture(false)} />}
    </div>
  );
}
