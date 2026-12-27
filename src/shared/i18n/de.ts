import { formatNumber } from './format';

/**
 * All German UI texts in one place (CLAUDE.md: no hard-coded strings in components).
 * `as const` keeps the literal types so typos in keys fail the type check.
 */

/** "Karte" or "3 Karten" for messages about one or several cards. */
function cardCount(count: number): string {
  return count === 1 ? 'Karte' : `${formatNumber(count)} Karten`;
}

export const de = {
  app: {
    name: 'Lernapp',
    skipToContent: 'Zum Inhalt springen',
  },
  ui: {
    close: 'Schließen',
    cancel: 'Abbrechen',
    loading: 'Wird geladen …',
    notifications: 'Benachrichtigungen',
  },
  nav: {
    label: 'Hauptnavigation',
    start: 'Start',
    decks: 'Decks',
    aiCards: 'KI-Karten',
    settings: 'Einstellungen',
    search: 'Suche öffnen (Strg+K)',
  },
  pages: {
    start: {
      title: 'Start',
    },
    statistics: {
      title: 'Statistiken',
    },
    decks: {
      title: 'Decks',
    },
    deck: {
      title: 'Deck',
    },
    newCard: {
      title: 'Neue Karte',
    },
    editCard: {
      title: 'Karte bearbeiten',
    },
    tags: {
      title: 'Tags',
    },
    aiCards: {
      title: 'KI-Karten',
    },
    document: {
      title: 'Quell-PDF',
    },
    search: {
      title: 'Suche',
    },
    settings: {
      title: 'Einstellungen',
    },
    notFound: {
      title: 'Seite nicht gefunden',
      message: 'Diese Seite gibt es nicht.',
      backToStart: 'Zur Startseite',
    },
  },
  settings: {
    percent: (percent: number) => `${String(percent)} %`,
    appearance: {
      title: 'Darstellung',
      themeLabel: 'Farbschema',
      system: 'Wie System',
      light: 'Hell',
      dark: 'Dunkel',
    },
    study: {
      title: 'Lernen',
      newCardsPerDay: 'Neue Karten pro Tag',
      reviewsPerDay: 'Wiederholungen pro Tag',
      limitHint: '0 bedeutet: keine.',
      limitInvalid: 'Bitte gib eine ganze Zahl von 0 bis 9.999 ein.',
      dailyGoal: 'Tagesziel (Karten pro Tag)',
      dailyGoalHint: 'Leer lassen: alle fälligen Karten plus das Limit neuer Karten.',
      dailyGoalInvalid: 'Bitte gib eine ganze Zahl von 1 bis 9.999 ein oder lass das Feld leer.',
      dayStartHour: 'Neuer Lerntag beginnt um',
      hour: (hour: number) => `${String(hour).padStart(2, '0')}:00 Uhr`,
      desiredRetention: 'Gewünschte Behaltensquote',
      retentionHint:
        'Wie sicher du dich bei einer fälligen Karte erinnern willst. Höher heißt: kürzere Abstände, mehr Wiederholungen (70–97 %).',
      maximumInterval: 'Maximales Intervall in Tagen',
      maximumIntervalHint: 'Längster Abstand zwischen zwei Wiederholungen einer Karte.',
      maximumIntervalInvalid: 'Bitte gib eine Zahl von 1 bis 36.500 ein.',
      fuzz: 'Intervalle leicht streuen',
      fuzzHint: 'Verhindert, dass viele Karten am selben Tag fällig werden.',
    },
    aiCards: {
      title: 'KI-Karten',
      defaultDensity: 'Standard-Kartendichte',
      defaultDensityHint: 'Vorauswahl beim Erstellen eines neuen Prompts.',
      duplicateThreshold: 'Schwelle für Dubletten',
      duplicateThresholdHint:
        'Ab dieser Ähnlichkeit der Vorderseiten gilt ein Vorschlag als Dublette. Niedriger = strenger.',
    },
    backup: {
      title: 'Datensicherung',
      persistenceLabel: 'Dauerhafter Speicher',
      persistence: {
        granted: 'Aktiv – der Browser löscht deine Daten nicht automatisch.',
        denied:
          'Nicht aktiv – der Browser darf deine Daten bei Speichermangel löschen. Erstelle regelmäßig Backups; nach der Installation als App wird der Speicher meist dauerhaft.',
        unsupported:
          'Dieser Browser bietet keinen dauerhaften Speicher an. Erstelle regelmäßig Backups.',
        checking: 'Wird geprüft …',
      },
    },
    about: {
      title: 'Über die App',
      version: (version: string) => `Version ${version}`,
      privacy:
        'Datenschutz: Alle Daten bleiben ausschließlich auf diesem Gerät. Die App baut keine Verbindungen zu fremden Servern auf und enthält keine Werbung und keine Tracker. Sichere deine Daten regelmäßig mit einem Backup.',
      manual: 'Anleitung öffnen',
      manualHint: 'Öffnet die Anleitung auf GitHub in einem neuen Fenster.',
      checkUpdates: 'Nach Updates suchen',
      checking: 'Suche nach Updates …',
      results: {
        available:
          'Eine neue Version wurde gefunden. Der Hinweis zum Aktualisieren erscheint gleich.',
        upToDate: 'Die App ist auf dem neuesten Stand.',
        failed:
          'Die Suche ist fehlgeschlagen. Prüfe die Internetverbindung und versuche es erneut.',
        unavailable:
          'In dieser Ansicht lässt sich nicht nach Updates suchen. Öffne die installierte App.',
      },
    },
  },
  onboarding: {
    title: 'Willkommen in der Lernapp',
    intro:
      'Lerne mit Karteikarten – auch offline. Alle Daten bleiben ausschließlich auf diesem Gerät.',
    backupHint:
      'Da es keinen Server gibt, sicherst du deine Daten selbst: Exportiere regelmäßig ein Backup unter Einstellungen → Datensicherung.',
    installHint:
      'Tipp: Installiere die App über das Browser-Menü („App installieren“ bzw. „Zum Startbildschirm hinzufügen“). Dann startet sie wie eine normale App.',
    iosTitle: 'Wichtig auf iPhone und iPad',
    iosHint:
      'Füge die App über „Teilen → Zum Home-Bildschirm“ hinzu und nutze nur diese installierte App. Safari kann Daten von Websites nach einigen Tagen ohne Nutzung löschen, und die Daten im Browser-Tab und in der installierten App sind getrennt.',
    start: 'Los geht’s',
  },
  update: {
    available: 'Eine neue Version der App ist verfügbar.',
    reload: 'Jetzt aktualisieren',
    later: 'Später',
  },
  errors: {
    boundaryTitle: 'Etwas ist schiefgelaufen',
    boundaryMessage:
      'Dieser Bereich konnte nicht angezeigt werden. Deine Daten sind nicht betroffen. Lade die Seite neu oder wechsle in einen anderen Bereich.',
    reload: 'Seite neu laden',
    storageFull:
      'Der Speicher des Geräts ist voll. Bitte gib Speicherplatz frei (z. B. nicht benötigte Apps oder Dateien) und exportiere zur Sicherheit ein Backup.',
  },
  validation: {
    deckNameRequired: 'Bitte gib einen Namen für das Deck ein.',
    deckNameTooLong: 'Der Name darf höchstens 100 Zeichen lang sein.',
    deckNameTaken:
      'Auf dieser Ebene gibt es schon ein Deck mit diesem Namen. Bitte wähle einen anderen Namen.',
    deckDescriptionTooLong: 'Die Beschreibung darf höchstens 2.000 Zeichen lang sein.',
    deckNotFound: 'Das Deck wurde nicht gefunden. Möglicherweise wurde es inzwischen gelöscht.',
    parentNotFound: 'Das gewählte Elterndeck gibt es nicht mehr. Bitte wähle ein anderes.',
    deckCycle:
      'Ein Deck kann nicht in sich selbst oder in eines seiner Unterdecks verschoben werden.',
    frontRequired: 'Bitte fülle die Vorderseite aus.',
    backRequired: 'Bitte fülle die Rückseite aus.',
    cardSideTooLong: 'Eine Kartenseite darf höchstens 20.000 Zeichen lang sein.',
    cardNotFound: 'Die Karte wurde nicht gefunden. Möglicherweise wurde sie inzwischen gelöscht.',
    tagNameInvalid: 'Ein Tag muss 1 bis 50 Zeichen lang sein und darf kein Komma enthalten.',
    tagNameTaken:
      'Diesen Tag gibt es schon. Nutze „Zusammenführen“, um zwei Tags zu einem zu vereinen.',
    tagNotFound: 'Der Tag wurde nicht gefunden. Möglicherweise wurde er inzwischen gelöscht.',
    tagMergeSame: 'Bitte wähle als Ziel einen anderen Tag.',
    noteTooLong: 'Die Notiz darf höchstens 10.000 Zeichen lang sein.',
    imageUnsupported:
      'Dieses Dateiformat wird nicht unterstützt. Bitte wähle ein JPG-, PNG-, WebP- oder GIF-Bild.',
    imageTooLarge:
      'Das Bild ist auch nach dem Verkleinern größer als 2 MB. Bitte wähle ein kleineres Bild.',
    imageReadFailed:
      'Das Bild konnte nicht gelesen werden. Bitte versuche es mit einer anderen Datei.',
  },
  decks: {
    newDeck: 'Neues Deck',
    manageTags: 'Tags verwalten',
    treeLabel: 'Deckbaum',
    sidebarLabel: 'Decks',
    emptyTitle: 'Noch keine Decks',
    emptyDescription:
      'Decks sind Karteikartensätze, zum Beispiel eines pro Fach. Unterdecks gliedern sie weiter.',
    createFirst: 'Erstes Deck anlegen',
    counts: (due: number, fresh: number, total: number) =>
      `${formatNumber(due)} fällig · ${formatNumber(fresh)} neu · ${formatNumber(total)} gesamt`,
    expand: (name: string) => `Unterdecks von ${name} einblenden`,
    collapse: (name: string) => `Unterdecks von ${name} ausblenden`,
    actionsFor: (name: string) => `Aktionen für ${name}`,
    actions: {
      open: 'Öffnen',
      newCard: 'Neue Karte',
      newSubdeck: 'Unterdeck anlegen',
      edit: 'Umbenennen',
      move: 'Verschieben',
      export: 'Exportieren',
      delete: 'Löschen',
    },
    form: {
      createTitle: 'Neues Deck',
      createSubdeckTitle: (parent: string) => `Neues Unterdeck in „${parent}“`,
      editTitle: 'Deck bearbeiten',
      name: 'Name',
      description: 'Beschreibung (optional)',
      descriptionHint: 'Markdown möglich, höchstens 2.000 Zeichen.',
      parent: 'Elterndeck',
      topLevel: 'Oberste Ebene',
      create: 'Anlegen',
      save: 'Speichern',
      created: 'Deck angelegt.',
      saved: 'Deck gespeichert.',
    },
    move: {
      title: (name: string) => `„${name}“ verschieben`,
      target: 'Neues Elterndeck',
      hint: 'Unterdecks und Karten werden mitverschoben. Das Deck selbst und seine Unterdecks stehen nicht zur Wahl.',
      submit: 'Verschieben',
      done: 'Deck verschoben.',
    },
    remove: {
      title: (name: string) => `„${name}“ löschen?`,
      description: (subdecks: number, cards: number) =>
        `Das Deck wird mit ${formatNumber(subdecks)} ${subdecks === 1 ? 'Unterdeck' : 'Unterdecks'} und ${formatNumber(cards)} ${cards === 1 ? 'Karte' : 'Karten'} endgültig gelöscht. Das kann nicht rückgängig gemacht werden.`,
      confirm: 'Endgültig löschen',
      done: 'Deck gelöscht.',
    },
    detail: {
      notFoundTitle: 'Deck nicht gefunden',
      notFoundDescription: 'Dieses Deck gibt es nicht (mehr). Vielleicht wurde es gelöscht.',
      backToDecks: 'Zu den Decks',
      breadcrumb: 'Pfad',
      subdecks: 'Unterdecks',
      newCard: 'Neue Karte',
      searchInDeck: 'In diesem Deck suchen',
      deckActions: 'Deck-Aktionen',
    },
  },
  cards: {
    list: {
      title: 'Karten',
      sort: 'Sortierung',
      sortOrders: {
        created: 'Zuletzt erstellt',
        updated: 'Zuletzt geändert',
        due: 'Fälligkeit',
        alphabetical: 'Alphabetisch',
      },
      selectAll: 'Alle auswählen',
      select: (front: string) => `Auswählen: ${front}`,
      selectedCount: (count: number) => `${formatNumber(count)} ausgewählt`,
      selectionActions: 'Aktionen für die Auswahl',
      move: 'Verschieben',
      duplicate: 'Duplizieren',
      delete: 'Löschen',
      emptyTitle: 'Noch keine Karten',
      emptyDescription: 'Lege die erste Karte für dieses Deck an.',
      createFirst: 'Erste Karte anlegen',
      showMore: 'Weitere Karten anzeigen',
      dueOn: (date: string) => `fällig ${date}`,
      status: {
        new: 'Neu',
        learning: 'Lernend',
        review: 'Wiederholend',
      },
    },
    move: {
      title: (count: number) => `${cardCount(count)} verschieben`,
      target: 'Zieldeck',
      hint: 'Lernfortschritt und Tags bleiben erhalten.',
      submit: 'Verschieben',
      done: (count: number) => `${cardCount(count)} verschoben.`,
    },
    duplicate: {
      done: (count: number) =>
        `${count === 1 ? 'Kopie' : `${formatNumber(count)} Kopien`} angelegt (ohne Lernfortschritt).`,
    },
    remove: {
      title: (count: number) => `${cardCount(count)} löschen?`,
      description:
        'Die Karten werden mit ihrem Lernfortschritt endgültig gelöscht. Das kann nicht rückgängig gemacht werden.',
      confirm: 'Endgültig löschen',
      done: (count: number) => `${cardCount(count)} gelöscht.`,
    },
    editor: {
      deck: 'Deck',
      front: 'Vorderseite (Frage)',
      back: 'Rückseite (Antwort)',
      markdownHint: 'Markdown und Formeln ($…$ bzw. $$…$$) möglich.',
      preview: 'Vorschau',
      previewEmpty: 'Noch leer.',
      showPreview: 'Vorschau',
      showEditor: 'Bearbeiten',
      modeLabel: 'Ansicht',
      save: 'Speichern',
      saveAndNext: 'Speichern und nächste',
      cancel: 'Abbrechen',
      goBack: 'Zurück',
      saved: 'Karte gespeichert.',
      savedNext: 'Karte gespeichert. Weiter mit der nächsten.',
      delete: 'Löschen',
      duplicate: 'Duplizieren',
      notFoundTitle: 'Karte nicht gefunden',
      notFoundDescription: 'Diese Karte gibt es nicht (mehr). Vielleicht wurde sie gelöscht.',
      noDecksTitle: 'Zuerst ein Deck anlegen',
      noDecksDescription: 'Jede Karte gehört zu einem Deck. Lege zuerst ein Deck an.',
    },
    toolbar: {
      label: (field: string) => `Formatierung: ${field}`,
      bold: 'Fett',
      italic: 'Kursiv',
      heading: 'Überschrift',
      bulletList: 'Aufzählung',
      numberedList: 'Nummerierte Liste',
      code: 'Code',
      codeBlock: 'Codeblock',
      link: 'Link',
      math: 'Formel',
      mathBlock: 'Abgesetzte Formel',
      table: 'Tabelle',
    },
  },
  tags: {
    input: {
      hint: 'Mit Enter oder Komma hinzufügen.',
      placeholder: 'Tag eingeben',
      remove: (name: string) => `Tag ${name} entfernen`,
      suggestions: 'Vorhandene Tags',
    },
    page: {
      emptyTitle: 'Noch keine Tags',
      emptyDescription:
        'Tags sind deckübergreifende Schlagwörter. Du vergibst sie im Karteneditor.',
      usage: (count: number) => `${formatNumber(count)} ${count === 1 ? 'Karte' : 'Karten'}`,
      actionsFor: (name: string) => `Aktionen für Tag ${name}`,
      rename: 'Umbenennen',
      merge: 'Zusammenführen',
      delete: 'Löschen',
      name: 'Name',
      save: 'Speichern',
      renameTitle: (name: string) => `Tag „${name}“ umbenennen`,
      renamed: 'Tag umbenannt.',
      mergeTitle: (name: string) => `Tag „${name}“ zusammenführen`,
      mergeTarget: 'Zusammenführen mit',
      mergeHint:
        'Alle Karten mit diesem Tag erhalten den gewählten Tag; danach wird dieser Tag gelöscht.',
      mergeSubmit: 'Zusammenführen',
      merged: 'Tags zusammengeführt.',
      deleteTitle: (name: string) => `Tag „${name}“ löschen?`,
      deleteDescription: (count: number) =>
        `Der Tag wird von ${formatNumber(count)} ${count === 1 ? 'Karte' : 'Karten'} entfernt. Die Karten selbst bleiben erhalten.`,
      deleteConfirm: 'Tag löschen',
      deleted: 'Tag gelöscht.',
    },
  },
  search: {
    label: 'Suchbegriff',
    placeholder: 'Vorderseite, Rückseite oder Notiz',
    filters: 'Filter',
    deck: 'Deck (inkl. Unterdecks)',
    allDecks: 'Alle Decks',
    tags: 'Tags (Karte muss alle gewählten haben)',
    status: 'Lernstatus',
    origin: 'Herkunft',
    any: 'Alle',
    origins: {
      manual: 'Manuell',
      ai: 'KI',
      import: 'Import',
    },
    resetFilters: 'Filter zurücksetzen',
    resultCount: (count: number) => `${formatNumber(count)} Treffer`,
    results: 'Suchergebnisse',
    hintTitle: 'Karten durchsuchen',
    hintDescription:
      'Gib einen Suchbegriff ein oder wähle einen Filter. Groß- und Kleinschreibung sowie Umlaute und Akzente spielen keine Rolle.',
    noResultsTitle: 'Keine Treffer',
    noResultsDescription: 'Prüfe die Schreibweise oder entferne Filter.',
    showMore: 'Weitere Treffer anzeigen',
  },
  markdown: {
    externalImage: (alt: string) =>
      alt ? `Externes Bild „${alt}“ wird nicht geladen` : 'Externes Bild wird nicht geladen',
    missingImage: (alt: string) => (alt ? `Bild „${alt}“ nicht gefunden` : 'Bild nicht gefunden'),
    newTab: '(öffnet in neuem Tab)',
  },
  study: {
    pageTitle: 'Lernen',
    startDeck: 'Lernen',
    tagFilterLabel: 'Nur Karten mit allen diesen Tags',
    tagFilterTitle: 'Nach Tags lernen',
    startWithTags: 'Nach Tags lernen',
    startFiltered: 'Lernen starten',
    showAnswer: 'Antwort zeigen',
    front: 'Vorderseite',
    back: 'Rückseite',
    ratingsLabel: 'Wie gut wusstest du es?',
    ratings: { 1: 'Nochmal', 2: 'Schwer', 3: 'Gut', 4: 'Einfach' },
    /** Read out between rating and interval; the visible button shows both on two lines. */
    intervalPrefix: ', nächstes Intervall ',
    progressLabel: 'Noch offen',
    progress: { new: 'Neu', learning: 'Lernend', review: 'Fällig' },
    end: 'Sitzung beenden',
    undo: 'Rückgängig',
    undone: 'Letzte Bewertung rückgängig gemacht.',
    undoFailed: 'Die letzte Bewertung konnte nicht rückgängig gemacht werden.',
    editCard: 'Karte bearbeiten',
    keyboardHint:
      'Tastatur: Leertaste zeigt die Antwort, 1–4 bewertet, N bearbeitet die Notiz, Strg+Z macht rückgängig.',
    note: {
      add: 'Notiz hinzufügen',
      edit: 'Notiz bearbeiten',
      save: 'Notiz speichern',
      cancel: 'Abbrechen',
      saved: 'Notiz gespeichert.',
      removed: 'Notiz gelöscht.',
    },
    emptyTitle: 'Gerade nichts zu lernen',
    emptyDescription:
      'Heute sind keine Karten mehr fällig, und das Tageslimit für neue Karten ist erreicht oder es gibt keine neuen Karten.',
    loading: 'Lernsitzung wird vorbereitet …',
    summary: {
      title: 'Sitzung beendet',
      cards: (count: number) =>
        count === 1 ? '1 Karte gelernt' : `${formatNumber(count)} Karten gelernt`,
      ratingsTitle: 'Bewertungen',
      time: 'Lernzeit',
      continue: 'Weiterlernen',
      undoLast: 'Letzte Bewertung rückgängig',
      toStart: 'Zum Start',
    },
  },
  dashboard: {
    todayTitle: 'Heute',
    due: 'Fällig',
    newCards: 'Neu',
    studied: 'Gelernt',
    studyNow: 'Jetzt lernen',
    nothingDue: 'Für heute ist alles gelernt. Neue Karten legst du in einem Deck an.',
    streakTitle: 'Lernserie',
    streakCurrent: (count: number) =>
      count === 1 ? '1 Tag in Folge' : `${formatNumber(count)} Tage in Folge`,
    streakLongest: (count: number) =>
      count === 1 ? 'Längste Serie: 1 Tag' : `Längste Serie: ${formatNumber(count)} Tage`,
    streakHint: 'Ein Lerntag zählt, sobald du mindestens eine Karte bewertet hast.',
    allStatistics: 'Alle Statistiken',
  },
  statistics: {
    deckFilter: 'Deck',
    allDecks: 'Alle Decks',
    activityTitle: 'Lernaktivität',
    activitySummary: (reviews: number, days: number) =>
      `${reviews === 1 ? '1 Bewertung' : `${formatNumber(reviews)} Bewertungen`} an ${days === 1 ? '1 Lerntag' : `${formatNumber(days)} Lerntagen`} in den letzten 12 Monaten`,
    activityDay: (date: string, count: number) =>
      count === 1 ? `${date}: 1 Bewertung` : `${date}: ${formatNumber(count)} Bewertungen`,
    activityLegendLess: 'Weniger',
    activityLegendMore: 'Mehr',
    asTable: 'Als Tabelle anzeigen',
    month: 'Monat',
    reviews: 'Bewertungen',
    activeDays: 'Lerntage',
    ratesTitle: 'Richtige Antworten',
    ratesHint: '„Nochmal“ zählt als falsch, alle anderen Bewertungen als richtig.',
    period: { today: 'Heute', week: '7 Tage', month: '30 Tage' },
    kind: { new: 'Neue Karten', review: 'Wiederholungen', all: 'Gesamt' },
    rateCount: (correct: number, total: number) =>
      `${formatNumber(correct)} von ${formatNumber(total)}`,
    noRate: '–',
    inventoryTitle: 'Kartenbestand',
    inventoryDescription: (total: number) =>
      total === 1 ? '1 Karte nach Lernstand' : `${formatNumber(total)} Karten nach Lernstand`,
    inventory: { new: 'Neu', learning: 'Lernend', review: 'Wiederholung' },
    state: 'Lernstand',
    cards: 'Karten',
    forecastTitle: 'Prognose',
    forecastDescription: (total: number) =>
      `${formatNumber(total)} fällige Karten in den nächsten 30 Tagen (überfällige zählen für heute)`,
    day: 'Tag',
    due: 'Fällig',
    difficultTitle: 'Schwierige Karten',
    difficultHint: 'Mindestens dreimal vergessen oder von FSRS als sehr schwer eingestuft.',
    difficultEmpty: 'Keine schwierigen Karten – weiter so!',
    lapses: (count: number) =>
      count === 1 ? '1-mal vergessen' : `${formatNumber(count)}-mal vergessen`,
    difficulty: (value: string) => `Schwierigkeit ${value} von 10`,
    studyDifficult: 'Diese Karten lernen',
    edit: 'Bearbeiten',
    /** Starts with the visible button text, as WCAG 2.5.3 asks. */
    editCard: (front: string) => `Bearbeiten: ${front}`,
    chartsLoading: 'Diagramm wird geladen …',
  },
  /** F-GOAL-03, shown on the dashboard and at the end of a session. */
  goal: {
    title: 'Tagesziel',
    progress: (done: number, target: number) =>
      `${formatNumber(done)} von ${formatNumber(target)} Karten`,
    reached: 'Tagesziel erreicht!',
  },
  history: {
    title: 'Lernhistorie',
    empty: 'Diese Karte wurde noch nicht gelernt.',
    date: 'Datum',
    rating: 'Bewertung',
    interval: 'Nächstes Intervall',
    learningStep: 'Lernschritt',
    reset: 'Lernfortschritt zurücksetzen',
    resetTitle: 'Lernfortschritt zurücksetzen?',
    resetDescription:
      'Die Karte gilt danach wieder als neu und kommt mit den neuen Karten dran. Die Lernhistorie bleibt erhalten.',
    resetConfirm: 'Zurücksetzen',
    resetCancel: 'Abbrechen',
    resetDone: 'Lernfortschritt zurückgesetzt.',
  },
  notes: {
    title: 'Meine Notiz',
    hint: 'Nur für dich, getrennt von der Antwort. Markdown und Formeln sind möglich, Bilder nicht.',
  },
  images: {
    insert: 'Bild einfügen',
    processing: 'Bild wird verkleinert …',
    defaultAlt: 'Bild',
    dropHint: 'Bilder kannst du auch hineinziehen oder aus der Zwischenablage einfügen.',
  },
  backup: {
    exportButton: 'Backup erstellen',
    exporting: 'Backup wird erstellt …',
    exported: 'Backup erstellt.',
    shareTitle: 'Lernapp-Backup',
    ready: {
      title: 'Backup ist bereit',
      description:
        'Tippe auf „Teilen“ und wähle, wo das Backup gespeichert werden soll – z. B. „In Dateien sichern“, Google Drive oder Mail.',
      share: 'Teilen',
      cancel: 'Abbrechen',
    },
    importButton: 'Backup wiederherstellen',
    importHint: 'Exportierte Decks importierst du ebenfalls über „Backup wiederherstellen“.',
    reading: 'Backup wird geprüft …',
    includePdfs: (size: string) => `Quell-PDFs einschließen (ca. ${size})`,
    includePdfsHint:
      'Macht das Backup größer. Ohne PDFs bleiben Karten und Quellenangaben erhalten; für die Zitatprüfung wählst du das PDF dann erneut.',
    pdfsAnalyzing:
      'Die wiederhergestellten PDFs werden im Hintergrund für die Zitatprüfung gelesen.',
    deckExport: {
      title: (name: string) => `„${name}“ exportieren`,
      description:
        'Die Datei enthält das Deck mit allen Unterdecks, Karten, Notizen, Bildern und Quellenangaben. Importieren kannst du sie unter Einstellungen → Backup wiederherstellen.',
      includeScheduling: 'Lernfortschritt einschließen',
      includeSchedulingHint:
        'Mit Lernzuständen und Bewertungen. Ohne starten die Karten beim Import als neue Karten.',
      confirm: 'Exportieren',
      exporting: 'Wird erstellt …',
      done: 'Deck exportiert.',
      shareTitle: 'Lernapp-Deck',
      readyTitle: 'Deck-Datei ist bereit',
      readyDescription:
        'Tippe auf „Teilen“ und wähle, wohin die Datei soll – z. B. Mail, Messenger oder „In Dateien sichern“.',
      cancel: 'Abbrechen',
    },
    lastBackup: 'Letztes Backup',
    never: 'noch nie',
    reminderLabel: 'Erinnerung an ein Backup',
    reminderOff: 'Aus',
    reminderDays: (days: number) => (days === 1 ? 'Jeden Tag' : `Alle ${formatNumber(days)} Tage`),
    storageLabel: 'Belegter Speicher',
    storageUsage: (used: string, quota: string) => `${used} von ${quota} verfügbar`,
    storageUnknown: 'Dieser Browser zeigt die Speicherbelegung nicht an.',
    summary: {
      title: 'Backup wiederherstellen?',
      exportedAt: 'Erstellt am',
      device: 'Quellgerät',
      thisDevice: 'dieses Gerät',
      otherDevice: 'ein anderes Gerät',
      decks: 'Decks',
      cards: 'Karten',
      notes: 'Notizen',
      images: 'Bilder',
      reviews: 'Bewertungen',
      modeLabel: 'Art der Wiederherstellung',
      replace: 'Ersetzen',
      replaceHint: 'Alle Daten auf diesem Gerät werden durch das Backup ersetzt.',
      merge: 'Zusammenführen',
      mergeHint:
        'Daten aus dem Backup kommen hinzu; bei Karten in beiden Ständen gewinnt die neuere Änderung.',
      backupFirst: 'Vorher aktuellen Stand sichern',
      confirm: 'Wiederherstellen',
      cancel: 'Abbrechen',
      pdfs: 'Quell-PDFs',
      deckTitle: 'Deck importieren?',
      deckNames: 'Deck',
      progress: 'Lernfortschritt',
      included: 'enthalten',
      notIncluded: 'nicht enthalten',
      deckModeLabel: 'Art des Imports',
      asNew: 'Als neues Deck',
      asNewHint:
        'Legt eine eigenständige Kopie an; vorhandene Decks bleiben unverändert. Ein schon vergebener Name bekommt eine Nummer.',
      deckMerge: 'Zusammenführen',
      deckMergeHint:
        'Karten, die es hier schon gibt, werden aktualisiert (die neuere Änderung gewinnt); ein gleichnamiges Deck wird ergänzt.',
      deckConfirm: 'Importieren',
    },
    imported: 'Backup wiederhergestellt.',
    deckImported: 'Deck importiert.',
    errors: {
      notZip:
        'Die Datei ist kein Lernapp-Backup (kein ZIP-Archiv). Bitte wähle eine .zip-Datei, die die App erstellt hat.',
      noManifest: 'Im Archiv fehlt die Datei manifest.json. Ist das wirklich ein Lernapp-Backup?',
      wrongFormat:
        'Die Datei ist kein Lernapp-Backup. Bitte wähle eine Datei, die die App erstellt hat.',
      newerVersion:
        'Das Backup stammt aus einer neueren App-Version. Bitte aktualisiere die App und versuche es erneut.',
      badDocument: 'Eine PDF-Datei im Backup passt zu keinem Dokument. Es wurde nichts verändert.',
      wrongScope:
        'Diese Datei passt nicht zu dieser Art des Imports. Bitte wähle die Datei erneut.',
      invalidData: (file: string) =>
        `Das Backup ist beschädigt: Die Daten in „${file}“ sind ungültig. Es wurde nichts verändert.`,
      missingMedia: 'Im Backup fehlt mindestens ein Bild. Es wurde nichts verändert.',
      brokenReference:
        'Das Backup ist unvollständig: Einige Karten verweisen auf fehlende Decks. Es wurde nichts verändert.',
    },
    reminder: {
      title: 'Zeit für ein Backup',
      neverText:
        'Du hast noch kein Backup erstellt. Deine Daten liegen nur auf diesem Gerät – sichere sie mit einem Klick.',
      dueText: (days: number) =>
        `Dein letztes Backup ist ${formatNumber(days)} ${days === 1 ? 'Tag' : 'Tage'} alt.`,
      action: 'Zur Datensicherung',
    },
    deleteAll: {
      button: 'Alle Daten löschen',
      title: 'Alle Daten löschen?',
      description:
        'Löscht alle Decks, Karten, Notizen, Bilder, den Lernfortschritt und die Einstellungen auf diesem Gerät. Das kann nicht rückgängig gemacht werden – erstelle vorher ein Backup.',
      confirmLabel: 'Gib zur Bestätigung LÖSCHEN ein',
      confirmWord: 'LÖSCHEN',
      confirm: 'Endgültig löschen',
      cancel: 'Abbrechen',
      done: 'Alle Daten wurden gelöscht.',
    },
  },
  aiImport: {
    intro:
      'Claude erstellt die Karten in deinem Abo auf claude.ai, die App liest das Ergebnis ein. Die App selbst sendet dabei keine Daten.',
    newTitle: 'Neue Karten mit Claude',
    documentTitle: 'Dokumenttitel',
    documentTitleHint:
      'So erkennst du die Karten später wieder, z. B. „Datenbanksysteme – Skript“.',
    documentTitleRequired: 'Bitte gib einen Titel ein.',
    pageRange: 'Seiten oder Kapitel',
    pageRangeHint:
      'z. B. „31-58“ oder „Kapitel 3“; leer = ganzes Dokument. Empfohlen: höchstens 30 Seiten pro Chat.',
    focus: 'Schwerpunkt (optional)',
    density: 'Kartendichte',
    densities: {
      low: 'Wenige (ca. 1 pro Seite)',
      medium: 'Mittel (ca. 2–3 pro Seite)',
      high: 'Viele (ca. 4–5 pro Seite)',
    },
    createPrompt: 'Prompt erstellen',
    openTitle: 'Offene Importe',
    openEmpty: 'Keine offenen Importe.',
    openItem: (title: string, range: string | null) => (range ? `${title} · ${range}` : title),
    openStatus: {
      awaiting_response: 'Wartet auf die Antwort von Claude',
      reviewing: (count: number) => `${formatNumber(count)} Vorschläge zu prüfen`,
    },
    continue: 'Fortsetzen',
    discard: 'Verwerfen',
    discardTitle: 'Import verwerfen?',
    discardDescription:
      'Die noch nicht übernommenen Vorschläge werden gelöscht. Bereits übernommene Karten bleiben erhalten.',
    discarded: 'Import verworfen.',
    notFound: 'Diesen Import gibt es nicht mehr.',
    backToStart: 'Zur Übersicht',
    step1: '1. Prompt kopieren',
    promptLabel: 'Prompt für Claude',
    copyPrompt: 'Prompt kopieren',
    copied: 'Prompt kopiert. Füge ihn jetzt in claude.ai ein.',
    copyFailed: 'Kopieren ging nicht. Bitte markiere den Prompt im Feld und kopiere ihn von Hand.',
    openClaude: 'claude.ai öffnen',
    step2: '2. In claude.ai',
    instructionsPc: 'Am PC',
    instructionsPcSteps: [
      'Neuen Chat öffnen, das PDF anhängen und den Prompt einfügen.',
      'Unter der Antwort auf „Kopieren“ klicken – oder die Antwort als Datei herunterladen.',
      'Zurück in die Lernapp wechseln.',
    ],
    instructionsPhone: 'Am Smartphone',
    instructionsPhoneSteps: [
      'In der Claude-App einen neuen Chat öffnen, über „+“ das PDF anhängen und den Prompt einfügen.',
      'Die Antwort lange antippen und „Kopieren“ wählen.',
      'Zur Lernapp wechseln – der Import wartet hier, auch wenn das Handy die App zwischendurch schließt.',
    ],
    privacy:
      'Was du in claude.ai hochlädst, verarbeitet Anthropic nach den Einstellungen deines Kontos. Verwende keine vertraulichen Dokumente oder Dokumente mit persönlichen Daten anderer.',
    step3: '3. Antwort einfügen',
    responseLabel: 'Antwort von Claude',
    responseHint:
      'Einfach alles einfügen – Begleittext und Codeblock-Markierungen entfernt die App.',
    chooseFile: 'Datei wählen',
    readResponse: 'Antwort einlesen',
    reading: 'Wird eingelesen …',
    readAgain: 'Antwort neu einlesen',
    readDone: (count: number) =>
      count === 1 ? '1 Vorschlag eingelesen.' : `${formatNumber(count)} Vorschläge eingelesen.`,
    responseRequired: 'Bitte füge zuerst die Antwort ein oder wähle eine Datei.',
    fileReadFailed: 'Die Datei konnte nicht gelesen werden. Bitte versuche es erneut.',
    parse: {
      tooLarge:
        'Die Antwort ist größer als 2 MB. Bitte lass Claude weniger Karten auf einmal erstellen.',
      noJson:
        'In der Antwort steht kein Kartenformat. Bitte prüfe, ob du die ganze Antwort kopiert hast, oder bitte Claude, die Karten im JSON-Format auszugeben.',
      truncated:
        'Die Antwort ist abgeschnitten. Bitte kopiere sie vollständig oder bitte Claude, die Antwort mit weniger Karten zu wiederholen.',
      invalidJson: (line: number | null, column: number | null, typographic: boolean) =>
        `Die Antwort ist kein gültiges JSON${line === null ? '' : ` (Zeile ${String(line)}, Spalte ${String(column ?? 1)})`}.${typographic ? ' Dort stehen typografische Anführungszeichen („ “) statt gerader ("). ' : ' '}Bitte Claude bitten, gültiges JSON auszugeben.`,
      wrongFormat:
        'Das ist kein Kartenformat der Lernapp. Bitte verwende den Prompt aus Schritt 1 unverändert.',
      newerVersion:
        'Die Antwort nutzt eine neuere Formatversion. Bitte aktualisiere die App oder verwende den Prompt dieser App.',
      invalidStructure: (field: string) =>
        `Die Antwort ist unvollständig oder fehlerhaft (Feld „${field}“). Bitte Claude bitten, das Format genau einzuhalten.`,
    },
    promptAndAnswer: 'Prompt und Antwort anzeigen',
    reviewTitle: 'Vorschläge prüfen',
    incomplete:
      'Die Antwort ist unvollständig. Übernimm diese Karten und erstelle danach den Rest mit „Nächsten Abschnitt erstellen“ oder einem neuen Prompt.',
    notesTitle: 'Hinweis von Claude',
    targetDeck: 'Zieldeck',
    chooseDeck: 'Bitte wählen',
    noDecks: 'Lege zuerst ein Deck an, in das die Karten kommen.',
    createDeck: 'Deck anlegen',
    tags: 'Tags für alle Karten (optional)',
    selectAll: 'Alle auswählen',
    selectUnnoticeable: 'Nur unauffällige auswählen',
    selectNone: 'Keine auswählen',
    summary: (selected: number, total: number, noticeable: number) =>
      `${formatNumber(selected)} von ${formatNumber(total)} ausgewählt · ${formatNumber(noticeable)} auffällig`,
    select: (front: string) => `${front} auswählen`,
    edit: 'Bearbeiten',
    editTitle: 'Vorschlag bearbeiten',
    front: 'Vorderseite',
    back: 'Rückseite',
    topic: 'Thema',
    pageStart: 'Seite von',
    pageEnd: 'Seite bis',
    quote: 'Belegzitat',
    save: 'Speichern',
    cancel: 'Abbrechen',
    source: (pages: string | null, topic: string | null) =>
      [pages, topic].filter(Boolean).join(' · ') || 'Keine Quellenangabe',
    pages: (start: number, end: number) =>
      start === end ? `S. ${String(start)}` : `S. ${String(start)}–${String(end)}`,
    issues: {
      INVALID: 'Ungültig – kann nicht übernommen werden',
      NO_SOURCE: 'Seite oder Zitat fehlt',
      SOURCE_NOT_FOUND: 'Zitat nicht im Dokument gefunden',
      PAGE_OUT_OF_RANGE: 'Seite liegt außerhalb des Dokuments',
      DUPLICATE: 'Ähnliche Karte schon vorhanden',
      ANSWER_IN_QUESTION: 'Antwort steht schon in der Frage',
      CONTENT_SANITIZED: 'Unerlaubte Inhalte (HTML, Links, Bilder) wurden entfernt',
      TOO_LONG: 'Lange Antwort',
      SCAN_PAGE: 'Scan – Zitat nicht prüfbar',
    },
    fields: {
      front: 'Vorderseite (5–500 Zeichen)',
      back: 'Rückseite (1–2.000 Zeichen)',
      pageStart: 'Seite',
      pageEnd: 'Seitenbereich',
      quote: 'Zitat (10–300 Zeichen)',
      topic: 'Thema (höchstens 80 Zeichen)',
    },
    invalidFields: (fields: string) => `Bitte korrigieren: ${fields}`,
    accept: (count: number) =>
      count === 1 ? '1 Karte übernehmen' : `${formatNumber(count)} Karten übernehmen`,
    acceptTitle: 'Karten übernehmen?',
    acceptDescription: (count: number, deck: string) =>
      `${count === 1 ? '1 Karte wird' : `${formatNumber(count)} Karten werden`} in „${deck}“ angelegt. Nicht ausgewählte Vorschläge werden verworfen.`,
    accepted: (count: number) =>
      count === 1 ? '1 Karte übernommen.' : `${formatNumber(count)} Karten übernommen.`,
    doneTitle: 'Import abgeschlossen',
    doneDescription: (count: number) =>
      count === 1
        ? '1 Karte ist jetzt im Deck und wird als neue Karte gelernt.'
        : `${formatNumber(count)} Karten sind jetzt im Deck und werden als neue Karten gelernt.`,
    nextSection: 'Nächsten Abschnitt erstellen',
    openDeck: 'Deck öffnen',
    sourceTitle: 'Quelle',
    aiCreated: 'KI-erstellt',
    printedPage: (label: string) => `gedruckte Seite ${label}`,
    quoteVerified: 'Zitat im PDF gefunden',
    errors: {
      notOpen:
        'Dieser Import ist schon abgeschlossen oder verworfen. Bitte starte einen neuen Import.',
      noTargetDeck: 'Bitte wähle ein Zieldeck für die Karten.',
      nothingSelected: 'Bitte wähle mindestens eine gültige Karte aus.',
    },
  },
  documents: {
    stepTitle: '4. Quell-PDF (optional)',
    stepIntro:
      'Mit dem PDF prüft die App Belegzitate und Seitenangaben. Es wird nur auf diesem Gerät gelesen, nichts wird hochgeladen.',
    choose: 'PDF wählen',
    dropHint: 'oder die Datei hierher ziehen',
    existing: 'Bereits hinterlegtes PDF',
    existingNone: 'Bitte wählen',
    analyzing: (done: number, total: number) =>
      `PDF wird analysiert … Seite ${formatNumber(done)} von ${formatNumber(total)}`,
    analyzingStart: 'PDF wird geöffnet …',
    added: 'PDF hinterlegt, Zitate werden geprüft.',
    reused: 'Dieses PDF ist schon hinterlegt und wird wiederverwendet.',
    attached: (title: string, pages: number) =>
      `${title} · ${formatNumber(pages)} ${pages === 1 ? 'Seite' : 'Seiten'}`,
    scannedPages: (count: number) =>
      count === 1
        ? '1 Seite ist ein Scan, Zitate dort sind nicht prüfbar.'
        : `${formatNumber(count)} Seiten sind Scans, Zitate dort sind nicht prüfbar.`,
    verifiedSummary: (verified: number, quotes: number) =>
      `${formatNumber(verified)} von ${formatNumber(quotes)} Zitaten im PDF gefunden.`,
    detach: 'PDF nicht mehr verwenden',
    textsMissing:
      'Die Seitentexte dieses PDFs fehlen auf diesem Gerät (z. B. nach einer Wiederherstellung). Wähle das PDF erneut, damit die Zitate geprüft werden.',
    listTitle: 'Hinterlegte Quell-PDFs',
    listEmpty: 'Noch keine PDFs hinterlegt. Du kannst beim Prüfen der Vorschläge ein PDF wählen.',
    open: 'Öffnen',
    details: (pages: number, size: string) =>
      `${formatNumber(pages)} ${pages === 1 ? 'Seite' : 'Seiten'} · ${size}`,
    fileName: 'Dateiname',
    pageCount: 'Seiten',
    scanned: 'Davon Scans',
    size: 'Größe',
    addedAt: 'Hinterlegt am',
    fileState: 'PDF-Datei',
    fileStored: 'gespeichert',
    fileDeleted: 'gelöscht – die Seitentexte bleiben für die Zitatprüfung erhalten',
    deleteFile: 'PDF-Datei löschen',
    deleteFileTitle: 'PDF-Datei löschen?',
    deleteFileDescription:
      'Die Datei wird gelöscht und gibt Speicher frei. Karten, Quellenangaben und die Seitentexte für die Zitatprüfung bleiben erhalten.',
    fileDeletedToast: 'PDF-Datei gelöscht.',
    cardsTitle: 'Karten aus diesem PDF',
    cardsEmpty: 'Aus diesem PDF wurden noch keine Karten übernommen.',
    notFoundTitle: 'PDF nicht gefunden',
    notFound: 'Dieses PDF gibt es nicht mehr.',
    backToAiCards: 'Zu den KI-Karten',
    errors: {
      tooLarge:
        'Das PDF ist größer als 50 MB. Bitte teile es auf oder wähle nur die nötigen Kapitel.',
      tooManyPages:
        'Das PDF hat mehr als 1.000 Seiten. Bitte teile es auf oder wähle nur die nötigen Kapitel.',
      password:
        'Das PDF ist mit einem Passwort geschützt. Bitte speichere es ohne Passwortschutz und wähle es erneut.',
      invalid: 'Die Datei ist kein lesbares PDF. Bitte wähle eine andere Datei.',
      notFound: 'Dieses PDF gibt es nicht mehr.',
    },
  },
} as const;
