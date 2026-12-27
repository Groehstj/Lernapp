# DATABASE.md – Datenmodell und lokale Datenspeicherung

> **Zweck:** Diese Datei dokumentiert die gesamte Datenhaltung: Entitäten, Beziehungen, Indizes, Konsistenzregeln, Migrationen und das Backup-Format.
> Grundlage sind die Entscheidungen in [ARCHITECTURE.md](ARCHITECTURE.md) (IndexedDB mit Dexie – ADR-03, UUIDs und Zeitstempel – ADR-15, Backup-Format – ADR-11).
>
> **Status:** Freigegeben (v2, 2026-12-09) · **Stand:** 2026-12-27 (Phase 8: V002 `documentFiles`, §4.9a, §7)

---

## 1. Grundsätze

1. **Speicherort:** Eine IndexedDB-Datenbank `lernapp` pro Gerät und Browser-Profil, verwaltet mit Dexie.
2. **Ein Nutzer:** Es gibt keine Benutzer-Entität und keine Mandantentrennung.
3. **IDs:** Jede Entität hat eine `id` vom Typ UUID v4 (String), auf dem Gerät erzeugt. Ausnahmen sind ausdrücklich genannt (`Settings`, `CardScheduling`, `DocumentPage`, `Deletion`, `AppLog`).
4. **Zeitstempel:** `number` = Millisekunden seit 1970-01-01 UTC. Lerntage werden bei Auswertungen mit lokaler Zeitzone und eingestellter Tagesgrenze berechnet, nie gespeichert.
5. **Änderungsverfolgung:** Jede vom Nutzer änderbare Entität hat `createdAt` und `updatedAt`. `updatedAt` wird **ausschließlich in den Repositories** gesetzt.
6. **Löschen:** Datensätze werden **physisch gelöscht**; jede Löschung einer synchronisierbaren Entität erzeugt einen Eintrag im Löschprotokoll (`Deletion`). So bleiben Abfragen einfach, und Import/Sync kann Löschungen trotzdem nachvollziehen.
7. **Keine Fremdschlüssel in der DB:** IndexedDB kennt keine Fremdschlüssel und Constraints. Referenzen sind normale Felder; ihre Gültigkeit sichern die Repositories (§5).
8. **Texte** werden in Unicode NFC gespeichert. Markdown ist das einzige Inhaltsformat.

**Notation der Datentypen:** `string`, `number` (Ganzzahl oder Gleitkomma), `boolean`, `Blob`, `T[]` (Array), `T | null` (optional). `UUID` = string im UUID-v4-Format. `Timestamp` = number (ms, UTC).

---

## 2. Entitäten im Überblick

| Entität | Tabelle | Zweck | Sync-relevant |
|---|---|---|---|
| Deck | `decks` | Karteikartensatz, hierarchisch | ja |
| Flashcard | `flashcards` | Karte mit Vorder-/Rückseite, Tags | ja |
| FlashcardNote | `flashcardNotes` | persönliche Notiz zu einer Karte (0..1) | ja |
| Tag | `tags` | Schlagwort | ja |
| Media | `media` | Bild einer Karte (Binärdaten) | ja |
| CardScheduling | `cardScheduling` | aktueller FSRS-Lernzustand einer Karte (1:1) | ja |
| StudySession | `studySessions` | eine Lernsitzung | ja |
| Review | `reviews` | einzelne Bewertung (Lernhistorie, nur anfügen) | ja |
| Document | `documents` | hinterlegtes Quell-PDF | ja (PDF-Datei optional) |
| DocumentPage | `documentPages` | lokal extrahierter Text je Seite | nein (neu erzeugbar) |
| SourceReference | `sourceReferences` | Quellenangabe einer Karte | ja |
| AIGeneration | `aiGenerations` | ein KI-Import (Prompt-Angaben + eingelesene Antwort) | ja |
| AICardCandidate | `aiCardCandidates` | importierte KI-Karte vor der Übernahme | nein |
| Settings | `settings` | App-Einstellungen (ein Datensatz) | ja (teilweise) |
| Deletion | `deletions` | Löschprotokoll | ja |
| AppLog | `logs` | technisches Fehlerprotokoll | nein |
| MigrationHistory | `migrationHistory` | Verlauf der ausgeführten Schema-Migrationen (Flyway-Stil) | nein |

**Begründung der zusätzlichen Entitäten** (über die Mindestliste hinaus):

- **Media** – Bilder (F-CARD-08) sind Binärdaten und gehören nicht in den Markdown-Text; eigene Tabelle hält Kartenabfragen schnell.
- **DocumentPage** – Der seitenweise Text wird für die Prüfung von Belegzitaten (F-AI-11) gebraucht; ohne ihn müsste das PDF bei jedem Import neu analysiert werden, und nach dem Löschen der PDF-Datei wäre keine Prüfung mehr möglich.
- **AICardCandidate** – Importierte Karten müssen vor der Übernahme gespeichert werden, damit App-Wechsel und Neuladen nichts verlieren (F-AI-10), dürfen aber nicht als echte Karten gelten (F-AI-08).
- **Deletion** – Löschprotokoll für Zusammenführen beim Import und spätere Synchronisierung (F-FUT-01).
- **AppLog** – lokales Fehlerprotokoll ([ARCHITECTURE.md](ARCHITECTURE.md) §9).

**Bedeutung von AIGeneration:** Da die Karten in claude.ai erzeugt werden, beschreibt eine `AIGeneration` einen **Importvorgang**: welche Angaben in die Prompt-Vorlage eingesetzt wurden, welche Prompt- und Formatversion galt und wie viele Karten eingelesen und übernommen wurden.

---

## 3. ER-Diagramm

