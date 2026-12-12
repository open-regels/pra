import type { Translation } from './nl';

const en: Translation = {
  language: { name: 'English' },
  common: {
    back: 'back',
    helpBubble: 'Need help?',
    assistant: 'Assistant',
    openAssistant: 'Open the assistant',
    viewPage: 'View page',
    comingSoon: 'This part arrives in a later version.',
    readTime_one: '{{count}} minute',
    readTime_other: '{{count}} minutes',
    bookmark: 'Save',
    bookmarked: 'Saved',
  },
  tabs: { dashboard: 'Dashboard', regulations: 'My Regulations', settings: 'Settings' },
  dashboard: {
    title: 'Dashboard',
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Good afternoon',
    greetingEvening: 'Good evening',
    greetingNight: 'Good night',
    search: 'What are you looking for?',
    search_formal: 'What are you looking for?',
    themes: 'Themes',
    lifeEvents: 'Life events',
    viewLifeEvent: 'View life event',
    news: 'News and tips',
  },
  regulations: {
    title: 'My Regulations',
    emptyTitle: 'No regulations yet',
    emptyBody:
      'This is where you will see the regulations that fit your situation. Fill in your details or ask the assistant.',
    emptyBody_formal:
      'This is where you will see the regulations that fit your situation. Fill in your details or ask the assistant.',
    available: 'Available',
    pending: 'Pending',
    activated: 'Activated',
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    languageHint: 'The app and the assistant use this language.',
    followDevice: 'My phone’s language',
    formOfAddress: 'Form of address',
    informal: 'Informal',
    formal: 'Formal',
    myData: 'My data',
    accessibility: 'Accessibility',
    security: 'Security and privacy',
    about: 'About the PRA',
    developer: 'For developers',
    spikes: 'Technical checks (phase 0)',
    designSystem: 'Design system',
    translationNotice: 'This translation has not been reviewed yet. The Dutch text is authoritative.',
  },
  demo: {
    themes: {
      taxes: 'Taxes',
      income: 'Work and income',
      housing: 'Housing',
      family: 'Family',
      care: 'Care',
      education: 'Education',
      traffic: 'Transport',
    },
    lifeEvents: {
      retirement: {
        title: 'Retiring: what do I need to arrange?',
        description:
          'You receive a state pension and a pension. Check that the right tax is withheld, so you don’t have to pay back later.',
      },
      turning18: {
        title: 'Turning 18: what do I need to arrange?',
        description: 'You have just turned 18. There are a few important things you need to arrange.',
      },
      baby: {
        title: 'Having a baby: what do I need to arrange?',
        description: 'Registering the birth, applying for child benefit and arranging leave: here is what is involved.',
      },
    },
    news: [
      'Tax 2026: will you have to pay back?',
      'More than one benefit or pension? Watch the payroll tax credit',
      'What changes in 2027?',
    ],
  },
};

export default en;
