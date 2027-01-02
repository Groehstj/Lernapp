# ARCHITECTURE.md – Technische Systemarchitektur

> **Zweck:** Diese Datei beschreibt, **wie** die Lernapp technisch aufgebaut ist und **warum** so entschieden wurde.
> Die Anforderungen stehen in [DESIGN.md](DESIGN.md), das Datenmodell in [DATABASE.md](DATABASE.md), die KI-Integration in [AI.md](AI.md), die Teststrategie in [TESTING.md](TESTING.md).
>
> **Status:** Freigegeben (v2, 2026-12-09) · **Stand:** 2026-12-27 (Umsetzung ADR-07, Phase 8)

---

## 1. Überblick

Die Lernapp ist eine **reine Client-Anwendung**: eine Progressive Web App (PWA), die als statische Dateien über **GitHub Pages** ausgeliefert wird und vollständig im Browser des Nutzers läuft. Es gibt **kein Backend**.

```mermaid
flowchart LR
    subgraph Gerät["Gerät des Nutzers (PC oder Smartphone)"]
        UI["React-Oberfläche"]
        SW["Service Worker<br/>(Offline-Cache der App)"]
        DB[("IndexedDB<br/>alle Nutzerdaten")]
        UI <--> DB
        SW -.liefert App-Dateien.-> UI
    end
    GH["GitHub Pages<br/>(nur App-Dateien)"]
    File["Backup-Datei<br/>(.zip)"]
    Clip["Zwischenablage /<br/>.json-Datei"]
    Claude["claude.ai<br/>(Abo des Nutzers,<br/>außerhalb der App)"]

    GH -- "einmalig + bei Updates (HTTPS)" --> SW
    UI <-- "Export / Import" --> File
    UI -- "Prompt kopieren" --> Clip
    Clip -- "Antwort einfügen" --> UI
    Clip <-. "Nutzer kopiert hin und her" .-> Claude
```

**Datenflüsse:**

| Von → Nach | Was | Wann |
|---|---|---|
| GitHub Pages → Gerät | HTML, JS, CSS, Icons | erster Aufruf, App-Updates |
| Gerät ↔ IndexedDB | sämtliche Nutzerdaten | ständig, lokal |
| Gerät ↔ Backup-Datei | vollständiger Datenbestand | manueller Export/Import |
| App ↔ Zwischenablage/Datei | Prompt hinaus, KI-Antwort (JSON) herein | KI-Karten-Assistent |

Die App selbst baut **keine** Verbindung zu einem anderen Dienst als GitHub Pages auf. Nutzerdaten verlassen das Gerät nur, wenn der Nutzer selbst eine Backup-Datei weitergibt oder ein PDF in claude.ai hochlädt.

### Abgelöstes Spring-Boot-Gerüst

Im Repository liegt ein generiertes Spring-Boot-Projekt (Gradle, Java 17, Spring Boot 4.2, ohne eigene Logik). Es wird **nicht** weiterverwendet, weil Java auf Smartphones nicht lauffähig ist und jedes Backend einen dauerhaft betriebenen Server voraussetzt (siehe ADR-01). Das Gerüst wird in Roadmap-Phase 1 **nach ausdrücklicher Bestätigung** entfernt (siehe [ROADMAP.md](ROADMAP.md)).

---

## 2. Architekturentscheidungen (ADR)

Format: **Kontext – Optionen – Entscheidung – Begründung – Konsequenzen.** Neue Entscheidungen werden fortlaufend nummeriert ergänzt, ersetzte als *ersetzt durch ADR-xx* markiert.

### ADR-01: Reine Client-App ohne Backend

- **Kontext:** Nutzung auf PC und Smartphone, offline, ein Nutzer, kein selbst betriebener Server.
- **Optionen:**
  1. Spring-Boot-Backend + Web-Frontend – Server muss laufen und vom Smartphone erreichbar sein (HTTPS, Netzwerk); Offline auf dem Smartphone nur mit zusätzlicher Synchronisierung.
  2. Native Apps (z. B. Tauri/Electron für Desktop, Capacitor/Flutter für Mobil) – Verteilung auf iOS erfordert Apple-Entwicklerkonto (kostenpflichtig) oder alle 7 Tage neu signieren; mehrere Build-Ketten.
  3. **PWA ohne Backend** – eine Codebasis, über jeden Browser nutzbar, installierbar, offline-fähig.
- **Entscheidung:** Option 3.
- **Begründung:** Einzige Option, die alle Rahmenbedingungen gleichzeitig erfüllt (kein Server, alle Plattformen, offline, kostenlos verteilbar).
- **Konsequenzen:** Daten liegen getrennt pro Gerät (→ Export/Import, ADR-11); KI-Funktionen laufen ohne eigene Schnittstelle über das Abo des Nutzers (→ ADR-16); Einschränkungen von PWAs unter iOS sind zu behandeln (§7.3).

### ADR-02: React + TypeScript + Vite

- **Kontext:** Interaktive Oberfläche mit vielen Zuständen (Editor, Lernsitzung, Assistent), gute Testbarkeit, langfristig wartbar.
- **Optionen:** React, Vue, Svelte/SvelteKit, Angular.
- **Entscheidung:** **React** mit **TypeScript** (Modus `strict`), Build mit **Vite**.
- **Begründung:** Größtes Ökosystem für die benötigten Bausteine (Markdown, KaTeX, Diagramme, barrierefreie UI-Primitive, IndexedDB-Hooks); TypeScript fängt Fehler im Datenmodell früh ab; Vite liefert schnelle Entwicklung und ein ausgereiftes PWA-Plugin. Svelte wäre schlanker, das Ökosystem für barrierefreie Komponenten ist aber kleiner.
- **Konsequenzen:** Node.js (aktuelle LTS) und npm als Entwicklungsvoraussetzung. Versionen werden in `package.json` fest gepinnt (exakte Versionen, `package-lock.json` eingecheckt).

