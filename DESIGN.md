# DESIGN.md – Produktanforderungen und Benutzeroberfläche

> **Zweck:** Diese Datei beschreibt, **was** die Lernapp können muss und **wie sie sich für den Nutzer verhält**.
> Wie das technisch umgesetzt wird, steht in [ARCHITECTURE.md](ARCHITECTURE.md). Das Datenmodell steht in [DATABASE.md](DATABASE.md), die KI-Funktionen im Detail in [AI.md](AI.md).
>
> **Status:** Freigegeben (v2, 2026-12-09) · **Stand:** 2026-12-09

---

## 1. Produktvision

Eine **private Lernapp mit Karteikarten** für genau einen Nutzer. Sie läuft im Browser oder als installierte App (PWA) auf **Windows, macOS, Linux, Android und iOS**, funktioniert **vollständig offline** und benötigt **keinen eigenen Server**. Alle Daten bleiben auf dem jeweiligen Gerät.

Das Lernen basiert auf **Active Recall** (Antwort selbst abrufen, dann aufdecken) und **Spaced Repetition** mit dem **FSRS-Algorithmus**. Aus PDF-Dokumenten (z. B. Vorlesungsskripten) lässt der Nutzer **Claude in seinem eigenen Abo** Karteikarten erstellen; die App liefert dafür den passenden Prompt, importiert das Ergebnis, prüft es und übernimmt nur, was der Nutzer auswählt. Dadurch entstehen keine zusätzlichen KI-Kosten und die App benötigt keinen API-Schlüssel.

**Nicht-Ziele** (bewusst ausgeschlossen):

- Keine Benutzerkonten, keine Registrierung, keine Mehrbenutzerfähigkeit.
- Keine Werbung, keine Abonnements, keine Telemetrie oder Analyse-Tracker.
- Kein eigener Server, keine Cloud-Datenbank.
- Keine automatische Synchronisierung zwischen Geräten in Version 1 (nur vorbereitet, siehe §10).
- Kein Teilen von Decks mit anderen Personen (außer per Exportdatei).

---

## 2. Konventionen dieses Dokuments

**Anforderungs-IDs:** `<Bereich>-<Nummer>`, z. B. `F-CARD-03`. `F-` = funktional, `NF-` = nicht-funktional. IDs werden nie neu vergeben; gestrichene Anforderungen bleiben mit dem Vermerk *entfallen* stehen.

**Prioritäten:**

| Priorität | Bedeutung |
|---|---|
| **Muss** | Ohne diese Anforderung ist Version 1 nicht fertig. |
| **Soll** | Gehört zu Version 1, kann bei begründetem Aufwand verschoben werden. |
| **Kann** | Optional, nur nach ausdrücklicher Freigabe. |

**Begriffe** (verbindlich, auch in Code und Oberfläche):

| Begriff | Bedeutung |
|---|---|
| Deck | Karteikartensatz. Kann Unterdecks enthalten. |
| Karte | Eine Karteikarte mit Vorderseite (Frage) und Rückseite (Antwort). |
| Notiz | Persönliche Anmerkung zu einer Karte, getrennt von der Antwort. |
| Tag | Freies Schlagwort, deckübergreifend. |
| Review | Eine einzelne Bewertung einer Karte beim Lernen. |
| Fällig | Eine Karte, deren nächster Wiederholungstermin erreicht ist. |
| Neu | Eine Karte, die noch nie gelernt wurde. |
| Lerntag | Kalendertag, der zur eingestellten Tagesgrenze beginnt (Standard 04:00 Uhr). |

---

## 3. Decks und Karteikarten

