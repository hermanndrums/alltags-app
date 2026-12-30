import { useEffect, useState } from 'react';
import { useServices, useStore } from './useStore';
import type { CalendarInfo } from '../google/calendar';
import type { AppData, Settings } from '../domain/types';
import BackupCard from './BackupCard';
import { getThemeChoice, setThemeChoice, type ThemeChoice } from './theme';

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'auto', label: 'Automatisch' }, { id: 'light', label: 'Hell' }, { id: 'dark', label: 'Dunkel' },
];

const STATUS: Record<string, string> = {
  idle: 'Alles gespeichert', saving: 'Speichert …', offline: 'Keine Verbindung – Änderungen bleiben auf dem Gerät und werden später übertragen',
  auth: 'Bitte neu anmelden', error: 'Speichern klappt gerade nicht – wird erneut versucht',
};

const patchSettings = (patch: Partial<Settings>) => (d: AppData, now: number): AppData => ({
  ...d, settings: { ...d.settings, ...patch, updatedAt: now },
});

export default function SettingsView() {
  const { calendar, auth } = useServices();
  const { data, update, status, readOnly } = useStore();
  const [cals, setCals] = useState<CalendarInfo[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [theme, setTheme] = useState(getThemeChoice);

  useEffect(() => {
    calendar.listCalendars().then(setCals).catch(() => setLoadError(true));
  }, [calendar]);

  const visible = data.settings.visibleCalendarIds ?? (cals ?? []).filter((c) => c.selected).map((c) => c.id);

  function toggle(id: string) {
    const next = visible.includes(id) ? visible.filter((x) => x !== id) : [...visible, id];
    update(patchSettings({ visibleCalendarIds: next }));
  }

  return (
    <>
      <section className="card" aria-label="Darstellung">
        <h2>Darstellung</h2>
        {THEMES.map((t) => (
          <label className="row plain" key={t.id}>
            <input type="radio" name="theme" checked={theme === t.id} onChange={() => { setTheme(t.id); setThemeChoice(t.id); }} />
            {t.label}
          </label>
        ))}
        <p className="hint">Automatisch richtet sich nach deinem Gerät. Die Auswahl gilt nur auf diesem Gerät.</p>
      </section>

      <section className="card" aria-label="Kalender">
        <h2>Angezeigte Kalender</h2>
        {loadError && <p className="hint">Kalenderliste konnte nicht geladen werden.</p>}
        {cals?.map((c) => (
          <label className="row plain" key={c.id}>
            <input type="checkbox" checked={visible.includes(c.id)} disabled={readOnly} onChange={() => toggle(c.id)} />
            <span className="dot" style={{ background: c.color }} aria-hidden="true" />
            {c.name}
          </label>
        ))}
        <p className="hint">Unterrichtsstunden erkennt die App am Titel, egal in welchem Kalender sie stehen – der Kalender muss nur angehakt sein.</p>
      </section>

      <section className="card" aria-label="Unterrichtsboard">
        <h2>Unterrichtsboard</h2>
        <label className="field">Link zum Unterrichtsboard
          <input key={data.settings.boardUrl} type="url" defaultValue={data.settings.boardUrl} disabled={readOnly}
            onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== data.settings.boardUrl) update(patchSettings({ boardUrl: v })); }} />
        </label>
      </section>

      <BackupCard />

      <section className="card" aria-label="Konto">
        <h2>Konto</h2>
        <p className="hint">Status: {STATUS[status]}</p>
        <div className="actions"><button className="btn" onClick={() => auth.signOut()}>Abmelden</button></div>
      </section>
    </>
  );
}