```mermaid
erDiagram
    DECK ||--o{ DECK : "enthält Unterdecks"
    DECK ||--o{ FLASHCARD : "enthält"
    FLASHCARD ||--o| FLASHCARD_NOTE : "hat Notiz"
    FLASHCARD ||--|| CARD_SCHEDULING : "hat Lernzustand"
    FLASHCARD }o--o{ TAG : "ist getaggt mit"
    FLASHCARD ||--o{ MEDIA : "enthält Bilder"
    FLASHCARD ||--o{ REVIEW : "wird bewertet in"
    STUDY_SESSION ||--o{ REVIEW : "umfasst"
    FLASHCARD ||--o{ SOURCE_REFERENCE : "belegt durch"
    DOCUMENT ||--o{ SOURCE_REFERENCE : "ist Quelle für"
    DOCUMENT ||--o{ DOCUMENT_PAGE : "besteht aus"
    DOCUMENT |o--o{ AI_GENERATION : "prüft Zitate von"
    AI_GENERATION ||--o{ AI_CARD_CANDIDATE : "liest ein"
    AI_GENERATION ||--o{ FLASHCARD : "Herkunft von"

    DECK {
        UUID id PK
        UUID parentId FK "null = oberste Ebene"
        string name
    }
    FLASHCARD {
        UUID id PK
        UUID deckId FK
        string front
        string back
        UUIDs tagIds "N:M zu Tag"
        string origin
    }
    FLASHCARD_NOTE {
        UUID id PK
        UUID flashcardId FK "eindeutig"
        string content
    }
    CARD_SCHEDULING {
        UUID flashcardId PK
        number state
        Timestamp due
        number stability
        number difficulty
    }
    REVIEW {
        UUID id PK
        UUID flashcardId FK
        UUID sessionId FK
        number rating
        Timestamp reviewedAt
    }
    DOCUMENT {
        UUID id PK
        string fileName
        number pageCount
    }
    SOURCE_REFERENCE {
        UUID id PK
        UUID flashcardId FK
        UUID documentId FK
        number pageStart
        number pageEnd
    }
    AI_GENERATION {
        UUID id PK
        UUID documentId FK "optional"
        string documentTitle
        string promptVersion
        string status
    }
```

---

## 4. Entitäten im Detail

Kennzeichnung: **PK** = Primärschlüssel, **FK** = Referenz auf andere Entität, **Pflicht** = darf nicht leer/null sein.