| ID | Anforderung | Prio |
|---|---|---|
| F-DECK-01 | Decks anlegen, umbenennen, mit Beschreibung versehen und löschen. | Muss |
| F-DECK-02 | Decks können Unterdecks enthalten (beliebige Tiefe, empfohlen ≤ 4 Ebenen in der Anzeige). | Muss |
| F-DECK-03 | Decks per Auswahl verschieben (anderes Elterndeck oder oberste Ebene). Ein Deck kann nicht in sein eigenes Unterdeck verschoben werden. | Muss |
| F-DECK-04 | Löschen eines Decks löscht nach Bestätigung alle Unterdecks und Karten. Der Dialog nennt die Anzahl betroffener Karten. | Muss |
| F-DECK-05 | Deckübersicht zeigt je Deck: Anzahl Karten, fällige Karten heute, neue Karten. Werte schließen Unterdecks ein. | Muss |
| F-DECK-06 | Deck-Namen sind innerhalb desselben Elterndecks eindeutig (Groß-/Kleinschreibung ignoriert). | Muss |
| F-CARD-01 | Karte anlegen mit Vorderseite und Rückseite; beide Felder sind Pflicht. | Muss |
| F-CARD-02 | Karte bearbeiten. Änderungen am Inhalt verändern den Lernfortschritt **nicht**. | Muss |
| F-CARD-03 | Karte löschen nach Bestätigung. Mehrfachauswahl zum Löschen möglich. | Muss |
| F-CARD-04 | Karte duplizieren: Kopie erhält Inhalt, Notiz, Tags und Bilder, aber **keinen** Lernfortschritt (gilt als neu). | Muss |
| F-CARD-05 | Karten (einzeln oder per Mehrfachauswahl) in ein anderes Deck verschieben. | Muss |
| F-CARD-06 | Inhalte in **Markdown**: fett, kursiv, Listen, Tabellen, Code (inline und Block), Überschriften, Links. | Muss |
| F-CARD-07 | **Formeln** in LaTeX-Syntax, inline (`$…$`) und abgesetzt (`$$…$$`). | Muss |
| F-CARD-08 | **Bilder** auf Vorder- und Rückseite einfügen (Datei wählen, auf Desktop auch per Einfügen aus Zwischenablage und Drag & Drop). Bilder werden beim Einfügen verkleinert (siehe NF-PERF-04). | Muss |
| F-CARD-09 | Editor mit Werkzeugleiste für häufige Formatierungen und **Live-Vorschau** (Desktop nebeneinander, Smartphone per Umschalter). | Muss |
| F-CARD-10 | Beim Anlegen: „Speichern und nächste Karte“, damit mehrere Karten schnell hintereinander erfasst werden können. Deck und Tags bleiben vorausgewählt. | Soll |
| F-CARD-11 | Externe Bilder per URL werden **nicht** geladen (Datenschutz, Offline-Fähigkeit). Nur lokal gespeicherte Bilder werden angezeigt. | Muss |
| F-CARD-12 | Kartenliste eines Decks mit Sortierung (erstellt, geändert, fällig, alphabetisch) und Anzeige des Lernstatus (neu / lernend / wiederholend). | Muss |
| F-CARD-13 | Lernfortschritt einer Karte zurücksetzen (Karte gilt danach als neu; die Lernhistorie bleibt erhalten). | Soll |

### Tags und Suche

| ID | Anforderung | Prio |
|---|---|---|
| F-TAG-01 | Einer Karte beliebig viele Tags zuweisen und entfernen. Eingabe mit Autovervollständigung vorhandener Tags. | Muss |
| F-TAG-02 | Tags sind global eindeutig (Groß-/Kleinschreibung ignoriert). | Muss |
| F-TAG-03 | Tag-Verwaltung: umbenennen, zusammenführen, löschen (Löschen entfernt nur die Zuordnung, nicht die Karten). | Soll |
| F-TAG-04 | Lernsitzung auf Karten mit bestimmten Tags einschränken (optional zusätzlich zu einem Deck). | Soll |
| F-SRCH-01 | Volltextsuche über Vorderseite, Rückseite und Notiz. Groß-/Kleinschreibung und Umlaute/Akzente werden ignoriert („uber“ findet „über“). | Muss |
| F-SRCH-02 | Filter kombinierbar mit Suche: Deck (inkl. Unterdecks), Tags, Lernstatus, Herkunft (manuell / KI / Import). | Muss |
| F-SRCH-03 | Treffer zeigen einen Textausschnitt mit hervorgehobenem Suchbegriff; Antippen öffnet die Karte. | Soll |

---

## 4. Notizen

| ID | Anforderung | Prio |
|---|---|---|
| F-NOTE-01 | Jede Karte hat **höchstens eine** persönliche Notiz. | Muss |
| F-NOTE-02 | Die Notiz wird **getrennt von der Antwort** gespeichert und auf der Rückseite optisch abgesetzt dargestellt (eigener Bereich mit Überschrift „Meine Notiz“). | Muss |
| F-NOTE-03 | Die Notiz kann **direkt beim Lernen** auf der aufgedeckten Rückseite hinzugefügt, bearbeitet und gelöscht werden, ohne die Lernsitzung zu verlassen. | Muss |
| F-NOTE-04 | Notizen unterstützen Markdown und Formeln wie Karteninhalte (keine Bilder in Version 1). | Soll |
| F-NOTE-05 | Bearbeiten oder Löschen der Notiz verändert weder den Karteninhalt noch den Lernfortschritt. | Muss |
| F-NOTE-06 | Die Notiz bleibt beim Verschieben der Karte in ein anderes Deck erhalten und wird beim Duplizieren mitkopiert. | Muss |
| F-NOTE-07 | Die Notiz ist in der Volltextsuche enthalten (siehe F-SRCH-01) und in Export/Import enthalten. | Muss |

---

## 5. Lernsystem