### ADR-03: IndexedDB mit Dexie als lokale Datenbank

- **Kontext:** Strukturierte Daten (Karten, Reviews, Bilder als Binärdaten), Abfragen nach Fälligkeit/Deck/Tag, Transaktionen, Schema-Migrationen.
- **Optionen:**
  1. `localStorage` – nur Strings, ca. 5 MB, synchron → ungeeignet.
  2. IndexedDB direkt – mächtig, aber umständliche API.
  3. **Dexie.js** (Wrapper um IndexedDB) – Transaktionen, Indizes inkl. Mehrfachindizes, versionierte Migrationen, reaktive Abfragen (`liveQuery`).
  4. SQLite im Browser (WASM + OPFS) – echtes SQL, aber größere Bundle-Größe, auf iOS weniger erprobt, komplexere Einrichtung.
- **Entscheidung:** Option 3, **Dexie**.
- **Begründung:** Ausgereift, in allen Zielbrowsern stabil, deckt alle Anforderungen ab; reaktive Abfragen halten die Oberfläche ohne eigenes Cache-Layer aktuell.
- **Konsequenzen:** Keine Fremdschlüssel/Constraints in der Datenbank → Konsistenz wird in der Datenzugriffsschicht gesichert ([DATABASE.md](DATABASE.md) §5). Volltextsuche wird in der Anwendung umgesetzt (ADR-12).

### ADR-04: PWA mit `vite-plugin-pwa` (Workbox)

- **Kontext:** Offline-Fähigkeit (NF-OFF-01), Installierbarkeit (NF-PLAT-02), kontrollierte Updates (NF-OFF-03).
- **Entscheidung:** `vite-plugin-pwa` mit Strategie **Precache** aller App-Dateien und Update-Modus **`prompt`**.
- **Begründung:** Erzeugt Manifest und Service Worker aus der Build-Konfiguration; `prompt` verhindert, dass eine neue Version mitten in einer Lernsitzung lädt.
- **Konsequenzen:** Siehe §7.2 (Update-Ablauf).

### ADR-05: FSRS über die Bibliothek `ts-fsrs`

- **Kontext:** F-FSRS-01 bis F-FSRS-05.
- **Optionen:** eigene Implementierung vs. **`ts-fsrs`** (Referenzimplementierung des FSRS-Projekts für TypeScript).
- **Entscheidung:** `ts-fsrs`, gekapselt hinter einem eigenen Modul `domain/scheduling`.
- **Begründung:** Algorithmus ist komplex und wird weiterentwickelt; die Referenzbibliothek ist getestet und liefert Vorschau-Intervalle für alle vier Bewertungen (F-STUDY-04). Die Kapselung erlaubt einen späteren Austausch.
- **Konsequenzen:** Die Felder von `CardScheduling` und `Review` folgen dem Datenmodell der Bibliothek ([DATABASE.md](DATABASE.md)). Die FSRS-Parameter (Gewichte) werden mit der Bibliotheksversion gespeichert, weil sich deren Anzahl zwischen FSRS-Versionen ändern kann. Bibliotheksupdates erfordern einen Test gegen gespeicherte Referenzwerte ([TESTING.md](TESTING.md)).
- **Version (2026-12-15):** `ts-fsrs` **5.4.2** (Modell FSRS-6), exakt gepinnt – Entscheidung des Nutzers. Version 6 stellt standardmäßig auf FSRS-7 um, das einen zusätzlichen Kartenwert (`stabilityFast`) braucht und damit eine Datenbankmigration; ein Umstieg erfolgt später bewusst mit eigener ADR. Das maximale Intervall begrenzt `domain/scheduling` zusätzlich selbst, weil 5.4.2 „Einfach“ darüber hinaus verlängern kann.

### ADR-06: Markdown-Darstellung mit `react-markdown` + KaTeX

- **Kontext:** F-CARD-06/07, NF-SEC-04 (kein eingeschleuster Code).
- **Optionen:** `markdown-it` + DOMPurify (erzeugt HTML-Strings) vs. **`react-markdown`** (erzeugt React-Elemente, Roh-HTML standardmäßig deaktiviert).
- **Entscheidung:** `react-markdown` mit `remark-gfm` (Tabellen, Durchstreichen), `remark-math` + `rehype-katex` (Formeln). **Kein** `rehype-raw`.
- **Begründung:** Ohne HTML-Strings gibt es keine HTML-Injektion; Sicherheit ergibt sich aus der Architektur statt aus nachträglicher Bereinigung.
- **Konsequenzen:**
  - Bilder werden in Markdown als `![Beschreibung](media:<id>)` referenziert und über eine eigene Bild-Komponente aus IndexedDB geladen. Alle anderen Bild-URLs werden **nicht** geladen (F-CARD-11).
  - Links öffnen in neuem Tab mit `rel="noopener noreferrer"`; nur `http(s)`-Links sind erlaubt.
  - KaTeX-Schriften werden mit der App ausgeliefert (offline, keine externen Ressourcen). Vite bettet Schriftdateien nie als `data:`-URI ein (`build.assetsInlineLimit`), weil die CSP nur `font-src 'self'` erlaubt. Eine npm-`overrides`-Regel hält KaTeX auf genau einer Version, damit JS und CSS zusammenpassen.
  - Der Editor ist ein Textfeld mit Werkzeugleiste und Vorschau, **kein** WYSIWYG-Editor (geringere Komplexität, Markdown bleibt die einzige Quelle).

