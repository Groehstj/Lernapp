# ROADMAP.md – Entwicklungsphasen und Projektfortschritt

> **Zweck:** Diese Datei enthält den Entwicklungsplan in aufeinander aufbauenden Phasen und den aktuellen Status.
> Anforderungs-IDs: [DESIGN.md](DESIGN.md) · Architektur: [ARCHITECTURE.md](ARCHITECTURE.md) · Abnahme: [TESTING.md](TESTING.md) §8 (Definition of Done).
>
> **Stand:** 2026-12-15

---

## Regeln

1. Es wird **immer nur eine Phase** bearbeitet. Die nächste beginnt erst, wenn die vorherige **abgeschlossen und vom Nutzer abgenommen** ist.
2. Innerhalb einer Phase werden Aufgaben einzeln umgesetzt: Plan vorstellen → Freigabe → Umsetzung → Tests → Zusammenfassung ([CLAUDE.md](CLAUDE.md)).
3. Jede Phase endet mit: allen Abnahmekriterien erfüllt, Definition of Done für alle Funktionen, **Abnahme durch den Nutzer** anhand der Gerätecheckliste (Redmi, Windows – sofern die Phase UI ändert) und aktualisierter Dokumentation. Eine Abnahme je Funktion gibt es nicht ([TESTING.md](TESTING.md) §8).
4. **Status-Werte:** `Offen` · `In Bearbeitung` · `Abgeschlossen`. Der Status wird bei jedem Wechsel hier aktualisiert, mit Datum.
5. Änderungen an Umfang oder Reihenfolge werden in der Änderungshistorie am Ende vermerkt.

## Übersicht

| Phase | Titel | Status |
|---|---|---|
| 0 | Projektdokumentation | Abgeschlossen (2026-12-09) |
| 1 | Projektgrundgerüst und technische Einrichtung | Abgeschlossen (2026-12-09) |
| 2 | Designsystem, Navigation und PWA-Grundlage | Abgeschlossen (2026-12-15) |
| 3 | Decks, Karteikarten, Tags und Suche | Abgeschlossen (2026-12-15) |
| 4 | Notizen, Bilder sowie Export und Import | Abgeschlossen (2026-12-15) |
| 5 | Lernsystem und FSRS | In Abnahme |
| 6 | Dashboard und Statistiken | In Abnahme |
| 7 | KI-Karten: Prompt-Vorlage und Import | In Abnahme |
| 8 | Quell-PDFs und Zitatprüfung | In Abnahme |
| 9 | Erweiterte Datensicherung | In Abnahme |
| 10 | Tests, Optimierung und Fertigstellung | In Abnahme |

```mermaid
flowchart LR
    P0[0 Doku] --> P1[1 Grundgerüst] --> P2[2 Design & PWA] --> P3[3 Decks & Karten]
    P3 --> P4[4 Notizen, Bilder, Backup] --> P5[5 Lernen & FSRS] --> P6[6 Dashboard]
    P6 --> P7[7 KI-Import] --> P8[8 Quell-PDFs] --> P9[9 Datensicherung+] --> P10[10 Fertigstellung]
```

**Begründung der Reihenfolge:** Decks und Karten kommen zusammen (Karten gehören immer zu einem Deck). Export/Import kommt **früh** (Phase 4), weil alle Daten nur lokal existieren und ab dem ersten echten Gebrauch gesichert werden müssen. Das Lernsystem folgt, sobald Karten vollständig sind; Statistiken brauchen Lerndaten. Der KI-Import (Phase 7) ist ohne Quell-PDF voll nutzbar; die Zitatprüfung mit hinterlegtem PDF (Phase 8) baut darauf auf.

---

## Phase 0 – Projektdokumentation

- **Status:** Abgeschlossen – vom Nutzer freigegeben am 2026-12-09
- **Ziel:** Verbindliche Grundlage für die Entwicklung.
- **Ergebnis:** CLAUDE.md, DESIGN.md, ARCHITECTURE.md, DATABASE.md, AI.md, TESTING.md, ROADMAP.md, README.md.
- **Abnahmekriterien:** Nutzer hat alle Dokumente geprüft; offene Entscheidungen ([ARCHITECTURE.md](ARCHITECTURE.md) §12) sind beantwortet.

---

## Phase 1 – Projektgrundgerüst und technische Einrichtung

- **Status:** Abgeschlossen – vom Nutzer abgenommen am 2026-12-09. Alle Aufgaben erledigt; PR #1 in `main` zusammengeführt, CI grün (162 Unit-Tests, 25/25 E2E inkl. Desktop Firefox), Deployment auf https://groehstj.github.io/Lernapp/ live.
- **Ziel:** Ein lauffähiges, leeres Frontend-Projekt mit allen Werkzeugen, vollständigem Datenbankschema und automatischem Deployment.
- **Enthaltene Funktionen:** technische Basis für alle Anforderungen; NF-SEC-02 (keine externen Ressourcen), F-FUT-01 (UUIDs, Zeitstempel, Löschprotokoll im Schema), F-FUT-02 (`cardType`).
- **Betroffene Module:** Projektwurzel, `src/app`, `src/data` (db.ts, Schemas), `src/shared/lib` (Fehler, Logger, IDs, Zeit), `.github/workflows`.
- **Abhängigkeiten:** Phase 0 abgenommen; GitHub-Repository und Name festgelegt (O-1).
- **Aufgaben:**
  1. **Nach ausdrücklicher Bestätigung:** Spring-Boot-Gerüst entfernen (`build.gradle`, `settings.gradle`, `gradlew*`, `gradle/`, `src/main`, `src/test`, `HELP.md`, `Lernapp.iml`); `.gitignore` für Node anpassen.
  2. Vite + React + TypeScript (`strict`) einrichten; Versionen pinnen.
  3. ESLint (inkl. `jsx-a11y`), Prettier, `npm run check`.
  4. Vitest + Testing Library + fake-indexeddb; Playwright mit den Projekten aus [TESTING.md](TESTING.md) §4.10.
  5. Dexie-Datenbank mit vollständigem Schema Version 1 ([DATABASE.md](DATABASE.md) §6) und Zod-Schemas aller Entitäten.
  6. Basisdienste: ID-Erzeugung, Zeitfunktionen (Lerntag), Fehlerklassen, Logger mit `logs`-Tabelle.
  7. Hash-Router mit Platzhalterseiten, Error Boundary.
  8. Content Security Policy als Meta-Tag.
  9. GitHub Actions: Prüfen, Testen, Bauen, Deployment auf GitHub Pages (Basis-Pfad).
  10. README-Abschnitte „Entwicklungsumgebung“ und „Start“ von *geplant* auf aktuell setzen.