| ID | Anforderung | Prio |
|---|---|---|
| F-STUDY-01 | Lernsitzung für ein Deck starten (inkl. Unterdecks) oder für „Alle Decks“. | Muss |
| F-STUDY-02 | **Active Recall:** Zuerst nur die Vorderseite. „Antwort zeigen“ deckt die Rückseite und ggf. die Notiz auf. | Muss |
| F-STUDY-03 | Nach dem Aufdecken bewertet der Nutzer mit **Again**, **Hard**, **Good** oder **Easy**. Die Bezeichnungen werden auf Deutsch angezeigt: *Nochmal*, *Schwer*, *Gut*, *Einfach*. | Muss |
| F-STUDY-04 | Jeder Bewertungsknopf zeigt das daraus folgende nächste Intervall an (z. B. „10 min“, „3 T“, „2 Mo“). | Soll |
| F-STUDY-05 | Reihenfolge in einer Sitzung: Lernende Karten, deren Kurzintervall abgelaufen ist, haben Vorrang; danach fällige Wiederholungen (älteste Fälligkeit zuerst); neue Karten werden gleichmäßig eingestreut. | Muss |
| F-STUDY-06 | Karten mit „Again“ erscheinen in derselben Sitzung erneut, sobald ihr Kurzintervall abgelaufen ist. | Muss |
| F-STUDY-07 | Fortschrittsanzeige in der Sitzung: verbleibende neue, lernende und fällige Karten. | Muss |
| F-STUDY-08 | Sitzung jederzeit beenden. Bereits abgegebene Bewertungen bleiben gespeichert. | Muss |
| F-STUDY-09 | **Letzte Bewertung rückgängig machen** (nur die jeweils letzte, innerhalb der laufenden Sitzung; auch noch vom Sitzungsende-Bildschirm aus, die Sitzung läuft dann mit dieser Karte weiter). | Soll |
| F-STUDY-10 | Sitzungsende-Bildschirm: Anzahl gelernter Karten, Verteilung der Bewertungen, Lernzeit, Stand des Tagesziels. | Muss |
| F-STUDY-11 | Tastaturbedienung auf dem Desktop: Leertaste/Enter = Antwort zeigen bzw. „Gut“; Tasten 1–4 = Again/Hard/Good/Easy; `N` = Notiz bearbeiten; `Strg+Z` = rückgängig. | Soll |
| F-STUDY-12 | Karte während der Sitzung bearbeiten (öffnet Editor, Rückkehr in die Sitzung an dieselbe Stelle). | Soll |
| F-FSRS-01 | Wiederholungsintervalle werden mit **FSRS** berechnet. Jede Bewertung aktualisiert Stabilität, Schwierigkeit und nächsten Fälligkeitstermin. | Muss |
| F-FSRS-02 | Einstellbare **gewünschte Behaltensquote** (Standard 90 %, Bereich 70–97 %). | Muss |
| F-FSRS-03 | Einstellbares **maximales Intervall** (Standard 36 500 Tage). | Soll |
| F-FSRS-04 | Leichte Zufallsstreuung der Intervalle (Fuzz), damit Karten nicht im Block fällig werden; abschaltbar. | Soll |
| F-FSRS-05 | Optimierung der FSRS-Parameter anhand der eigenen Lernhistorie. | Kann |
| F-GOAL-01 | Tageslimit **neue Karten** (Standard 20) und Tageslimit **Wiederholungen** (Standard 200), global einstellbar. | Muss |
| F-GOAL-02 | Einstellbare **Tagesgrenze** (Standard 04:00 Uhr), ab der ein neuer Lerntag beginnt. | Muss |
| F-GOAL-03 | **Tagesziel**: Anzahl zu lernender Karten pro Tag (Standard: alle fälligen + Limit neue). Fortschritt sichtbar auf Dashboard und Sitzungsende. | Muss |
| F-HIST-01 | Jede Bewertung wird dauerhaft als Review gespeichert (Zeitpunkt, Bewertung, Dauer, Zustand vor und nach der Bewertung). | Muss |
| F-HIST-02 | Lernhistorie einer Karte einsehbar (Liste der Reviews mit Datum, Bewertung und Intervall). | Soll |

**Definition „richtig“ / „falsch“** (für Statistiken): *Again* = falsch; *Hard*, *Good*, *Easy* = richtig.

---

## 6. KI-Karten (Erstellung mit Claude im Abo, Import in die App)

Die App ruft **keine KI-Schnittstelle** auf. Der Nutzer lässt Karten von Claude in seinem eigenen Abo (claude.ai) erstellen und importiert das Ergebnis. Ablauf, Prompt-Vorlage und Importformat: [AI.md](AI.md).