### ADR-07: Quell-PDFs nur lokal mit pdf.js analysieren

- **Kontext:** F-AI-11, F-AI-12. Ein hinterlegtes Quell-PDF dient ausschließlich zur Prüfung von Belegzitaten und Seitenangaben importierter Karten; es wird nicht übertragen (ADR-16).
- **Optionen:** keine PDF-Unterstützung (keine Zitatprüfung); **pdf.js** zur Textextraktion; zusätzlich OCR im Browser (z. B. Tesseract.js – große Downloads, langsam auf Smartphones).
- **Entscheidung:** **pdf.js** (`pdfjs-dist`) im Web Worker: Seitenzahl, Text je Seite, Erkennung von Scan-Seiten. **Keine** OCR.
- **Begründung:** Geringer Aufwand, große Wirkung (erfundene Zitate fallen auf); Scan-Seiten werden ehrlich als „nicht prüfbar“ markiert, statt eine schwere OCR-Bibliothek einzubauen.
- **Konsequenzen:** Details in [AI.md](AI.md) §7. pdf.js wird per Code-Splitting erst geladen, wenn ein PDF gewählt wird.
- **Umsetzung (Phase 8, 2026-12-27):** `pdfjs-dist` 6.5.438 (Freigabe des Nutzers). Das Parsen läuft in pdf.js' eigenem Web Worker (`pdf.worker.min.mjs`, über `?url` eingebunden und vom Service Worker vorgeladen, damit die Analyse auch offline funktioniert); im Hauptthread werden nur je Seite die Textzeilen zusammengesetzt. pdf.js 6 kommt ohne `eval` aus, die CSP bleibt unverändert. Adapter: `src/features/documents/pdf/pdfReader.ts` (pdf.js wird hineingereicht; Tests nutzen den Node-Build mit den Fixture-PDFs). Reine Analyse in `src/domain/documents/pageText.ts`, Zitatprüfung in `src/domain/ai/quoteCheck.ts`.

### ADR-08: *ersetzt durch ADR-16* (Claude API direkt aus dem Browser)

### ADR-09: *entfallen durch ADR-16* (Speicherung eines API-Schlüssels)

### ADR-10: Auslieferung über GitHub Pages mit Hash-Routing

- **Kontext:** Kostenloses HTTPS-Hosting statischer Dateien; PWA-Installation erfordert HTTPS.
- **Optionen für Routing:** History-Routing (`/decks/123`) benötigt Server-Rewrites, die GitHub Pages nicht bietet (nur Workaround über `404.html`); **Hash-Routing** (`/#/decks/123`) funktioniert ohne Server-Konfiguration.
- **Entscheidung:** GitHub Pages, Deployment über **GitHub Actions**; **Hash-Routing** (React Router `createHashRouter`). Vite-Basispfad = Repository-Name (z. B. `/Lernapp/`), zentral konfiguriert.
- **Begründung:** Keine Workarounds, Deep-Links und Neuladen funktionieren immer, auch offline.
- **Konsequenzen:**
  - URLs enthalten `#`. Für eine private App ohne Suchmaschinen-Bedarf unerheblich.
  - Bei kostenlosem GitHub-Konto muss das Repository **öffentlich** sein; private Repositories mit Pages benötigen GitHub Pro (für Studierende kostenlos über das GitHub Student Developer Pack). Im Code befinden sich keine Geheimnisse.
  - GitHub Pages erlaubt keine eigenen HTTP-Header → die CSP wird als `<meta>`-Tag gesetzt (§8).

### ADR-11: Backup-Format ZIP mit JSON + Binärdateien

- **Kontext:** F-BAK-01 bis F-BAK-08; Bilder und optional PDFs müssen mit.
- **Optionen:** ein großes JSON mit Base64-Bildern (≈ 33 % größer, hoher Speicherbedarf beim Lesen) vs. **ZIP** mit JSON-Dateien und Binärdateien.
- **Entscheidung:** ZIP-Container, erzeugt und gelesen mit **fflate** (klein, schnell, im Browser lauffähig). Format versioniert, Validierung beim Import mit **Zod**.
- **Begründung:** Kompakt, Binärdaten ohne Umwandlung, mit Standardwerkzeugen inspizierbar.
- **Konsequenzen:** Formatbeschreibung und Import-Regeln in [DATABASE.md](DATABASE.md) §8.

### ADR-12: Volltextsuche in der Anwendung

- **Kontext:** IndexedDB hat keine Volltextsuche; F-SRCH-01 verlangt Suche ohne Beachtung von Umlauten/Groß-Klein; NF-PERF-03 verlangt ≤ 300 ms.
- **Optionen:** Suche über alle Karten im Arbeitsspeicher; Suchbibliothek (z. B. MiniSearch) mit Index; eigener Wort-Index in IndexedDB.
- **Entscheidung:** **Normalisierte Teilstring-Suche im Arbeitsspeicher** (Kleinschreibung, Akzente entfernt, Markdown-Syntax entfernt), entprellt bei der Eingabe (200 ms).
- **Begründung:** Bei ≤ 10 000 Karten schnell genug, keine Index-Pflege, keine zusätzliche Abhängigkeit.
- **Konsequenzen:** Wird die Grenze aus NF-PERF-03 in Tests überschritten, wird auf MiniSearch umgestellt (neue ADR).

