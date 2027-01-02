# TESTING.md – Teststrategie und Qualitätssicherung

> **Zweck:** Diese Datei legt fest, wie die Lernapp geprüft wird und wann eine Funktion als fertig gilt.
> Werkzeuge und Schichten: [ARCHITECTURE.md](ARCHITECTURE.md) §3–4 · Anforderungen mit IDs: [DESIGN.md](DESIGN.md).
>
> **Status:** Freigegeben (v2, 2026-12-09) · **Stand:** 2026-12-09

---

## 1. Grundsätze

1. **Tests entstehen in jeder Phase zusammen mit dem Code**, nicht am Ende. Eine Roadmap-Phase ist erst abgeschlossen, wenn ihre Tests bestehen ([ROADMAP.md](ROADMAP.md)).
2. **Tests prüfen Verhalten, nicht Implementierung:** Sie verwenden öffentliche Funktionen, Komponenten aus Nutzersicht (Rollen, Beschriftungen) und echte Datenbankabläufe.
3. **Deterministisch:** Keine echte Uhrzeit, keine echten Zufallswerte, kein Netzwerk. Zeit wird als Parameter übergeben oder mit Fake-Timern gesteuert; FSRS-Fuzz ist in Tests aus.
4. **KI-Import wird mit gespeicherten Beispielantworten getestet** (Fixtures), nicht mit Live-Antworten von Claude.
5. **Jede Anforderungs-ID** aus DESIGN.md mit Priorität *Muss* ist durch mindestens einen Test abgedeckt; der Test nennt die ID im Namen oder Kommentar (z. B. `it('F-NOTE-05: Notiz ändern lässt Lernzustand unverändert', …)`).
6. **Jeder behobene Fehler** erhält zuerst einen Test, der ihn reproduziert.

---

## 2. Werkzeuge

| Zweck | Werkzeug |
|---|---|
| Unit- und Integrationstests | **Vitest** |
| Komponententests | **@testing-library/react** + **@testing-library/user-event**, Umgebung `jsdom` |
| IndexedDB in Tests | **fake-indexeddb** (frische DB je Test) |
| End-to-End-Tests | **Playwright** gegen den Produktions-Build (`vite preview`) |
| Barrierefreiheit | **@axe-core/playwright** in E2E-Tests, Linting mit `eslint-plugin-jsx-a11y` |
| Abdeckung | Vitest Coverage (v8) |
| Statische Prüfung | TypeScript `tsc --noEmit`, ESLint, Prettier |

Befehle (geplant, siehe [README.md](README.md)):

| Befehl | Inhalt |
|---|---|
| `npm run test` | Unit-, Integrations- und Komponententests |
| `npm run test:coverage` | mit Abdeckungsbericht |
| `npm run test:e2e` | Playwright |
| `npm run check` | Typprüfung + Lint + alle Tests außer E2E |

---

## 3. Testebenen

| Ebene | Gegenstand | Ort | Anteil (Richtwert) |
|---|---|---|---|
| **Unit** | `domain/*` (Scheduling, Warteschlange, Statistik, Merge, Suche, Normalisierung), Validierungsschemas, Hilfsfunktionen | neben dem Code | ca. 60 % |
| **Integration** | Repositories mit fake-indexeddb (Transaktionen, Kaskaden, Migrationen), Services (z. B. Review speichern, Backup-Import, KI-Import mit Fixture-Antworten) | neben dem Code | ca. 25 % |
| **Komponente** | Editor, Lernsitzung, Vorschau der KI-Vorschläge, Dialoge (Bedienung, Zustände, Fehlermeldungen) | neben dem Code | ca. 10 % |
| **End-to-End** | vollständige Nutzerabläufe im Browser, Offline, PWA-Update, Responsive, Barrierefreiheit | `tests/e2e/` | ca. 5 % |

---

## 4. Testbereiche

### 4.1 FSRS und Lernsystem

- Neue Karte + jede der vier Bewertungen → erwarteter Folgezustand. **Referenzwerte** werden einmalig mit der gepinnten `ts-fsrs`-Version erzeugt und als Fixture gespeichert; ein Bibliotheksupdate, das diese Werte ändert, schlägt bewusst fehl und muss geprüft werden.
- Eigenschaft: Für denselben Zustand gilt Intervall(Again) ≤ Intervall(Hard) ≤ Intervall(Good) ≤ Intervall(Easy).
- Gewünschte Behaltensquote höher → Intervalle kürzer.
- Maximales Intervall wird nie überschritten.
- Lerntag-Berechnung: Tagesgrenze 04:00, Zeitzonen- und Sommerzeitwechsel (Fixtures für März und Oktober).
- **Warteschlange** (F-STUDY-05/06): Reihenfolge lernend → fällig → neu eingestreut; Tageslimits; „Again“-Karte kommt nach Ablauf zurück; Unterdecks und Tag-Filter.
- **Rückgängig** (F-STUDY-09): Zustand exakt wiederhergestellt, Review entfernt.
- Statistik: Streak (inkl. Lücke, Tagesgrenze), Richtig-Quote, Prognose, schwierige Karten.

