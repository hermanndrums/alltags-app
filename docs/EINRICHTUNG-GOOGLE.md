# Einrichtung: Google und Veröffentlichung

Diese Anleitung machst du **einmal**. Danach läuft die App auf Handy und PC. Dauer: etwa 20–30 Minuten.

Du brauchst:
- dein Google-Konto (dasselbe, in dem dein Kalender ist),
- ein kostenloses GitHub-Konto (https://github.com) – dort liegt die App und wird veröffentlicht.

---

## Teil 1: Google-Cloud-Projekt anlegen

1. Öffne https://console.cloud.google.com und melde dich mit deinem Google-Konto an.
2. Oben links auf die Projektauswahl klicken → **Neues Projekt** → Name z. B. `Mein Alltag` → **Erstellen**. Danach sicherstellen, dass oben dieses Projekt ausgewählt ist.

## Teil 2: Kalender und Drive freischalten

1. Linkes Menü → **APIs & Dienste** → **Bibliothek**.
2. Nach **Google Calendar API** suchen → öffnen → **Aktivieren**.
3. Zurück zur Bibliothek, nach **Google Drive API** suchen → **Aktivieren**.

## Teil 3: Zustimmungsbildschirm (was Google beim Anmelden anzeigt)

1. **APIs & Dienste** → **OAuth-Zustimmungsbildschirm** (bzw. „Google Auth Platform“ → **Branding**).
2. Nutzertyp **Extern** wählen.
3. App-Name `Mein Alltag`, deine E-Mail als Support- und Kontaktadresse → speichern.
4. Bei **Datenzugriff / Bereiche** diese drei hinzufügen:
   - `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/drive.appdata`
5. Bei **Zielgruppe / Testnutzer** deine eigene Google-Adresse eintragen.
6. Status bleibt **Test** – das ist für die private Nutzung richtig.

## Teil 4: Zugangsdaten (Client-ID) anlegen

Erst Teil 5 Schritt 1–2 machen, damit du deine GitHub-Adresse kennst – oder hier schon deinen GitHub-Namen einsetzen.

1. **APIs & Dienste** → **Anmeldedaten** (bzw. **Clients**) → **Anmeldedaten erstellen** → **OAuth-Client-ID**.
2. Anwendungstyp **Webanwendung**, Name `Mein Alltag`.
3. Unter **Autorisierte JavaScript-Quellen** zwei Einträge:
   - `https://DEIN-GITHUB-NAME.github.io`
   - `http://localhost:5173` (nur zum Testen auf dem PC)
4. **Erstellen**. Kopiere die angezeigte **Client-ID** (endet auf `.apps.googleusercontent.com`). Sie ist nicht geheim, aber du brauchst sie gleich.

## Teil 5: Auf GitHub veröffentlichen

1. Auf GitHub ein neues **Repository** anlegen, z. B. `alltags-app` (privat oder öffentlich – beides geht; GitHub Pages bei privaten Repos braucht ggf. ein bezahltes Konto, dann öffentlich wählen).
2. Den Code dieses Ordners in das Repository hochladen (Claude kann das für dich machen, wenn du ihm den Repository-Namen sagst).
3. Im Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:
   - Name: `VITE_GOOGLE_CLIENT_ID`
   - Wert: die Client-ID aus Teil 4
4. **Settings** → **Pages** → bei **Source** „**GitHub Actions**“ wählen.
5. Unter **Actions** läuft jetzt „Veröffentlichen“. Wenn es grün ist, liegt die App unter
   `https://DEIN-GITHUB-NAME.github.io/alltags-app/`

## Teil 6: Auf dem Handy installieren

- **Android (Chrome):** Seite öffnen → Menü ⋮ → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.
- **iPhone (Safari):** Seite öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.
- Am PC (Chrome/Edge): in der Adresszeile auf das Installieren-Symbol klicken.

## Beim ersten Anmelden

- Google zeigt **„Diese App wurde nicht von Google überprüft“**. Das ist normal, weil es deine private App ist: **Erweitert** → **Weiter zu Mein Alltag (unsicher)** → alle drei Häkchen setzen → **Weiter**.
- Google gibt der App den Zugang immer nur für etwa eine Stunde. So lange bleibst du auch nach dem Neuladen angemeldet; danach genügt ein Klick auf **Bei Google anmelden**.
- Solange die App im Status „Test“ ist, beendet Google die Anmeldung von Zeit zu Zeit. Dann einfach erneut auf **Mit Google anmelden** tippen – deine Daten bleiben erhalten.

## Zum Testen am PC (optional)

```
copy .env.example .env      (dann in .env die Client-ID eintragen)
npm install
npm run dev
```
Danach http://localhost:5173 öffnen.

## Was die App darf – und was nicht

- **Kalender:** Termine lesen; eigene Termine anlegen, verschieben, löschen – nur nach deinem Klick. Termine anderer (auch die Stunden aus dem Unterrichtsboard) werden nie verändert.
- **Drive:** nur einen versteckten App-Ordner, in dem eine einzige Datei `alltag-data.json` liegt. Deine anderen Drive-Dateien sieht die App nicht.
