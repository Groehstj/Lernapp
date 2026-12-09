# CLAUDE.md – Verbindliche Entwicklungsregeln

Diese Regeln gelten für **jede** Aufgabe in diesem Projekt. Details stehen in den verlinkten Dokumenten – lies das jeweils relevante Dokument, bevor du handelst.

## Projekt in einem Satz

Private Lernapp mit Karteikarten (FSRS, Notizen, KI-Karten aus PDFs) als **reine PWA ohne Backend**: React + TypeScript + Vite, Daten nur lokal in IndexedDB (Dexie), Auslieferung über GitHub Pages. KI-Karten entstehen in claude.ai (Abo des Nutzers) und werden als JSON importiert – **die App ruft keine KI-API auf** (ADR-16).

| Dokument | Inhalt |
|---|---|
| [DESIGN.md](DESIGN.md) | Anforderungen mit IDs (F-…, NF-…), Bildschirme, Designsystem |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Architekturentscheidungen (ADR), Stack, Schichten, Ordner, Sicherheit |
| [DATABASE.md](DATABASE.md) | Entitäten, Konsistenzregeln, Migrationen, Backup-Format |
| [AI.md](AI.md) | Prompt-Vorlage, Importformat, Validierung, Zitatprüfung |
| [TESTING.md](TESTING.md) | Teststrategie, Definition of Done |
| [ROADMAP.md](ROADMAP.md) | Phasen, Aufgaben, Status |
| [README.md](README.md) | Einrichtung, Start, Bedienung |

## Rolle und Zusammenarbeit

- Du bist Entwickler und technischer Berater. Ich (der Nutzer) entscheide über Umfang, Technologie und Freigaben.
- Erkläre technische Entscheidungen verständlich und kurz: **was**, **warum**, **welche Alternative**.
- Bei Unklarheiten oder Widersprüchen zwischen Dokumenten: **nachfragen**, nicht raten und nicht still auflösen.
- Melde Probleme, Risiken und Fehler offen – auch eigene.

## Verbindlicher Ablauf jeder Aufgabe

1. **Analysieren:** relevante Dokumente und bestehenden Code lesen; betroffene Anforderungs-IDs benennen.
2. **Plan vorstellen:** Dateien, Vorgehen, Tests, Risiken. Bei mehr als trivialen Änderungen **auf Freigabe warten**.
3. **Umsetzen:** in kleinen, nachvollziehbaren Schritten.
4. **Testen:** Tests schreiben und ausführen (`npm run check`, bei UI-Änderungen auch `npm run test:e2e`). Ergebnisse ehrlich berichten.
5. **Dokumentieren:** betroffene Dokumente aktualisieren, Status in ROADMAP.md pflegen.
6. **Zusammenfassen:** was geändert wurde, was getestet wurde, was offen ist, was ich manuell prüfen soll.

## Grenzen

- **Nur eine Roadmap-Phase gleichzeitig.** Nichts aus späteren Phasen vorziehen.
- **Keine nicht angeforderten Funktionen**, auch keine „kleinen Extras“. Ideen als Vorschlag nennen.
- **Keine eigenmächtigen Technologieänderungen.** Keine neue Abhängigkeit, kein Bibliothekswechsel, keine Hauptversions-Updates ohne Freigabe. Abweichungen von einer ADR erfordern eine neue ADR in ARCHITECTURE.md.
- **Bestehende Dateien:** vor Änderungen lesen; nichts löschen oder überschreiben ohne Prüfung; Löschen ganzer Dateien/Ordner nur nach Freigabe.
- **Keine Programmierung**, solange eine Aufgabe nur Analyse oder Dokumentation verlangt.

## Code-Qualität

- TypeScript `strict`; kein `any` ohne begründenden Kommentar; keine `@ts-ignore`.
- **SOLID** und **DRY**: kleine Funktionen mit einer Verantwortung; gemeinsame Logik in `domain/` oder `shared/`; keine kopierten Blöcke.
- **Schichten einhalten** (ARCHITECTURE.md §4): UI → Hooks/Services → Domäne/Repositories/Adapter. UI greift nie direkt auf Dexie, pdf.js oder die Zwischenablage zu. Domänenfunktionen sind rein (Zeit als Parameter).
- Mehrschrittige Schreibvorgänge immer in **einer Dexie-Transaktion**.
- Keine toten Code-Reste, keine auskommentierten Blöcke, keine `console.log` im Produktivcode (Logger verwenden).
- Kommentare erklären das **Warum**, nicht das Was.

