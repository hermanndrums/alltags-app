# Alltags-App – Design

Stand: 2026-12-21

## Wozu

Eine persönliche App, um die eigene Alltagsstruktur festzuhalten: To-dos, Wochenplan und wiederkehrende Routinen – an einem Ort, zusammen mit den Terminen aus Google Kalender. Genutzt auf **Handy und PC**, mit demselben Datenstand auf beiden Geräten. Ein Nutzer (der Besitzer), keine Teilen-Funktion.

Der Nutzer ist **selbstständiger Musiklehrer**. Sein Hauptproblem: Im Alltag passieren viele Dinge, die nirgends aufgeschrieben werden. Die App soll deshalb vor allem ein Ort sein, an dem man alles in Sekunden festhält und es später an die richtige Stelle sortiert. Den Unterricht (Schüler, Stundenplan, Hausaufgaben, Abrechnung) verwaltet er bereits im **Unterrichtsboard** (eigenes Claude-Artifact); die Alltags-App baut das nicht nach, sondern verknüpft sich darüber mit Google Kalender.

## Ziele

- Auf einen Blick sehen, was heute dran ist: Unterrichtsstunden, Termine, Routinen, Aufgaben, Training.
- Alles, was im Alltag anfällt, in Sekunden festhalten (Schnell-Notiz) und später einsortieren.
- Die Woche planen: Aufgaben und Trainings auf Tage verteilen, Termine und Stunden im Blick.
- Routinen festhalten und täglich abhaken.
- Sport planbar machen: Trainingspläne mit Übungen, Erklärungen und YouTube-Link.
- Bei Bedarf aus einer Aufgabe oder einem Training einen Google-Kalender-Termin machen.
- Handy und PC zeigen denselben Stand.

## Nicht-Ziele

- Unterrichtsverwaltung (Schüler, Hausaufgaben, Ausfälle, Abrechnung) – bleibt im Unterrichtsboard.
- Schreiben ins Unterrichtsboard (die App verweist nur darauf).
- Mehrere Nutzer, Teilen, Zusammenarbeit.
- Vollwertiger Kalender-Ersatz (Termine bearbeiten/löschen passiert weiter in Google Kalender).
- Benachrichtigungen/Erinnerungen durch die App selbst – Erinnerungen kommen über Google Kalender, wenn eine Aufgabe dort eingetragen wurde.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es „funktioniert“)

- Die App schreibt ungefragt in den Kalender oder legt doppelte Termine an.
- Daten gehen beim Wechsel zwischen Handy und PC verloren oder überschreiben sich still.
- Das Eintragen einer Aufgabe dauert länger als ein paar Sekunden.

## Ansätze (betrachtet)

| | Datenablage | Abwägung |
|---|---|---|
| **A (gewählt)** | Google Drive (versteckter App-Ordner) + Google Kalender API, reine Web-App ohne eigenen Server | Ein Login, kostenlos, Daten gehören dem Nutzer. Einmalige Einrichtung eines Google-Cloud-Projekts; Warnung „App nicht verifiziert“ beim Login; ohne Internet kein Bearbeiten. |
| B | Eigene Datenbank (Supabase/Firebase) + Google Kalender | Flexibler für spätere Erweiterungen, aber zweiter Dienst, zweiter Login, mehr bewegliche Teile. |
| C | Als Claude-Artifact mit Claude-Datenspeicher und Kalender-Connector | Am schnellsten, keine Google-Einrichtung – aber nur innerhalb von Claude nutzbar. |

Der Nutzer hat **A** gewählt: nichts außer dem eigenen Google-Konto nötig.

## Was der Nutzer sieht

### Heute (Startseite)

```
┌─────────────────────────────┐
│ Montag, 21. Dez.        ⚙   │
├─────────────────────────────┤
│ TERMINE                     │
│ 09:00 Zahnarzt              │
│ 14:00 Call mit Jana         │
├─────────────────────────────┤
│ ROUTINEN          3/5 ✓     │
│ ☑ Morgenroutine             │
│ ☐ Sport                     │
│ ☐ Abends aufräumen          │
├─────────────────────────────┤
│ TO-DOS                      │
│ ☐ Steuer-Unterlagen  ⏰16:00│
│ ☐ Mama anrufen              │
│ [+ Neue Aufgabe…          ] │
└─────────────────────────────┘
  [Heute] [Woche] [Routinen]
```

- Termine aus allen sichtbaren Google-Kalendern des Nutzers, chronologisch, nur lesend.
- Routinen, die heute fällig sind, abhakbar; Zähler „x/y geschafft“.
- To-dos für heute, abhakbar; Schnell-Eingabezeile (Enter = anlegen für heute).

### Woche