### 4.1 Deck (`decks`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `parentId` | UUID \| null | ✔ | **FK → Deck**; `null` = oberste Ebene |
| `name` | string | ✔ | 1–100 Zeichen, getrimmt |
| `nameNormalized` | string | ✔ | `name` klein, ohne Akzente – für Eindeutigkeit (F-DECK-06) |
| `description` | string | – | Markdown, max. 2 000 Zeichen |
| `sortOrder` | number | ✔ | Reihenfolge unter Geschwistern |
| `createdAt` | Timestamp | ✔ | |
| `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `parentId`, `[parentId+nameNormalized]`
- **Kardinalität:** Deck 1 — 0..n Unterdecks; Deck 1 — 0..n Flashcards.
- **Regeln:** Kein Zyklus (ein Deck darf nicht Vorfahre seiner selbst werden). `[parentId+nameNormalized]` eindeutig (in der Anwendung geprüft).

### 4.2 Flashcard (`flashcards`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `deckId` | UUID | ✔ | **FK → Deck** |
| `front` | string | ✔ | Markdown, 1–20 000 Zeichen |
| `back` | string | ✔ | Markdown, 1–20 000 Zeichen |
| `tagIds` | UUID[] | ✔ | **FK → Tag** (N:M), leer erlaubt, keine Duplikate |
| `cardType` | string | ✔ | `"basic"` in Version 1; vorbereitet für weitere Lernmodi (F-FUT-02) |
| `origin` | string | ✔ | `"manual"` \| `"ai"` \| `"import"` \| `"duplicate"` |
| `aiGenerationId` | UUID \| null | ✔ | **FK → AIGeneration**, nur bei `origin = "ai"` |
| `createdAt` | Timestamp | ✔ | |
| `updatedAt` | Timestamp | ✔ | Nur bei Änderung von Inhalt, Deck oder Tags |

- **Indizes:** `deckId`, `*tagIds` (Mehrfachindex: ein Eintrag pro Tag), `origin`, `aiGenerationId`, `updatedAt`
- **N:M Flashcard–Tag:** als Array `tagIds` mit Mehrfachindex umgesetzt, statt Zwischentabelle. Abfrage „alle Karten mit Tag X“ nutzt den Index direkt.
- **Bild-Referenzen** stehen im Markdown als `![Beschreibung](media:<mediaId>)`.

### 4.3 FlashcardNote (`flashcardNotes`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `flashcardId` | UUID | ✔ | **FK → Flashcard**, **eindeutig** |
| `content` | string | ✔ | Markdown, 1–10 000 Zeichen |
| `createdAt` | Timestamp | ✔ | |
| `updatedAt` | Timestamp | ✔ | |

- **Index:** `&flashcardId` (eindeutiger Index – Dexie erzwingt hier Eindeutigkeit)
- **Kardinalität:** Flashcard 1 — 0..1 FlashcardNote (F-NOTE-01).
- **Warum eigene Tabelle statt Feld in Flashcard?** Getrennte Speicherung von der Antwort (F-NOTE-02), eigener Änderungszeitpunkt (Bearbeiten der Notiz ändert nicht `Flashcard.updatedAt`, F-NOTE-05) und beim Zusammenführen unabhängig von Kartenänderungen.
- **Leere Notiz:** Wird der Inhalt geleert, wird der Datensatz gelöscht (kein leerer Datensatz).

### 4.4 Tag (`tags`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `name` | string | ✔ | 1–50 Zeichen, keine Kommas |
| `nameNormalized` | string | ✔ | klein, ohne Akzente |
| `createdAt` | Timestamp | ✔ | |
| `updatedAt` | Timestamp | ✔ | |

- **Index:** `&nameNormalized` (eindeutig, F-TAG-02)

### 4.5 Media (`media`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `flashcardId` | UUID | ✔ | **FK → Flashcard** (Besitzer) |
| `data` | ArrayBuffer | ✔ | komprimiertes Bild (Bytes; Typ steht in `mimeType`) |
| `mimeType` | string | ✔ | `image/webp`, `image/jpeg`, `image/png`, `image/gif` |
| `fileName` | string | – | ursprünglicher Dateiname |
| `width` / `height` | number | ✔ | Pixel nach Komprimierung |
| `sizeBytes` | number | ✔ | max. 2 MB (NF-PERF-04) |
| `createdAt` | Timestamp | ✔ | |

- **Index:** `flashcardId`
- **Besitz:** Jedes Bild gehört genau einer Karte. Beim Duplizieren werden Bilder **kopiert** (neue IDs, Referenzen im Markdown ersetzt) – so ist Löschen immer eindeutig.
- **Unveränderlich:** Ein Bild wird nie geändert, nur ersetzt (neue ID). Deshalb kein `updatedAt`; beim Zusammenführen (§8.4) ist ein Bild mit gleicher `id` immer identisch.
- **Verwaiste Bilder:** Beim Speichern einer Karte werden Bilder des Besitzers gelöscht, die im Markdown nicht mehr referenziert sind.
- **Entscheidung (2026-12-15, Phase 4):** `data` wird als `ArrayBuffer` gespeichert. Die ursprüngliche Annahme (Blobs funktionieren überall) hat sich in den Tests nicht bestätigt: Die WebKit-Builds von Playwright (Windows und Linux) können keine Blobs in IndexedDB speichern, ArrayBuffer dagegen in allen Browsern. Für die Anzeige erzeugt die App daraus zur Laufzeit einen Blob mit `blob:`-URL. Keine Migration nötig, da vor Phase 4 keine Bilder gespeichert wurden; das Tabellenschema (Indizes) ist unverändert.

### 4.6 CardScheduling (`cardScheduling`) – Lernzustand

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `flashcardId` | UUID | ✔ | **PK** und **FK → Flashcard** (1:1) |
| `state` | number | ✔ | 0 = Neu, 1 = Lernend, 2 = Wiederholung, 3 = Neu lernend (nach Fehler) |
| `due` | Timestamp | ✔ | nächster Fälligkeitszeitpunkt; bei neuen Karten = Erstellzeitpunkt |
| `stability` | number | ✔ | FSRS-Stabilität (Tage) |
| `difficulty` | number | ✔ | FSRS-Schwierigkeit (1–10; `0` bei noch nie bewerteten Karten, wie ts-fsrs es speichert) |
| `elapsedDays` | number | ✔ | Tage seit letzter Wiederholung |
| `scheduledDays` | number | ✔ | geplantes Intervall in Tagen |
| `learningSteps` | number | ✔ | aktueller Kurzintervall-Schritt (Lern-/Neulernphase) |
| `reps` | number | ✔ | Anzahl Wiederholungen |
| `lapses` | number | ✔ | Anzahl Fehler nach Erreichen der Wiederholungsphase |
| `lastReview` | Timestamp \| null | ✔ | Zeitpunkt der letzten Bewertung |
| `newPosition` | number | ✔ | Reihenfolge neuer Karten (aufsteigend gelernt) |
| `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `due`, `state`, `[state+due]`, `[state+newPosition]`
- **Warum getrennt von Flashcard?** Inhalt und Lernzustand ändern sich unabhängig (F-CARD-02); Deck-Export ohne Lernfortschritt (F-BAK-06) und Zurücksetzen (F-CARD-13) betreffen nur diese Tabelle; beim Zusammenführen gelten andere Regeln (§8.4).
- **Felder** entsprechen dem Kartenmodell von `ts-fsrs` 5.4.2 (ADR-05); keine Schemaänderung nötig. Bei Abweichungen in der gewählten Bibliotheksversion wird dieses Dokument angepasst; die Abbildung liegt ausschließlich in `domain/scheduling`.
- **Abfrage fälliger Karten eines Decks:** Karten-IDs des Decks inkl. Unterdecks ermitteln (`flashcards.deckId`), dann `cardScheduling` per `bulkGet` laden und nach `due` filtern. Bei ≤ 10 000 Karten ausreichend schnell; ein redundantes `deckId` in `CardScheduling` wird bewusst vermieden (Konsistenzrisiko beim Verschieben).

### 4.7 StudySession (`studySessions`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `deckId` | UUID \| null | ✔ | **FK → Deck**; `null` = alle Decks |
| `tagIds` | UUID[] | ✔ | Tag-Filter der Sitzung (F-TAG-04), leer = kein Filter |
| `startedAt` | Timestamp | ✔ | |
| `endedAt` | Timestamp \| null | ✔ | `null` = läuft noch oder nicht ordnungsgemäß beendet; wird durch Rückgängig vom Sitzungsende-Bildschirm wieder `null` |
| `updatedAt` | Timestamp | ✔ | |

- **Index:** `startedAt`
- Kennzahlen (Anzahl, Verteilung, Dauer) werden aus den zugehörigen Reviews berechnet, nicht redundant gespeichert.

### 4.8 Review (`reviews`) – Lernhistorie

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `flashcardId` | UUID | ✔ | **FK → Flashcard** (darf auf gelöschte Karte zeigen, siehe Regel) |
| `sessionId` | UUID \| null | ✔ | **FK → StudySession** |
| `rating` | number | ✔ | 1 = Again, 2 = Hard, 3 = Good, 4 = Easy |
| `reviewedAt` | Timestamp | ✔ | |
| `durationMs` | number | ✔ | Zeit vom Anzeigen bis zur Bewertung, gekappt bei 10 min |
| `stateBefore` | number | ✔ | Zustand vor der Bewertung |
| `dueBefore` | Timestamp | ✔ | |
| `stabilityBefore` | number | ✔ | |
| `difficultyBefore` | number | ✔ | |
| `elapsedDays` | number | ✔ | |
| `lastElapsedDays` | number | ✔ | |
| `scheduledDays` | number | ✔ | Intervall nach der Bewertung |
| `learningStepsBefore` | number | ✔ | |
| `schedulerVersion` | string | ✔ | Version von ts-fsrs bei der Bewertung |

