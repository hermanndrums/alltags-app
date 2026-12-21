# Alltags-App Stufe 1 (Grundgerüst) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Installierbare Web-App mit Heute, Woche, Routinen, Eingang/Schnell-Notiz, die Google Kalender liest und bei Bedarf beschreibt, Unterrichtsstunden aus dem Unterrichtsboard erkennt und alle Daten zwischen Handy und PC über eine JSON-Datei im Google-Drive-App-Ordner abgleicht.

**Architecture:** Reine Client-App ohne Server. Fachlogik (Termine, Routinen, Lücken, Unterrichtserkennung, Zusammenführen) liegt als reine, getestete Funktionen in `src/domain/`. `src/google/` kapselt Login, Drive und Kalender als dünne `fetch`-Clients. `src/sync/store.ts` hält den Zustand, speichert verzögert nach Drive und führt bei Konflikten pro Eintrag zusammen. React-Ansichten in `src/ui/` lesen nur über den Store.

**Tech Stack:** TypeScript, React 18, Vite 5, vite-plugin-pwa, Vitest + @testing-library/react + jsdom, Google Identity Services (Token-Client), Google Drive API v3, Google Calendar API v3, GitHub Pages + GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-21-alltags-app-design.md`

## Global Constraints

- Bedienoberfläche komplett **Deutsch**.
- Woche beginnt **Montag**; alle Zeiten in der **lokalen Zeitzone** des Geräts.
- Berechtigungen exakt: `https://www.googleapis.com/auth/calendar.calendarlist.readonly`, `https://www.googleapis.com/auth/calendar.events`, `https://www.googleapis.com/auth/drive.appdata`.
- Daten: **eine** JSON-Datei `alltag-data.json` im Drive-`appDataFolder`.
- Speichern **ca. 1 s** nach der letzten Änderung (Debounce 1000 ms); Laden beim Öffnen und bei `visibilitychange` → sichtbar.
- Konflikt: pro Eintrag gewinnt das jüngere `updatedAt`; gelöschte Einträge bleiben als Löschmarke (`deleted: true`).
- Offline: letzter Stand aus lokalem Zwischenspeicher sichtbar, **Bearbeiten gesperrt** mit Hinweis „Keine Verbindung“.
- Kalender: nie ungefragt schreiben; nur Termine ändern/löschen, die die App selbst angelegt hat (erkennbar an `extendedProperties.private.alltagsTaskId`), und nur nach Rückfrage. Neue Termine in den Kalender `primary`, Standarddauer **30 min**.
- Unterrichtstermine werden nie verändert.
- Freie Lücken ab **15 min**.
- Erledigte Aufgaben werden **30 Tage** nach dem Erledigen aufgeräumt.
- Touch-Ziele ≥ 44 px; Farben aus dem Probe-Entwurf: Grund `#F6F5F2`, Text `#1C1B1A`, Termin `#2F5BD3`/`#EDF1FC`, Unterricht `#7A4E0C`/`#FBF1DE`, Erledigt `#2E7D4F`; Schrift Inter.
- Unterrichtsboard-Link (Standard in den Einstellungen): `https://claude.ai/artifact/Qv6x2wu9nzC1MyHmeJDmEY`.

## Review Focus

1. **Ganztägige Termine** (Heiligabend) dürfen keine Lücken erzeugen oder verschlucken und erscheinen oben im Tag ohne Uhrzeit. → Test in Task 5.
2. **Überlappende Termine** (privater Termin während einer Stunde) ergeben keine falsche Lücke. → Test in Task 5.
3. **Abgelaufener Zugang mitten im Speichern** (401): Änderungen gehen nicht verloren, werden nach erneutem Login gespeichert. → Test in Task 7.
4. **Vom Nutzer in Google gelöschter App-Termin** (404/410 beim Verschieben): Aufgabe verliert die Verknüpfung, kein Absturz. → Test in Task 8.
5. **Gleicher Eintrag auf zwei Geräten bearbeitet bzw. auf einem gelöscht**: Löschung wird nicht wiederbelebt, jüngere Änderung gewinnt. → Test in Task 3.

---

