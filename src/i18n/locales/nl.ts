// Dutch is the source language. Keys ending in _formal are the "u" variant (i18next
// context 'formal'); without one, the informal text is used for both.
const nl = {
  language: { name: 'Nederlands' },
  common: {
    back: 'terug',
    helpBubble: 'Hulp nodig?',
    assistant: 'Assistent',
    openAssistant: 'Open de assistent',
    viewPage: 'Bekijk pagina',
    comingSoon: 'Dit onderdeel komt in een volgende versie.',
    readTime_one: '{{count}} minuut',
    readTime_other: '{{count}} minuten',
    bookmark: 'Bewaar',
    bookmarked: 'Bewaard',
  },
  tabs: {
    dashboard: 'Dashboard',
    regulations: 'Mijn Regelingen',
    settings: 'Instellingen',
  },
  dashboard: {
    title: 'Dashboard',
    greetingMorning: 'Goedemorgen',
    greetingAfternoon: 'Goedemiddag',
    greetingEvening: 'Goedenavond',
    greetingNight: 'Goedenacht',
    search: 'Waar ben je naar op zoek?',
    search_formal: 'Waar bent u naar op zoek?',
    themes: "Thema's",
    lifeEvents: 'Levensgebeurtenissen',
    viewLifeEvent: 'Bekijk levensgebeurtenis',
    news: 'Nieuws en tips',
  },
  regulations: {
    title: 'Mijn Regelingen',
    emptyTitle: 'Nog geen regelingen',
    emptyBody:
      'Hier zie je straks de regelingen die bij jouw situatie passen. Vul je gegevens in of vraag het de assistent.',
    emptyBody_formal:
      'Hier ziet u straks de regelingen die bij uw situatie passen. Vul uw gegevens in of vraag het de assistent.',
    available: 'Beschikbaar',
    pending: 'In afwachting',
    activated: 'Geactiveerd',
  },
  settings: {
    title: 'Instellingen',
    language: 'Taal',
    languageHint: 'De app en de assistent gebruiken deze taal.',
    followDevice: 'Taal van mijn telefoon',
    formOfAddress: 'Aanspreekvorm',
    informal: 'Je/jij',
    formal: 'U',
    myData: 'Mijn gegevens',
    accessibility: 'Toegankelijkheid',
    security: 'Beveiliging en privacy',
    about: 'Over de PRA',
    developer: 'Voor ontwikkelaars',
    spikes: 'Technische checks (fase 0)',
    designSystem: 'Ontwerpsysteem',
    translationNotice:
      'Deze vertaling is nog niet nagekeken. De Nederlandse tekst is leidend.',
  },
  demo: {
    themes: {
      taxes: 'Belastingen',
      income: 'Werk en inkomen',
      housing: 'Wonen',
      family: 'Familie',
      care: 'Zorg',
      education: 'Onderwijs',
      traffic: 'Verkeer',
    },
    lifeEvents: {
      retirement: {
        title: 'Met pensioen: wat moet ik regelen?',
        description:
          'Je krijgt AOW en pensioen. Kijk of de belasting goed wordt ingehouden, zodat je achteraf niet hoeft bij te betalen.',
      },
      turning18: {
        title: '18 jaar worden: wat moet ik regelen?',
        description:
          'Je bent vandaag of onlangs 18 jaar geworden. Er zijn een aantal belangrijke zaken die je moet regelen.',
      },
      baby: {
        title: 'Een kind krijgen: wat moet ik regelen?',
        description: 'Aangifte doen, kinderbijslag aanvragen en verlof regelen: dit komt erbij kijken.',
      },
    },
    news: [
      'Belasting 2026: moet je straks bijbetalen?',
      'Meerdere uitkeringen of pensioenen? Let op de loonheffingskorting',
      'Wat verandert er in 2027?',
    ],
  },
};

export default nl;

type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : DeepString<T[K]> };
/** Other languages must have the same keys; _formal and plural variants are optional. */
export type Translation = DeepString<typeof nl>;