### 4.2 Lokale Datenspeicherung

- Jede Konsistenzregel aus [DATABASE.md](DATABASE.md) §5 hat einen eigenen Test (Anlegen, Kaskaden, Ändern).
- Transaktionen: Ein Fehler in der Mitte (simuliert) hinterlässt **keinen** Teilzustand.
- Eindeutigkeit: Deck-Namen unter Geschwistern, Tags, eine Notiz pro Karte.
- Kein Zyklus beim Verschieben von Decks.
- Löschprotokoll wird bei jeder Löschung geschrieben.
- **Migrationen:** Für jede Schemaversion > 1 eine Fixture-Datenbank im Vorgängerstand → Upgrade → Prüfung; zusätzlich ein Test, dass eine fehlschlagende Migration den alten Stand erhält.
- Speicher voll (`QuotaExceededError` simuliert) → verständliche Meldung, keine Datenänderung.

### 4.3 Notizfunktion

- F-NOTE-01: zweite Notiz zur selben Karte wird abgelehnt.
- F-NOTE-03: Notiz in der Lernsitzung anlegen/ändern/löschen, Sitzung läuft an derselben Stelle weiter (Komponententest + E2E).
- F-NOTE-05: Notiz ändern ändert weder `Flashcard.updatedAt` noch `CardScheduling`.
- F-NOTE-06: Notiz bleibt beim Verschieben, wird beim Duplizieren kopiert, wird beim Löschen der Karte gelöscht.
- Leeren der Notiz löscht den Datensatz.
- Notiz ist durchsuchbar und in Export/Import enthalten.

### 4.4 Export, Import, Backup

- **Rundreise:** Export → Ersetzen-Import in leere DB → Datenbestand inhaltlich identisch (alle Tabellen, Bilder byte-genau).
- **Zusammenführen:** Tabellengetriebene Tests für jede Regel aus [DATABASE.md](DATABASE.md) §8.4 (nur Backup, nur lokal, beide, Löschprotokoll in beide Richtungen, Reviews vereinigt, Tag-/Deck-Namenskonflikte).
- Deck-Export mit und ohne Lernfortschritt; Import als neues Deck vergibt neue IDs (inkl. umgeschriebener Bildverweise und Namensnummer), Zusammenführen ergänzt nur das Deck, ein Unterdeck ohne Elterndeck landet oben (`domain/backup/deckExchange.test.ts`, `data/backup/backup.test.ts`, E2E `deckExchange.spec.ts`).
- Backup mit Quell-PDFs: Rundreise byte-genau, Neuanalyse fehlender Seitentexte, Ablehnung einer PDF ohne Dokument.
- **Fehlerhafte Dateien** (F-BAK-04): kein ZIP, fehlendes Manifest, falsches Format, neuere `formatVersion`, Schemaverletzung, fehlende Bilddatei, abgeschnittene Datei → jeweils Ablehnung mit passender Meldung und **unveränderte** Datenbank.
- Ältere Backup-Formate werden importiert (Fixtures je Formatversion).
- Logs und offene KI-Importe sind in keinem Export enthalten.
- Backup-Erinnerung erscheint nach Ablauf des Intervalls.

### 4.5 Karteninhalte und Sicherheit

- Markdown, Tabellen, Code, Formeln (inline/abgesetzt) werden korrekt dargestellt.
- **Injection-Fälle:** `<script>`, `<img onerror>`, `javascript:`-Links, externe Bild-URLs, HTML in Markdown → nicht ausgeführt, nicht geladen.
- `media:`-Bilder werden aus der DB geladen; fehlendes Bild zeigt Platzhalter.
- Bilder werden beim Einfügen verkleinert (NF-PERF-04).
- Suche: Umlaute/Akzente, Groß-/Kleinschreibung, Markdown-Syntax ignoriert, Notizen enthalten.

### 4.6 Quell-PDF-Analyse

Fixture-PDFs in `tests/fixtures/pdf/` (selbst erstellt, keine urheberrechtlich geschützten Skripte; erzeugt von `tests/fixtures/pdf/generate.mjs` ohne zusätzliche Abhängigkeit). Die Analyse wird mit dem Node-Build von pdf.js getestet, der Ablauf im Browser per E2E (`tests/e2e/sourcePdf.spec.ts`):