## Dateistruktur

```
index.html
vite.config.ts                 PWA-Manifest, base für GitHub Pages
.env.example                   VITE_GOOGLE_CLIENT_ID=
.github/workflows/pages.yml    Build + Deploy
docs/EINRICHTUNG-GOOGLE.md      Schritt-für-Schritt-Anleitung (Deutsch)
src/main.tsx
src/domain/types.ts            Datenmodell
src/domain/dates.ts            Datum/Woche
src/domain/merge.ts            Zusammenführen + Löschmarken
src/domain/tasks.ts            Aufgaben-Regeln
src/domain/routines.ts         Routinen-Regeln
src/domain/schedule.ts         Unterrichtserkennung, Tagesablauf, Lücken
src/google/auth.ts             GIS-Token, 401-Wiederholung
src/google/drive.ts            Datendatei finden/lesen/schreiben
src/google/calendar.ts         Kalender lesen/schreiben
src/sync/store.ts              Zustand, Debounce, Konflikt, Offline
src/ui/App.tsx                 Navigation, Login-Schranke, Offline-Hinweis
src/ui/useStore.ts             React-Hook
src/ui/TodayView.tsx
src/ui/WeekView.tsx
src/ui/RoutinesView.tsx
src/ui/InboxView.tsx           Eingang + Listen
src/ui/CaptureSheet.tsx        Schnell-Notiz
src/ui/TaskEditor.tsx
src/ui/SettingsView.tsx
src/ui/styles.css
tests/…                        spiegelt src/
```

---