| ID | Anforderung | Prio |
|---|---|---|
| F-AI-01 | Bereich **„KI-Karten“** mit Schritt-Assistent und verständlicher Anleitung, inkl. Link „claude.ai öffnen“ (neuer Tab). Die App selbst überträgt dabei **keine Daten**. | Muss |
| F-AI-02 | **Prompt-Vorlage:** Der Nutzer gibt Dokumenttitel, Seiten- bzw. Kapitelbereich, Kartendichte (wenige / mittel / viele) und optional einen Themenschwerpunkt an; die App erzeugt daraus den Prompt, zeigt ihn an und kopiert ihn per Knopf in die Zwischenablage. | Muss |
| F-AI-03 | **Import** der Claude-Antwort per Einfügen in ein Textfeld oder als `.json`-Datei. Codeblock-Markierungen und Begleittext werden automatisch entfernt. | Muss |
| F-AI-04 | **Validierung:** Ungültige Eingaben werden mit verständlicher Meldung abgelehnt (was ist falsch, was tun). Einzelne ungültige Karten werden markiert, blockieren aber nicht den Import der übrigen. | Muss |
| F-AI-05 | Jede Karte soll eine **Quellenangabe mit Seitenzahl(en)** und ein kurzes **Belegzitat** haben; fehlt beides, wird die Karte markiert. | Muss |
| F-AI-06 | **Qualitätskontrolle (lokal):** Dubletten (im Import und im Zieldeck), Antwort steht schon in der Frage, unerlaubte Inhalte entfernt, Seiten plausibel. Auffällige Karten werden mit Begründung markiert und sind nicht vorausgewählt. | Muss |
| F-AI-07 | **Vorschau** aller importierten Karten: einzeln bearbeiten, an- und abwählen, „alle auswählen“, „nur unauffällige auswählen“. | Muss |
| F-AI-08 | Der Nutzer wählt **Zieldeck** und optionale **Tags**. Gespeichert werden **nur die ausgewählten Karten** und **erst nach ausdrücklicher Bestätigung** („X Karten übernehmen“). | Muss |
| F-AI-09 | Übernommene Karten sind als „KI-erstellt“ gekennzeichnet und zeigen ihre Quelle (Dokument, Seiten, Zitat) auf der Rückseite. | Muss |
| F-AI-10 | Nicht abgeschlossene Importe bleiben bis zum Verwerfen erhalten (auch nach Neuladen der App), damit die Prüfung später fortgesetzt werden kann. | Soll |
| F-AI-11 | **Quell-PDF optional hinterlegen** (Datei wählen; Desktop zusätzlich Drag & Drop). Die App analysiert es **lokal** und prüft damit Belegzitate und Seitenangaben; Scan-Seiten werden erkannt und als „nicht prüfbar“ gekennzeichnet. | Soll |
| F-AI-12 | **Dokumente verwalten:** Liste der hinterlegten PDFs, daraus importierte Karten anzeigen, PDF-Datei löschen (Karten, Quellenangaben und extrahierter Text bleiben). | Soll |
| F-AI-13 | „**Nächsten Abschnitt erstellen**“: Prompt für den folgenden Seitenbereich desselben Dokuments mit vorausgefüllten Angaben. | Soll |
| F-AI-14 | **Prüf-Prompt:** Die App erzeugt aus ausgewählten Karten einen Prompt, mit dem Claude die Karten inhaltlich gegenprüft; das Ergebnis kann wieder importiert werden. | Kann |
| F-AI-15 | Direkte Anbindung der Claude API in der App (kostenpflichtig, mit eigenem API-Schlüssel) – **nicht in Version 1**. | Kann |

---

## 7. Dashboard und Statistiken

| ID | Anforderung | Prio |
|---|---|---|
| F-DASH-01 | Startseite (Dashboard) zeigt: heute fällige Karten, verfügbare neue Karten, heute gelernte Karten, Fortschritt Tagesziel, Button „Jetzt lernen“. | Muss |
| F-DASH-02 | **Lernserie (Streak):** Anzahl aufeinanderfolgender Lerntage mit mindestens einem Review; zusätzlich längste Serie. | Muss |
| F-DASH-03 | **Lernaktivität:** Kalender-Heatmap der letzten 12 Monate (Reviews pro Tag). | Muss |
| F-DASH-04 | **Richtig/Falsch:** Quote richtiger Antworten (siehe Definition §5) für heute, 7 Tage, 30 Tage; getrennt nach neuen und Wiederholungskarten. | Muss |
| F-DASH-05 | **Kartenbestand:** Anzahl neue / lernende / wiederholende Karten, als Diagramm. | Muss |
| F-DASH-06 | **Prognose:** Anzahl fälliger Karten für die nächsten 30 Tage (Balkendiagramm). | Soll |
| F-DASH-07 | **Schwierige Karten:** Liste der Karten mit den meisten Fehlversuchen (Lapses ≥ 3) oder höchster FSRS-Schwierigkeit; direkt bearbeitbar oder gezielt lernbar. | Muss |
| F-DASH-08 | Statistiken filterbar nach Deck (inkl. Unterdecks). | Soll |
| F-DASH-09 | Hinweis auf dem Dashboard, wenn das letzte Backup länger zurückliegt als eingestellt (siehe F-BAK-05). | Muss |

**Festlegungen (Phase 6):**