### ADR-13: Zustandsverwaltung

- **Kontext:** Daten liegen in IndexedDB; die Oberfläche braucht zusätzlich flüchtigen Zustand (laufende Lernsitzung, Assistent, Dialoge).
- **Entscheidung:** **Persistente Daten** werden ausschließlich über Repository-Funktionen mit `useLiveQuery` (dexie-react-hooks) gelesen – IndexedDB ist die einzige Wahrheitsquelle. **Flüchtiger, bereichsübergreifender Zustand** (laufende Lernsitzung, Schritte des KI-Import-Assistenten) in **Zustand**-Stores. Lokaler UI-Zustand mit React-State.
- **Begründung:** Kein doppeltes Halten von Daten, keine Synchronisationsfehler zwischen Store und Datenbank.

- **Umsetzung (Stand 1.0.0):** Die Bibliothek Zustand wird nicht gebraucht und ist nicht installiert. Die laufende Lernsitzung liegt im React-State und wird in `sessionStorage` gespiegelt, der offene KI-Import steht in der URL und in der Datenbank.

### ADR-14: Oberflächen-Bausteine

- **Entscheidung:** **Tailwind CSS** für Styling, gesteuert über CSS-Variablen als Design-Tokens (Hell/Dunkel); **Radix UI Primitives** für Dialoge, Menüs, Tabs, Schalter (barrierefreies Verhalten: Fokus, Tastatur, ARIA); **Recharts** für Diagramme; die Kalender-Heatmap als eigene SVG-Komponente.
- **Begründung:** Radix übernimmt die schwierigen Teile der Barrierefreiheit (NF-A11Y-02) ohne vorgegebenes Aussehen; Tailwind + Tokens sichern ein einheitliches Designsystem.
- **Alternative:** Fertige Komponentenbibliothek (z. B. MUI) – schneller Start, aber schwer an ein eigenes minimalistisches Design anzupassen und größer.
- **Umsetzung (Phase 2):** Tokens in `src/styles/tokens.css` als `light-dark(hell, dunkel)`; `color-scheme` auf `<html>` wählt den Wert. „Wie System“ entfernt `data-theme`, dann folgt das CSS live dem Betriebssystem (kein JS-Listener, kein Aufblitzen beim Start). Tailwind liest die Tokens über `@theme inline` (`src/styles/global.css`). Eingesetzte Radix-Pakete: Dialog (auch Bottom-Sheet), Tabs, Switch, Toast. Auswahl und Checkbox bleiben native Elemente (beste Unterstützung auf Mobilgeräten). Icons sind eigene Inline-SVGs (keine Icon-Bibliothek).
- **Umsetzung (Phase 6):** `recharts` 3.11.3 und dessen Peer-Abhängigkeit `react-is` 19.3.1 (passend zu React 19.3.1), beide exakt festgelegt. Recharts liegt in einem eigenen Chunk, den nur die Statistikseite nachlädt (`React.lazy`); das Dashboard zeigt nur die eigene SVG-Heatmap. Diagramme sind `aria-hidden` (Recharts-`accessibilityLayer` aus), Textalternative ist jeweils Beschreibung plus Tabelle. Farben kommen aus den Tokens; eine gemeinsame Zuordnung je Lernstand (`LEARNING_STATE_COLORS`) gilt für Lernsitzung und Statistik. Leistung: Reviews pro Lerntag werden über `count()` auf dem Index `reviewedAt` gezählt (ca. 20 ms für drei Jahre) statt alle Zeitstempel zu lesen (ca. 400 ms bei 100 000 Reviews); gemessen im Produktionsbuild: Dashboard mit 100 000 Reviews ca. 0,1 s.

- **Umsetzung (Phase 10):** Radix gibt den Fokus nur an seine eigene Trigger-Komponente zurück. Die Dialoge der App öffnen über State; deshalb merkt sich `shared/ui/Dialog.tsx` das zuvor fokussierte Element selbst, auch über den Wechsel Aktionsmenü → Dialog hinweg.

### ADR-15: Eindeutige IDs und Zeitstempel

- **Entscheidung:** Alle Entitäten erhalten eine **UUID v4** (`crypto.randomUUID()`), Zeitstempel als **Millisekunden seit 1970 (UTC)**.
- **Begründung:** Geräteübergreifend eindeutig → Zusammenführen beim Import und spätere Synchronisierung ohne ID-Konflikte (F-FUT-01). Zahlen-Zeitstempel sind indizierbar und zeitzonenunabhängig; Lerntage werden bei der Auswertung mit lokaler Zeitzone und Tagesgrenze berechnet.

### ADR-16: KI-Karten über das Claude-Abo des Nutzers und Import statt API

- **Kontext:** Karten sollen aus PDFs mit Claude erstellt werden. Die Claude API ist **nicht** im Abo des Nutzers enthalten und würde pro Nutzung zusätzlich kosten; ohne Backend müsste der API-Schlüssel im Browser liegen.
- **Optionen:**
  1. Claude API direkt aus dem Browser (ehemals ADR-08/09) – komfortabel, aber Zusatzkosten, Schlüssel im Browser, Kostenkontrolle nötig, hoher Aufwand.
  2. **Prompt aus der App kopieren, Karten in claude.ai (Abo) erstellen, Ergebnis als JSON importieren.**
  3. Keine KI-Unterstützung.