### Task 1: Projektgerüst

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/ui/App.tsx`, `src/ui/styles.css`, `.env.example`, `.gitignore`, `tests/setup.ts`, `tests/ui/App.test.tsx`

**Interfaces:**
- Produces: npm-Skripte `dev`, `build`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).

- [ ] **Step 1:** `git init`; Vite-React-TS-Projekt anlegen; Abhängigkeiten: `react react-dom`; dev: `vite @vitejs/plugin-react typescript vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom vite-plugin-pwa`. Vitest mit `environment: 'jsdom'`, `setupFiles: ['tests/setup.ts']`.
- [ ] **Step 2: Failing test** `tests/ui/App.test.tsx`: `render(<App />)` zeigt Text „Mein Alltag“.
- [ ] **Step 3:** `npm test` → FAIL (App fehlt).
- [ ] **Step 4:** `App` rendert Überschrift „Mein Alltag“; `styles.css` mit den Farben/Schrift aus Global Constraints; `index.html` `lang="de"`.
- [ ] **Step 5:** `npm test` → PASS; `npm run build` ohne Fehler.
- [ ] **Step 6:** Commit `chore: Projektgerüst`.

### Task 2: Datenmodell und Datum

**Files:**
- Create: `src/domain/types.ts`, `src/domain/dates.ts`, `tests/domain/dates.test.ts`

**Interfaces:**
- Produces:
```ts
type ID = string;
interface Entry { id: ID; updatedAt: number; deleted?: boolean }
interface Task extends Entry { title: string; date: string | null; time?: string; durationMin: number; note?: string; done: boolean; doneAt?: number; calendarEventId?: string }
interface Routine extends Entry { title: string; weekdays: number[]; order: number }      // 0 = Mo … 6 = So
interface RoutineCheck extends Entry { routineId: ID; date: string; done: boolean }       // id = `${routineId}_${date}`
interface InboxItem extends Entry { text: string; createdAt: number; boardNote: boolean }
interface ListEntry extends Entry { listName: string; text: string; done: boolean }
interface Settings { updatedAt: number; visibleCalendarIds: string[] | null; boardUrl: string }
interface AppData { schemaVersion: 1; tasks: Record<ID, Task>; routines: Record<ID, Routine>; routineChecks: Record<ID, RoutineCheck>; inbox: Record<ID, InboxItem>; lists: Record<ID, ListEntry>; settings: Settings }
function emptyData(now: number): AppData
function newId(): string                       // crypto.randomUUID()
// dates.ts — Datumswerte immer 'YYYY-MM-DD' (lokal)
function toISODate(d: Date): string
function parseISODate(s: string): Date          // lokale Mitternacht
function mondayOf(d: Date): Date
function weekDates(monday: Date): string[]      // 7 Einträge
function weekdayIndex(iso: string): number      // 0 = Mo
function addDays(iso: string, n: number): string
```

- [ ] **Step 1: Failing tests** in `dates.test.ts`:
  - `mondayOf(new Date(2026, 11, 27))` → `toISODate` = `'2026-12-21'` (Sonntag gehört zur Woche ab Montag).
  - `weekDates(mondayOf(new Date(2026,11,21)))` → `['2026-12-21', …, '2026-12-27']`.
  - `weekdayIndex('2026-12-21')` = 0, `weekdayIndex('2026-12-27')` = 6.
  - `addDays('2026-03-28', 1)` = `'2026-03-29'` und `addDays('2026-03-29', 1)` = `'2026-03-30'` (Zeitumstellung).
  - `emptyData(5).settings.boardUrl` = Board-Link aus Global Constraints.
- [ ] **Step 2:** `npx vitest run tests/domain/dates.test.ts` → FAIL.
- [ ] **Step 3:** Implementieren (keine `Date`-UTC-Methoden für Kalendertage).
- [ ] **Step 4:** → PASS. **Step 5:** Commit `feat: Datenmodell und Datumsfunktionen`.

### Task 3: Zusammenführen (Abgleich)

**Files:**
- Create: `src/domain/merge.ts`, `tests/domain/merge.test.ts`

**Interfaces:**
- Consumes: `AppData`, `Entry` (Task 2)
- Produces: `function mergeData(local: AppData, remote: AppData): AppData` und `function purgeTombstones(data: AppData, now: number, maxAgeMs: number): AppData`

- [ ] **Step 1: Failing tests:**
  - Eintrag nur lokal / nur entfernt → in beiden Fällen im Ergebnis.
  - Gleiche `id`, lokal `updatedAt: 200`, entfernt `100` → lokale Version.
  - Gleicher Zeitstempel → entfernte Version (deterministisch).
  - Entfernt `{deleted: true, updatedAt: 300}`, lokal bearbeitet `updatedAt: 250` → Ergebnis `deleted: true` (**Review Focus 5**).
  - Lokal gelöscht `300`, entfernt bearbeitet `350` → bearbeitete Version gewinnt.
  - `settings`: jüngeres `updatedAt` gewinnt als Ganzes.
  - `purgeTombstones(data, now, 90 Tage)` entfernt nur Löschmarken mit `updatedAt < now - maxAgeMs`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren, je Sammlung (`tasks`, `routines`, `routineChecks`, `inbox`, `lists`) gleich. **Step 4:** → PASS. **Step 5:** Commit `feat: Zusammenführen pro Eintrag`.

### Task 4: Aufgaben- und Routinen-Regeln

**Files:**
- Create: `src/domain/tasks.ts`, `src/domain/routines.ts`, `tests/domain/tasks.test.ts`, `tests/domain/routines.test.ts`

**Interfaces:**
- Consumes: Typen und `dates.ts` (Task 2)
- Produces:
```ts
// tasks.ts — alle ohne deleted
function tasksForDay(data: AppData, date: string): Task[]          // sortiert: mit Uhrzeit zuerst nach Zeit, dann ohne; erledigte zuletzt
function overdueTasks(data: AppData, today: string): Task[]        // date < today && !done
function somedayTasks(data: AppData): Task[]                       // date === null && !done
function cleanupDone(data: AppData, now: number): AppData          // done && doneAt < now-30 Tage → deleted:true, updatedAt:now
// routines.ts
function routinesDueOn(data: AppData, date: string): Routine[]     // sortiert nach order
function isRoutineDone(data: AppData, routineId: ID, date: string): boolean
function routineWeekStat(data: AppData, routineId: ID, today: string): { done: number; due: number }  // nur Tage Mo..heute dieser Woche
```

- [ ] **Step 1: Failing tests:**
  - `overdueTasks` mit Aufgabe vom `'2026-12-19'` (offen) und `'2026-12-19'` (erledigt), heute `'2026-12-21'` → nur die offene.
  - `tasksForDay`: `[ohne Zeit, 16:00, 09:00, erledigt]` → Reihenfolge `09:00, 16:00, ohne Zeit, erledigt`.
  - `cleanupDone`: erledigt vor 31 Tagen → `deleted`; vor 29 Tagen → bleibt.
  - Routine `weekdays: [0,2,4]`: `routinesDueOn(…'2026-12-22')` (Di) leer; `'2026-12-23'` (Mi) enthält sie.
  - `routineWeekStat` am Mi `'2026-12-23'` mit Haken nur am Mo → `{done: 1, due: 2}`.
  - Keine Routine-Haken an anderem Datum zählen: Haken am `'2026-12-21'` ⇒ `isRoutineDone(…, '2026-12-22')` = false.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Regeln für Aufgaben und Routinen`.