- Sieben Spalten Mo–So (auf dem Handy: horizontal wischbar, ein Tag pro Bildschirmbreite oder kompakte Liste je Tag).
- Pro Tag: Google-Termine (lesend) + zugeordnete Aufgaben.
- Aufgaben per Drag & Drop (PC) bzw. Gedrückthalten + „Verschieben auf…“ (Handy) auf anderen Tag.
- Seitenleiste/Abschnitt **„Irgendwann“**: Aufgaben ohne Tag.
- Vor/zurück zwischen Wochen.

### Routinen

- Liste aller Routinen; anlegen, umbenennen, löschen, Wochentage festlegen (z. B. Mo/Mi/Fr).
- Einfache Wochen-Statistik pro Routine: an wie vielen fälligen Tagen diese Woche erledigt.

### Aufgabe bearbeiten

- Titel, Tag (oder „Irgendwann“), optionale Uhrzeit + Dauer (Standard 30 min), Notiz.
- Hat die Aufgabe Tag **und** Uhrzeit: Button **„In Google Kalender eintragen“**. Erst der Klick legt den Termin an (im Hauptkalender des Nutzers).
- Bereits eingetragen: Hinweis „im Kalender ✓“ + Link zum Termin. Ändert der Nutzer Tag/Uhrzeit danach, fragt die App: „Termin im Kalender auch verschieben?“ Löschen der Aufgabe fragt: „Termin im Kalender auch löschen?“

### Navigation

Handy: Leiste unten mit **Heute · Woche · Sport · Routinen · Eingang**; dazu auf jeder Ansicht ein schwebender **„+“-Button** für die Schnell-Notiz. PC: dieselben Bereiche als Seitenleiste links.

### Verknüpfung mit dem Unterrichtsboard (über Google Kalender)

- Das Unterrichtsboard trägt die Stunden selbst in Google Kalender ein (ca. 3 Monate im Voraus). Titel-Muster: `Unterricht: <Name>`, `Probestunde: <Name>`, `Nachholstunde: <Name>`, `Ticket: <Name>`; Absagen mit Präfix `Schüler abgesagt – ` bzw. `Lehrer abgesagt – `.
- Die App erkennt diese Termine am Titel und zeigt sie als eigene Art **„Unterricht“** (eigene Farbe, Instrument-Symbol); abgesagte Stunden durchgestrichen mit Hinweis.
- Ein Tipp auf eine Stunde öffnet das Unterrichtsboard (fester Link, in den Einstellungen hinterlegt).
- **Freie Lücken**: Zwischen zwei Terminen/Stunden mit mindestens 15 Minuten Abstand zeigt die Heute-Ansicht eine Lücke („frei 15:45–16:30“), mit Tipp auf „Hier einplanen“ → Aufgabe oder kurzes Training in die Lücke legen.
- Unterrichtstermine werden von der App nie verändert.

### Schnell-Notiz und Eingang

- „+“ öffnet ein Eingabefeld (Text, mit Diktier-Taste des Handys bzw. Spracheingabe des Browsers). Speichern legt die Notiz in den **Eingang** – ohne weitere Fragen.
- Im Eingang wird jede Notiz mit einem Tipp einsortiert: **Aufgabe** (heute / Tag wählen / irgendwann), **Termin** (Datum + Uhrzeit → Google Kalender), **Liste** (Einkauf, Ideen, …), **Fürs Unterrichtsboard** (bleibt als markierte Notiz mit Link zum Board, bis abgehakt), **Löschen**.
- Zähler am Eingang-Tab zeigt, wie viel noch unsortiert ist.

### Sport

- **Übungs-Bibliothek**: Name, Muskelgruppe/Bereich, Erklärung (Ausführung, häufige Fehler), optional eigener YouTube-Link. Ohne eigenen Link zeigt die Übung automatisch einen Link zur YouTube-Suche „<Übungsname> richtige Ausführung“.
- **Trainingspläne**: geordnete Liste von Übungen mit Sätzen × Wiederholungen oder Dauer und Pause.
- **Planen**: Ein Training wird einem Tag zugeordnet (erscheint in Heute/Woche) und bleibt in der App (keine Einträge in Google Kalender, Entscheidung des Nutzers 2026-12-29). Alternativ ein **Wochenziel** („3× Training diese Woche“), das unabhängig von festen Tagen zählt.
- **Trainings-Modus**: eine Übung pro Bildschirm, Erklärung + YouTube-Link aufklappbar, Sätze einzeln abhaken, nach jedem Satz Pausen-Timer.
- **Verlauf**: pro Übung, was wann mit welchem Gewicht/Wiederholungen gemacht wurde; Vorschlag zur Steigerung („letztes Mal 3×10 – heute 3×12?“).
- **Musiker-Ausgleich**: mitgelieferte Kurzpläne (5–10 min) für Schultern, Nacken, Rücken, Handgelenke – geeignet für Lücken zwischen Stunden. Inhalte als Startvorschlag, frei bearbeitbar.
- Die Routine „Sport“ zählt als erledigt, sobald an dem Tag ein Training abgeschlossen wurde.