- **Entscheidung:** Option 2 (Entscheidung des Nutzers, 2026-12-09).
- **Begründung:** Keine Zusatzkosten, kein API-Schlüssel, keine Datenübertragung durch die App, deutlich weniger Code und Angriffsfläche. Der Medienbruch (Kopieren zwischen App und claude.ai) ist für gelegentliche Kartenerstellung vertretbar.
- **Konsequenzen:**
  - Kein Anthropic-SDK, keine Tabelle für Geheimnisse; die CSP erlaubt Verbindungen nur zum eigenen Host.
  - Die App ist auch im KI-Bereich vollständig offline nutzbar.
  - Das Importformat und die Prompt-Vorlage sind versioniert ([AI.md](AI.md) §3–4).
  - Importierte Inhalte sind nicht vertrauenswürdig → Validierung und Bereinigung wie bei Backups.
  - Eine API-Anbindung bleibt als spätere Erweiterung möglich (F-AI-15); sie würde ADR-08/09 in überarbeiteter Form wiederbeleben.

### ADR-17: Leistung mit großen Datenmengen

- **Kontext:** NF-PERF-01 bis 03 mit 10 000 Karten und 100 000 Reviews in der echten Datenbank. Die Messung im Produktionsbuild zeigte: Nach einer Bewertung las der Deckbaum der Seitenleiste alle Lernstände neu (nächste Karte nach ca. 900 ms), auch auf dem Smartphone, wo er nur per CSS ausgeblendet war.
- **Entscheidung:**
  - **Seiten einzeln laden:** Nur die Startseite liegt im ersten Bundle, alle anderen Seiten sind eigene Chunks (`React.lazy` in `app/routes.tsx`). Der Service Worker lädt alle Chunks vor; offline ändert sich nichts.
  - **Zähler nur aus Indizes:** Deckzähler und Kartenauswahl lesen Schlüssel (`primaryKeys()`), keine ganzen Datensätze. Deckzuordnung und Lernstände sind getrennte Live-Abfragen; eine Bewertung löst nur die zweite aus.
  - **Viele Datensätze am Stück:** Ab 500 Karten liest `getMany` die Tabelle einmal, statt je Karte eine Anfrage zu stellen.
  - **Unsichtbares nicht laden:** Der Deckbaum wird unter 768 px nicht eingebunden (`useMediaQuery`).
- **Ergebnis** (Windows-PC, Chromium, Median aus 5 Läufen, `npm run test:perf`):

| Messung | Grenze | Desktop | Smartphone-Layout |
|---|---|---|---|
| Startseite nach Neuladen | 2 s | 0,5 s | 0,4 s |
| Deckliste öffnen | 1 s (eigene Testgrenze) | 0,15 s | 0,13 s |
| Suche ab Eingabe (inkl. 200 ms Entprellung) | 300 ms | 220 ms | 215 ms |
| nächste Karte nach Bewertung | 100 ms | 37 ms | 18 ms |

- **Bundle:** erstes JavaScript 392 KB → 232 KB (gzip).
- **Konsequenzen:** Die Werte gelten für den PC; den Start auf dem Smartphone (NF-PERF-02) prüft der Nutzer am Gerät. Die Messung läuft nicht in der CI, weil Zeiten dort zu stark schwanken.

---

## 3. Technologie-Stack (Zusammenfassung)

| Bereich | Technologie | ADR |
|---|---|---|
| Sprache | TypeScript (`strict`) | 02 |
| UI-Framework | React | 02 |
| Build | Vite | 02 |
| Routing | React Router (Hash-Routing) | 10 |
| Styling | Tailwind CSS + CSS-Variablen (Tokens) | 14 |
| UI-Primitive | Radix UI | 14 |
| Lokale DB | Dexie (IndexedDB) + dexie-react-hooks | 03, 13 |
| Flüchtiger Zustand | Zustand | 13 |
| Validierung | Zod | 11 |
| Markdown/Formeln | react-markdown, remark-gfm, remark-math, rehype-katex | 06 |
| Lernalgorithmus | ts-fsrs | 05 |
| PDF (optional, Zitatprüfung) | pdfjs-dist | 07 |
| KI-Karten | keine Bibliothek: Prompt-Vorlage + JSON-Import mit Zod | 16 |
| Backup | fflate (ZIP) | 11 |
| Diagramme | Recharts, eigene SVG-Heatmap | 14 |
| PWA | vite-plugin-pwa (Workbox) | 04 |
| Tests | Vitest, Testing Library, fake-indexeddb, Playwright, axe-core | [TESTING.md](TESTING.md) |
| Codequalität | ESLint, Prettier | – |
| CI/CD | GitHub Actions → GitHub Pages | 10 |

Neue Abhängigkeiten nur nach Rücksprache (siehe [CLAUDE.md](CLAUDE.md)).

---

## 4. Schichtenarchitektur

```mermaid
flowchart TB
    UI["UI-Schicht<br/>Seiten & Komponenten (React)"]
    APP["Anwendungsschicht<br/>Hooks & Services (Use Cases)"]
    DOM["Domänenschicht<br/>reine Logik: Scheduling, Warteschlange,<br/>Statistik, Import-Merge, Validierung"]
    DATA["Datenzugriffsschicht<br/>Repositories (Dexie)"]
    EXT["Adapter<br/>pdf.js · Zwischenablage · Dateisystem/Teilen"]
    IDB[("IndexedDB")]

    UI --> APP
    APP --> DOM
    APP --> DATA
    APP --> EXT
    DATA --> IDB
```

