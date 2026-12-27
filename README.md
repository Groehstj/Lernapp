# Lernapp

Private Lernapp mit Karteikarten für PC und Smartphone – offline nutzbar, ohne Server, mit Spaced Repetition (FSRS), persönlichen Notizen und KI-Karten aus PDFs, die du mit deinem Claude-Abo erstellst und importierst.

> **Projektstand:** Phase 0 – Dokumentation (siehe [ROADMAP.md](ROADMAP.md)). Es gibt noch keinen lauffähigen Code.
> Abschnitte mit **🕓 geplant** beschreiben den Zielzustand und werden während der Entwicklung bestätigt oder angepasst.

---

## Inhalt

1. [Funktionen](#funktionen)
2. [Verwendete Technologien](#verwendete-technologien)
3. [Projektdokumentation](#projektdokumentation)
4. [Voraussetzungen](#voraussetzungen)
5. [Einrichtung der Entwicklungsumgebung](#einrichtung-der-entwicklungsumgebung)
6. [Starten während der Entwicklung](#starten-während-der-entwicklung)
7. [Veröffentlichung über GitHub Pages](#veröffentlichung-über-github-pages)
8. [Installation als App](#installation-als-app)
9. [Decks, Karten und Suche](#decks-karten-und-suche)
10. [Karten mit Claude erstellen (im Abo)](#karten-mit-claude-erstellen-im-abo)
11. [Daten zwischen PC und Smartphone übertragen](#daten-zwischen-pc-und-smartphone-übertragen)
12. [Backup und Wiederherstellung](#backup-und-wiederherstellung)
13. [Projektstruktur](#projektstruktur)
14. [Bekannte Einschränkungen](#bekannte-einschränkungen)

---

## Funktionen

- **Decks und Karteikarten:** Decks mit Unterdecks, Karten mit Markdown, Formeln (LaTeX) und Bildern; Tags und Volltextsuche.
- **Notizen:** eine persönliche Notiz pro Karte, getrennt von der Antwort, auch direkt beim Lernen bearbeitbar.
- **Lernen:** Active Recall, Spaced Repetition mit FSRS, Bewertungen Nochmal/Schwer/Gut/Einfach, Tageslimits und Tagesziel.
- **Statistiken:** Fortschritt, Lernserie, Aktivitäts-Heatmap, Richtig-Quote, schwierige Karten, Prognose.
- **KI-Karten aus PDFs:** Prompt aus der App in claude.ai verwenden, Antwort importieren, Karten mit Seitenangabe und Belegzitat prüfen, auswählen, übernehmen.
- **Offline & privat:** alle Daten bleiben auf dem Gerät; kein Konto, keine Werbung, kein Tracking.
- **Backup:** Export/Import als Datei, auch zum Übertragen zwischen Geräten.
- **Hell- und Dunkelmodus**, für Smartphone und Desktop optimiert, barrierefrei nach WCAG 2.1 AA.

Vollständige Anforderungen: [DESIGN.md](DESIGN.md).

---

## Verwendete Technologien

React · TypeScript · Vite · Dexie (IndexedDB) · Tailwind CSS · Radix UI · Recharts · ts-fsrs · react-markdown + KaTeX · pdf.js · Zod · fflate · vite-plugin-pwa · Vitest · Playwright · GitHub Actions · GitHub Pages

Begründungen und Alternativen: [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Projektdokumentation

| Datei | Inhalt |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Verbindliche Regeln für die Entwicklung mit Claude Code |
| [DESIGN.md](DESIGN.md) | Produktanforderungen und Benutzeroberfläche |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Technische Architektur und Entscheidungen |
| [DATABASE.md](DATABASE.md) | Datenmodell, Konsistenz, Migrationen, Backup-Format |
| [AI.md](AI.md) | KI- und PDF-Verarbeitung |
| [TESTING.md](TESTING.md) | Teststrategie und Definition of Done |
| [ROADMAP.md](ROADMAP.md) | Entwicklungsphasen und Status |

---

## Voraussetzungen

**Zum Benutzen der App:** ein aktueller Browser (Chrome, Edge, Firefox, Safari, Samsung Internet). Für KI-Karten zusätzlich ein Zugang zu claude.ai (dein Abo).

**Zum Entwickeln:**

| Werkzeug | Version | Zweck |
|---|---|---|
| [Node.js](https://nodejs.org) | ≥ 24, empfohlen aktuelle LTS (getestet mit 26) | Laufzeit für Build und Tests (inkl. npm) |
| [Git](https://git-scm.com) | aktuell | Versionsverwaltung |
| GitHub-Konto | – | Repository und Veröffentlichung |
| Editor | z. B. IntelliJ IDEA oder VS Code | – |

Java, Gradle und Spring Boot werden **nicht** benötigt (das ursprüngliche Spring-Boot-Gerüst wurde in Phase 1 entfernt).

Node.js unter Windows installieren:

```powershell
winget install OpenJS.NodeJS.LTS
```

---

## Einrichtung der Entwicklungsumgebung

```powershell
git clone https://github.com/Groehstj/Lernapp.git
```

```powershell
cd Lernapp
```

```powershell
npm ci
```

```powershell
npx playwright install
```

Der letzte Befehl lädt die Browser für die End-to-End-Tests herunter (einmalig, ca. 500 MB).

---

## Starten während der Entwicklung

| Befehl | Wirkung |
|---|---|
| `npm run dev` | Entwicklungsserver mit automatischem Neuladen, erreichbar unter `http://localhost:5173/Lernapp/` |
| `npm run build` | Produktions-Build in `dist/` |
| `npm run preview` | Produktions-Build lokal ansehen (inkl. Service Worker und Offline-Modus) |
| `node scripts/generateIcons.ts` | App-Icons (PNG) aus `public/favicon.svg` neu erzeugen |
| `npm run check` | Typprüfung, Lint, Formatprüfung und alle Tests außer E2E |
| `npm run test` | Unit-, Integrations- und Komponententests |
| `npm run test:coverage` | Tests mit Abdeckungsbericht |
| `npm run test:e2e` | End-to-End-Tests mit Playwright (baut vorher die App) |

**Auf dem Smartphone im Heimnetz testen:** `npm run dev -- --host` startet den Server im lokalen Netz; die angezeigte Netzwerkadresse im Smartphone-Browser öffnen. Ohne HTTPS funktionieren Installation und Offline-Modus dort nicht – dafür die veröffentlichte Version auf GitHub Pages verwenden.

---

## Veröffentlichung über GitHub Pages

✅ eingerichtet (Phase 1)

1. Repository auf GitHub anlegen (Name z. B. `Lernapp`) und den Code hochladen.
   - Mit kostenlosem GitHub-Konto muss das Repository für GitHub Pages **öffentlich** sein. Im Code sind keine Geheimnisse; deine Lerndaten liegen nie im Repository.
   - Als Studierende/r bekommst du über das **GitHub Student Developer Pack** GitHub Pro kostenlos; dann geht es auch mit privatem Repository.
2. Auf GitHub: **Settings → Pages → Source: GitHub Actions** wählen.
3. Jeder Push auf `main` startet die Pipeline (Prüfen, Testen, Bauen, Veröffentlichen).
4. Die App ist danach erreichbar unter: `https://<dein-benutzername>.github.io/Lernapp/`

Wird das Repository anders benannt, muss der Basis-Pfad in `vite.config.ts` angepasst werden.

---

## Installation als App

✅ verfügbar (Phase 2)

| Gerät | Vorgehen |
|---|---|
| **Windows / macOS / Linux** (Chrome oder Edge) | App-URL öffnen → Installieren-Symbol in der Adressleiste (bzw. Menü → „App installieren“). |
| **Android** (Chrome) | App-URL öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“. Auf Xiaomi/Redmi **Chrome** verwenden, nicht den vorinstallierten Mi-Browser. |
| **iPhone / iPad** (Safari) | App-URL öffnen → Teilen-Symbol → „Zum Home-Bildschirm“. |
| **Firefox (Desktop)** | Keine Installation möglich; die App funktioniert im Browser-Tab. |

> ⚠️ **Wichtig für iPhone/iPad:** Nutze die App **nur** über das Symbol auf dem Home-Bildschirm. Safari kann Daten von Websites löschen, die einige Zeit nicht geöffnet wurden, und die Daten im Safari-Tab sind von denen der installierten App getrennt.

Beim ersten Start erklärt ein kurzer Willkommensdialog die lokale Datenspeicherung (auf iPhone/iPad mit dem Hinweis oben) und bittet den Browser, die Daten dauerhaft zu speichern. Den Status siehst du unter **Einstellungen → Datensicherung**.

Nach dem ersten Öffnen funktioniert die App ohne Internet. Neue Versionen werden im Hintergrund geladen; unten erscheint „Eine neue Version der App ist verfügbar“ mit **Jetzt aktualisieren** oder **Später**. Die App lädt nie von selbst neu.

**Darstellung:** Unter **Einstellungen → Darstellung** wählst du Hell, Dunkel oder „Wie System“ (Standard).

---

## Decks, Karten und Suche

✅ verfügbar (Phase 3)

**Decks:** Unter **Decks** legst du mit **Neues Deck** ein Deck an. Über das Menü **⋯** neben einem Deck legst du Unterdecks an, benennst um, verschiebst (auch auf die oberste Ebene) oder löschst. Beim Löschen nennt die App, wie viele Unterdecks und Karten mit gelöscht werden. Jedes Deck zeigt „fällig · neu · gesamt“, jeweils inklusive Unterdecks.

**Karten:** In einem Deck öffnet **Neue Karte** den Editor. Vorder- und Rückseite sind Pflicht und unterstützen Markdown: **fett**, *kursiv*, Listen, Tabellen, Code und Formeln (`$a^2$` im Text, `$$` auf eigenen Zeilen für abgesetzte Formeln). Die Werkzeugleiste fügt die Formatierung ein; die Vorschau steht am PC daneben, auf dem Smartphone schaltest du zwischen **Bearbeiten** und **Vorschau** um. **Speichern und nächste** speichert und leert die Felder; Deck und Tags bleiben für die nächste Karte erhalten.

Links öffnen sich in einem neuen Tab. Bilder aus dem Internet werden aus Datenschutzgründen nie geladen, und HTML wird als Text angezeigt.

**Eigene Bilder** (ab Phase 4): Die Bild-Schaltfläche in der Werkzeugleiste von Vorder- und Rückseite fügt Fotos ein (JPG, PNG, WebP, GIF); am PC geht das auch per **Strg+V** aus der Zwischenablage oder per Drag & Drop ins Textfeld. Große Bilder werden automatisch auf höchstens 1600 px und 2 MB verkleinert. Im Text steht dafür `![Bild](media:…)`; den Text in den eckigen Klammern kannst du als Bildbeschreibung ändern. Löschst du diese Zeile, wird das Bild beim Speichern mit entfernt.

**Meine Notiz** (ab Phase 4): Unter der Rückseite hältst du eine persönliche Notiz fest – Eselsbrücke, Ergänzung, Hinweis. Sie ist von der Antwort getrennt, erscheint in der Vorschau farbig abgesetzt, wird von der Suche gefunden, beim Duplizieren mitkopiert und ändert nie den Lernstand der Karte. Bilder sind in Notizen nicht vorgesehen. Eine leere Notiz wird gelöscht.

**Kartenliste:** Die Liste eines Decks lässt sich nach Erstellung, Änderung, Fälligkeit oder alphabetisch sortieren. Über die Kästchen wählst du mehrere Karten aus und kannst sie verschieben, duplizieren (Kopie startet als neue Karte) oder nach Rückfrage löschen. Ein Tipp auf eine Karte öffnet sie zum Bearbeiten.

**Tags:** Im Editor tippst du einen Tag und bestätigst mit Enter oder Komma; vorhandene Tags werden vorgeschlagen. Unter **Decks → Tags verwalten** benennst du Tags um, führst zwei zusammen oder löschst einen (die Karten bleiben erhalten).

**Suche:** Die Lupe oben (am PC auch **Strg+K**) öffnet die Suche über Vorder- und Rückseite und deine Notiz. Groß-/Kleinschreibung und Akzente spielen keine Rolle („uber“ findet „über“); mehrere Wörter müssen alle vorkommen. Filter: Deck (inklusive Unterdecks), Tags (alle gewählten), Lernstatus und Herkunft. In einem Deck führt **In diesem Deck suchen** direkt mit gesetztem Deckfilter dorthin.

## Lernen

✅ verfügbar (Phase 5)

**Lernsitzung starten:** In einem Deck tippst du auf **Lernen** (inklusive Unterdecks), auf der Startseite auf **Jetzt lernen** (alle Decks). **Nach Tags lernen** beschränkt die Sitzung auf Karten, die alle gewählten Tags tragen.

**Ablauf:** Die Vorderseite erscheint; **Antwort zeigen** deckt Rückseite und Notiz auf. Dann bewertest du mit **Nochmal**, **Schwer**, **Gut** oder **Einfach**; unter jedem Knopf steht, wann die Karte wiederkommt. „Nochmal“ holt die Karte nach wenigen Minuten in derselben Sitzung zurück. Oben siehst du, wie viele neue, lernende und fällige Karten noch offen sind. Die Reihenfolge: lernende Karten, deren Kurzintervall abgelaufen ist, zuerst; danach fällige Wiederholungen (älteste zuerst), neue Karten gleichmäßig dazwischen.

**Während der Sitzung:** **Rückgängig** nimmt die letzte Bewertung zurück. Die Notiz bearbeitest du direkt auf der Rückseite. **Karte bearbeiten** öffnet den Editor; nach dem Speichern geht es an derselben Stelle weiter (ebenso nach dem Neuladen der Seite). **Sitzung beenden** geht jederzeit, bis dahin Bewertetes bleibt gespeichert. Am Ende zeigt die App gelernte Karten, die Verteilung der Bewertungen, die Lernzeit und den Fortschritt beim Tagesziel. Hast du dich bei der letzten Karte vertippt, nimmt **Letzte Bewertung rückgängig** sie dort noch zurück, und die Sitzung geht mit dieser Karte weiter.

**Tastatur (PC):** Leertaste oder Enter zeigt die Antwort (danach: „Gut“), **1–4** bewertet, **N** bearbeitet die Notiz, **Strg+Z** macht rückgängig.

**Lernhistorie:** Im Editor einer Karte stehen unten alle Bewertungen mit Datum und nächstem Intervall. **Lernfortschritt zurücksetzen** macht die Karte wieder neu; die Historie bleibt.

**Einstellungen → Lernen:** neue Karten und Wiederholungen pro Tag (Standard 20 und 200), Tagesziel (leer = alle fälligen Karten plus Limit neuer Karten), Beginn des Lerntags (Standard 04:00 Uhr – bis dahin zählt alles zum Vortag), gewünschte Behaltensquote (70–97 %, Standard 90 %), maximales Intervall und leichtes Streuen der Intervalle. Änderungen gelten ab der nächsten Lernsitzung.

Während eine Lernsitzung offen ist, wartet der Hinweis auf eine neue App-Version, bis du die Lernseite verlässt.

---

## Startseite und Statistiken

✅ verfügbar (Phase 6)

**Startseite:** zeigt für heute die fälligen und die noch verfügbaren neuen Karten, wie viele du schon gelernt hast, den Fortschritt beim Tagesziel und **Jetzt lernen**. Darunter stehen deine **Lernserie** (Lerntage in Folge, dazu die längste Serie), die **Lernaktivität** der letzten 12 Monate als Kalender (je dunkler, desto mehr Bewertungen) und der Anteil richtiger Antworten für heute und 7 Tage. Ist ein Backup fällig, steht der Hinweis ganz oben.

**Statistiken** (über **Alle Statistiken**): zusätzlich die 30-Tage-Werte, der **Kartenbestand** nach Lernstand, die **Prognose** fälliger Karten für die nächsten 30 Tage und die **schwierigen Karten** (mindestens dreimal vergessen oder sehr schwer). Jede Karte lässt sich von dort bearbeiten; **Diese Karten lernen** übt sie sofort, auch wenn sie noch nicht fällig sind. Oben wählst du ein Deck (mit Unterdecks) oder alle Decks. Jedes Diagramm hat **Als Tabelle anzeigen**.

„Nochmal“ zählt als falsch, alle anderen Bewertungen als richtig. Ein Lerntag beginnt zur eingestellten Uhrzeit (Standard 04:00 Uhr).

---

## Karten mit Claude erstellen (im Abo)

✅ verfügbar (Phase 7; Quell-PDF-Prüfung ab Phase 8). Nutzt dein claude.ai-Abo – keine API, kein Schlüssel, keine Zusatzkosten. Empfohlen am PC.

1. In der Lernapp: **KI-Karten** → Dokumenttitel, Seiten oder Kapitel (höchstens ca. 30 Seiten), optional einen Schwerpunkt und die Kartendichte angeben → **Prompt erstellen** → **Prompt kopieren**.
2. **claude.ai öffnen**, einen neuen Chat starten, das PDF anhängen, den Prompt einfügen und senden.
3. Claudes Antwort mit dem Kopieren-Knopf kopieren (oder als Datei herunterladen).
4. In der Lernapp die Antwort einfügen (oder **Datei wählen**) → **Antwort einlesen**. Begleittext und Codeblock-Markierungen stören nicht.
5. Vorschau prüfen: Auffällige Vorschläge (fehlende Quelle, Dublette, Antwort steht in der Frage, entfernte Inhalte) sind rot markiert und nicht ausgewählt; ungültige lassen sich erst nach **Bearbeiten** übernehmen. **Zieldeck** und optional **Tags** wählen → **X Karten übernehmen** → bestätigen.
6. Für den nächsten Abschnitt: **Nächsten Abschnitt erstellen** (Titel und Folgeseiten sind vorausgefüllt).

Ein angefangener Import bleibt unter **Offene Importe** erhalten, auch wenn die App zwischendurch geschlossen wird – praktisch am Smartphone beim Wechsel zur Claude-App. **Verwerfen** löscht die nicht übernommenen Vorschläge. Übernommene Karten zeigen beim Lernen unter der Antwort „KI-erstellt“ mit Dokument, Seite und Belegzitat.

**Quell-PDF (optional):** In der Vorschau unter **4. Quell-PDF** das Skript wählen (am PC auch hineinziehen). Die App liest es nur auf diesem Gerät und prüft damit Belegzitate und Seitenangaben: gefundene Zitate zeigen „Zitat im PDF gefunden“, erfundene werden markiert und abgewählt, Zitate auf Scan-Seiten gelten als nicht prüfbar. Grenzen: 50 MB, 1.000 Seiten, kein Passwortschutz. Dasselbe PDF wird beim nächsten Abschnitt wiedererkannt. Unter **KI-Karten → Hinterlegte Quell-PDFs** siehst du die Karten je PDF und kannst die PDF-Datei löschen, um Speicher freizugeben; Karten und Zitatprüfung bleiben erhalten. Backups enthalten die PDF-Dateien nur, wenn du **Quell-PDFs einschließen** wählst.

**Einstellungen → KI-Karten:** Standard-Kartendichte und die Schwelle, ab der ähnliche Vorderseiten als Dublette gelten (Standard 85 %).

Hinweise:
- Die App selbst sendet nichts ins Internet; das PDF lädst du selbst in claude.ai hoch.
- Ohne deine Bestätigung wird keine Karte gespeichert. Details in [AI.md](AI.md).

---

## Daten zwischen PC und Smartphone übertragen

✅ verfügbar (Phase 4)

Jedes Gerät hat seinen **eigenen** Datenbestand. Übertragung per Backup-Datei:

1. **Auf dem Quellgerät:** Einstellungen → Datensicherung → **Backup erstellen**. Auf dem Smartphone erscheint „Backup ist bereit“ – ein Tipp auf **Teilen** öffnet den Teilen-Dialog (z. B. „In Dateien sichern“, Drive, Mail); verweigert das Gerät das Teilen, wird die Datei heruntergeladen. Am PC wird die Datei direkt heruntergeladen.
2. Datei auf das Zielgerät bringen (z. B. OneDrive/Google Drive/iCloud, Mail an dich selbst, USB-Kabel).
3. **Auf dem Zielgerät:** Einstellungen → Datensicherung → **Backup wiederherstellen** → Datei wählen → Zusammenfassung prüfen → **Zusammenführen** → **Wiederherstellen**.

*Zusammenführen* übernimmt neuere Änderungen und vereinigt die Lernhistorie – so kannst du abwechselnd auf beiden Geräten lernen, wenn du nach jedem Gerätewechsel exportierst und importierst. Eine automatische Synchronisierung ist für eine spätere Version vorgesehen.

---

## Backup und Wiederherstellung

✅ verfügbar (Phase 4; Decks austauschen und PDFs im Backup ab Phase 9)

> Deine Daten existieren **nur** auf deinen Geräten. Ohne Backup sind sie verloren, wenn Browserdaten gelöscht werden oder ein Gerät verloren geht.

- **Backup erstellen:** Einstellungen → Datensicherung → **Backup erstellen**. Ergebnis: `lernapp-backup-JJJJ-MM-TT-HHmm.zip`. Sicher aufbewahren, z. B. im Cloud-Speicher. Datum des letzten Backups und belegter Speicher stehen ebenfalls unter Datensicherung.
- **Erinnerung:** Sobald es Karten gibt, erinnert die Startseite an ein Backup, wenn das letzte länger als 7 Tage zurückliegt (einstellbar von „Jeden Tag“ bis „Alle 30 Tage“ oder „Aus“).
- **Wiederherstellen:** **Backup wiederherstellen** → die App prüft die Datei und zeigt Exportdatum, Quellgerät und Anzahlen → **Zusammenführen** (beide Stände werden vereint; bei Änderungen an derselben Karte gewinnt die neuere, die Lernhistorie wird vereinigt) oder **Ersetzen** (Gerät erhält exakt den Stand des Backups; vorher am besten mit **Vorher aktuellen Stand sichern** sichern) → **Wiederherstellen**.
- Enthalten: Decks, Karten, Notizen, Tags, Bilder, Lernfortschritt, Lernhistorie, Quellenangaben, Einstellungen. **Quell-PDFs** nur mit dem Schalter **Quell-PDFs einschließen** (zeigt die ungefähre Größe); nach dem Wiederherstellen liest die App sie im Hintergrund für die Zitatprüfung. **Nicht** enthalten: Fehlerprotokoll und noch offene KI-Importe.
- **Ein Deck weitergeben:** Decks → **⋯** am Deck → **Exportieren** → wählen, ob der Lernfortschritt mitkommt → **Exportieren**. Die Datei `lernapp-deck-<name>-JJJJ-MM-TT.zip` enthält das Deck mit allen Unterdecks, Karten, Notizen, Bildern und Quellenangaben.
- **Ein Deck importieren:** Einstellungen → Datensicherung → **Backup wiederherstellen** → Deck-Datei wählen → **Als neues Deck** (eigenständige Kopie; ein vergebener Name bekommt eine Nummer, z. B. „Chemie (2)“) oder **Zusammenführen** (vorhandene Karten werden aktualisiert, ein gleichnamiges Deck wird ergänzt) → **Importieren**. Alles außerhalb des Decks bleibt unverändert; ohne Lernfortschritt starten die Karten als neue Karten.
- Eine beschädigte oder falsche Datei wird abgelehnt, ohne deine Daten zu verändern.
- **Alle Daten löschen:** ganz unten unter Datensicherung; erst nach Eingabe von **LÖSCHEN** möglich und nicht rückgängig zu machen.

Formatdetails: [DATABASE.md](DATABASE.md) §8.

---

## Projektstruktur

Details in [ARCHITECTURE.md](ARCHITECTURE.md) §5. Ordner unter `features/` und `domain/` entstehen mit den jeweiligen Phasen.

```
/
├── .github/workflows/   CI und Deployment
├── public/              Icons und statische Dateien
├── src/
│   ├── app/             Einstieg, Router, Layout
│   ├── features/        fachliche Module (decks, cards, notes, study, dashboard, documents, ai-import, backup, settings …)
│   ├── domain/          reine Logik (Scheduling, Warteschlange, Statistik, Zusammenführen, Suche)
│   ├── data/            Datenbank, Migrationen im Flyway-Stil (V001__…), Zod-Schemas, Repositories
│   ├── shared/          Designsystem-Komponenten, Markdown, Hilfsfunktionen, Texte
│   └── styles/          Design-Tokens
├── tests/               E2E-Tests und Testdaten
└── *.md                 Projektdokumentation
```

---

## Bekannte Einschränkungen

- **Keine automatische Synchronisierung** zwischen Geräten (Version 1) – Übertragung per Backup.
- **KI-Karten** entstehen in claude.ai: Das PDF lädst du dort selbst hoch (es gelten die Datenschutzbedingungen deines Abos). Am Smartphone ist das Kopieren zwischen App und claude.ai umständlicher als am PC.
- **Nutzungsgrenzen des Abos** gelten auch hier; große Skripte daher in Abschnitten von ca. 30 Seiten bearbeiten.
- **iPhone/iPad:** Nur als Home-Bildschirm-App zuverlässig (siehe oben).
- **Firefox Desktop:** keine Installation als App.
- **Speicherplatz** ist je nach Browser begrenzt; Bilder werden verkleinert, PDFs können nach der Kartenerstellung gelöscht werden.
- **Eingescannte PDFs** werden unterstützt, sind aber teurer und ihre Belegzitate können nicht automatisch geprüft werden.
- **URLs enthalten `#`** (Hash-Routing für GitHub Pages).