### Rückblicke, Listen, eigenes Üben (Stufe 3)

- **Tagesrückblick** (abends, ~2 min): Was war heute? Was ist offen? → Offenes auf morgen schieben oder streichen; freie Zeile „Was ist heute passiert?“ als Tagebuch-Eintrag.
- **Wochenrückblick** (sonntags): geführter Ablauf durch erledigt / offen / Eingang leeren / nächste Woche planen.
- **Listen**: beliebig viele (Einkauf, Ideen, Repertoire-Wünsche …), abhakbar.
- **Eigenes Üben**: Übe-Routine mit Timer und Notiz „woran gearbeitet“; **Repertoire** mit Status lerne ich / kann ich / vorspielbereit.

### Wiederkehrende Aufgaben und Suche (Stufe 4)

- **Wiederholung:** Beim Abhaken oder Auslassen entsteht die nächste Aufgabe. Verschieben ändert nur dieses Mal, ein neuer Tag im Bearbeiten-Fenster den Takt. In den Kalender kommt nur der einzelne Termin, nie automatisch.
- **Schnelleingabe** versteht „jeden Freitag“, „jeden Monatsersten“, „alle 8 Wochen“, „täglich“; der Knopf dazu schaltet es ab.
- **Suche** über Aufgaben, Notizen, Listen, Tagebuch, Repertoire und Übenotizen; Umlaute und Großschreibung sind egal.

### Monatsübersicht

- Aus dem Bereich „Rückblick“ erreichbar, mit Blättern zwischen Monaten: Übezeit (Balken je Tag, Summe je Stück), Trainings je Plan, Routinen als „x von y“.
- Routinen zählen ab ihrem ersten Haken; der laufende Tag zählt erst, wenn er erledigt ist. Aufgaben fehlen, weil erledigte nach 30 Tagen aufgeräumt werden.

### Sicherungskopie

- In den Einstellungen als Datei speichern und einlesen. Vor dem Einlesen zeigt die App Datum und Inhalt.
- „Fehlendes ergänzen“ holt Fehlendes und Gelöschtes zurück und lässt Vorhandenes unberührt; „Alles ersetzen“ (mit Rückfrage) stellt genau den Stand der Kopie her. Beides gilt für alle Geräte und lässt sich direkt danach zurücknehmen.

## Umsetzung in Stufen

Jede Stufe ist für sich nutzbar.
1. **Grundgerüst**: Heute, Woche, Routinen, Google Kalender (lesen + eintragen), Unterrichtsstunden erkennen, freie Lücken, Schnell-Notiz + Eingang, Abgleich Handy/PC.
2. **Sport**: Bibliothek, Pläne, Planen/Wochenziel, Trainings-Modus, Verlauf, Musiker-Ausgleich.
3. **Rest**: Rückblicke, Listen, eigenes Üben, Repertoire (Belege gestrichen, Entscheidung des Nutzers 2026-12-29).

## Regeln

- **Unerledigte To-dos** von vergangenen Tagen erscheinen heute oben in einem Abschnitt „Überfällig“ (statt still umgebucht zu werden), mit „auf heute“ per Tipp.
- **Routinen** werden pro Tag abgehakt; der Haken gilt nur für diesen Tag. Am nächsten Tag ist die Routine wieder offen.
- **Google-Termine** werden in der App nie verändert, außer solche, die die App selbst aus einer Aufgabe angelegt hat (und nur nach Rückfrage).
- **Woche** beginnt am Montag; alle Zeiten in der lokalen Zeitzone des Geräts.
- **Welche Kalender** angezeigt werden, ist in den Einstellungen wählbar (Standard: alle, die in Google Kalender sichtbar geschaltet sind).
- **Routinen** haben keine Uhrzeit, aber eine frei sortierbare Reihenfolge.
- **Gelöschte Einträge** werden beim Abgleich als gelöscht markiert (nicht einfach entfernt), damit ein anderes Gerät sie nicht wiederbelebt.
- **Erledigte Aufgaben** bleiben am Tag sichtbar (durchgestrichen); nach 30 Tagen werden sie aus der Datendatei aufgeräumt.

## Technik

- **Web-App (PWA)**, installierbar auf Handy-Startbildschirm und PC. Gehostet als statische Seite über HTTPS (z. B. GitHub Pages) – nötig, weil Google-Login eine feste, sichere Adresse verlangt.
- **Google-Login** im Browser über Google Identity Services; benötigte Berechtigungen:
  - `calendar.calendarlist.readonly` (welche Kalender es gibt) + `calendar.events` (Termine lesen, eigene anlegen/ändern/löschen),
  - `drive.appdata` für den versteckten App-Ordner (die App sieht sonst nichts im Drive).
