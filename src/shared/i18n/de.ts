/**
 * All German UI texts in one place (CLAUDE.md: no hard-coded strings in components).
 * `as const` keeps the literal types so typos in keys fail the type check.
 */
export const de = {
  app: {
    name: 'Lernapp',
    skipToContent: 'Zum Inhalt springen',
  },
  ui: {
    close: 'Schließen',
    notifications: 'Benachrichtigungen',
    comingLater: 'Folgt in einer späteren Version.',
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
    search: {
      title: 'Suche',
      placeholder: 'Hier entsteht die Suche über alle Karten.',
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
    appearance: {
      title: 'Darstellung',
      themeLabel: 'Farbschema',
      system: 'Wie System',
      light: 'Hell',
      dark: 'Dunkel',
    },
    study: { title: 'Lernen' },
    aiCards: { title: 'KI-Karten' },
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
    about: { title: 'Über die App' },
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
  },
} as const;
