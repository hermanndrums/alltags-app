import { useEffect, useState } from 'react';
import { useServices, useStore } from './useStore';
import TodayView from './TodayView';
import WeekView from './WeekView';
import RoutinesView from './RoutinesView';
import SportView from './SportView';
import WorkoutView from './WorkoutView';
import { loadDraft, newDraft, saveDraft, type Draft } from './workoutDraft';
import type { Plan } from '../domain/types';
import PracticeView, { loadPractice, savePractice, type PracticeDraft } from './PracticeView';
import ListsView from './ListsView';
import { DiaryView } from './Review';
import MonthView from './MonthView';
import InboxView from './InboxView';
import SettingsView from './SettingsView';
import SearchDialog from './SearchDialog';
import CaptureSheet from './CaptureSheet';
import { Icon } from './Icon';

export type Tab = 'heute' | 'woche' | 'sport' | 'ueben' | 'listen' | 'tagebuch' | 'monat' | 'routinen' | 'eingang' | 'einstellungen';

const NAV: { id: Tab; label: string; icon: string }[] = [
  { id: 'heute', label: 'Heute', icon: 'home' },
  { id: 'woche', label: 'Woche', icon: 'cal' },
  { id: 'sport', label: 'Sport', icon: 'sport' },
  { id: 'ueben', label: 'Üben', icon: 'music' },
  { id: 'listen', label: 'Listen', icon: 'list' },
];
/** Diese Seiten öffnet man von „Heute“ aus; der Menüpunkt bleibt dort hervorgehoben. */
const UNDER_TODAY: Tab[] = ['tagebuch', 'monat', 'routinen', 'eingang'];
const TITLES: Record<Tab, string> = { heute: 'Heute', woche: 'Woche', sport: 'Sport', ueben: 'Üben', listen: 'Listen', tagebuch: 'Tagebuch', monat: 'Monatsübersicht', routinen: 'Routinen', eingang: 'Eingang', einstellungen: 'Einstellungen' };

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
  const [searching, setSearching] = useState(false);
  const [capture, setCapture] = useState(false);
  const [workout, setWorkoutState] = useState<Draft | null>(loadDraft);
  const [practice, setPracticeState] = useState<PracticeDraft | null>(loadPractice);
  const setPractice = (d: PracticeDraft | null) => { savePractice(d); setPracticeState(d); };
  const [training, setTraining] = useState(false);
  const setWorkout = (d: Draft | null) => { saveDraft(d); setWorkoutState(d); if (!d) setTraining(false); };
  // Ein angefangenes Training geht vor, damit keine Sätze verloren gehen.
  const start = (p: Plan, date: string) => { if (!workout) setWorkout(newDraft(p, date)); setTraining(true); };

  const current = (id: Tab) => (tab === id ? 'page' : id === 'heute' && UNDER_TODAY.includes(tab) ? 'true' : undefined);
  const notice = (
    <>
      {readOnly && <div className="banner" role="status">Keine Verbindung – nur Ansicht</div>}
      {!readOnly && status === 'offline' && <div className="banner" role="status">Keine Verbindung – du kannst weiterarbeiten. Deine Änderungen werden später übertragen.</div>}
      {!readOnly && status !== 'offline' && (!signedIn || status === 'auth') && (
        <div className="banner" role="status">
          <span>Nicht mit Google verbunden – deine Änderungen bleiben auf dem Gerät und werden nach dem Anmelden übertragen.</span>
          <button className="btn small" onClick={onSignIn}>Bei Google anmelden</button>
        </div>
      )}
      {status === 'error' && <div className="banner" role="status">Speichern bei Google klappt gerade nicht – wird erneut versucht.</div>}
      {workout && !training && (
        <div className="banner sport" role="status">
          <span>Angefangenes Training: {workout.title}</span>
          <button className="btn sport" onClick={() => setTraining(true)}>Training fortsetzen</button>
        </div>
      )}
      {practice && tab !== 'ueben' && (
        <div className="banner practice" role="status">
          <span>{practice.since === null ? 'Übe-Timer pausiert' : 'Übe-Timer läuft'}</span>
          <button className="btn practice" onClick={() => setTab('ueben')}>Zum Übe-Timer</button>
        </div>
      )}
    </>
  );

  return (
    <div className="app">
      <header className="side-menu">
        <span className="brand">Mein Alltag</span>
        <nav aria-label="Bereiche">
          {NAV.map((n) => (
            <button key={n.id} className="tab" aria-current={current(n.id)} onClick={() => setTab(n.id)}><Icon name={n.icon} size={24} /><span>{n.label}</span></button>
          ))}
        </nav>
        <div className="tools">
          <button className="tab" title="Suchen" onClick={() => setSearching(true)}><Icon name="search" size={24} /><span>Suchen</span></button>
          <button className="tab" title="Einstellungen" aria-current={current('einstellungen')} onClick={() => setTab('einstellungen')}><Icon name="gear" size={24} /><span>Einstellungen</span></button>
        </div>
      </header>
      <div className="page">
        <main className="content">
          {tab !== 'heute' && <><h1>{TITLES[tab]}</h1>{notice}</>}
          {tab === 'heute' && <TodayView notice={notice} onOpen={setTab} onStart={start} />}
          {tab === 'woche' && <WeekView />}
          {tab === 'sport' && <SportView onStart={start} />}
          {tab === 'ueben' && <PracticeView draft={practice} setDraft={setPractice} />}
          {tab === 'listen' && <ListsView />}
          {tab === 'tagebuch' && <DiaryView />}
          {tab === 'monat' && <MonthView />}
          {tab === 'routinen' && <RoutinesView />}
          {tab === 'eingang' && <InboxView />}
          {tab === 'einstellungen' && <SettingsView />}
        </main>
      </div>
      {!readOnly && <button className={`fab${tab === 'heute' ? ' phone-only' : ''}`} aria-label="Schnell notieren" onClick={() => setCapture(true)}><Icon name="plus" size={24} />Notieren</button>}
      {workout && training && <WorkoutView draft={workout} setDraft={setWorkout} onPause={() => setTraining(false)} />}
      {searching && <SearchDialog onOpen={setTab} onClose={() => setSearching(false)} />}
      {capture && <CaptureSheet onClose={() => setCapture(false)} />}
    </div>
  );
}