**Regeln:**

1. **UI** greift nie direkt auf Dexie, pdf.js oder die Zwischenablage zu – nur über Hooks/Services.
2. **Domänenschicht** ist frei von Seiteneffekten (kein Zugriff auf DB, Netzwerk, `Date.now()`; die aktuelle Zeit wird als Parameter übergeben) → vollständig unit-testbar.
3. **Repositories** kapseln alle Datenbankzugriffe einer Entität, inklusive Konsistenzregeln (kaskadierendes Löschen, Löschprotokoll, `updatedAt` setzen).
4. **Adapter** kapseln externe Systeme hinter Schnittstellen, damit sie in Tests ersetzt werden können.
5. Mehrschrittige Schreibvorgänge (z. B. „KI-Karten übernehmen“, „Review speichern“) laufen in **einer Dexie-Transaktion** – entweder alles oder nichts.

---

## 5. Ordnerstruktur

```
/
├── .github/workflows/        # CI: Lint, Tests, Build, Deployment
├── public/                   # Icons, Manifest-Bilder
├── src/
│   ├── app/                  # App-Einstieg, Router, Layout, Provider, Error Boundary
│   ├── features/             # fachliche Module (je: components/, hooks/, services/)
│   │   ├── decks/
│   │   ├── cards/            # Editor, Kartenliste, Duplizieren, Verschieben
│   │   ├── notes/
│   │   ├── tags/
│   │   ├── search/
│   │   ├── study/            # Lernsitzung, Sitzungsende
│   │   ├── dashboard/        # Dashboard & Statistiken
│   │   ├── documents/        # Quell-PDFs: Analyse (pdf.js-Worker), Dokumentliste
│   │   ├── ai-import/        # Assistent, Prompt-Vorlagen (versioniert), Import, Prüfung, Vorschau
│   │   ├── backup/           # Export, Import, Erinnerung
│   │   └── settings/
│   ├── domain/               # reine Logik: scheduling/, queue/, stats/, merge/, search/
│   ├── data/                 # db.ts (Schema), migrations/, repositories/
│   ├── shared/
│   │   ├── ui/               # Designsystem-Komponenten (Button, Dialog, …)
│   │   ├── markdown/         # Renderer, Media-Auflösung
│   │   ├── lib/              # Hilfsfunktionen (Datum, Normalisierung, Fehler)
│   │   └── i18n/             # deutsche Texte
│   └── styles/               # Tokens, globale Styles
├── tests/
│   ├── e2e/                  # Playwright
│   └── fixtures/             # Beispiel-PDFs, Backups, KI-Antworten
├── index.html
├── vite.config.ts
└── package.json
```

Tests für Unit- und Komponententests liegen **neben** dem getesteten Code (`*.test.ts(x)`).

---

## 6. Zentrale Abläufe

### 6.1 Review speichern

```mermaid
sequenceDiagram
    participant UI as Lernsitzung (UI)
    participant S as StudyService
    participant F as domain/scheduling (ts-fsrs)
    participant R as Repositories
    UI->>S: rate(cardId, rating, durationMs)
    S->>R: CardScheduling laden
    S->>F: nextState(scheduling, rating, now, params)
    F-->>S: neuer Zustand + Review-Log
    S->>R: Transaktion: CardScheduling aktualisieren + Review anlegen
    S-->>UI: nächste Karte aus Warteschlange
```

Die **Warteschlange** einer Sitzung (`domain/queue`) wird beim Start aus fälligen, lernenden und neuen Karten unter Beachtung der Tageslimits berechnet (F-STUDY-05) und nach jeder Bewertung fortgeschrieben. „Rückgängig“ (F-STUDY-09) stellt den gespeicherten Vorzustand aus dem Review wieder her und löscht das Review in einer Transaktion.

### 6.2 KI-Karten importieren

Vollständiger Ablauf in [AI.md](AI.md) §2. Architekturrelevant:

- Prompt-Erzeugung, Einlesen, Validierung, Bereinigung und Qualitätsprüfung sind **reine Funktionen** (`domain/` bzw. `features/ai-import/services`) und damit vollständig testbar.
- Nach dem Einlesen werden alle Karten sofort als Vorschläge (`AICardCandidate`) gespeichert (F-AI-10) – der Nutzer kann zwischen App und claude.ai wechseln oder die App schließen, ohne etwas zu verlieren. Das ist besonders auf Smartphones wichtig, die Seiten im Hintergrund beenden.
- Die Übernahme ausgewählter Vorschläge ist eine einzige Transaktion (Flashcard + CardScheduling + SourceReference je Karte).
- Kopieren nutzt die Clipboard API (`navigator.clipboard.writeText`); Einfügen erfolgt über ein normales Textfeld, damit keine Leseberechtigung für die Zwischenablage nötig ist. Adapter: `src/shared/lib/clipboard.ts` (meldet `false`, wenn der Browser das Kopieren verweigert; dann kopiert der Nutzer von Hand aus dem Prompt-Feld).
- Umsetzung (Phase 7): reine Funktionen in `src/domain/ai/` (Format, Einlesen, Bereinigung, Prüfungen, Dubletten), Prompt-Vorlagen in `src/features/ai-import/prompts/`, Repository `aiImportRepository`. Der offene Import steht in der URL (`#/ki-karten?import=<id>`), damit Neuladen und App-Wechsel ihn nicht verlieren; derselbe URL-Zustand hält den Update-Hinweis zurück (§7.2).