| Fixture | Zweck |
|---|---|
| `text.pdf` | normale Textebene |
| `scanned.pdf` | nur Bilder |
| `mixed.pdf` | Text- und Scan-Seiten |
| `page-labels.pdf` | römische/abweichende Seitenbezeichnungen |
| `headers-footers.pdf` | wiederkehrende Kopf-/Fußzeilen, Silbentrennung |
| `encrypted.pdf` | passwortgeschützt |

Prüfungen: Seitenzahl, Textextraktion, Scan-Erkennung, Seitenbezeichnungen, Kopf-/Fußzeilen entfernt, Silbentrennung zusammengefügt, Duplikaterkennung per Prüfsumme, Grenzen (Größe, Seitenzahl) und passwortgeschützte PDFs werden abgelehnt ([AI.md](AI.md) §7).

### 4.7 KI-Import

Fixture-Antworten in `tests/fixtures/ai-import/` (so, wie sie aus claude.ai kopiert werden):

| Fixture | Erwartetes Verhalten |
|---|---|
| gültiges JSON | Vorschläge gespeichert, unauffällige vorausgewählt |
| JSON im ```` ```json ````-Codeblock mit Begleittext | korrekt eingelesen |
| zwei JSON-Blöcke (Antwort in Teilen) | zusammengeführt |
| kein JSON / abgeschnittenes JSON | Ablehnung mit verständlicher Meldung, nichts gespeichert |
| falsches `format`, neuere `formatVersion` | Ablehnung mit passender Meldung |
| einzelne ungültige Karte | `INVALID`, nicht auswählbar; übrige importierbar |
| fehlende Seiten/Zitate | `NO_SOURCE` |
| Seite > Seitenzahl des Quell-PDFs | `PAGE_OUT_OF_RANGE` |
| erfundenes Zitat (mit Quell-PDF) | `SOURCE_NOT_FOUND` |
| leicht abweichendes Zitat (Zeilenumbruch, Anführungszeichen) | gefunden |
| Zitat auf Scan-Seite | `quoteVerified = false`, Hinweis „nicht prüfbar“ |
| HTML, `<script>`, Links, Bild-URLs in Karten | bereinigt, `CONTENT_SANITIZED` |
| Dublette im Import / im Zieldeck | `DUPLICATE` |
| `"complete": false` | Hinweis „Antwort unvollständig“ |
| Eingabe > 2 MB | Ablehnung |

Außerdem:
- **Ohne Bestätigung wird keine Karte gespeichert** (`flashcards` unverändert bis „übernehmen“).
- Übernahme ist atomar (Fehler in der Mitte → keine Karte angelegt).
- Offene Importe überstehen Neuladen der App (F-AI-10); „Verwerfen“ entfernt nur nicht übernommene Vorschläge.
- **Prompt-Vorlage:** Snapshot-Test des erzeugten Prompts je Parameterkombination; enthält Format, Regeln, Seitenbereich, Dichte und `promptVersion`.
- „Nächsten Abschnitt erstellen“ füllt den Folgebereich korrekt vor.
- Die App baut beim gesamten Ablauf **keine** Netzwerkverbindung auf (E2E-Prüfung der Netzwerkanfragen).

### 4.8 Prompt-Qualität (manuell, nicht in der CI)

Ein kleiner **Evaluationssatz** (3–5 eigene Beispieldokumente, je ein Abschnitt) wird bei jeder Änderung der Prompt-Vorlage vom Nutzer in claude.ai durchgespielt; die Antworten werden als neue Fixtures gespeichert. Bewertet werden: Anteil gültiger Antworten ohne Nacharbeit, Anteil belegter Zitate, Anteil auffälliger Karten, Dubletten, Stichproben-Bewertung durch den Nutzer. Ergebnisse werden in [AI.md](AI.md) §3.4 vermerkt.

### 4.9 Offline und PWA

E2E gegen den Produktions-Build:
- Erster Aufruf online → Service Worker installiert → Browser offline schalten → Neuladen → App startet, Lernen, Karten anlegen, Notizen, Export funktionieren.
- KI-Import (Prompt kopieren, Antwort einlesen, übernehmen) funktioniert offline.
- **Update:** Version A installiert → Version B bereitgestellt → Hinweis erscheint; während einer Lernsitzung erst danach (NF-OFF-03); Daten bleiben erhalten.
- Manifest gültig, Icons vorhanden (Installierbarkeit).

### 4.10 Responsive Design und Plattformen

**Automatisiert (Playwright-Projekte):**

| Projekt | Engine | Viewport |
|---|---|---|
| Desktop Chrome | Chromium | 1280 × 800 |
| Desktop Firefox | Firefox | 1280 × 800 |
| Desktop Safari | WebKit | 1280 × 800 |
| Mobile Android | Chromium (Geräteprofil Pixel) | 412 × 915 |
| Mobile iPhone | WebKit (Geräteprofil iPhone) | 390 × 844 |

Kernabläufe (§4.12) laufen in allen Projekten; Prüfungen: keine horizontale Scrollleiste, Navigation passend zur Breite (Bottom-Navigation < 768 px, Seitenleiste ≥ 768 px), Touch-Ziele ≥ 44 px.

**Manuell vor Abschluss jeder Phase mit UI-Änderungen** (Checkliste in der Phase in [ROADMAP.md](ROADMAP.md)):
- **Redmi-Smartphone des Nutzers** (Android, Chrome, installierte App) – inkl. App-Wechsel zu claude.ai und zurück,
- **Windows** (Edge oder Chrome, installierte App).

iOS wird mangels Gerät **nur automatisiert** über WebKit in Playwright geprüft. Das ersetzt kein echtes iOS (Speicherverhalten, Installation, Teilen-Dialog); iOS-spezifisches Verhalten gilt daher als ungeprüft, bis ein iPhone zur Verfügung steht.

Lokale Einschränkungen unter Windows: Desktop Firefox startet lokal nicht und läuft nur in der CI. Die WebKit-Builds von Playwright können keine Blobs in IndexedDB speichern; deshalb speichert die App Binärdaten als ArrayBuffer (DATABASE.md §4.5).

Playwrights Firefox lässt in der CI die Seite abstürzen, während axe bestimmte Seiten prüft (offene Dialoge, Editor mit Lernhistorie, Dashboard). Diese Scans laufen deshalb nur in Chromium und WebKit (Helfer `expectNoSevereAxeViolationsExceptFirefox` in `tests/e2e/helpers.ts`); das Verhalten selbst prüft Firefox weiterhin.

### 4.11 Barrierefreiheit

- axe-Prüfung auf allen Hauptbildschirmen in Hell- und Dunkelmodus: **keine** Verstöße der Stufen *serious* und *critical*.
- Tastatur-E2E: Lernsitzung vollständig per Tastatur (F-STUDY-11); Fokus in Dialogen gefangen und danach zurückgesetzt.
- **Gesamtprüfung** (`tests/e2e/accessibility.spec.ts`, Phase 10) über alle Bildschirme mit Inhalt: axe hell und dunkel, jedes Bedienelement ≥ 44 × 44 px (Links im Fließtext ausgenommen), 200 % Schriftgröße ohne horizontales Scrollen und mit bedienbaren Dialogen, „Bewegung reduzieren“, Fokus im Dialog und Rückgabe beim Schließen.
- Manuelle Stichprobe je Phase mit Screenreader (NVDA unter Windows oder TalkBack auf dem Redmi) für neue Bildschirme.
- Schriftgröße 200 %: kein abgeschnittener Text in Kernabläufen.

### 4.12 End-to-End-Kernabläufe

1. Erster Start → Onboarding → Deck anlegen → 3 Karten (eine mit Formel, eine mit Bild) → lernen → Sitzungsende.
2. Karte bearbeiten, duplizieren, verschieben, löschen; Notiz beim Lernen anlegen.
3. Suche mit Filter.
4. Export → „Alle Daten löschen“ → Import (Ersetzen) → Daten wieder da.
5. KI-Karten: Angaben machen → Prompt kopieren → Fixture-Antwort einfügen → Quell-PDF wählen → Vorschau → einen Teil übernehmen → Karten im Deck, mit Quelle.
6. Einstellungen ändern (Dunkelmodus, Limits) → wirken sofort und bleiben nach Neuladen.

| Ablauf | Datei in `tests/e2e/` |
|---|---|
| 1, 3, 6 | `coreFlows.spec.ts` |
| 2 | `decksCards.spec.ts`, Notiz beim Lernen in `study.spec.ts` |
| 4 | `notesBackup.spec.ts` |
| 5 | `aiImport.spec.ts`, mit Quell-PDF in `sourcePdf.spec.ts` |

---

## 5. Fehler- und Grenzfälle (Auswahl)

| Bereich | Fälle |
|---|---|
| Eingaben | leere Pflichtfelder, nur Leerzeichen, maximale Länge, Emojis, Rechts-nach-links-Text, sehr lange Wörter ohne Leerzeichen |
| Decks | tiefe Verschachtelung (10 Ebenen), Deck mit 5 000 Karten, Löschen eines Decks mit Unterdecks |
| Lernen | Deck ohne fällige Karten, Limits = 0, Sitzung über Mitternacht/Tagesgrenze, App während Sitzung neu geladen |
| Zeit | Sommerzeitwechsel, Zeitzonenwechsel des Geräts, Gerätezeit in der Vergangenheit |
| Daten | 10 000 Karten / 100 000 Reviews (Leistungstest), Speicher voll, beschädigte Datensätze |
| Bilder | sehr große Bilder (20 MB), nicht unterstützte Formate, animierte GIFs |
| Import | Backup eines anderen Geräts, doppelt importiertes Backup (darf nichts verdoppeln) |
| KI-Import | leeres `cards`-Array, 500 Karten, nur Scan-Seiten im Quell-PDF, Dokument in Englisch, Zieldeck während der Vorschau gelöscht, Import eines anderen Geräts |

**Leistungstests** (Vitest mit generierten Daten, gegen NF-PERF-01/03): Warteschlange aufbauen, nächste Karte nach Bewertung, Suche über 10 000 Karten, Dashboard-Statistik über 100 000 Reviews. Schwellwerte als Testgrenzen mit großzügigem Puffer für CI-Rechner. Den ganzen Weg (Datenbank, Berechnung, Anzeige) misst `npm run test:perf` lokal im Produktionsbuild; Ergebnisse in [ARCHITECTURE.md](ARCHITECTURE.md) ADR-17.

---

## 6. Testabdeckung

| Bereich | Mindestabdeckung (Zeilen) |
|---|---|
| `src/domain/**` | **90 %** |
| `src/data/**` (Repositories, Migrationen, Schemas) | **85 %** |
| `src/features/ai-import/**` (ohne UI-Komponenten) | **85 %** |
| `src/features/backup/**` (ohne UI-Komponenten) | **85 %** |
| gesamt | **70 %** |

Die CI schlägt fehl, wenn eine Grenze unterschritten wird. Abdeckung ist ein Mindestmaß, kein Ziel: Ein Test ohne sinnvolle Prüfung zählt nicht.

---

## 7. Kontinuierliche Integration

GitHub Actions bei jedem Push und Pull Request:

1. `npm ci`
2. Typprüfung, ESLint, Prettier-Prüfung
3. Unit-, Integrations-, Komponententests mit Abdeckung
4. Produktions-Build
5. Playwright-E2E (alle Projekte aus §4.10)
6. `npm audit --audit-level=high`

Deployment auf GitHub Pages **nur** vom Hauptbranch und nur, wenn alle Schritte bestanden sind.

---

## 8. Definition of Done

Eine Funktion (bzw. Anforderung) gilt als **fertig**, wenn **alle** Punkte erfüllt sind:

1. ☐ Die Anforderung aus [DESIGN.md](DESIGN.md) ist vollständig umgesetzt, inklusive Leer-, Lade- und Fehlerzuständen.
2. ☐ Automatisierte Tests decken das Verhalten und die relevanten Grenzfälle ab; Test-Namen nennen die Anforderungs-ID.
3. ☐ `npm run check` und `npm run test:e2e` laufen fehlerfrei; Abdeckungsgrenzen eingehalten.
4. ☐ Keine TypeScript-Fehler, keine ESLint-Fehler, keine `any` ohne begründenden Kommentar.
5. ☐ Funktioniert offline und auf Smartphone- und Desktop-Breite; Hell- und Dunkelmodus geprüft.
6. ☐ Barrierefreiheit: axe ohne schwerwiegende Verstöße, per Tastatur bedienbar.
7. ☐ Datenänderungen laufen in Transaktionen; Schemaänderungen haben Migration und Migrationstest.
8. ☐ Keine Geheimnisse im Code; keine neuen Abhängigkeiten ohne Freigabe.
9. ☐ Betroffene Dokumente aktualisiert ([ROADMAP.md](ROADMAP.md)-Status, ggf. DATABASE.md, AI.md, README.md).
10. ☐ In die Gerätecheckliste der Phase aufgenommen (was der Nutzer bei der Abnahme ausprobieren soll).

Eine **Roadmap-Phase** ist abgeschlossen, wenn alle ihre Funktionen die Definition of Done erfüllen, ihre Abnahmekriterien erfüllt sind und der Nutzer die Phase anhand der Gerätecheckliste (§4.10) auf Redmi und Windows **abgenommen** hat. Eine Abnahme je Funktion entfällt (Entscheidung des Nutzers, 2026-12-09).