### Task 5: Tagesablauf, Unterrichtserkennung, Lücken

**Files:**
- Create: `src/domain/schedule.ts`, `tests/domain/schedule.test.ts`

**Interfaces:**
- Produces:
```ts
interface CalEvent { id: string; calendarId: string; title: string; start: Date; end: Date; allDay: boolean; htmlLink?: string; taskId?: string }
type LessonKind = 'Unterricht' | 'Probestunde' | 'Nachholstunde' | 'Ticket';
interface LessonInfo { kind: LessonKind; student: string; cancelledBy: 'schueler' | 'lehrer' | null }
function parseLesson(title: string): LessonInfo | null
interface Gap { start: Date; end: Date; minutes: number }
function freeGaps(events: CalEvent[], minMinutes = 15): Gap[]
```

- [ ] **Step 1: Failing tests:**
  - `parseLesson('Unterricht: Lena')` → `{kind:'Unterricht', student:'Lena', cancelledBy:null}`.
  - `parseLesson('Schüler abgesagt – Unterricht: Jonas')` → `cancelledBy:'schueler'`; `'Lehrer abgesagt – Probestunde: Mia'` → `'lehrer'`, `kind:'Probestunde'`.
  - `parseLesson('  Nachholstunde:  Paul ')` → `student:'Paul'` (Leerzeichen tolerant).
  - `parseLesson('Zahnarzt')` und `parseLesson('Unterrichtsplanung')` → `null`.
  - `freeGaps` mit 14:00–14:45, 14:45–15:30, 16:15–16:45 → genau eine Lücke 15:30–16:15 (45 min).
  - Lücke von 10 min → keine.
  - Ganztägiger Termin + 14:00–14:45 + 16:00–17:00 → nur Lücke 14:45–16:00 (**Review Focus 1**).
  - Überlappung 14:00–15:00 und 14:30–16:00, dann 16:30–17:00 → nur Lücke 16:00–16:30 (**Review Focus 2**).
  - Abgesagte Stunde zählt als frei: 14:00–14:45, „Schüler abgesagt – Unterricht: X“ 14:45–15:30, 15:30–16:00 → Lücke 14:45–15:30.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren: Regex `^\s*(?:(Schüler|Lehrer) abgesagt\s*[–-]\s*)?(Unterricht|Probestunde|Nachholstunde|Ticket):\s*(.+?)\s*$`; Lücken nur zwischen belegten, zusammengefassten Intervallen (ganztägige und abgesagte ausgenommen). **Step 4:** → PASS. **Step 5:** Commit `feat: Unterricht erkennen und freie Lücken`.

### Task 6: Google-Login

**Files:**
- Create: `src/google/auth.ts`, `tests/google/auth.test.ts`

**Interfaces:**
- Produces:
```ts
const SCOPES: string                                   // die drei Scopes, durch Leerzeichen getrennt
function initAuth(clientId: string): void              // lädt https://accounts.google.com/gsi/client, legt Token-Client an
function signIn(): Promise<void>                       // prompt: 'consent' beim ersten Mal, sonst ''
function isSignedIn(): boolean
function onAuthChange(cb: (signedIn: boolean) => void): () => void
function googleFetch(url: string, init?: RequestInit): Promise<Response>
// hängt Bearer-Token an; bei 401: einmal still neues Token holen (prompt ''), Anfrage wiederholen; klappt das nicht → AuthRequiredError
class AuthRequiredError extends Error {}
```