- **Zeiträume** zählen in Lerntagen ab der Tagesgrenze (F-GOAL-02): „7 Tage“ = heute und die 6 Lerntage davor.
- **Neu / Wiederholung (F-DASH-04):** „Neu“ ist die erste Bewertung einer Karte (Zustand vorher *neu*); alle späteren Bewertungen, auch lernender Karten, zählen als Wiederholung.
- **Lernserie (F-DASH-02):** Solange heute noch nicht gelernt wurde, zählt die Serie bis gestern weiter; sie bricht erst nach einem ganzen Lerntag ohne Bewertung ab.
- **Prognose (F-DASH-06):** Überfällige Karten zählen für heute; neue Karten haben kein Fälligkeitsdatum und fehlen.
- **Schwierige Karten (F-DASH-07):** mindestens 3 Fehlversuche (Lapses) oder FSRS-Schwierigkeit ≥ 8 von 10; die 50 schwierigsten, meiste Fehlversuche zuerst. **Diese Karten lernen** startet eine Sitzung genau mit diesen Karten – auch wenn sie noch nicht fällig sind und unabhängig von den Tageslimits; bewertet wird normal mit FSRS (vorgezogene Wiederholung).
- **Deck-Filter (F-DASH-08):** Reviews zählen für das Deck, in dem die Karte **jetzt** liegt (eine verschobene Karte nimmt ihre Historie mit). Reviews gelöschter Karten zählen nur ohne Filter, weil ihr Deck unbekannt ist.
- Die Statistikseite erreicht man über **Alle Statistiken** auf dem Dashboard (kein eigener Navigationseintrag, §11.1).

---

## 8. Datensicherung, Export und Import

Da alle Daten **nur lokal** existieren, ist die Datensicherung eine Kernfunktion.

| ID | Anforderung | Prio |
|---|---|---|
| F-BAK-01 | **Vollständiges Backup** als eine Datei exportieren: alle Decks, Karten, Notizen, Tags, Bilder, Lernfortschritt, Lernhistorie, Quellenangaben, Einstellungen. Hinterlegte Quell-PDFs optional. | Muss |
| F-BAK-02 | **Backup wiederherstellen** mit Wahl: *Ersetzen* (alle lokalen Daten werden durch das Backup ersetzt) oder *Zusammenführen* (neuere Änderungen gewinnen, Lernhistorie wird vereinigt). | Muss |
| F-BAK-03 | Vor dem Import zeigt die App eine Zusammenfassung (Anzahl Decks/Karten/Reviews, Exportdatum, Quellgerät) und verlangt eine Bestätigung. Bei *Ersetzen* wird empfohlen, vorher ein Backup des aktuellen Stands zu erstellen (Button direkt im Dialog). | Muss |
| F-BAK-04 | Ungültige oder beschädigte Dateien werden abgelehnt, **ohne** bestehende Daten zu verändern; die Fehlermeldung nennt den Grund. | Muss |
| F-BAK-05 | **Backup-Erinnerung**: einstellbares Intervall (Standard 7 Tage); Hinweis auf dem Dashboard, wenn überschritten. | Muss |
| F-BAK-06 | **Einzelne Decks** (inkl. Unterdecks) exportieren, wahlweise mit oder ohne Lernfortschritt. | Soll |
| F-BAK-07 | Exportierte Decks importieren (als neues Deck oder Zusammenführen mit vorhandenem). | Soll |
| F-BAK-08 | Auf Smartphones wird die Exportdatei über den System-Teilen-Dialog angeboten (z. B. „In Dateien sichern“, Mail, Cloud-App), sofern verfügbar; sonst als Download. | Muss |
| F-BAK-09 | Einstellungsseite zeigt den lokal belegten Speicher und das Datum des letzten Backups. | Muss |
| F-BAK-10 | Import aus anderen Formaten (CSV; Anki-Pakete). | Kann |

**Daten vom PC auf das Smartphone übertragen (Version 1):** Backup auf dem PC exportieren → Datei z. B. per Cloud-Speicher oder Kabel auf das Smartphone bringen → in der App auf dem Smartphone „Backup wiederherstellen“ → *Zusammenführen* wählen.

---

## 9. Einstellungen

| ID | Anforderung | Prio |
|---|---|---|
| F-SET-01 | **Darstellung:** Hell, Dunkel oder „Wie System“ (Standard). | Muss |
| F-SET-02 | **Lernen:** Limits neue Karten / Wiederholungen, Tagesziel (leer = Standard aus F-GOAL-03), Tagesgrenze, gewünschte Behaltensquote, maximales Intervall, Fuzz an/aus. | Muss |
| F-SET-03 | **KI-Karten:** Standardwerte für die Prompt-Vorlage (Kartendichte, Schwelle für Dublettenerkennung). | Soll |
| F-SET-04 | **Datensicherung:** Export, Import, Erinnerungsintervall, Speicherbelegung. | Muss |
| F-SET-05 | **Über die App:** Version, Hinweise zum Datenschutz, Link zur Anleitung, „Nach Updates suchen“. | Soll |
| F-SET-06 | **Alle Daten löschen** mit doppelter Bestätigung (Eingabe von „LÖSCHEN“). | Muss |