- **Indizes:** `flashcardId`, `sessionId`, `reviewedAt`, `[flashcardId+reviewedAt]`
- **Nur anfügen:** Reviews werden nie geändert. Einzige Löschung: „Rückgängig“ (F-STUDY-09) innerhalb der laufenden Sitzung bzw. vom Sitzungsende-Bildschirm.
- **Vorzustand** wird gespeichert, damit „Rückgängig“ exakt wiederherstellen kann und eine spätere Parameteroptimierung (F-FSRS-05) möglich ist.
- **Bewusste Ausnahme von der Referenzintegrität:** Beim Löschen einer Karte bleiben ihre Reviews erhalten, damit Streak, Heatmap und Langzeitstatistik (F-DASH-02/03) stabil bleiben. Auswertungen, die Karteninhalte brauchen, überspringen Reviews ohne Karte.
- **Erwartete Größe:** ca. 100 000 Datensätze nach mehreren Jahren (NF-PERF-01).

### 4.9 Document (`documents`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `fileName` | string | ✔ | |
| `title` | string | ✔ | aus PDF-Metadaten oder Dateiname, editierbar |
| `pageCount` | number | ✔ | |
| `sizeBytes` | number | ✔ | |
| `sha256` | string | ✔ | Prüfsumme, erkennt erneuten Upload derselben Datei |
| `file` | null | ✔ | **veraltet seit V002**, immer `null`; die Bytes liegen in `documentFiles` (§4.9a). Entfernen frühestens mit V004 (§7 Regel 7). |
| `scannedPageCount` | number | ✔ | Seiten ohne Textebene |
| `status` | string | ✔ | `"analyzing"` \| `"ready"` \| `"error"` |
| `createdAt` / `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `createdAt`, `sha256`
- **Entscheidung (2026-12-27, Phase 8):** Die PDF-Bytes liegen nicht mehr im Dokument, sondern in der eigenen Tabelle `documentFiles` (§4.9a, Migration V002). Grund: Dokumentliste, Auswahl und Detailseite lesen die Dokumente per Live-Abfrage; mit den Bytes im Datensatz würde jedes Mal jedes PDF (bis 50 MB) in den Speicher geladen. Ob eine Datei vorhanden ist, ermittelt das Repository über einen Zähler, ohne die Bytes zu lesen.
- `status`: Die Analyse läuft vollständig, bevor gespeichert wird; angelegte Dokumente haben deshalb immer `"ready"`. `"analyzing"` und `"error"` bleiben im Schema für eine spätere Hintergrundanalyse.

### 4.9a DocumentFile (`documentFiles`, ab V002)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `documentId` | UUID | ✔ | **PK**, **FK → Document** (1:0..1) |
| `data` | ArrayBuffer | ✔ | Original-PDF (Bytes) |

- Kein Eintrag, wenn der Nutzer die PDF-Datei gelöscht hat (F-AI-12) oder das Dokument aus einem Backup ohne PDFs stammt.
- `ArrayBuffer` statt Blob wie bei `Media.data` (§4.5): Die WebKit-Builds von Playwright können keine Blobs in IndexedDB speichern (in den E2E-Tests mit Safari/iPhone nachgewiesen: `UnknownError`).
- **Wird nicht exportiert** (bis Phase 9; dann optional als `documents/<id>.pdf`, §8.1). Gerätelokal wie `documentPages`.

### 4.10 DocumentPage (`documentPages`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | string | ✔ | **PK**, zusammengesetzt `"<documentId>:<pageNumber>"` |
| `documentId` | UUID | ✔ | **FK → Document** |
| `pageNumber` | number | ✔ | 1-basiert, physische Seite im PDF |
| `pageLabel` | string \| null | ✔ | gedruckte Seitenbezeichnung, falls im PDF hinterlegt (z. B. „iv“, „12“) |
| `text` | string | ✔ | extrahierter Text (leer bei Scan) |
| `hasTextLayer` | boolean | ✔ | `false` = Scan, Zitate nicht prüfbar |

- **Index:** `documentId`
- **Wird nicht exportiert** (aus dem PDF neu erzeugbar; spart Platz). Ist die PDF-Datei gelöscht, bleiben die Seitentexte für die Quellenprüfung erhalten.
- Fehlen die Seitentexte (Dokument aus einem Backup wiederhergestellt), prüft die App keine Zitate gegen dieses Dokument; wählt der Nutzer das PDF erneut (gleiche Prüfsumme), wird es neu analysiert.

### 4.11 *entfallen* (DocumentSection – Kapitelerkennung erfolgt in claude.ai, ADR-16)

### 4.12 SourceReference (`sourceReferences`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `flashcardId` | UUID | ✔ | **FK → Flashcard** |
| `documentId` | UUID \| null | ✔ | **FK → Document**; `null`, wenn Dokument gelöscht |
| `documentTitle` | string | ✔ | Kopie des Titels – Quelle bleibt lesbar, auch wenn das Dokument gelöscht wird |
| `topic` | string \| null | ✔ | Thema aus dem Import |
| `pageStart` / `pageEnd` | number \| null | ✔ | physische Seiten; `null`, wenn Claude keine angegeben hat |
| `pageLabel` | string \| null | ✔ | gedruckte Seitenbezeichnung für die Anzeige (nur mit Quell-PDF) |
| `quote` | string \| null | ✔ | Belegzitat, max. 300 Zeichen |
| `verified` | boolean | ✔ | Zitat wurde im Seitentext gefunden (AI.md §7); `false` ohne Quell-PDF |
| `createdAt` / `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `flashcardId`, `documentId`
- **Kardinalität:** Flashcard 1 — 0..n SourceReference (meist 1).