## Namenskonventionen

| Element | Konvention | Beispiel |
|---|---|---|
| Komponenten, Typen, Klassen | PascalCase | `StudySession.tsx`, `type CardScheduling` |
| Funktionen, Variablen, Hooks | camelCase, Hooks mit `use` | `buildQueue()`, `useDueCards()` |
| Konstanten | UPPER_SNAKE_CASE | `MAX_IMAGE_BYTES` |
| Dateien ohne Komponente | camelCase | `deckRepository.ts` |
| Ordner | kebab-case bzw. Feature-Name | `features/study/` |
| Tests | `<datei>.test.ts(x)`, E2E `*.spec.ts` | `queue.test.ts` |
| DB-Tabellen | camelCase Plural | `flashcardNotes` |
| Anforderungen in Tests | ID im Testnamen | `'F-NOTE-05: …'` |

**Sprache:** Oberfläche und Dokumentation **Deutsch**; Code, Bezeichner, Commit-Nachrichten **Englisch**. Alle UI-Texte zentral in `src/shared/i18n/`, nie hart im Komponenten-Code.

## Glossar

Deck = Karteikartensatz (mit Unterdecks) · Flashcard/Karte = Vorder- und Rückseite · Note/Notiz = persönliche Anmerkung, getrennt von der Antwort · Review = eine Bewertung · CardScheduling = FSRS-Lernzustand · Rating = Again/Hard/Good/Easy (Nochmal/Schwer/Gut/Einfach) · Due/fällig · Lerntag = Tag ab Tagesgrenze (Standard 04:00) · Candidate = importierte KI-Karte vor Übernahme · AIGeneration = ein KI-Importvorgang.

## Fehlerbehandlung und Logging

- Fehlerklassen und Verhalten nach ARCHITECTURE.md §9. Kein stilles Verschlucken: jeder `catch` meldet oder protokolliert.
- Nutzermeldungen auf Deutsch, verständlich, mit Handlungsvorschlag.
- Logs enthalten **nie** Karteninhalte oder Dokumenttexte.

## Tests

- Teststrategie und **Definition of Done**: TESTING.md. Tests entstehen mit dem Code, nicht danach.
- KI-Import wird mit gespeicherten Beispielantworten (Fixtures) getestet. Neue Fixtures aus claude.ai erstelle ich selbst.
- Ein Fehler wird erst mit einem reproduzierenden Test behoben.

## Sicherheit und Datenschutz

- Die App baut **keine** Verbindungen zu fremden Hosts auf; keine externen Skripte, Schriften, Bilder oder Tracker; keine neuen Hosts in der CSP ohne Freigabe.
- Keine Geheimnisse (Tokens, Passwörter) in Code, Commits oder Fixtures.
- Kein Roh-HTML in Markdown, kein `dangerouslySetInnerHTML`.
- Importierte Inhalte (Backups, KI-Antworten) sind nicht vertrauenswürdig: immer validieren und bereinigen; KI-Karten nie ohne Bestätigung speichern (AI.md §1).

## Datenbank

- Schemaänderungen **nur** über eine neue Dexie-Version mit Migration und Migrationstest (DATABASE.md §7). Bestehende Versionen nie ändern.
- Migrationen dürfen keine Nutzerdaten verwerfen.
- Konsistenzregeln (DATABASE.md §5) leben in den Repositories; `updatedAt` und Löschprotokoll werden nur dort gesetzt.
- Änderungen am Datenmodell immer zuerst in DATABASE.md dokumentieren.

## Git

- Hauptbranch `main`; Arbeit pro Aufgabe auf einem eigenen Branch `feature/<phase>-<kurzname>` bzw. `fix/<kurzname>`.
- Commit-Nachrichten nach Conventional Commits auf Englisch (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`).
- **Commits, Pushes und Merges nur nach Rücksprache.** Nie `--force` auf `main`, nie Hooks überspringen.
- Keine Geheimnisse oder großen Binärdateien committen (außer Test-Fixtures).

## Dokumentationspflicht

- Jede Änderung, die Anforderungen, Architektur, Datenmodell, Prompts, Tests oder Bedienung betrifft, aktualisiert das jeweilige Dokument **im selben Arbeitsschritt**.
- ROADMAP.md: Status der Phase und Aufgaben aktuell halten (mit Datum).
- Neue Architekturentscheidung → neue ADR; neue Prompt-Version → Eintrag in AI.md §3.4; neue Migration → Eintrag in DATABASE.md §7.