- [ ] **Step 1: Failing tests** (GIS und `fetch` gemockt): erste Antwort 401, Token-Erneuerung liefert neues Token, zweite Antwort 200 → `googleFetch` gibt 200 zurück und die zweite Anfrage trägt das neue Token. Erneuerung schlägt fehl → `AuthRequiredError`, `onAuthChange`-Callback mit `false`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren (Token nur im Speicher). **Step 4:** → PASS. **Step 5:** Commit `feat: Google-Login`.

### Task 7: Drive-Datendatei und Store

**Files:**
- Create: `src/google/drive.ts`, `src/sync/store.ts`, `tests/google/drive.test.ts`, `tests/sync/store.test.ts`

**Interfaces:**
- Consumes: `googleFetch`, `AuthRequiredError` (Task 6); `mergeData`, `purgeTombstones` (Task 3); `cleanupDone` (Task 4); `emptyData` (Task 2)
- Produces:
```ts
// drive.ts
interface RemoteFile { id: string; version: string }
interface DataFile { find(): Promise<RemoteFile | null>; create(data: AppData): Promise<RemoteFile>; read(id: string): Promise<{ data: AppData; version: string }>; version(id: string): Promise<string>; write(id: string, data: AppData): Promise<string> }
function createDriveDataFile(fetchFn = googleFetch): DataFile
// store.ts
type SyncStatus = 'idle' | 'saving' | 'offline' | 'auth' | 'error';
interface Store { get(): AppData; status(): SyncStatus; readOnly(): boolean; subscribe(cb: () => void): () => void; update(fn: (d: AppData, now: number) => AppData): void; load(): Promise<void>; flush(): Promise<void> }
function createStore(deps: { file: DataFile; storage: Storage; now: () => number; debounceMs?: number }): Store
```

- [ ] **Step 1: Failing tests** für `drive.ts` (fetch gemockt): `find` fragt `spaces=appDataFolder` mit `q=name='alltag-data.json'` und `fields=files(id,version)`; `create` sendet Multipart mit `parents:['appDataFolder']`; `write` nutzt `PATCH https://www.googleapis.com/upload/drive/v3/files/{id}?uploadType=media&fields=version`.
- [ ] **Step 2: Failing tests** für `store.ts` (Fake-`DataFile`, Fake-Timer):
  - `load()` ohne Datei → `create(emptyData)`.
  - Zwei `update` innerhalb 1000 ms → genau **ein** `write`.
  - Vor dem Schreiben `version` ≠ zuletzt bekannte → `read`, `mergeData(lokal, entfernt)`, dann `write` des Ergebnisses.
  - `write` wirft `AuthRequiredError` → `status()` = `'auth'`, Daten bleiben im lokalen Speicher; nach erneutem `flush()` mit funktionierendem `write` wird der Stand geschrieben (**Review Focus 3**).
  - `navigator.onLine = false` beim `load()` → Daten aus `storage` (`alltag.cache.v1`), `readOnly()` = true, `update` ändert nichts.
  - `load()` wendet `cleanupDone` und `purgeTombstones(…, 90 Tage)` an.
- [ ] **Step 3:** → FAIL. **Step 4:** Implementieren; nach jedem erfolgreichen Laden/Schreiben in `storage` cachen; `load()` zusätzlich bei `visibilitychange` (in `App`, Task 9). **Step 5:** → PASS. **Step 6:** Commit `feat: Datenabgleich über Google Drive`.

### Task 8: Kalender-Client

**Files:**
- Create: `src/google/calendar.ts`, `tests/google/calendar.test.ts`