---

## 10. Zukunftsfähigkeit

| ID | Anforderung | Prio |
|---|---|---|
| F-FUT-01 | Das Datenmodell ist so angelegt, dass eine spätere **automatische Synchronisierung** zwischen Geräten möglich ist (geräteübergreifend eindeutige IDs, Änderungszeitpunkte, Löschprotokoll). Umsetzung nicht in Version 1. | Muss |
| F-FUT-02 | Neue **Lernmodi** (z. B. Lückentext, umgekehrte Karten, Multiple Choice) können ergänzt werden, ohne bestehende Karten zu migrieren. | Muss (Architektur) |

---

## 11. Benutzeroberfläche

### 11.1 Navigation

- **Smartphone (< 768 px):** Untere Navigationsleiste mit 4 Einträgen: **Start** · **Decks** · **KI-Karten** · **Einstellungen**. Lernsitzungen und Editor öffnen sich als Vollbild mit „Zurück“-Schaltfläche.
- **Tablet/Desktop (≥ 768 px):** Linke Seitenleiste mit denselben Einträgen und darunter der Deckbaum. Inhalt rechts daneben, maximale Lesebreite 960 px.
- Die Suche ist auf jeder Hauptseite über ein Suchsymbol in der Kopfzeile erreichbar (Desktop zusätzlich `Strg+K`).
- Jeder Bildschirm hat einen eindeutigen Titel; der Zurück-Button des Browsers bzw. die Zurück-Geste funktioniert überall.

### 11.2 Bildschirme

| Bildschirm | Inhalt |
|---|---|
| **Start (Dashboard)** | Tagesziel, fällig/neu/gelernt, „Jetzt lernen“, Streak, Heatmap, Backup-Hinweis, Kurzstatistiken, Link zu ausführlichen Statistiken. |
| **Statistiken** | Alle Auswertungen aus §7, Deck-Filter. |
| **Decks** | Deckbaum mit Zählern (fällig / neu / gesamt), Aktionen: lernen, öffnen, neues Deck, Unterdeck, umbenennen, verschieben, exportieren, löschen. |
| **Deck-Detail** | Kartenliste mit Suche, Filter, Sortierung, Mehrfachauswahl; Buttons „Lernen“ und „Neue Karte“. |
| **Karteneditor** | Deck-Auswahl, Vorderseite, Rückseite, Notiz, Tags, Bilder einfügen, Vorschau; bei KI-Karten Anzeige der Quelle. |
| **Lernsitzung** | Fortschritt oben; Karte mittig; unten „Antwort zeigen“ bzw. vier Bewertungsknöpfe mit Intervallen; Notizbereich; Menü (bearbeiten, rückgängig, beenden). |
| **Sitzungsende** | Zusammenfassung (F-STUDY-10), Buttons „Weiterlernen“ (falls Karten übrig) und „Zum Start“. |
| **Suche** | Suchfeld, Filter, Trefferliste. |
| **KI-Karten** | Button „Neue Karten mit Claude“, Liste offener Importe (fortsetzen/verwerfen), Liste hinterlegter Quell-PDFs. |
| **KI-Assistent** (Schritt-Assistent) | 1 Angaben (Titel, Seitenbereich, Dichte, Fokus) → 2 Prompt kopieren + Anleitung für claude.ai → 3 Antwort einfügen oder Datei wählen → 4 optional Quell-PDF wählen → 5 Vorschau, Zieldeck & Tags → 6 Übernahme bestätigen. |
| **Einstellungen** | Gruppen aus §9. |

### 11.3 Zentrale Abläufe

**Lernsitzung (Smartphone)**
1. Start → „Jetzt lernen“ (oder in Decks ein Deck → „Lernen“).
2. Vorderseite wird angezeigt → Tippen auf „Antwort zeigen“ (oder auf die Karte).
3. Rückseite + Notiz erscheinen → einer der vier Bewertungsknöpfe.
4. Nächste Karte. Bei Bedarf: Notiz antippen → bearbeiten → speichern, Sitzung läuft weiter.
5. Keine Karten mehr fällig → Sitzungsende-Bildschirm.

**Karte anlegen**
1. Deck-Detail → „Neue Karte“ (Deck vorausgewählt).
2. Vorder- und Rückseite eingeben, optional Bild, Tags, Notiz.
3. „Speichern“ oder „Speichern und nächste“.

**PDF zu Karten (empfohlen am PC)**
1. KI-Karten → „Neue Karten mit Claude“ → Dokumenttitel, Seitenbereich (z. B. ein Kapitel, ≤ 30 Seiten) und Dichte angeben.
2. „Prompt kopieren“ → „claude.ai öffnen“.
3. In claude.ai: neuer Chat → PDF anhängen → Prompt einfügen → senden → Antwort kopieren.
4. Zurück in der App: Antwort einfügen → „Einlesen“.
5. Optional: Quell-PDF wählen → Zitate und Seiten werden lokal geprüft.
6. Vorschau: auffällige Karten prüfen, bearbeiten, auswählen; Zieldeck und Tags wählen → „X Karten übernehmen“ → Bestätigung.
7. Optional: „Nächsten Abschnitt erstellen“ → weiter bei 2.