- **Abnahmekriterien:**
  - `npm run check` und `npm run test:e2e` laufen lokal und in der CI grün.
  - Die App ist unter der GitHub-Pages-URL erreichbar und zeigt eine Startseite.
  - Ein Test legt in jeder Tabelle einen Datensatz an und liest ihn wieder.
  - Netzwerkanalyse im Browser zeigt keine Anfragen an fremde Hosts.

---

## Phase 2 – Designsystem, Navigation und PWA-Grundlage

- **Status:** Abgeschlossen – vom Nutzer abgenommen am 2026-12-15 (Redmi und Windows). PR #3 in `main` zusammengeführt, CI grün (210 Unit-Tests, 76 E2E-Tests in allen 5 Playwright-Projekten), Deployment auf https://groehstj.github.io/Lernapp/ live. Der Update-Hinweis (Checkliste Punkt 7) lässt sich erst mit dem nächsten Deployment beobachten.
- **Ziel:** Einheitliches Aussehen, Navigation auf allen Bildschirmgrößen, installierbare und offline startende App.
- **Enthaltene Funktionen:** F-SET-01, NF-OFF-01, NF-OFF-03, NF-PLAT-01, NF-PLAT-02, NF-PLAT-03, NF-A11Y-01 bis 05 (Grundlage), NF-LANG-01, NF-LANG-02; Designsystem aus [DESIGN.md](DESIGN.md) §11.4.
- **Betroffene Module:** `src/styles`, `src/shared/ui`, `src/shared/i18n`, `src/app` (Layout), `src/features/settings` (Grundgerüst), PWA-Konfiguration.
- **Abhängigkeiten:** Phase 1.
- **Aufgaben:**
  1. Design-Tokens (Farben hell/dunkel, Abstände, Typografie, Radien) als CSS-Variablen; Tailwind-Anbindung.
  2. Basiskomponenten: Button, Eingabefelder, Dialog, Bottom-Sheet, Toast, Liste, Tabs, Schalter, Fortschrittsbalken, Leerzustand.
  3. Layout: Bottom-Navigation (< 768 px), Seitenleiste (≥ 768 px), Kopfzeile mit Titel und Suche.
  4. Hell-/Dunkel-/System-Modus mit Speicherung in `settings`.
  5. Zentrale deutsche Texte und Formatierungsfunktionen (Datum, Zahl, Intervall).
  6. PWA: Manifest, Icons, Service Worker (Precache), Update-Hinweis.
  7. Onboarding beim ersten Start inkl. iOS-Installationshinweis; `navigator.storage.persist()`.
  8. Einstellungsseite mit Gruppen (Inhalte folgen in späteren Phasen).
- **Abnahmekriterien:**
  - App auf dem Redmi (Chrome) und unter Windows installiert und startet offline; iOS über WebKit-Tests.
  - Update-Hinweis erscheint nach neuem Deployment.
  - axe ohne schwerwiegende Verstöße auf allen vorhandenen Seiten, hell und dunkel.
  - Navigation per Tastatur vollständig möglich.

- **Gerätecheckliste (Abnahme):**
  1. Redmi (Chrome): App über Menü ⋮ → „App installieren“ installieren, starten; Willkommensdialog erscheint einmal.
  2. Windows (Chrome/Edge): App über das Installieren-Symbol in der Adressleiste installieren und starten.
  3. Offline: Flugmodus bzw. WLAN aus, installierte App schließen und neu öffnen → App startet, alle Bereiche erreichbar.
  4. Einstellungen → Darstellung: Hell, Dunkel und „Wie System“ ausprobieren; nach Neustart bleibt die Wahl erhalten.
  5. Smartphone hochkant: Navigation unten; Windows-Fenster breit: Seitenleiste links; Fenster schmal ziehen → Navigation wechselt nach unten, nichts scrollt seitlich.
  6. Windows: nur mit Tastatur (Tab, Enter, Strg+K) durch die App navigieren; Fokus ist immer sichtbar.
  7. Nach dem nächsten Deployment: geöffnete App zeigt „Eine neue Version der App ist verfügbar“; „Jetzt aktualisieren“ lädt die neue Version.
  8. Einstellungen → Datensicherung: Status „Dauerhafter Speicher“ ablesen (installiert meist „Aktiv“).
- **Automatisiert geprüft:** axe (hell/dunkel, alle Seiten, alle 5 Playwright-Projekte), Tastaturbedienung, Touch-Ziele ≥ 44 px, keine horizontale Scrollleiste, Offline-Start (Chromium), Manifest, iOS-Hinweis (WebKit-iPhone-Profil).

---

## Phase 3 – Decks, Karteikarten, Tags und Suche

- **Status:** Abgeschlossen – vom Nutzer abgenommen am 2026-12-15. PR #5 in `main` zusammengeführt, CI grün (100 E2E-Tests in allen 5 Playwright-Projekten), Deployment auf https://groehstj.github.io/Lernapp/ live.
- **Ziel:** Decks und Textkarten vollständig verwalten und finden.
- **Enthaltene Funktionen:** F-DECK-01 bis 06, F-CARD-01 bis 07, F-CARD-09 bis 12 (F-CARD-04 zunächst ohne Notiz/Bilder), F-TAG-01 bis 03, F-SRCH-01 bis 03, NF-SEC-04.
- **Betroffene Module:** `features/decks`, `features/cards`, `features/tags`, `features/search`, `domain/search`, `data/repositories`, `shared/markdown`.
- **Abhängigkeiten:** Phase 2.
- **Aufgaben:**
  1. Repositories für Deck, Flashcard, Tag, CardScheduling (Anlage im Neu-Zustand) mit allen Konsistenzregeln und Löschprotokoll.
  2. Deckbaum mit Zählern, Anlegen/Umbenennen/Verschieben/Löschen.
  3. Markdown-Renderer mit Formeln und Sicherheitsregeln (ADR-06).
  4. Karteneditor mit Werkzeugleiste und Vorschau; „Speichern und nächste“.
  5. Kartenliste mit Sortierung, Mehrfachauswahl, Verschieben, Duplizieren, Löschen.
  6. Tag-Eingabe mit Autovervollständigung; Tag-Verwaltung.
  7. Suche mit Normalisierung und Filtern.