**Interfaces:**
- Consumes: `googleFetch` (Task 6); `CalEvent` (Task 5); `Task` (Task 2)
- Produces:
```ts
interface CalendarInfo { id: string; name: string; color: string; selected: boolean }
function listCalendars(): Promise<CalendarInfo[]>
function listEvents(calendarIds: string[], from: Date, to: Date): Promise<CalEvent[]>   // singleEvents=true, orderBy=startTime, alle Seiten
function createTaskEvent(task: Task): Promise<string>                                    // in 'primary', extendedProperties.private.alltagsTaskId
function moveTaskEvent(eventId: string, task: Task): Promise<'ok' | 'gone'>
function deleteTaskEvent(eventId: string): Promise<'ok' | 'gone'>
```

- [ ] **Step 1: Failing tests** (fetch gemockt):
  - `listEvents` mit zwei Seiten (`nextPageToken`) liefert alle Termine; ganztägiger Termin (`start.date`) → `allDay: true`, Start = lokale Mitternacht.
  - `createTaskEvent({date:'2026-12-21', time:'18:30', durationMin:30,…})` sendet `start.dateTime` 18:30 und `end.dateTime` 19:00 mit `timeZone` = `Intl.DateTimeFormat().resolvedOptions().timeZone`.
  - `moveTaskEvent` bei 404 oder 410 → `'gone'` (**Review Focus 4**).
  - `listCalendars` übernimmt `selected` aus der Kalenderliste.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Google-Kalender lesen und schreiben`.

### Task 9: App-Rahmen, Login-Schranke, Navigation

**Files:**
- Create: `src/ui/useStore.ts`, `tests/ui/App.test.tsx` (erweitern)
- Modify: `src/ui/App.tsx`, `src/main.tsx`, `src/ui/styles.css`

**Interfaces:**
- Consumes: `Store` (Task 7), `initAuth/signIn/isSignedIn/onAuthChange` (Task 6)
- Produces: `function useStore(): { data: AppData; status: SyncStatus; readOnly: boolean; update: Store['update'] }`; `type Tab = 'heute' | 'woche' | 'routinen' | 'eingang' | 'einstellungen'`; Kontext `StoreContext`, den die Ansichten nutzen.

Navigation Handy: untere Leiste **Heute · Woche · Routinen · Eingang** (Sport kommt in Stufe 2) mit Zähler am Eingang; Zahnrad oben rechts → Einstellungen; ab 900 px Breite Seitenleiste links. Schwebender blauer „+“-Button auf jeder Ansicht.

- [ ] **Step 1: Failing tests:** nicht angemeldet → Knopf „Mit Google anmelden“, keine Tabs. Angemeldet (Fake-Store) → Tabs sichtbar, Klick auf „Woche“ zeigt Woche. `readOnly` → Banner „Keine Verbindung – nur Ansicht“. Eingang mit 3 offenen Notizen → Zähler „3“.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren; `visibilitychange` → `store.load()`. **Step 4:** → PASS. **Step 5:** Commit `feat: App-Rahmen und Navigation`.

### Task 10: Heute-Ansicht

**Files:**
- Create: `src/ui/TodayView.tsx`, `tests/ui/TodayView.test.tsx`

**Interfaces:**
- Consumes: `tasksForDay`, `overdueTasks`, `routinesDueOn`, `isRoutineDone` (Task 4); `parseLesson`, `freeGaps` (Task 5); `listEvents` (Task 8, per Prop `loadEvents` injiziert); `useStore` (Task 9)

Aufbau von oben: **Überfällig** (nur wenn vorhanden, Knopf „Auf heute“) → **Tagesablauf** (ganztägige zuerst; Unterricht sandfarben mit Untertitel Art/Absage, Link auf `settings.boardUrl`; abgesagte durchgestrichen; Lücken mit „Hier einplanen“ → öffnet `TaskEditor` mit Datum heute und Lückenbeginn als Uhrzeit) → **Routinen** mit „x/y geschafft“ und Haken → **To-dos** mit Haken, Uhrzeit, „✓ im Kalender“ bzw. „In Kalender eintragen“.

- [ ] **Step 1: Failing tests** (Fake-Daten, Fake-Events):
  - Event „Unterricht: Lena“ wird als Link mit `href` = Board-Link und Text „Lena“ angezeigt.
  - „Schüler abgesagt – Unterricht: Jonas“ zeigt „Schüler abgesagt“.
  - Lücke 15:30–16:15 zeigt „frei 15:30–16:15“.
  - Routine abhaken → `routineChecks[`${id}_${heute}`].done === true`.
  - „Auf heute“ setzt `date` der überfälligen Aufgabe auf heute.
  - Aufgabe mit Uhrzeit ohne `calendarEventId` zeigt „In Kalender eintragen“; Klick ruft `createTaskEvent` und speichert die zurückgegebene ID.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Heute-Ansicht`.

