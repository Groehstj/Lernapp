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
| 3 | Decks, Karteikarten, Tags und Suche | In Bearbeitung (seit 2026-12-15) |
| 4 | Notizen, Bilder sowie Export und Import | Offen |
| 5 | Lernsystem und FSRS | Offen |
| 6 | Dashboard und Statistiken | Offen |
| 7 | KI-Karten: Prompt-Vorlage und Import | Offen |
| 8 | Quell-PDFs und Zitatprüfung | Offen |
| 9 | Erweiterte Datensicherung | Offen |
| 10 | Tests, Optimierung und Fertigstellung | Offen |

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

- **Status:** In Bearbeitung seit 2026-12-15. Aufgaben 1–7 umgesetzt (Branch `feature/3-decks-karten`), Abnahme durch den Nutzer steht aus.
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
  2. Karte anlegen mit **fett**, Liste und Formel `$a^2+b^2=c^2# ROADMAP.md – Entwicklungsphasen und Projektfortschritt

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
| 3 | Decks, Karteikarten, Tags und Suche | In Bearbeitung (seit 2026-12-15) |
| 4 | Notizen, Bilder sowie Export und Import | Offen |
| 5 | Lernsystem und FSRS | Offen |
| 6 | Dashboard und Statistiken | Offen |
| 7 | KI-Karten: Prompt-Vorlage und Import | Offen |
| 8 | Quell-PDFs und Zitatprüfung | Offen |
| 9 | Erweiterte Datensicherung | Offen |
| 10 | Tests, Optimierung und Fertigstellung | Offen |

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

- **Status:** In Bearbeitung seit 2026-12-15. Aufgaben 1–7 umgesetzt (Branch `feature/3-decks-karten`), Abnahme durch den Nutzer steht aus.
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
; Vorschau prüfen (Smartphone: Umschalter „Bearbeiten/Vorschau“, Windows: nebeneinander).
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

- **Status:** Offen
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
- **Abnahmekriterien:**
  - Rundreise-Test und alle Zusammenführungs- und Fehlerfall-Tests aus [TESTING.md](TESTING.md) §4.4 grün.
  - Manuell: Backup auf Windows erstellt, auf dem Redmi importiert – Daten vollständig, Bilder sichtbar.

---

## Phase 5 – Lernsystem und FSRS

- **Status:** Offen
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
- **Abnahmekriterien:**
  - Tests aus [TESTING.md](TESTING.md) §4.1 und §4.3 grün.
  - Nächste Karte nach Bewertung ≤ 100 ms bei 10 000 Karten.
  - Nutzer hat mindestens 3 Tage mit der App gelernt, ohne Fehler im Lernablauf.

---

## Phase 6 – Dashboard und Statistiken

- **Status:** Offen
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

---

## Phase 7 – KI-Karten: Prompt-Vorlage und Import

- **Status:** Offen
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

---

## Phase 8 – Quell-PDFs und Zitatprüfung

- **Status:** Offen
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

---

## Phase 9 – Erweiterte Datensicherung

- **Status:** Offen
- **Ziel:** Gezielter Austausch einzelner Decks und komfortablere Sicherung.
- **Enthaltene Funktionen:** F-BAK-06, F-BAK-07; optional F-BAK-10 (nur nach Freigabe).
- **Betroffene Module:** `features/backup`, `domain/merge`.
- **Abhängigkeiten:** Phase 4; Phase 8 (Quellenangaben und Quell-PDFs im Export).
- **Aufgaben:**
  1. Deck-Export mit/ohne Lernfortschritt.
  2. Deck-Import als neues Deck oder Zusammenführen.
  3. Backup optional mit PDFs.
- **Abnahmekriterien:** Tests zu Deck-Export/-Import aus [TESTING.md](TESTING.md) §4.4 grün; manueller Austausch eines Decks zwischen zwei Geräten erfolgreich.

---

## Phase 10 – Tests, Optimierung und Fertigstellung

- **Status:** Offen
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
