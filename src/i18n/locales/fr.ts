import type { Translation } from './nl';

const fr: Translation = {
  language: { name: 'Français' },
  common: {
    back: 'retour',
    helpBubble: 'Besoin d’aide ?',
    assistant: 'Assistant',
    openAssistant: 'Ouvrir l’assistant',
    viewPage: 'Voir la page',
    comingSoon: 'Cette partie arrive dans une prochaine version.',
    readTime_one: '{{count}} minute',
    readTime_other: '{{count}} minutes',
    bookmark: 'Enregistrer',
    bookmarked: 'Enregistré',
  },
  tabs: { dashboard: 'Accueil', regulations: 'Mes dispositifs', settings: 'Réglages' },
  dashboard: {
    title: 'Accueil',
    greetingMorning: 'Bonjour',
    greetingAfternoon: 'Bonjour',
    greetingEvening: 'Bonsoir',
    greetingNight: 'Bonne nuit',
    search: 'Que cherches-tu ?',
    search_formal: 'Que cherchez-vous ?',
    themes: 'Thèmes',
    lifeEvents: 'Étapes de la vie',
    viewLifeEvent: 'Voir l’étape de vie',
    news: 'Actualités et conseils',
  },
  regulations: {
    title: 'Mes dispositifs',
    emptyTitle: 'Pas encore de dispositifs',
    emptyBody:
      'Tu verras ici les dispositifs adaptés à ta situation. Complète tes données ou demande à l’assistant.',
    emptyBody_formal:
      'Vous verrez ici les dispositifs adaptés à votre situation. Complétez vos données ou demandez à l’assistant.',
    available: 'Disponibles',
    pending: 'En attente',
    activated: 'Activés',
  },
  settings: {
    title: 'Réglages',
    language: 'Langue',
    languageHint: 'L’application et l’assistant utilisent cette langue.',
    followDevice: 'Langue de mon téléphone',
    formOfAddress: 'Forme d’adresse',
    informal: 'Tu',
    formal: 'Vous',
    myData: 'Mes données',
    accessibility: 'Accessibilité',
    security: 'Sécurité et confidentialité',
    about: 'À propos de la PRA',
    developer: 'Pour les développeurs',
    spikes: 'Vérifications techniques (phase 0)',
    designSystem: 'Système de design',
    translationNotice: 'Cette traduction n’a pas encore été relue. Le texte néerlandais fait foi.',
  },
  demo: {
    themes: {
      taxes: 'Impôts',
      income: 'Travail et revenus',
      housing: 'Logement',
      family: 'Famille',
      care: 'Santé',
      education: 'Enseignement',
      traffic: 'Transports',
    },
    lifeEvents: {
      retirement: {
        title: 'La retraite : que dois-je organiser ?',
        description:
          'Tu touches la pension de l’État (AOW) et une retraite. Vérifie que l’impôt retenu est correct, pour ne pas devoir payer un complément plus tard.',
      },
      turning18: {
        title: 'Avoir 18 ans : que dois-je organiser ?',
        description: 'Tu viens d’avoir 18 ans. Il y a quelques démarches importantes à faire.',
      },
      baby: {
        title: 'Avoir un enfant : que dois-je organiser ?',
        description: 'Déclarer la naissance, demander les allocations familiales et organiser le congé.',
      },
    },
    news: [
      'Impôt 2026 : devras-tu payer un complément ?',
      'Plusieurs prestations ou retraites ? Attention au crédit d’impôt sur le salaire',
      'Qu’est-ce qui change en 2027 ?',
    ],
  },
};

export default fr;