---

## 7. Offline-, PWA- und Plattformkonzept

### 7.1 Offline

- Der Service Worker speichert beim ersten Aufruf alle App-Dateien (JS, CSS, Schriften inkl. KaTeX, pdf.js-Worker, Icons) im Cache. Danach startet die App ohne Netz.
- Nutzerdaten liegen ohnehin lokal (IndexedDB) – keine Netzabhängigkeit.
- Die App hat keine Funktion, die Internet braucht; auch der KI-Import läuft offline (nur der Schritt in claude.ai findet außerhalb statt).

### 7.2 Updates

1. Bei jedem Start prüft der Service Worker im Hintergrund auf eine neue Version.
2. Liegt eine vor, zeigt die App einen Hinweis „Neue Version verfügbar – Jetzt aktualisieren“. Während einer Lernsitzung oder eines offenen KI-Imports erscheint der Hinweis erst danach.
3. Nach dem Neuladen führt Dexie ggf. **Schema-Migrationen** aus ([DATABASE.md](DATABASE.md) §7). Schlägt eine Migration fehl, bleibt die Datenbank im alten Zustand (Transaktion) und die App zeigt eine Fehlerseite mit der Möglichkeit, die Rohdaten zu exportieren.

### 7.3 Plattform-Besonderheiten

| Thema | Problem | Maßnahme |
|---|---|---|
| **iOS: Datenlöschung** | Safari kann Daten von Websites löschen, die einige Tage nicht genutzt wurden. Für zum Home-Bildschirm hinzugefügte Web-Apps gilt das nicht. | Hinweis beim ersten Start auf iOS: App über „Teilen → Zum Home-Bildschirm“ installieren (NF-PLAT-03). |
| **iOS: getrennte Speicher** | Daten im Safari-Tab und in der installierten Web-App sind voneinander getrennt. | Hinweis: ausschließlich die installierte App verwenden; Daten bei Bedarf per Backup übertragen. |
| **Speicher dauerhaft machen** | Browser dürfen IndexedDB bei Speicherknappheit räumen. | Beim ersten Speichern `navigator.storage.persist()` anfragen; Ergebnis in den Einstellungen anzeigen. |
| **Speichergrenzen** | Je nach Browser und freiem Speicher begrenzt; genaue Werte sind versionsabhängig. | Belegung über `navigator.storage.estimate()` anzeigen (F-BAK-09); Bilder komprimieren (NF-PERF-04); Quell-PDFs löschbar (F-AI-12); Fehler „Speicher voll“ verständlich behandeln. |
| **Dateiexport auf Mobilgeräten** | Downloads landen auf iOS nicht in einem gut auffindbaren Ordner. | Web Share API mit Datei (`navigator.share({ files })`), falls verfügbar; sonst Download (F-BAK-08). |
| **Firefox Desktop** | Keine PWA-Installation. | Nutzung im Tab; Funktionsumfang sonst gleich (NF-PLAT-02). |
| **App-Wechsel** | Beim Wechsel zwischen Lernapp und Claude-App kann das Smartphone die Lernapp im Hintergrund beenden. | Assistent-Zustand und eingelesene Vorschläge werden sofort gespeichert und beim Zurückkehren wiederhergestellt (§6.2). |

---

## 8. Sicherheitskonzept

| Bedrohung | Maßnahme |
|---|---|
| Eingeschleuster Code über Karteninhalte, Backups oder importierte KI-Antworten (XSS) | Kein Roh-HTML im Markdown (ADR-06); keine `dangerouslySetInnerHTML`; Backups und KI-Importe werden per Zod validiert und bereinigt. |
| Abfluss von Daten über externe Ressourcen (z. B. Bild-URL in einer KI-Antwort) | Nur `media:`-Bilder werden geladen; CSP verbietet externe Bilder und Verbindungen. |
| Kompromittierte Abhängigkeit | Keine Drittanbieter-Skripte zur Laufzeit, alle Abhängigkeiten im Bundle, Versionen gepinnt; `npm audit` in der CI; CSP verhindert Datenabfluss an fremde Hosts. |
| Prompt Injection über Dokumentinhalte | Siehe [AI.md](AI.md) §9. Die importierte Antwort kann nichts ausführen; sie wird validiert, bereinigt und vom Nutzer geprüft. |
| Datenverlust | Transaktionen, getestete Migrationen, Backup-Erinnerung, persistenter Speicher (§7.3). |