### 4.13 AIGeneration (`aiGenerations`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `documentId` | UUID \| null | ✔ | **FK → Document**, falls ein Quell-PDF hinterlegt wurde |
| `documentTitle` | string | ✔ | Eingabe in der Prompt-Vorlage |
| `pageRange` | string \| null | ✔ | z. B. `"31-58"` |
| `focus` | string \| null | ✔ | optionaler Themenschwerpunkt |
| `density` | string | ✔ | `"low"` \| `"medium"` \| `"high"` |
| `promptId` / `promptVersion` | string | ✔ | Version der verwendeten Prompt-Vorlage (AI.md §3.4) |
| `formatVersion` | number \| null | ✔ | aus der importierten Antwort |
| `targetDeckId` | UUID \| null | ✔ | **FK → Deck**, in der Vorschau gewählt |
| `targetTagIds` | UUID[] | ✔ | |
| `status` | string | ✔ | `"awaiting_response"` (Prompt kopiert) \| `"reviewing"` (eingelesen) \| `"completed"` \| `"discarded"` |
| `responseComplete` | boolean \| null | ✔ | Feld `complete` der Antwort |
| `responseNotes` | string \| null | ✔ | Feld `notes` der Antwort |
| `candidateCount` / `acceptedCount` | number | ✔ | |
| `createdAt` / `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `documentId`, `createdAt`, `status`
- Wird **nicht gelöscht**, wenn Dokument oder Karten gelöscht werden – dient der Nachvollziehbarkeit (welche Karten stammen aus welchem Import). Die Rohantwort wird **nicht** dauerhaft gespeichert, nur die eingelesenen Vorschläge.

### 4.14 AICardCandidate (`aiCardCandidates`)

| Feld | Typ | Pflicht | Beschreibung |
|---|---|---|---|
| `id` | UUID | ✔ | **PK** |
| `generationId` | UUID | ✔ | **FK → AIGeneration** |
| `position` | number | ✔ | Reihenfolge in der Antwort |
| `front` / `back` | string | ✔ | vom Nutzer bearbeitbar |
| `topic` | string \| null | ✔ | |
| `pageStart` / `pageEnd` | number \| null | ✔ | |
| `quote` | string \| null | ✔ | |
| `quoteVerified` | boolean | ✔ | |
| `qualityIssues` | string[] | ✔ | Codes, z. B. `"SOURCE_NOT_FOUND"`, `"DUPLICATE"`, `"INVALID"` (AI.md §8) |
| `validationErrors` | string[] | ✔ | bei `INVALID`: welche Felder verletzt sind |
| `status` | string | ✔ | `"pending"` \| `"selected"` \| `"rejected"` \| `"accepted"` |
| `edited` | boolean | ✔ | vom Nutzer geändert |
| `acceptedFlashcardId` | UUID \| null | ✔ | nach Übernahme |
| `createdAt` / `updatedAt` | Timestamp | ✔ | |

- **Indizes:** `generationId`, `[generationId+status]`
- Übernommene und verworfene Vorschläge werden 30 Tage nach Abschluss des Imports automatisch entfernt.

### 4.15 Settings (`settings`)

Genau **ein** Datensatz mit `id = "app"`.

| Feld | Typ | Standard | Anforderung |
|---|---|---|---|
| `theme` | `"system"` \| `"light"` \| `"dark"` | `"system"` | F-SET-01 |
| `newCardsPerDay` | number | 20 | F-GOAL-01 |
| `reviewsPerDay` | number | 200 | F-GOAL-01 |
| `dayStartHour` | number (0–23) | 4 | F-GOAL-02 |
| `dailyGoal` | number \| null | null (= fällige + Limit neu) | F-GOAL-03 |
| `desiredRetention` | number (0,70–0,97) | 0,90 | F-FSRS-02 |
| `maximumIntervalDays` | number | 36 500 | F-FSRS-03 |
| `enableFuzz` | boolean | true | F-FSRS-04 |
| `fsrsParameters` | number[] \| null | null (= Standard der Bibliothek) | F-FSRS-05 |
| `fsrsParametersVersion` | string \| null | null | ADR-05 |
| `aiDefaultDensity` | `"low"` \| `"medium"` \| `"high"` | `"medium"` | F-SET-03 |
| `aiDuplicateThreshold` | number (0,5–1,0) | 0,85 | F-SET-03 |
| `backupReminderDays` | number | 7 | F-BAK-05 |
| `lastBackupAt` | Timestamp \| null | null | F-BAK-09 |
| `deviceId` | UUID | beim ersten Start erzeugt | Herkunft im Backup, späterer Sync |
| `onboardingDone` | boolean | false | iOS-/Installationshinweis |
| `updatedAt` | Timestamp | | |

Beim Export enthalten; beim Import im Modus *Zusammenführen* werden nur Lernparameter übernommen, nicht `deviceId`, `lastBackupAt`, `onboardingDone`.

### 4.16 *entfallen* (Secret – kein API-Schlüssel mehr, ADR-16)

### 4.17 Deletion (`deletions`) – Löschprotokoll

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | string | **PK**, `"<entityType>:<entityId>"` |
| `entityType` | string | z. B. `"flashcard"`, `"deck"`, `"tag"` |
| `entityId` | string | |
| `deletedAt` | Timestamp | |

- **Index:** `deletedAt`
- Einträge werden nach 365 Tagen entfernt (Annahme: zwischen zwei Importen/Syncs vergeht weniger Zeit).

### 4.18 AppLog (`logs`)

| Feld | Typ | Beschreibung |
|---|---|---|
| `id` | number | **PK**, automatisch hochgezählt |
| `level` | `"warn"` \| `"error"` | |
| `code` | string | Fehlerklasse/-code |
| `message` | string | ohne Nutzerinhalte und ohne Schlüssel |
| `context` | string \| null | technische Details (JSON) |
| `appVersion` | string | |
| `createdAt` | Timestamp | |

Begrenzung auf die letzten 500 Einträge.

### 4.19 MigrationHistory (`migrationHistory`) – Migrationsverlauf

Entspricht der Verlaufstabelle von Flyway (`flyway_schema_history`), siehe §7.

| Feld | Typ | Beschreibung |
|---|---|---|
| `version` | number | **PK**, Schemaversion (1, 2, …) |
| `description` | string | Beschreibung aus der Migrationsdatei |
| `script` | string | Dateiname, z. B. `V001__initial_schema` |
| `appliedAt` | Timestamp | Zeitpunkt der Ausführung auf diesem Gerät |
| `appVersion` | string | App-Version, die die Migration ausgeführt hat |
| `kind` | `"install"` \| `"upgrade"` | `install` = bei Neuinstallation direkt im aktuellen Schema angelegt, `upgrade` = Daten wurden tatsächlich migriert |

- Wird nie geändert oder gelöscht, nicht exportiert und beim Import nicht überschrieben (gerätebezogen).

---

## 5. Konsistenzregeln

Da IndexedDB keine Fremdschlüssel kennt, setzen die **Repositories** folgende Regeln durch. Jede Regel wird in **einer Dexie-Transaktion** ausgeführt und ist getestet ([TESTING.md](TESTING.md)).

### 5.1 Anlegen

| Aktion | Regel |
|---|---|
| Karte anlegen | Deck muss existieren; Tags müssen existieren; im selben Schritt wird `CardScheduling` mit `state = 0` angelegt (jede Karte hat **immer** genau einen Lernzustand). |
| Notiz anlegen | Karte muss existieren; es darf noch keine Notiz geben. |
| Deck anlegen/verschieben | Elterndeck muss existieren; kein Zyklus; Name unter Geschwistern eindeutig. |
| Tag anlegen | `nameNormalized` eindeutig – existiert er, wird der vorhandene Tag verwendet. |
| KI-Karten übernehmen | Pro ausgewähltem Vorschlag: Flashcard + CardScheduling + SourceReference anlegen, Vorschlag auf `accepted` setzen, `acceptedCount` erhöhen – alles in einer Transaktion. |

### 5.2 Löschen (Kaskaden)

| Gelöscht wird | Mitgelöscht | Erhalten bleibt |
|---|---|---|
| **Deck** | alle Unterdecks (rekursiv) und deren Karten inkl. aller Kartenabhängigkeiten | Reviews, StudySessions (`deckId` zeigt dann ins Leere) |
| **Flashcard** | FlashcardNote, CardScheduling, Media, SourceReferences | Reviews (§4.8); AICardCandidate.`acceptedFlashcardId` bleibt als Hinweis |
| **Tag** | Tag-ID aus allen `Flashcard.tagIds` (Karten erhalten `updatedAt`) | Karten |
| **Document** | DocumentPages | SourceReferences (`documentId := null`, Titel bleibt als Kopie), AIGenerations (`documentId := null`), AICardCandidates, Karten |
| **AIGeneration verwerfen** | alle noch nicht übernommenen AICardCandidates; Status `discarded` | AIGeneration selbst, übernommene Karten |
| **Nur PDF-Datei** (F-AI-12) | `Document.file := null` | alles andere |

Jede Löschung einer synchronisierbaren Entität (Tabelle §2, Spalte „Sync-relevant“) schreibt einen `Deletion`-Eintrag.

### 5.3 Ändern

- `updatedAt` wird bei jeder inhaltlichen Änderung gesetzt – ausschließlich im Repository.
- Karte verschieben ändert nur `deckId` (+ `updatedAt`); Lernzustand, Notiz und Historie bleiben (F-NOTE-06).
- Lernfortschritt zurücksetzen (F-CARD-13) setzt `CardScheduling` auf den Neu-Zustand; Reviews bleiben.
- Review speichern aktualisiert `CardScheduling` und legt `Review` in **derselben** Transaktion an.

### 5.4 Validierung

Vor jedem Schreiben werden Eingaben mit **Zod-Schemas** geprüft (Längen, Wertebereiche, Formate). Die Schemas liegen zentral in `src/data/schemas/` und werden auch für den Import (§8) verwendet.

---

## 6. Dexie-Schemadefinition (Version 1)

Indizes in Dexie-Notation (`&` = eindeutig, `*` = Mehrfachindex, `[a+b]` = zusammengesetzt). Nicht aufgeführte Felder werden gespeichert, aber nicht indiziert.

```ts
db.version(1).stores({
  decks:            'id, parentId, [parentId+nameNormalized]',
  flashcards:       'id, deckId, *tagIds, origin, aiGenerationId, updatedAt',
  flashcardNotes:   'id, &flashcardId',
  tags:             'id, &nameNormalized',
  media:            'id, flashcardId',
  cardScheduling:   'flashcardId, due, state, [state+due], [state+newPosition]',
  studySessions:    'id, startedAt',
  reviews:          'id, flashcardId, sessionId, reviewedAt, [flashcardId+reviewedAt]',
  documents:        'id, createdAt, sha256',
  documentPages:    'id, documentId',
  sourceReferences: 'id, flashcardId, documentId',
  aiGenerations:    'id, documentId, createdAt, status',
  aiCardCandidates: 'id, generationId, [generationId+status]',
  settings:         'id',
  deletions:        'id, deletedAt',
  logs:             '++id, createdAt',
  migrationHistory: 'version',
});
```

Diese Definition steht in der Migrationsdatei `src/data/migrations/V001__initial_schema.ts` (§7), nicht direkt in `db.ts`. Version 2 ergänzt `documentFiles: 'documentId'` (`V002__add_document_files.ts`).

---

## 7. Schemaversionierung und Migrationen

Migrationen folgen den **Konventionen von Flyway** (Entscheidung des Nutzers, 2026-12-09). Flyway selbst ist nicht einsetzbar, weil es eine Server-Datenbank voraussetzt (ADR-01, ADR-03); umgesetzt wird es mit Dexie-Versionen.

1. **Eine Datei je Migration:** `src/data/migrations/V<NNN>__<beschreibung>.ts` (dreistellige Version, zwei Unterstriche, snake_case), z. B. `V002__add_card_type.ts`. Jede Datei exportiert ein Objekt `{ version, description, stores, upgrade? }`.
2. **Registrierung:** `src/data/migrations/index.ts` listet alle Migrationen in aufsteigender Reihenfolge; `db.ts` registriert sie als `db.version(version).stores(stores).upgrade(upgrade)`. Ein Test prüft: Versionen lückenlos ab 1, eindeutig, aufsteigend, Dateiname passt zu Version und Beschreibung.
3. **Unveränderlich:** Eine veröffentlichte Migration wird **nie** geändert, nur durch eine neue ergänzt (wie Flyway-Checksummen; geprüft im Review).
4. **Transaktion:** Datenumwandlungen in `upgrade(tx => …)` laufen in einer Transaktion: Bei Fehlern bleibt der alte Stand erhalten.
5. **Verlauf:** Jede ausgeführte Migration schreibt in derselben Transaktion einen Eintrag in `migrationHistory` (§4.19). Bei einer Neuinstallation legt Dexie direkt das neueste Schema an; dann werden alle Versionen mit `kind = "install"` eingetragen.
6. **Test je Migration:** Fixture-Datenbank im alten Stand → Migration → Prüfung aller betroffenen Datensätze und des Verlaufseintrags ([TESTING.md](TESTING.md)).
7. Migrationen dürfen **keine Nutzerdaten verwerfen**. Felder werden höchstens als veraltet markiert und frühestens zwei Versionen später entfernt.
8. Das Backup-Format (§8) ist unabhängig versioniert; ein Import älterer Backups muss in neueren App-Versionen funktionieren.

| Version | Datei | Datum | Änderung |
|---|---|---|---|
| 1 | `V001__initial_schema.ts` | 2026-12-09 | Erstes Schema (§6), inkl. `migrationHistory` |
| 2 | `V002__add_document_files.ts` | 2026-12-27 | Neue Tabelle `documentFiles: 'documentId'` (§4.9a); vorhandene `documents.file` werden dorthin verschoben, das Feld bleibt als veraltet (`null`) |

---

## 8. Backup und Wiederherstellung

### 8.1 Dateiformat

Dateiname: `lernapp-backup-YYYY-MM-DD-HHmm.zip` (Deck-Export: `lernapp-deck-<deckname>-YYYY-MM-DD.zip`).

```
manifest.json
data/
  decks.json
  flashcards.json
  flashcardNotes.json
  tags.json
  media.json                   # Bild-Metadaten (ohne Binärdaten), Bytes unter media/
  cardScheduling.json          # beim Deck-Export ohne Lernfortschritt nicht enthalten
  studySessions.json           # nur Vollbackup
  reviews.json                 # nur Vollbackup bzw. Deck-Export mit Lernfortschritt
  documents.json               # Metadaten, ohne Blob
  sourceReferences.json
  aiGenerations.json           # nur Vollbackup
  settings.json                # nur Vollbackup
  deletions.json               # nur Vollbackup