**Daten vom PC auf das Smartphone übertragen**: siehe §8.

### 11.4 Designsystem

- **Stil:** modern, minimalistisch, viel Weißraum, ruhige Farben, eine Akzentfarbe. Keine dekorativen Animationen; Übergänge ≤ 200 ms und bei „Bewegung reduzieren“ (System-Einstellung) deaktiviert.
- **Design-Tokens** (zentral definiert, siehe [ARCHITECTURE.md](ARCHITECTURE.md)): Farben (semantisch: Hintergrund, Oberfläche, Text, gedämpfter Text, Rahmen, Akzent, Erfolg, Warnung, Fehler), Abstände im 4-px-Raster, Eckenradien, Schatten, Schriftgrößen.
- **Typografie:** System-Schriftarten; Grundgröße 16 px; Karteninhalte 18 px (Smartphone) bzw. 20 px (Desktop); Zeilenhöhe 1,5.
- **Bewertungsknöpfe:** Farben Nochmal = Rot, Schwer = Orange, Gut = Grün, Einfach = Blau – immer **zusätzlich** mit Text beschriftet (nie nur Farbe).
- **Hell- und Dunkelmodus:** beide vollständig gestaltet; alle Farben erfüllen die Kontrastanforderungen in beiden Modi.
- **Komponenten:** Button (primär, sekundär, Gefahr, Text), Eingabefeld, Textbereich, Auswahl, Schalter, Checkbox, Dialog, Bottom-Sheet (Smartphone), Toast-Meldung, Karte (Container), Liste, Tabs, Fortschrittsbalken, Leerzustand mit Erklärung und Aktion.
- **Leerzustände:** Jede leere Liste erklärt, was hier erscheinen wird, und bietet die passende Aktion an (z. B. „Noch keine Decks – Erstes Deck anlegen“).
- **Rückmeldungen:** Speichern wird bestätigt (Toast), Fehler werden verständlich auf Deutsch erklärt, mit Handlungsvorschlag.

---

## 12. Nicht-funktionale Anforderungen

### Plattformen

| ID | Anforderung | Prio |
|---|---|---|
| NF-PLAT-01 | Unterstützte Browser (jeweils die zwei aktuellsten Hauptversionen): Chrome, Edge, Firefox (Desktop), Safari (macOS, iOS), Chrome (Android), Samsung Internet (nur manuell geprüft, nicht automatisiert testbar). | Muss |
| NF-PLAT-02 | Installierbar als PWA auf Windows/macOS/Linux (Chrome/Edge), Android (Chrome) und iOS (Safari „Zum Home-Bildschirm“). Firefox Desktop: Nutzung im Browser-Tab. | Muss |
| NF-PLAT-03 | Die App erklärt auf iOS, dass sie **als Home-Bildschirm-App** genutzt werden sollte, weil Safari Website-Daten sonst nach längerer Nichtnutzung löschen kann und Daten im Browser-Tab und in der installierten App getrennt sind. | Muss |

### Offline

| ID | Anforderung | Prio |
|---|---|---|
| NF-OFF-01 | Nach dem ersten Laden funktioniert die App **vollständig ohne Internet**, inklusive Import von KI-Karten. Nur der Schritt in claude.ai (außerhalb der App) braucht Internet. | Muss |
| NF-OFF-02 | *entfallen* (es gibt keine Online-Funktion in der App mehr). | – |
| NF-OFF-03 | Neue App-Versionen werden im Hintergrund geladen; die App fragt, ob neu geladen werden soll. Eine laufende Lernsitzung wird nie automatisch unterbrochen. | Muss |

### Performance

| ID | Anforderung | Prio |
|---|---|---|
| NF-PERF-01 | Flüssige Nutzung mit mindestens **10 000 Karten** und **100 000 Reviews**. | Muss |
| NF-PERF-02 | Start der installierten App bis zur Bedienbarkeit des Dashboards ≤ 2 s auf einem Mittelklasse-Smartphone (Referenz: ca. 3 Jahre altes Android-Gerät). | Soll |
| NF-PERF-03 | Nach einer Bewertung erscheint die nächste Karte in ≤ 100 ms. Suche liefert Ergebnisse in ≤ 300 ms. | Muss |
| NF-PERF-04 | Bilder werden beim Einfügen auf max. 1600 px Kantenlänge verkleinert und komprimiert; max. 2 MB pro Bild nach Komprimierung. | Muss |

### Barrierefreiheit