- **Daten** liegen als eine JSON-Datei im Drive-App-Ordner. Inhalt: Aufgaben, Routinen, Routinen-Haken pro Datum, Einstellungen, Versionsnummer.
- **Abgleich:** Beim Öffnen und beim Zurückkehren in die App wird die Datei neu geladen. Jede Änderung wird kurz verzögert (ca. 1 s) gespeichert. Vor dem Speichern prüft die App, ob die Datei seit dem letzten Laden von einem anderen Gerät geändert wurde; wenn ja, werden die Änderungen **pro Eintrag zusammengeführt** (jüngste Änderung je Aufgabe/Routine gewinnt), statt die ganze Datei zu überschreiben.
- **Offline (Stufe 4):** Eintragen und Bearbeiten gehen ohne Verbindung weiter; Änderungen liegen auf dem Gerät und werden beim nächsten Kontakt pro Eintrag zusammengeführt (jüngere Änderung gewinnt). Nur ganz ohne bekannten Stand bleibt die App gesperrt. Kalendereinträge brauchen Verbindung.
- **Einrichtung durch den Nutzer** (einmalig, mit Anleitung): Google-Cloud-Projekt anlegen, Kalender- und Drive-API aktivieren, OAuth-Client (Web) mit der Hosting-Adresse anlegen, sich selbst als Testnutzer eintragen.

## Einschränkungen

- Solange die App bei Google im Status „Test“ ist, erscheint beim Login die Warnung „App nicht verifiziert“; die Anmeldung muss gelegentlich erneuert werden (Google beendet Sitzungen von Test-Apps regelmäßig). Für die private Nutzung akzeptiert.
- Keine eigenen Push-Benachrichtigungen.

## Entscheidungen des Nutzers

- Handy **und** PC, gleicher Datenstand.
- App darf bei Bedarf Termine in Google Kalender eintragen.
- Variante A (Google Drive + Google Kalender, kein eigener Server).
- Sport-Trainingsplan mit Übungs-Erklärungen und YouTube-Verlinkung je Übung.
- Alle vorgeschlagenen Bereiche umsetzen außer Unterricht; Unterricht bleibt im Unterrichtsboard, Verknüpfung über Google Kalender.

## Meine Entscheidungen (korrigierbar)

- Aufbau Heute / Woche / Routinen wie oben; Bedienung auf Deutsch.
- Eintragen in den Kalender nur per Klick, nur für Aufgaben mit Uhrzeit, in den Hauptkalender; Standarddauer 30 min.
- Überfällige Aufgaben werden angezeigt statt automatisch verschoben.
- Routinen bleiben in der App und gehen nicht in den Kalender.
- Hosting über GitHub Pages.
- YouTube: automatischer Such-Link als Standard, eigener Link optional (keine fest eingebauten Videos, da deren Qualität/Verfügbarkeit nicht prüfbar ist).
- Freie Lücken ab 15 Minuten; Musiker-Ausgleich-Pläne als mitgelieferter Startinhalt.
- Fünf Tabs auf dem Handy + schwebender „+“-Button.

## Dem Entwickler überlassen

- Framework und Bibliotheken (Vorschlag: TypeScript, React, Vite, PWA-Plugin), Styling, genaue Handy-Darstellung der Wochenansicht, Struktur der JSON-Datei, Tests.

## Aufgeräumtes Layout (30.12.2026)

- Menü: Heute, Woche, Sport, Üben, Listen. Am Handy unten, ab 900 px links; Suchen und Einstellungen am Handy oben rechts, am PC unten im Menü. „Notieren“ schwebt unten rechts.
- Bereiche ohne Rahmen und Farbbalken; die Farbe steckt im Symbol. Neben der Überschrift steht eine kurze Zahl.
- Zeilen zeigen nur das Wichtigste. Antippen klappt die selteneren Aktionen auf (`Expand`): Bearbeiten, Auf morgen, In Kalender eintragen, Einplanen. Mit dem Kalender verknüpfte Aufgaben haben kein „Auf morgen“, damit der Termin nicht zurückbleibt.
- Eingang und Rückblick sind je eine Zeile (`Fold`). Ab 18 Uhr steht der Rückblick offen oben, bis der Tag abgeschlossen ist.
- Wochenleiste: Punkt statt Zahl, am Handy blättert Wischen die Woche; für Tastatur und Vorlesehilfe bleiben die Knöpfe.
- Die Wochenansicht ist erst ab 1100 px siebenspaltig, weil links das Menü steht.
