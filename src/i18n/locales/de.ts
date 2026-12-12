import type { Translation } from './nl';

const de: Translation = {
  language: { name: 'Deutsch' },
  common: {
    back: 'zurück',
    helpBubble: 'Hilfe nötig?',
    assistant: 'Assistent',
    openAssistant: 'Assistenten öffnen',
    viewPage: 'Seite ansehen',
    comingSoon: 'Dieser Teil kommt in einer späteren Version.',
    readTime_one: '{{count}} Minute',
    readTime_other: '{{count}} Minuten',
    bookmark: 'Merken',
    bookmarked: 'Gemerkt',
  },
  tabs: { dashboard: 'Übersicht', regulations: 'Meine Leistungen', settings: 'Einstellungen' },
  dashboard: {
    title: 'Übersicht',
    greetingMorning: 'Guten Morgen',
    greetingAfternoon: 'Guten Tag',
    greetingEvening: 'Guten Abend',
    greetingNight: 'Gute Nacht',
    search: 'Was suchst du?',
    search_formal: 'Was suchen Sie?',
    themes: 'Themen',
    lifeEvents: 'Lebenslagen',
    viewLifeEvent: 'Lebenslage ansehen',
    news: 'Neuigkeiten und Tipps',
  },
  regulations: {
    title: 'Meine Leistungen',
    emptyTitle: 'Noch keine Leistungen',
    emptyBody:
      'Hier siehst du bald die Leistungen, die zu deiner Situation passen. Ergänze deine Daten oder frag den Assistenten.',
    emptyBody_formal:
      'Hier sehen Sie bald die Leistungen, die zu Ihrer Situation passen. Ergänzen Sie Ihre Daten oder fragen Sie den Assistenten.',
    available: 'Verfügbar',
    pending: 'In Bearbeitung',
    activated: 'Aktiviert',
  },
  settings: {
    title: 'Einstellungen',
    language: 'Sprache',
    languageHint: 'Die App und der Assistent verwenden diese Sprache.',
    followDevice: 'Sprache meines Telefons',
    formOfAddress: 'Anrede',
    informal: 'Du',
    formal: 'Sie',
    myData: 'Meine Daten',
    accessibility: 'Barrierefreiheit',
    security: 'Sicherheit und Datenschutz',
    about: 'Über die PRA',
    developer: 'Für Entwickler',
    spikes: 'Technische Prüfungen (Phase 0)',
    designSystem: 'Designsystem',
    translationNotice: 'Diese Übersetzung wurde noch nicht geprüft. Maßgeblich ist der niederländische Text.',
  },
  demo: {
    themes: {
      taxes: 'Steuern',
      income: 'Arbeit und Einkommen',
      housing: 'Wohnen',
      family: 'Familie',
      care: 'Gesundheit',
      education: 'Bildung',
      traffic: 'Verkehr',
    },
    lifeEvents: {
      retirement: {
        title: 'In Rente gehen: Was muss ich regeln?',
        description:
          'Du bekommst die staatliche Rente (AOW) und eine Betriebsrente. Prüfe, ob die richtige Steuer einbehalten wird, damit du später nichts nachzahlen musst.',
      },
      turning18: {
        title: '18 werden: Was muss ich regeln?',
        description: 'Du bist gerade 18 geworden. Es gibt ein paar wichtige Dinge, die du regeln musst.',
      },
      baby: {
        title: 'Ein Kind bekommen: Was muss ich regeln?',
        description: 'Geburt anmelden, Kindergeld beantragen und Urlaub regeln: Das gehört dazu.',
      },
    },
    news: [
      'Steuer 2026: Musst du nachzahlen?',
      'Mehrere Leistungen oder Renten? Achte auf die Lohnsteuerermäßigung',
      'Was ändert sich 2027?',
    ],
  },
};

export default de;