| ID | Anforderung | Prio |
|---|---|---|
| NF-A11Y-01 | Erfüllt **WCAG 2.1 Stufe AA**. | Muss |
| NF-A11Y-02 | Vollständig per Tastatur bedienbar, sichtbarer Fokus, logische Fokusreihenfolge, Fokus wird in Dialogen gehalten. | Muss |
| NF-A11Y-03 | Alle Bedienelemente haben zugängliche Namen; Formeln und Bilder haben Textalternativen (Bild-Beschreibung im Editor eingebbar). | Muss |
| NF-A11Y-04 | Touch-Ziele mindestens 44 × 44 px. | Muss |
| NF-A11Y-05 | Systemeinstellungen für Schriftgröße (bis 200 %), „Bewegung reduzieren“ und Farbschema werden respektiert. | Muss |

### Sicherheit und Datenschutz

| ID | Anforderung | Prio |
|---|---|---|
| NF-SEC-01 | Alle Nutzerdaten bleiben auf dem Gerät. Die App sendet keine Daten an Dritte; was der Nutzer selbst in claude.ai hochlädt, liegt außerhalb der App. | Muss |
| NF-SEC-02 | Keine Telemetrie, keine Analyse-Dienste, keine extern geladenen Skripte, Schriften oder Bilder. | Muss |
| NF-SEC-03 | Die App baut keine Netzwerkverbindungen außer zum eigenen Host (App-Dateien und Updates) auf; durchgesetzt per Content Security Policy. | Muss |
| NF-SEC-04 | Karteninhalte (auch KI-generierte und importierte) können keinen ausführbaren Code oder fremde Inhalte einschleusen (kein Roh-HTML, keine externen Ressourcen). | Muss |

### Sprache

| ID | Anforderung | Prio |
|---|---|---|
| NF-LANG-01 | Oberfläche vollständig auf Deutsch. Texte sind zentral abgelegt, damit eine spätere Übersetzung möglich ist. | Muss |
| NF-LANG-02 | Datums- und Zahlenformate nach deutscher Konvention (z. B. 09.12.2026, 1.234). | Muss |

---

## 13. Annahmen

Diese Punkte wurden ohne ausdrückliche Vorgabe festgelegt und vom Nutzer am 2026-12-09 **bestätigt**:

1. **A1:** Standardwerte (20 neue Karten/Tag, 200 Wiederholungen/Tag, 90 % Behaltensquote, Tagesgrenze 04:00) orientieren sich an gängigen Lernprogrammen.
2. **A2:** Notizen enthalten in Version 1 keine Bilder (F-NOTE-04).
3. **A3:** Die Kartenanzahl liegt realistisch unter 10 000 (NF-PERF-01); darüber kann die Suche langsamer werden.
4. **A4:** Firefox Desktop unterstützt keine PWA-Installation; Nutzung dort nur im Tab.
5. **A5:** Die Navigation enthält keinen eigenen Eintrag „Lernen“; gelernt wird über „Jetzt lernen“ auf dem Dashboard oder über ein Deck.
6. **A6:** Der Nutzer hat ein Claude-Abo, mit dem er PDFs in claude.ai hochladen kann. Die Nutzungsgrenzen des Abos reichen, wenn kapitelweise gearbeitet wird.
7. **A7:** Manuell getestet wird auf dem Smartphone des Nutzers (Redmi, Android, Chrome) und unter Windows. iOS wird nur automatisiert geprüft (kein Gerät vorhanden). *(Ergänzt 2026-12-09.)*

---

## 14. Änderungshistorie

| Datum | Änderung |
|---|---|
| 2026-12-09 | Entwurf v1. |
| 2026-12-09 | Entwurf v2: KI-Karten werden im Claude-Abo erstellt und importiert statt über die API (Entscheidung des Nutzers). §6 neu gefasst und neu nummeriert, F-SET-03, NF-OFF-01/02, NF-SEC-01/03 angepasst. |
| 2026-12-27 | F-SET-02 um das Tagesziel ergänzt (vorher nur in F-GOAL-03 genannt); F-STUDY-09: Rückgängig auch vom Sitzungsende-Bildschirm (Entscheidung des Nutzers). |
| 2026-12-27 | §7: Festlegungen zu Zeiträumen, Lernserie, Prognose, schwierigen Karten („Diese Karten lernen“) und Deck-Filter (Phase 6). |
| 2026-12-27 | §6: Umsetzungsdetails des KI-Imports (Phase 7) in AI.md §12 festgehalten; Anforderungen unverändert. |
| 2026-12-27 | §6/§8: Umsetzung F-AI-11/12 (Quell-PDF-Schritt in der Vorschau, Dokumentliste und -seite unter KI-Karten); Details in AI.md §13. |
| 2026-12-27 | Umsetzung F-BAK-06/07 (Deck-Aktion „Exportieren“, Deck-Import im Wiederherstellen-Dialog) und F-BAK-01 mit optionalen Quell-PDFs. |
| 2027-01-02 | Umsetzung F-SET-05 („Über die App“ in den Einstellungen, Anleitung = README auf GitHub). |