**Content Security Policy** (als `<meta http-equiv="Content-Security-Policy">` in `index.html`, Endfassung bei der Implementierung testen):

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:;
font-src 'self';
connect-src 'self';
worker-src 'self' blob:;
object-src 'none';
base-uri 'self';
form-action 'none';
```

`'unsafe-inline'` bei Styles ist nötig, weil KaTeX und einige UI-Primitive Inline-Styles setzen; Skripte bleiben streng eingeschränkt. `frame-ancestors` kann per `<meta>` nicht gesetzt werden (Einschränkung von GitHub Pages, geringes Risiko für eine App ohne Anmeldung).

---

## 9. Fehlerbehandlung und Logging

**Fehlerklassen** (`shared/lib/errors.ts`), jeweils mit deutscher Nutzermeldung und technischem Detail:

| Klasse | Beispiele | Verhalten |
|---|---|---|
| `ValidationError` | Pflichtfeld leer, ungültige Backup-Datei | Meldung am Feld bzw. im Dialog; keine Daten verändert. |
| `StorageError` | Speicher voll, Transaktion abgebrochen, Migration fehlgeschlagen | Meldung mit Handlungsvorschlag (Speicher freigeben, Backup exportieren). |
| `ImportError` | KI-Antwort kein gültiges JSON, falsches Format, neuere Formatversion | Meldung mit Ursache und Hinweis, was in claude.ai zu tun ist ([AI.md](AI.md) §5–6). |
| `UnexpectedError` | alles andere | Allgemeine Meldung + Möglichkeit, das Fehlerprotokoll zu exportieren. |

- **Error Boundaries** je Hauptbereich (Route): Ein Fehler in einem Bereich legt nicht die ganze App lahm.
- **Kein stilles Verschlucken** von Fehlern: Jeder `catch` meldet oder protokolliert.
- **Logging:** Eigener Logger mit Stufen `debug`, `info`, `warn`, `error`. Konsole in der Entwicklung; im Produktivbetrieb werden `warn`/`error` in einer begrenzten IndexedDB-Tabelle (`logs`, letzte 500 Einträge) gespeichert. Die Einträge enthalten **keine** Karteninhalte und keine Dokumenttexte. Export über die Einstellungen für die Fehlersuche. **Keine** Übertragung an externe Dienste.

---

## 10. Backup-Konzept (Überblick)

- Manuelles **Vollbackup** als ZIP (ADR-11) und **Deck-Export**.
- **Import** mit *Ersetzen* oder *Zusammenführen*; Zusammenführen nutzt UUIDs und `updatedAt` (ADR-15) und das Löschprotokoll.
- **Erinnerung** nach einstellbarem Intervall.
- Der Import wird vollständig validiert, **bevor** etwas geschrieben wird, und dann in einer Transaktion ausgeführt.

Details: [DATABASE.md](DATABASE.md) §8.

---

## 11. Spätere Synchronisierung (nicht in Version 1)

Vorbereitet durch UUIDs, `updatedAt` und Löschprotokoll. Mögliche spätere Varianten, jeweils **ohne eigenen Server**:

1. **Sync-Datei in einem Cloud-Speicher** (OneDrive, Google Drive, Dropbox) über deren Web-APIs mit OAuth – Zusammenführung mit derselben Logik wie beim Import.
2. **Direkte Übertragung im lokalen Netz** (WebRTC mit QR-Code-Kopplung).

Die Zusammenführungslogik (`domain/merge`) wird so geschrieben, dass sie für Import und spätere Synchronisierung gleich verwendet werden kann.

---

## 12. Offene Entscheidungen

| # | Frage | Empfehlung |
|---|---|---|
| O-1 | ~~Repository öffentlich oder privat?~~ | **Entschieden 2026-12-09:** öffentlich, Name `Lernapp`. |
| O-2 | ~~Verschlüsselung des API-Schlüssels~~ | **Entfallen** durch ADR-16. |
| O-3 | ~~Standardmodell für die KI-Funktionen~~ | **Entfallen** durch ADR-16 (Modellwahl erfolgt in claude.ai). |
| O-4 | ~~Diagrammbibliothek~~ | **Entschieden 2026-12-09:** Recharts (nur im Dashboard nachgeladen); Heatmap als eigene SVG-Komponente. |
| O-5 | ~~Branch `master` vs. `main`~~ | **Entschieden 2026-12-09:** Branch vor dem ersten Commit in `main` umbenannt. |

---

## 13. Risiken

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Datenverlust, weil kein Backup existiert | hoch | Backup-Erinnerung (F-BAK-05), Export früh in der Roadmap, persistenter Speicher. |
| iOS-Einschränkungen (Löschung, getrennte Speicher, Updates) | mittel | Installationshinweis; automatisierte WebKit-Tests. Kein iPhone zum manuellen Testen vorhanden → iOS-Verhalten bleibt ungeprüft ([TESTING.md](TESTING.md) §4.10). |
| Xiaomi/HyperOS beendet Apps im Hintergrund aggressiv (Akkusparen) | mittel | Assistent-Zustand und Vorschläge sofort speichern (§6.2); manueller Test des App-Wechsels auf dem Redmi; Hinweis in der Anleitung, die App in Chrome (nicht im Mi-Browser) zu installieren. |
| Fehlerhafte Schema-Migration | hoch | Migrationstests mit Fixture-Datenbanken; Migration in Transaktion. |
| Claude liefert ungültiges JSON oder falsche Seitenangaben | mittel | Tolerantes Einlesen, verständliche Fehlermeldungen, Zitatprüfung mit Quell-PDF, Vorschau durch den Nutzer. |
| Nutzungsgrenzen des Claude-Abos bei großen PDFs | niedrig | Kapitelweise Arbeit (≤ 30 Seiten je Chat), „Nächsten Abschnitt erstellen“. |
| Änderungen an ts-fsrs | mittel | Kapselung, Version gepinnt, Tests mit Referenzwerten. |
| Speichergrenzen bei vielen Bildern/PDFs | mittel | Komprimierung, Speicheranzeige, PDFs löschbar. |
| Zwei Geräte mit auseinanderlaufenden Daten | mittel | Klare Anleitung, Zusammenführen beim Import, später Sync. |