- **Fortschritt (2026-12-15):** Aufgaben 1–7 erledigt. Repository-, Domänen-, Komponenten- und E2E-Tests grün.
- **Abnahmekriterien:**
  - Alle Konsistenztests aus [TESTING.md](TESTING.md) §4.2 für die beteiligten Entitäten grün.
  - Injection-Tests aus §4.5 grün.
  - Suche über 10 000 generierte Karten ≤ 300 ms.
- **Gerätecheckliste (Abnahme):**
  1. Decks: Deck „Biologie“ anlegen, darin Unterdeck „Zellen“; umbenennen, in ein anderes Deck verschieben, Zähler (fällig · neu · gesamt) prüfen.
  2. Karte anlegen mit **fett**, Liste und Formel `$a^2+b^2=c^2$`; Vorschau prüfen (Smartphone: Umschalter „Bearbeiten/Vorschau“, Windows: nebeneinander).
  3. „Speichern und nächste“: Felder werden geleert, Deck und Tags bleiben, Cursor steht in der Vorderseite.
  4. Tags: beim Tippen erscheinen Vorschläge; unter Decks → „Tags verwalten“ umbenennen, zusammenführen, löschen.
  5. Kartenliste: sortieren, mehrere Karten auswählen, verschieben, duplizieren, löschen (mit Rückfrage).
  6. Deck löschen: Dialog nennt Anzahl Unterdecks und Karten; nach Bestätigung ist alles weg.
  7. Suche: „uber“ findet „über“; Filter Deck (inkl. Unterdecks), Tag, Lernstatus, Herkunft; Treffer öffnen die Karte, „Zurück“ behält Suchbegriff und Filter.
  8. Sicherheit: Karte mit `<script>`, `![x](https://…)` und `[x](javascript:…)` anlegen → Text bzw. Platzhalter, nichts wird geladen oder ausgeführt.
  9. Windows: Kartenbearbeitung komplett mit Tastatur (Tab, Pfeiltasten in den Tag-Vorschlägen, Enter, Escape).
- **Automatisiert geprüft:** Konsistenz- und Rollback-Tests der Repositories, Injection-Tests des Markdown-Renderers, Suche über 10 000 Karten (≤ 300 ms, Index-Aufbau ≤ 1 s), E2E-Ablauf Deck → Karte → Suche → Verschieben → Löschen, axe hell/dunkel auf Decks, Deck, Editor, Suche und Tags.

---

## Phase 4 – Notizen, Bilder sowie Export und Import

- **Status:** Abgeschlossen – vom Nutzer abgenommen am 2026-12-15. PR #7 (Phase 4) und PR #8 (Fix Teilen-Dialog in der installierten App) in `main` zusammengeführt, CI grün in allen 5 Playwright-Projekten, Deployment auf https://groehstj.github.io/Lernapp/ live.
- **Ziel:** Karten vollständig (Notizen, Bilder) und Daten von Anfang an sicherbar und zwischen Geräten übertragbar.
- **Enthaltene Funktionen:** F-NOTE-01 bis 07 (F-NOTE-03 – Bearbeiten beim Lernen – wird in Phase 5 in die Lernsitzung eingebunden), F-CARD-04 (vollständig), F-CARD-08, NF-PERF-04, F-BAK-01 bis 05, F-BAK-08, F-BAK-09, F-SET-04, F-SET-06, F-DASH-09 (Hinweis vorläufig auf der Startseite).
- **Betroffene Module:** `features/notes`, `features/cards` (Bilder), `features/backup`, `domain/merge`, `data/repositories`, `features/settings`.
- **Abhängigkeiten:** Phase 3.
- **Aufgaben:**
  1. Notiz-Repository und Notizbereich im Editor und auf der Kartenrückseite.
  2. Bilder einfügen (Datei, Zwischenablage, Drag & Drop), komprimieren, `media:`-Referenzen, Aufräumen verwaister Bilder.
  3. Duplizieren inkl. Notiz und Bildkopien.
  4. Backup-Export (ZIP, Manifest), Teilen-Dialog/Download.
  5. Import mit Validierung, Zusammenfassung, Modi *Ersetzen* und *Zusammenführen*.
  6. Backup-Erinnerung, Speicheranzeige, „Alle Daten löschen“.
- **Fortschritt (2026-12-15):** Aufgaben 1–6 erledigt. Repository-, Domänen- (Zusammenführung), Komponenten- und E2E-Tests grün. Die Notiz erscheint im Editor und in dessen Vorschau abgesetzt als „Meine Notiz“; auf der Kartenrückseite in der Lernsitzung folgt sie mit Phase 5.
- **Abnahmekriterien:**
  - Rundreise-Test und alle Zusammenführungs- und Fehlerfall-Tests aus [TESTING.md](TESTING.md) §4.4 grün.
  - Manuell: Backup auf Windows erstellt, auf dem Redmi importiert – Daten vollständig, Bilder sichtbar.
- **Gerätecheckliste (Abnahme):**
  1. Notiz: Karte mit „Meine Notiz“ (z. B. **fett** und Formel) speichern; Vorschau zeigt die Notiz farbig abgesetzt; erneut öffnen → Notiz ist da. Notiz leeren und speichern → verschwunden.
  2. Bilder: über die Bild-Schaltfläche ein Foto einfügen (Redmi: Kamera/Galerie); Windows zusätzlich per Strg+V aus der Zwischenablage und per Drag & Drop in die Vorder- oder Rückseite. Vorschau zeigt das Bild; ein großes Foto wird ohne Fehlermeldung verkleinert.
  3. Bild-Markdown aus dem Text löschen und speichern → das Bild wird mit entfernt (Speicheranzeige unter Einstellungen sinkt nicht zwingend sofort, der Browser räumt verzögert auf).
  4. Duplizieren: Karte mit Notiz und Bild duplizieren → Kopie hat Notiz und Bild; Bild in der Kopie entfernen → Original behält es.
  5. Suche findet Wörter aus der Notiz.
  6. Startseite: mit mindestens einer Karte und ohne Backup erscheint „Zeit für ein Backup“.
  7. Einstellungen → Datensicherung: „Backup erstellen“ (Redmi: Teilen-Dialog, z. B. „In Dateien sichern“/Drive; Windows: Download). Danach stehen Datum unter „Letztes Backup“ und die Speicherbelegung da; der Hinweis auf der Startseite ist weg.
  8. Erinnerungsintervall ändern (z. B. „Jeden Tag“) – bleibt nach Neuladen erhalten.
  9. Gerätewechsel: Backup von Windows auf dem Redmi über „Backup wiederherstellen“ einlesen → Zusammenfassung (Exportdatum, Quellgerät „ein anderes Gerät“, Anzahlen) → *Zusammenführen* → Decks, Karten, Notizen und Bilder vollständig.
  10. *Ersetzen*: Schaltfläche „Vorher aktuellen Stand sichern“ erscheint; nach dem Wiederherstellen entspricht der Stand genau dem Backup.
  11. Beliebige andere Datei (z. B. ein Foto) als Backup wählen → verständliche Fehlermeldung, nichts ändert sich.
  12. „Alle Daten löschen“: Schaltfläche bleibt gesperrt, bis „LÖSCHEN“ eingegeben ist; danach sind alle Decks weg, der Willkommensdialog erscheint nicht erneut.

