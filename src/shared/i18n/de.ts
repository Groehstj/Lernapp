/**
 * All German UI texts in one place (CLAUDE.md: no hard-coded strings in components).
 * `as const` keeps the literal types so typos in keys fail the type check.
 */
export const de = {
  app: {
    name: 'Lernapp',
  },
  nav: {
    label: 'Hauptnavigation',
    start: 'Start',
    decks: 'Decks',
    aiCards: 'KI-Karten',
    settings: 'Einstellungen',
  },
  pages: {
    start: {
      title: 'Start',
      placeholder: 'Hier entsteht die Startseite mit deinen fälligen Karten.',
    },
    decks: {
      title: 'Decks',
      placeholder: 'Hier entsteht die Übersicht deiner Decks.',
    },
    aiCards: {
      title: 'KI-Karten',
      placeholder: 'Hier entsteht der Assistent für KI-Karten.',
    },
    settings: {
      title: 'Einstellungen',
      placeholder: 'Hier entstehen die Einstellungen.',
    },
    notFound: {
      title: 'Seite nicht gefunden',
      message: 'Diese Seite gibt es nicht.',
      backToStart: 'Zur Startseite',
    },
  },
  errors: {
    boundaryTitle: 'Etwas ist schiefgelaufen',
    boundaryMessage:
      'Dieser Bereich konnte nicht angezeigt werden. Deine Daten sind nicht betroffen. Lade die Seite neu oder wechsle in einen anderen Bereich.',
    reload: 'Seite neu laden',
  },
} as const;