### Task 11: Aufgaben-Editor mit Kalender-Rückfragen

**Files:**
- Create: `src/ui/TaskEditor.tsx`, `tests/ui/TaskEditor.test.tsx`

**Interfaces:**
- Consumes: `createTaskEvent`, `moveTaskEvent`, `deleteTaskEvent` (Task 8); `useStore` (Task 9)
- Produces: `<TaskEditor taskId?: ID; initial?: Partial<Task>; onClose(): void />`

Felder: Titel, Tag (Datum oder „Irgendwann“), Uhrzeit (optional), Dauer (Standard 30), Notiz; Knöpfe Speichern, Löschen.

- [ ] **Step 1: Failing tests:**
  - Verknüpfte Aufgabe, Uhrzeit geändert, Speichern → Dialog „Termin im Kalender auch verschieben?“; „Ja“ ruft `moveTaskEvent`, „Nein“ nicht.
  - `moveTaskEvent` liefert `'gone'` → `calendarEventId` wird entfernt, Hinweis „Termin war im Kalender schon gelöscht“.
  - Löschen einer verknüpften Aufgabe → „Termin im Kalender auch löschen?“; Aufgabe wird `deleted: true`.
  - Ohne Uhrzeit wird kein Kalender-Knopf angeboten.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Aufgaben bearbeiten`.

### Task 12: Woche-Ansicht

**Files:**
- Create: `src/ui/WeekView.tsx`, `tests/ui/WeekView.test.tsx`

**Interfaces:**
- Consumes: `mondayOf`, `weekDates`, `addDays` (Task 2); `tasksForDay`, `somedayTasks` (Task 4); `parseLesson` (Task 5); `listEvents` (injiziert); `useStore`

Je Tag: Unterricht zusammengefasst als ein Block „Unterricht · N Stunden · HH:MM–HH:MM“ (abgesagte nicht gezählt), übrige Termine blau, Aufgaben. Bereich „Irgendwann“ (PC: rechte Spalte). Vor/zurück zwischen Wochen. Verschieben: PC per Drag & Drop (HTML5 `draggable`), Handy über Knopf „⋯“ an der Aufgabe → „Verschieben auf…“ mit den 7 Tagen + „Irgendwann“.

- [ ] **Step 1: Failing tests:**
  - Montag mit 5 Stunden 14:00–18:30, eine davon abgesagt → „Unterricht · 4 Stunden · 14:00–18:30“.
  - „Verschieben auf… → Mi“ setzt `date` auf `'2026-12-23'`.
  - „Irgendwann“ zeigt Aufgaben mit `date: null`.
  - Klick „›“ zeigt „28. Dez. – 3. Jan.“.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Woche-Ansicht`.

### Task 13: Routinen, Eingang, Schnell-Notiz

**Files:**
- Create: `src/ui/RoutinesView.tsx`, `src/ui/InboxView.tsx`, `src/ui/CaptureSheet.tsx`, `tests/ui/RoutinesView.test.tsx`, `tests/ui/InboxView.test.tsx`

**Interfaces:**
- Consumes: `routineWeekStat` (Task 4); `TaskEditor` (Task 11); `useStore`

Routinen: anlegen, umbenennen, löschen, Wochentage Mo–So umschalten, Reihenfolge per Hoch/Runter-Knopf, „x/y diese Woche“. Schnell-Notiz: Textfeld (Diktieren über die Tastatur des Geräts), „In den Eingang“ speichert ohne Rückfrage. Eingang: je Notiz **Aufgabe** (öffnet `TaskEditor` mit Titel = Text, Datum heute), **Termin** (öffnet `TaskEditor` mit Uhrzeitfeld fokussiert; nach Speichern direkt `createTaskEvent`), **Liste** (Auswahl vorhandener Listennamen oder neuer Name → `ListEntry`), **Fürs Unterrichtsboard** (`boardNote: true`, bleibt mit Link aufs Board und Haken „erledigt“ unten im Eingang), **Löschen**. Unter dem Eingang: Listen, Einträge abhakbar.