---

## Phase 5 – Lernsystem und FSRS

- **Status:** In Abnahme – alle Aufgaben umgesetzt und in `main` zusammengeführt (PR #10–#13), live auf GitHub Pages; wartet auf die Abnahme durch den Nutzer.
- **Ziel:** Mit Active Recall und FSRS lernen.
- **Enthaltene Funktionen:** F-STUDY-01 bis 12, F-FSRS-01 bis 04, F-GOAL-01 bis 03, F-HIST-01, F-HIST-02, F-CARD-13, F-TAG-04, F-NOTE-03, F-SET-02.
- **Betroffene Module:** `domain/scheduling`, `domain/queue`, `features/study`, `data/repositories` (Review, StudySession), `features/settings`.
- **Abhängigkeiten:** Phase 4.
- **Aufgaben:**
  1. Kapselung von ts-fsrs in `domain/scheduling`; Referenzwerte als Test-Fixtures.
  2. Warteschlange mit Tageslimits, Tagesgrenze, Unterdecks, Tag-Filter.
  3. Lernsitzung: Aufdecken, Bewerten mit Intervallanzeige, Fortschritt, Notiz bearbeiten, Karte bearbeiten, Rückgängig, Tastaturbedienung.
  4. Review und Lernzustand in einer Transaktion speichern.
  5. Sitzungsende-Bildschirm; Lernhistorie einer Karte; Lernfortschritt zurücksetzen.
  6. Lern-Einstellungen.
- **Fortschritt (2026-12-16):** Aufgaben 1–6 erledigt. FSRS-Referenzwerte, Warteschlange (inkl. 10 000 Karten < 100 ms), Repository (Transaktion, Rückgängig, Zurücksetzen), Einstellungen und E2E-Tests (Lernsitzung, Tastatur, Rückkehr aus dem Editor, Historie, axe) grün. Der Update-Hinweis wartet jetzt während der Lernsitzung (ARCHITECTURE.md §7.2, offen seit Phase 2).
- **Abnahmekriterien:**
  - Tests aus [TESTING.md](TESTING.md) §4.1 und §4.3 grün.
  - Nächste Karte nach Bewertung ≤ 100 ms bei 10 000 Karten.
  - Nutzer hat mindestens 3 Tage mit der App gelernt, ohne Fehler im Lernablauf.
- **Gerätecheckliste (Abnahme):**
  1. Deck öffnen → **Lernen**: Vorderseite erscheint, oben die Zähler Neu/Lernend/Fällig. **Antwort zeigen** deckt Rückseite und Notiz auf.
  2. Die vier Knöpfe zeigen Intervalle (z. B. „1 Min.“ … „Tage“). **Nochmal** → die Karte kommt nach etwa einer Minute in derselben Sitzung wieder.
  3. Auf der Rückseite **Notiz hinzufügen**, speichern → Notiz steht farbig abgesetzt da; Lernstand ändert sich dadurch nicht.
  4. **Rückgängig** nach einer Bewertung → dieselbe Karte erscheint wieder, Zähler stimmen.
  5. **Karte bearbeiten** → Text ändern, speichern → zurück in der Sitzung bei derselben Karte mit neuem Text.
  6. Seite während der Sitzung neu laden → Sitzung läuft an derselben Stelle weiter. Nach vollständigem Schließen der App beginnt eine neue Sitzung; bereits Bewertetes ist gespeichert und zählt für die Tageslimits.
  7. Sitzung zu Ende lernen oder **Sitzung beenden** → Übersicht mit Anzahl, Bewertungen, Lernzeit, Tagesziel; **Weiterlernen** (falls noch Karten offen) und **Zum Start**. Bei der letzten Karte absichtlich falsch bewerten → in der Übersicht **Letzte Bewertung rückgängig** → dieselbe Karte erscheint wieder.
  8. Startseite → **Jetzt lernen** (alle Decks); **Nach Tags lernen** mit einem Tag → nur passende Karten.
  9. Windows: Lernen nur mit Tastatur (Leertaste, 1–4, N, Strg+Z).
  10. Karte im Editor öffnen → **Lernhistorie** listet die Bewertungen; **Lernfortschritt zurücksetzen** → Karte zählt wieder als neu, Historie bleibt.
  11. Einstellungen → **Lernen**: Limit neue Karten auf 1 setzen → nächste Sitzung bietet höchstens 1 neue Karte (abzüglich heute schon gelernter). Behaltensquote verschieben → bleibt nach Neuladen erhalten. Tagesziel auf 5 setzen → die Übersicht am Sitzungsende zeigt „… von 5 Karten“; Feld leeren → wieder der Standard.
  12. Mehrere Tage lernen (Abnahmekriterium): fällige Karten erscheinen am richtigen Tag, nach 04:00 Uhr beginnt ein neuer Lerntag.

---

## Phase 6 – Dashboard und Statistiken

- **Status:** In Abnahme – in `main` zusammengeführt (PR #14, 2026-12-27), live auf GitHub Pages; wartet auf die Abnahme durch den Nutzer.
- **Ziel:** Überblick über den Lernstand und die Entwicklung.
- **Enthaltene Funktionen:** F-DASH-01 bis 09.
- **Betroffene Module:** `domain/stats`, `features/dashboard`.
- **Abhängigkeiten:** Phase 5 (Lerndaten).
- **Aufgaben:**
  1. Statistikfunktionen als reine Domänenfunktionen (Streak, Quoten, Bestand, Prognose, schwierige Karten, Aktivität).
  2. Dashboard mit Tagesziel und „Jetzt lernen“.
  3. Statistikseite mit Diagrammen und Deck-Filter; Heatmap als eigene SVG-Komponente.
  4. Liste schwieriger Karten mit Bearbeiten und gezieltem Lernen.
- **Abnahmekriterien:**
  - Statistik-Tests mit Fixtures (inkl. Tagesgrenze, Sommerzeit) grün.
  - Dashboard bei 100 000 Reviews ≤ 1 s bedienbar.
  - Diagramme haben Textalternativen (Tabelle oder Beschreibung).
- **Fortschritt (2026-12-27):** Aufgaben 1–4 erledigt. Statistik-Tests (Tagesgrenze, Sommerzeit März/Oktober, Lücken, Deck-Filter) grün; Laufzeittest der Domäne mit 100 000 Reviews ca. 16 ms; im Produktionsbuild gemessen: Dashboard mit 100 000 Reviews ca. 0,1 s (vorher 1,0 s, siehe ARCHITECTURE.md ADR-14). Grenzfall: Statistikseite mit Deck-Filter, wenn alle 100 000 Reviews in einem Deck liegen, ca. 1,8 s (dann müssen alle Zeitstempel des Decks gelesen werden). Jedes Diagramm hat Beschreibung und Tabelle; axe ohne schwere Verstöße.
- **Gerätecheckliste (Abnahme):**
  1. Startseite: **Heute** zeigt Fällig/Neu/Gelernt und das Tagesziel; **Jetzt lernen** startet eine Sitzung über alle Decks. Nach dem Lernen stimmen „Gelernt“ und der Balken.
  2. **Lernserie**: nach dem ersten Lerntag „1 Tag in Folge“; am nächsten Tag vor dem Lernen steht sie noch da, nach einem ausgelassenen Tag fällt sie auf 0.
  3. **Lernaktivität**: Kalender mit den letzten 12 Monaten, die neueste Woche rechts; auf dem Handy wischbar. **Als Tabelle anzeigen** listet Bewertungen und Lerntage je Monat.
  4. **Richtige Antworten**: Prozent und „x von y“ für heute und 7 Tage (Statistikseite zusätzlich 30 Tage).
  5. **Alle Statistiken** → Kartenbestand und Prognose als Balkendiagramm, jeweils mit Tabelle; hell und dunkel gut lesbar.
  6. Deck-Auswahl oben → alle Werte gelten nur noch für dieses Deck mit Unterdecks.
  7. **Schwierige Karten**: Karte mit mehreren „Nochmal“ erscheint (ab 3 Fehlversuchen); **Bearbeiten** öffnet den Editor, **Diese Karten lernen** übt sie sofort.
  8. App über Nacht offen lassen → nach 04:00 Uhr zeigt die Startseite den neuen Tag.
  9. Backup-Hinweis erscheint weiterhin oben, wenn ein Backup fällig ist.

---

## Phase 7 – KI-Karten: Prompt-Vorlage und Import

- **Status:** In Abnahme – in `main` zusammengeführt (PR #15, 2026-12-27), live auf GitHub Pages; offen sind die Abnahme durch den Nutzer und Aufgabe 7 (Evaluationssatz).
- **Ziel:** Karten in claude.ai (Abo) erstellen lassen und geprüft in die App übernehmen.
- **Enthaltene Funktionen:** F-AI-01 bis F-AI-10, F-AI-13, F-SET-03.
- **Betroffene Module:** `features/ai-import` (Prompt-Vorlage, Einlesen, Validierung, Qualitätsprüfung, Assistent, Vorschau), `data/repositories` (AIGeneration, AICardCandidate, SourceReference), `features/settings`.
- **Abhängigkeiten:** Phase 3 (Decks, Markdown-Sicherheit), Phase 4 (Bereinigung, Validierungsmuster aus dem Backup-Import).
- **Aufgaben:**
  1. Prompt-Vorlage `generate-cards` v1.0.0 mit Parametern; Anzeige und Kopieren.
  2. Importformat als Zod-Schema; tolerantes Einlesen (Codeblock, Begleittext, mehrere Blöcke).
  3. Validierung je Karte, Bereinigung, lokale Qualitätsprüfungen (ohne Zitatprüfung).
  4. Assistent mit Anleitung für PC und Smartphone; Zustand übersteht App-Wechsel und Neuladen.
  5. Vorschau mit Bearbeiten, Auswahl, Zieldeck, Tags; atomare Übernahme.
  6. Offene Importe fortsetzen/verwerfen; „Nächsten Abschnitt erstellen“.
  7. Evaluationssatz: Nutzer spielt 3–5 Beispiel-PDFs in claude.ai durch; Antworten werden Test-Fixtures.
- **Abnahmekriterien:**
  - Alle Tests aus [TESTING.md](TESTING.md) §4.7 grün (ohne die Zitatfälle).
  - Manuell mit echtem Skript in claude.ai: Antwort lässt sich ohne Nacharbeit einlesen; ≥ 80 % der Karten unauffällig.
  - Die App baut während des gesamten Ablaufs keine Netzwerkverbindung auf.
- **Fortschritt (2026-12-27):** Aufgaben 1–6 erledigt: Prompt-Vorlage v1.0.0 (Snapshot-Tests), tolerantes Einlesen, Validierung, Bereinigung, Qualitätsprüfung und Dubletten, Assistent mit Anleitung für PC und Smartphone, Vorschau mit Bearbeiten/Auswahl/Zieldeck/Tags, atomare Übernahme, offene Importe fortsetzen/verwerfen, „Nächsten Abschnitt erstellen“, Quelle beim Lernen (F-AI-09), Einstellungen (F-SET-03). Tests mit synthetischen Fixtures für alle Fälle aus TESTING.md §4.7 (ohne Zitatfälle) und E2E inkl. Prüfung, dass keine fremde Netzwerkanfrage entsteht. Festlegungen: AI.md §12. **Offen:** Aufgabe 7 – der Nutzer spielt 3–5 Beispiel-PDFs in claude.ai durch; die Antworten werden Fixtures unter `tests/fixtures/ai-import/evaluation/`.
- **Gerätecheckliste (Abnahme):**
  1. **KI-Karten** → Titel und Seiten eingeben → **Prompt erstellen** → **Prompt kopieren** → Meldung „Prompt kopiert“. **claude.ai öffnen** öffnet einen neuen Tab bzw. die Claude-App.
  2. In claude.ai: PDF anhängen, Prompt einfügen → Claude antwortet mit einem JSON-Block.
  3. Antwort kopieren und in der Lernapp einfügen (am PC alternativ als Datei) → **Antwort einlesen** → Vorschau erscheint; die meisten Karten sind ausgewählt (Ziel: ≥ 80 % unauffällig).
  4. Handy: zwischen Claude-App und Lernapp wechseln, auch nachdem das Handy die Lernapp im Hintergrund geschlossen hat → der Import ist unter **Offene Importe** noch da.
  5. Einen Vorschlag **bearbeiten** → Änderung steht in der Vorschau, Markierungen werden neu berechnet.
  6. **Zieldeck** wählen, in dem schon eine ähnliche Karte liegt → der passende Vorschlag wird als Dublette markiert und abgewählt.
  7. **X Karten übernehmen** → bestätigen → Karten stehen im Deck; beim Lernen steht unter der Antwort „KI-erstellt“ mit Dokument, Seite und Zitat.
  8. **Nächsten Abschnitt erstellen** → Titel und Folgeseiten sind vorausgefüllt.
  9. Einen offenen Import **verwerfen** → er verschwindet, bereits übernommene Karten bleiben.
  10. Einstellungen → **KI-Karten**: Standard-Kartendichte ändern → neuer Prompt startet mit dieser Dichte.

---

## Phase 8 – Quell-PDFs und Zitatprüfung

- **Status:** In Abnahme – in `main` zusammengeführt (PR #16, 2026-12-27), live auf GitHub Pages; offen ist der Gerätecheck (u. a. 300-Seiten-PDF auf dem Redmi).
- **Ziel:** Optional das Quell-PDF hinterlegen, damit Belegzitate und Seitenangaben automatisch geprüft werden.
- **Enthaltene Funktionen:** F-AI-11, F-AI-12; Zitat- und Seitenprüfung ([AI.md](AI.md) §7).
- **Betroffene Module:** `features/documents`, pdf.js-Worker, `features/ai-import` (Prüfung), `data/repositories` (Document, DocumentPage).
- **Abhängigkeiten:** Phase 7.
- **Aufgaben:**
  1. PDF wählen mit Grenzen; Prüfsumme und Wiedererkennung.
  2. Analyse im Web Worker: Text je Seite, Scan-Erkennung, Seitenbezeichnungen, Kopf-/Fußzeilen, Silbentrennung.
  3. Zitatprüfung (Normalisierung, Trigramm-Abgleich) und Seitenprüfung in der Import-Vorschau.
  4. Dokumentliste, Karten je Dokument, PDF-Datei löschen.
- **Abnahmekriterien:**
  - Tests mit allen Fixture-PDFs aus [TESTING.md](TESTING.md) §4.6 und die Zitatfälle aus §4.7 grün.
  - Ein 300-seitiges PDF wird auf dem Redmi ohne Absturz analysiert; die Oberfläche bleibt bedienbar.
- **Fortschritt (2026-12-27):** Aufgaben 1–4 umgesetzt: PDF wählen (Datei, am PC auch Drag & Drop) mit Grenzen und Prüfsumme, Analyse mit pdf.js (Text je Seite, Scans, Seitenbezeichnungen, Kopf-/Fußzeilen, Silbentrennung), Zitat- und Seitenprüfung in der Vorschau, Dokumentliste mit Karten je Dokument und „PDF-Datei löschen“. Synthetische Fixture-PDFs (`tests/fixtures/pdf/`, erzeugt von `generate.mjs`) für alle Fälle aus TESTING.md §4.6; E2E in Chrome, Safari, Android und iPhone. Festlegungen: AI.md §13. Datenmodell: Migration V002 legt `documentFiles` für die PDF-Bytes an (ArrayBuffer wie Bilder, DATABASE.md §4.9a); Seitentexte und PDFs bleiben beim Wiederherstellen eines Backups für weiterhin vorhandene Dokumente erhalten. **Offen:** 300-Seiten-PDF auf dem Redmi (Gerätecheck).
- **Gerätecheckliste (Abnahme):**
  1. Einen Import bis zur Vorschau bringen → **4. Quell-PDF** → **PDF wählen** (am PC auch hineinziehen) → Fortschritt „Seite x von y“ → Titel und Seitenzahl erscheinen.
  2. Echte Zitate zeigen „Zitat im PDF gefunden“; erfundene oder falsch zugeordnete sind als „Zitat nicht im Dokument gefunden“ markiert und abgewählt; Seiten jenseits des PDFs als „Seite liegt außerhalb des Dokuments“.
  3. Ein PDF mit Scan-Seiten: Zitate dort zeigen „Scan – Zitat nicht prüfbar“, bleiben aber ausgewählt.
  4. Dasselbe PDF bei einem zweiten Import wählen → „schon hinterlegt und wird wiederverwendet“ (keine zweite Analyse); alternativ aus „Bereits hinterlegtes PDF“ wählen.
  5. Ein passwortgeschütztes PDF → verständliche Meldung.
  6. **Redmi:** ein ca. 300-seitiges Skript wählen → Analyse läuft durch, die App bleibt bedienbar, kein Absturz.
  7. Übernommene Karten zeigen beim Lernen „Zitat im PDF gefunden“ und ggf. die gedruckte Seite.
  8. **KI-Karten → Hinterlegte Quell-PDFs → Öffnen:** Angaben und Karten aus diesem PDF → **PDF-Datei löschen** → Karten und Zitatprüfung bleiben erhalten.
  9. Offline (Flugmodus) ein PDF wählen → Analyse funktioniert.

---

## Phase 9 – Erweiterte Datensicherung

- **Status:** In Abnahme – in `main` zusammengeführt (PR #17, 2026-12-27), live auf GitHub Pages; offen ist der Gerätecheck (Austausch eines Decks zwischen Redmi und Windows).
- **Ziel:** Gezielter Austausch einzelner Decks und komfortablere Sicherung.
- **Enthaltene Funktionen:** F-BAK-06, F-BAK-07; optional F-BAK-10 (nur nach Freigabe).
- **Betroffene Module:** `features/backup`, `domain/merge`.
- **Abhängigkeiten:** Phase 4; Phase 8 (Quellenangaben und Quell-PDFs im Export).
- **Aufgaben:**
  1. Deck-Export mit/ohne Lernfortschritt.
  2. Deck-Import als neues Deck oder Zusammenführen.
  3. Backup optional mit PDFs.
- **Abnahmekriterien:** Tests zu Deck-Export/-Import aus [TESTING.md](TESTING.md) §4.4 grün; manueller Austausch eines Decks zwischen zwei Geräten erfolgreich.
- **Fortschritt (2026-12-27):** Aufgaben 1–3 umgesetzt: Deck-Export über das Aktionsmenü (mit/ohne Lernfortschritt), Deck-Import über „Backup wiederherstellen“ als neues Deck oder Zusammenführen, Backup optional mit Quell-PDFs (Neuanalyse im Hintergrund). Keine Schemaänderung, Formatversion bleibt 1 (DATABASE.md §8.1/§8.4). F-BAK-10 (CSV/Anki) nicht umgesetzt (nur nach Freigabe).
- **Gerätecheckliste (Abnahme):**
  1. Windows: Decks → **⋯** an einem Deck mit Unterdeck und Bildern → **Exportieren** → mit Lernfortschritt → Datei wird heruntergeladen.
  2. Redmi: Datei übertragen → Einstellungen → **Backup wiederherstellen** → „Deck importieren?“ zeigt Deckname und Anzahlen → **Als neues Deck** → Deck mit Unterdeck, Karten, Bildern und Lernstand vorhanden.
  3. Dieselbe Datei erneut mit **Zusammenführen** → keine doppelten Karten.
  4. Redmi: ein Deck **ohne** Lernfortschritt exportieren (Teilen-Dialog) → auf Windows importieren → Karten sind neu.
  5. Einstellungen: **Quell-PDFs einschließen** zeigt die Größe → Backup erstellen → auf dem anderen Gerät wiederherstellen → das PDF ist unter KI-Karten → Hinterlegte Quell-PDFs „gespeichert“, und die Zitatprüfung funktioniert nach kurzer Zeit.

---

## Phase 10 – Tests, Optimierung und Fertigstellung

- **Status:** In Abnahme – alle Aufgaben umgesetzt (2027-01-02, Branch `feature/10-release`); offen sind Gerätecheck, Screenreader-Stichprobe und die Alltagswoche. Danach folgen Tag `v1.0.0` und GitHub-Release.
- **Ziel:** Version 1.0 – stabil, schnell, barrierefrei, dokumentiert.
- **Enthaltene Funktionen:** NF-PERF-01 bis 04 (Messung und Optimierung), NF-A11Y-01 bis 05 (Gesamtprüfung), F-SET-05.
- **Betroffene Module:** alle.
- **Abhängigkeiten:** Phasen 1–9.
- **Aufgaben:**
  1. Vollständige E2E-Kernabläufe ([TESTING.md](TESTING.md) §4.12) auf allen Playwright-Projekten.
  2. Leistungsmessung mit großen Datenmengen und Optimierung (Bundle-Größe, Code-Splitting für PDF/KI/Diagramme).
  3. Barrierefreiheits-Gesamtprüfung inkl. Screenreader.
  4. „Über die App“-Seite, Versionsanzeige.
  5. Dokumentation abschließend aktualisieren; README ohne *geplant*-Markierungen.
  6. Release 1.0.0 mit Änderungsprotokoll.
- **Abnahmekriterien:** Alle *Muss*-Anforderungen erfüllt und getestet; Nutzer hat die App eine Woche im Alltag auf PC und Smartphone verwendet und abgenommen.
- **Fortschritt (2027-01-02):** Aufgaben 1, 2, 4, 5 und 6 (bis auf Tag und Release) umgesetzt, Aufgabe 3 automatisiert; Details in ARCHITECTURE.md ADR-17 und TESTING.md §4.11/§4.12.
- **Gerätecheckliste (Abnahme):**
  1. Redmi: installierte App schließen und neu öffnen → Startseite nach höchstens 2 Sekunden bedienbar (NF-PERF-02).
  2. Redmi: Flugmodus an, App neu öffnen, alle Bereiche einmal antippen → alles funktioniert offline.
  3. Einstellungen → **Über die App**: Version 1.0.0; **Nach Updates suchen** meldet den neuesten Stand; **Anleitung öffnen** zeigt die README.
  4. Redmi: Systemschrift auf die größte Stufe → Lernen und Dialoge bleiben bedienbar.
  5. Redmi mit TalkBack (Einstellungen → Bedienungshilfen): Karte lernen → Vorderseite, „Antwort zeigen“, Rückseite und Bewertungen mit Intervall werden vorgelesen.
  6. Windows mit NVDA oder Sprachausgabe (Strg + Win + Enter): Deck anlegen und löschen → Dialogtitel und Meldung werden vorgelesen, danach steht der Fokus wieder am Ausgangspunkt.

---

## Nach Version 1 (nicht eingeplant)

Ideen, die **nur nach ausdrücklicher Freigabe** zu eigenen Phasen werden: automatische Synchronisierung ([ARCHITECTURE.md](ARCHITECTURE.md) §11), weitere Lernmodi (F-FUT-02), FSRS-Parameteroptimierung (F-FSRS-05), Anki/CSV-Import (F-BAK-10), Prüf-Prompt (F-AI-14), direkte Claude-API-Anbindung (F-AI-15), Papierkorb für gelöschte Karten und Decks (in Version 1 bewusst nur Löschen mit Bestätigung, Entscheidung 2026-12-09).

---

## Änderungshistorie

| Datum | Änderung |
|---|---|
| 2026-12-09 | Erste Fassung. |
| 2026-12-09 | Phasen 7 und 8 neu: KI-Import über das Claude-Abo statt API-Anbindung (ADR-16). |
| 2026-12-09 | Phase 0 abgeschlossen: Dokumentation vom Nutzer freigegeben. |
| 2026-12-09 | Phase 1: Migrationen im Flyway-Stil statt `v<n>.ts` (Entscheidung des Nutzers, DATABASE.md §7). ESLint 9 statt 10, weil `eslint-plugin-jsx-a11y` ESLint 10 noch nicht unterstützt. |
| 2026-12-09 | Phase 1 abgeschlossen: Grundgerüst live, vom Nutzer abgenommen. Zod läuft `jitless`, damit die CSP ohne `unsafe-eval` auskommt. |
| 2026-12-15 | Phase 2 begonnen. Kleine Abweichungen: Hinweis „offline verfügbar“ entfällt (nicht gefordert, verdeckte als oberste Ebene den Willkommensdialog); die Kopfzeilen-Suche führt bis Phase 3 auf eine Platzhalterseite `#/suche`. Das Zurückhalten des Update-Hinweises während einer Lernsitzung (ARCHITECTURE.md §7.2) wird mit der Lernsitzung in Phase 5 eingebaut; bis dahin lädt die App ohnehin nie selbst neu. In Firefox (Playwright) entfällt der axe-Scan des geöffneten Willkommensdialogs, weil die Seite dabei in der CI abstürzt; Chromium und WebKit prüfen ihn. |
| 2026-12-15 | Phase 2 abgeschlossen: vom Nutzer auf Redmi und Windows abgenommen. |
| 2026-12-15 | Phase 3 begonnen. Festlegungen/Abweichungen: Notizen fließen erst mit Phase 4 in die Suche ein (Domäne unterstützt sie bereits); Bilder in Markdown erscheinen bis Phase 4 als Platzhalter; die Deckansicht listet die Karten des Decks selbst, Unterdecks separat; Tag-Filter verlangt alle gewählten Tags (UND); duplizierte Karten zählen beim Herkunftsfilter als „manuell“; Deck-Aktionen als Bottom-Sheet statt Dropdown (keine neue Abhängigkeit). Technisch: npm-`overrides` erzwingt eine einzige KaTeX-Version (verschachtelte ältere Version hatte eine Sicherheitsmeldung); Schriftdateien werden nicht als `data:`-URI eingebettet, damit KaTeX-Schriften die CSP (`font-src 'self'`) erfüllen. |
| 2026-12-15 | Phase 3 abgeschlossen: vom Nutzer abgenommen. |
| 2026-12-15 | Phase 4 begonnen. Festlegungen/Abweichungen: Abhängigkeit fflate (ADR-11) installiert; Bildmetadaten liegen im Backup in `data/media.json` (DATABASE.md §8.1 ergänzt); PDFs sind noch nicht Teil des Backups (`includesDocuments: false`); Deck-Export/-Import bleibt Phase 9 (F-BAK-06/07), ein Deck-Backup wird mit Hinweis abgelehnt. Die Backup-Erinnerung erscheint erst, wenn mindestens eine Karte existiert. Teilen-Dialog nur auf Touch-Geräten, sonst Download (Windows-Teilen-Dialog wäre unpraktisch). Bilder werden als WebP (Fallback JPEG) mit Qualität 0,85 → 0,55 bis ≤ 2 MB kodiert; kleine GIFs bleiben unverändert (Animation). Vitest-Zeitlimit auf 15 s angehoben (Editor-Tests unter Last). Bilddaten werden als `ArrayBuffer` statt Blob gespeichert (Entscheidung des Nutzers, DATABASE.md §4.5), weil die WebKit-Builds von Playwright keine Blobs in IndexedDB speichern können. |
| 2026-12-15 | Fehler aus der Abnahme behoben: In der installierten App auf Android schlug „Backup erstellen“ fehl, weil der Teilen-Dialog erst nach dem Packen der Datei aufgerufen wurde und Android den Tipp dann nicht mehr als gültig ansieht. Jetzt zweistufig („Backup ist bereit“ → **Teilen**); lehnt das Gerät das Teilen ab, wird heruntergeladen. |
| 2026-12-15 | Phase 4 abgeschlossen: vom Nutzer abgenommen. |
| 2026-12-16 | Phase 5 umgesetzt, wartet auf Abnahme. Festlegungen/Abweichungen: `ts-fsrs` 5.4.2 statt 6.x (Entscheidung des Nutzers, ADR-05 ergänzt); das maximale Intervall wird zusätzlich in `domain/scheduling` erzwungen. Lernseite `#/lernen?deck=…&tags=…` ohne untere Navigation; der laufende Sitzungsstand liegt in `sessionStorage` (Rückkehr aus dem Editor, Neuladen), die Daten selbst in IndexedDB. Einstieg „Alle Decks lernen“ vorläufig auf der Startseite, bis das Dashboard (Phase 6) kommt. Tagesziel nutzt den Standard (fällige + Limit neue); eine Einstellung dafür gehört nicht zu F-SET-02. Einstellungsänderungen wirken ab der nächsten Sitzung. Fehler behoben: der leere Toast-Bereich über der unteren Navigation blockierte Tipps auf den Inhalt darunter. axe misst Kontraste jetzt ohne CSS-Übergänge (vorher Zwischenfarben auf langsamen Runnern). In Firefox (Playwright, CI) entfällt der axe-Scan des Editors mit Lernhistorie, weil die Seite dabei abstürzt – wie schon beim Willkommensdialog; Chromium und WebKit prüfen ihn. |
| 2026-12-27 | Phase 5 nach Code-Prüfung korrigiert (PR #12). Auf Wunsch des Nutzers ergänzt: Rückgängig auch vom Sitzungsende-Bildschirm (öffnet die Sitzung wieder) und einstellbares Tagesziel unter Einstellungen → Lernen (DESIGN.md F-SET-02 ergänzt). |
| 2026-12-27 | Phase 6 begonnen (Auftrag des Nutzers: nach dem Merge bis zur Fertigstellung weiterarbeiten). Dashboard, Statistikseite, schwierige Karten gezielt lernen; Festlegungen in DESIGN.md §7. |
| 2026-12-27 | Phase 6 zusammengeführt (PR #14), Phase 7 begonnen: KI-Import ohne Quell-PDF; Festlegungen in AI.md §12. |
| 2026-12-27 | Phase 7 zusammengeführt (PR #15), Phase 8 begonnen: `pdfjs-dist` 6.5.438 freigegeben; Migration V002 `documentFiles` (DATABASE.md §4.9a, §7); Backup bis Phase 9 ohne PDFs. |
| 2026-12-27 | Phase 8 zusammengeführt (PR #16); Phase 9 begonnen: Deck-Export/-Import und Backup optional mit PDFs (DATABASE.md §8.1, §8.4). |
| 2026-12-28 | Phase 9 zusammengeführt (PR #17); Phase 10 begonnen. Fehler behoben: Die App-Version wurde beim Build nicht eingesetzt (Logs und Migrationsverlauf zeigten „unknown“). |
| 2027-01-02 | Phase 10 umgesetzt: Version 1.0.0, „Über die App“, Leistung (ADR-17), Barrierefreiheits-Gesamtprüfung, Kernabläufe. Tag und Release nach der Abnahme. |