media/
  <mediaId>.<ext>
documents/                     # nur wenn „PDFs einschließen“ gewählt
  <documentId>.pdf
```

**manifest.json:**

```json
{
  "format": "lernapp-backup",
  "formatVersion": 1,
  "scope": "full",
  "appVersion": "1.0.0",
  "schemaVersion": 1,
  "exportedAt": 1765290000000,
  "deviceId": "…",
  "includesScheduling": true,
  "includesDocuments": false,
  "rootDeckIds": [],
  "counts": { "decks": 12, "flashcards": 840, "reviews": 15230, "media": 37 }
}
```

`settings.json` enthält das eine Einstellungsobjekt statt eines Arrays. Fehlende Tabellendateien gelten beim Import als leere Tabelle. PDF-Dateien enthält das Backup nur, wenn der Nutzer „Quell-PDFs einschließen“ wählt (`includesDocuments: true`, Dateien unter `documents/<documentId>.pdf`, ohne erneute Kompression). Beim Import muss jede PDF-Datei zu einem Dokument des Backups gehören und dessen `sizeBytes` und `sha256` haben, sonst wird abgelehnt. Ein Deck-Export wird nie per „Ersetzen“ eingespielt und ein Vollbackup nie als Deck (Prüfung im Dienst). Wiederhergestellte PDFs werden nur für Dokumente ohne lokale Datei gespeichert und danach im Hintergrund nacheinander analysiert (Seitentexte, §4.10). Ein Deck-Export enthält nie PDF-Dateien, aber die Dokument-Metadaten seiner Quellenangaben.

`scope` ist `"full"` oder `"deck"`. Nicht enthalten: `logs`, `migrationHistory`, `documentPages`, `documentFiles` (außer als `documents/`), `aiCardCandidates` (offene Importe sind gerätelokal).

**Deck-Export (F-BAK-06, umgesetzt in Phase 9):** `rootDeckIds` nennt das exportierte Deck; enthalten sind seine Unterdecks, deren Karten mit Notizen, Bildern und Quellenangaben, die von den Karten verwendeten Tags und die Dokument-Metadaten der Quellenangaben; Lernzustände und Reviews nur „mit Lernfortschritt“ (`includesScheduling`). Nicht enthalten: Lernsitzungen, KI-Importvorgänge (`aiGenerationId` wird `null`), Löschprotokoll, Einstellungen. Das Wurzeldeck behält sein `parentId`; die Validierung erlaubt dafür ein Elterndeck außerhalb der Datei.

### 8.2 Export

1. Alle Tabellen in einer Lese-Transaktion lesen (konsistenter Stand).
2. JSON und Binärdaten mit fflate zu ZIP packen.
3. Datei über Web Share API oder Download anbieten (F-BAK-08).
4. Nach erfolgreichem Export `settings.lastBackupAt` setzen.

### 8.3 Import – Validierung (vor jedem Schreiben)

1. ZIP lesbar, `manifest.json` vorhanden, `format` korrekt.
2. `formatVersion` ≤ unterstützte Version (sonst: „Backup stammt aus einer neueren App-Version – bitte App aktualisieren“). Ältere Formate werden vor der Validierung in das aktuelle Format überführt.
3. Jede Datei gegen das Zod-Schema der Entität prüfen.
4. Referenzen prüfen (z. B. jede Karte hat ein Deck im Backup oder in der lokalen DB, jedes `media:`-Bild existiert). Umsetzung (Vollbackup): Decks brauchen ihr Elterndeck und Karten ihr Deck **im Backup**; Notizen, Bilder, Lernzustände und Quellenangaben brauchen ihre Karte; jeder Eintrag in `media.json` braucht seine Datei unter `media/` mit passender Größe. Reviews und Lernsitzungen dürfen auf gelöschte Karten/Decks zeigen (§5.2). Ein `media:`-Verweis im Kartentext ohne Bild führt nicht zur Ablehnung (die Karte zeigt dann „Bild nicht gefunden“), weil solche Verweise auch von Hand getippt sein können.
5. Ergebnis als Zusammenfassung anzeigen (F-BAK-03). Erst nach Bestätigung schreiben.

Schlägt ein Schritt fehl, wird **nichts** geschrieben (F-BAK-04).

### 8.4 Import – Modi

**Ersetzen:** In einer Transaktion alle synchronisierbaren Tabellen leeren und Backup-Inhalt schreiben. `deviceId` bleibt erhalten. `documentPages` werden aus mitgelieferten PDFs neu erzeugt (im Hintergrund nach dem Import).

**Gerätelokale Dokumentdaten (beide Modi, umgesetzt in Phase 8):** `documentPages` und `documentFiles` sind nicht im Backup. Nach dem Schreiben bleiben sie für jedes Dokument erhalten, das danach noch existiert (gleiche `id`); nur die von entfernten Dokumenten werden gelöscht. So verliert ein Zusammenführen oder ein Ersetzen mit einem Backup desselben Geräts keine Seitentexte. Fehlen sie (anderes Gerät), zeigt die Vorschau einen Hinweis und das PDF kann erneut gewählt werden.

**Zusammenführen** (je Datensatz nach `id`):

| Fall | Regel |
|---|---|
| nur im Backup | einfügen – außer es gibt lokal einen `Deletion`-Eintrag, der **neuer** ist als `updatedAt` des Backup-Datensatzes |
| nur lokal | behalten – außer das Backup enthält einen `Deletion`-Eintrag, der **neuer** ist als das lokale `updatedAt` → löschen (mit Kaskade §5.2) |
| in beiden | der Datensatz mit dem **neueren `updatedAt`** gewinnt |
| **Reviews** | Vereinigung nach `id` (nur anfügen, nie überschreiben) |
| **CardScheduling** | der Zustand mit dem neueren `lastReview` gewinnt; bei Gleichstand das neuere `updatedAt` |
| **Tags** mit gleichem `nameNormalized`, aber verschiedener `id` | zu einem Tag zusammenführen (lokale ID bleibt), Karten-Referenzen umschreiben |
| **Decks** mit gleichem Namen unter gleichem Elterndeck, aber verschiedener `id` | Unterdeck/Karten in das lokale Deck einsortieren |
| **Settings** | nur Lernparameter übernehmen, wenn Backup-`updatedAt` neuer |

**Deck-Import** (F-BAK-07): wie Zusammenführen, beschränkt auf die enthaltenen Decks. Option „als neues Deck importieren“ vergibt neue IDs für alle enthaltenen Datensätze.

Umsetzung (Phase 9): Ein Wurzeldeck, dessen Elterndeck auf dem Gerät fehlt, wird ein Deck der obersten Ebene. „Als neues Deck“ vergibt neue IDs für Decks, Karten, Notizen, Bilder, Quellenangaben und Reviews (deren `sessionId` wird `null`), schreibt `media:`-Verweise in Karten und Notizen um und nummeriert ein Wurzeldeck, dessen Name unter dem Ziel-Elterndeck schon vergeben ist („Chemie (2)“). Tags und Dokumente behalten ihre IDs, weil sie geteilt sind; das Zusammenführen faltet sie nach ID bzw. Name. Danach läuft in beiden Modi `mergeDatasets` gegen den vollständigen lokalen Stand. Damit ein Deck-Import nur ergänzt: Die Deck-Datei enthält kein Löschprotokoll; lokale Löscheinträge der importierten Datensätze und ihrer hier fehlenden Tags werden entfernt (ein bewusst importiertes, hier gelöschtes Deck kommt zurück), und diese Datensätze erhalten den Importzeitpunkt als `updatedAt` (Bilder als `createdAt`), damit ein älterer Löscheintrag aus einem späteren Vollbackup sie nicht erneut löscht; Tags und Dokumente, die es lokal schon gibt, behalten ihren lokalen Stand und werden nur ergänzt, wenn sie fehlen (`prepareDeckMerge`). Karten ohne Lernzustand (Export ohne Lernfortschritt) erhalten in derselben Transaktion einen neuen Lernzustand am Ende der Neu-Reihenfolge.

Ergänzende Regeln der Umsetzung: Bilder sind unveränderlich und werden nach `id` vereinigt; je Karte bleibt höchstens eine Notiz (die neuere); Tag-IDs gelöschter Tags werden aus Karten entfernt; was beim Zusammenführen durch eine Kaskade wegfällt, erhält einen `Deletion`-Eintrag. Bei Gleichstand gewinnt der lokale Datensatz. Technisch wird das Ergebnis vollständig berechnet und in **einer** Transaktion geschrieben.

Die Zusammenführungslogik liegt als reine Funktion in `src/domain/merge/` und wird für eine spätere Synchronisierung wiederverwendet ([ARCHITECTURE.md](ARCHITECTURE.md) §11).

### 8.5 Speicherbedarf (Richtwerte)

| Inhalt | Größe |
|---|---|
| 1 Textkarte inkl. Lernzustand | ca. 1–2 KB |
| 1 Review | ca. 300 B |
| 1 Bild | 100 KB – 2 MB |
| 10 000 Karten + 100 000 Reviews (ohne Bilder) | ca. 50 MB |