- [ ] **Step 1: Failing tests:**
  - Schnell-Notiz „Saiten nachbestellen“ → neuer `InboxItem` mit diesem Text, Sheet schließt.
  - Leere Notiz → nichts gespeichert.
  - „Liste“ → „Einkauf“ → `ListEntry {listName:'Einkauf'}` und Notiz `deleted: true`.
  - „Fürs Unterrichtsboard“ → `boardNote: true`, zählt nicht mehr im Eingang-Zähler, Link mit Board-URL sichtbar.
  - Routine: Di-Chip antippen → `weekdays` enthält 1; Stat „1/2 diese Woche“ bei passenden Daten.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS. **Step 5:** Commit `feat: Routinen, Eingang und Schnell-Notiz`.

### Task 14: Einstellungen, PWA, Veröffentlichung, Anleitung

**Files:**
- Create: `src/ui/SettingsView.tsx`, `tests/ui/SettingsView.test.tsx`, `.github/workflows/pages.yml`, `docs/EINRICHTUNG-GOOGLE.md`
- Modify: `vite.config.ts`

**Interfaces:**
- Consumes: `listCalendars` (Task 8); `useStore`

Einstellungen: Liste der Kalender mit Häkchen (Standard `visibleCalendarIds: null` = alle mit `selected`), Feld Unterrichtsboard-Link, Abmelden, Sync-Status. PWA: Manifest `name: "Mein Alltag"`, `lang: "de"`, `display: "standalone"`, `theme_color: "#F6F5F2"`, Icons 192/512; Service Worker cacht nur die App-Dateien (Daten kommen aus dem Store-Cache). `base` aus `process.env.BASE_PATH ?? '/'`.

- [ ] **Step 1: Failing test:** Häkchen bei einem Kalender entfernen → `settings.visibleCalendarIds` enthält ihn nicht mehr; Board-Link ändern → `settings.boardUrl` neu.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementieren. **Step 4:** → PASS.
- [ ] **Step 5:** Workflow: bei Push auf `main` `npm ci`, `npm test`, `npm run build` mit `BASE_PATH=/<repo>/` und Secret `VITE_GOOGLE_CLIENT_ID`, Deploy mit `actions/deploy-pages`.
- [ ] **Step 6:** `docs/EINRICHTUNG-GOOGLE.md` (Deutsch, für Laien): Google-Cloud-Projekt anlegen → Calendar API + Drive API aktivieren → OAuth-Zustimmungsbildschirm „Extern“, Status „Test“, eigene Adresse als Testnutzer, die drei Scopes → OAuth-Client „Webanwendung“ mit autorisiertem JavaScript-Ursprung `https://<github-name>.github.io` und `http://localhost:5173` → Client-ID als GitHub-Secret `VITE_GOOGLE_CLIENT_ID` und lokal in `.env`. Hinweis auf die Warnung „App nicht verifiziert“ und gelegentliches Neu-Anmelden.
- [ ] **Step 7:** `npm run typecheck && npm test && npm run build` → alles grün. Commit `feat: Einstellungen, PWA und Veröffentlichung`.

### Task 15: Abnahme im echten Browser

- [ ] **Step 1:** `npm run dev`, mit echtem Google-Konto anmelden (Nutzer selbst).
- [ ] **Step 2:** Prüfen: Unterrichtsstunden aus dem Board erscheinen sandfarben; Lücke einplanen; Aufgabe mit Uhrzeit eintragen → in Google Kalender sichtbar; verschieben → Rückfrage; auf zweitem Gerät/Browser-Profil öffnen → gleicher Stand; Flugmodus → „nur Ansicht“.
- [ ] **Step 3:** Gefundene Fehler als eigene Aufgaben nachziehen; dann Push auf `main` und Seite auf dem Handy installieren.
