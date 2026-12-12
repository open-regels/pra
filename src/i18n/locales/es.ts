import type { Translation } from './nl';

const es: Translation = {
  language: { name: 'Español' },
  common: {
    back: 'volver',
    helpBubble: '¿Necesitas ayuda?',
    assistant: 'Asistente',
    openAssistant: 'Abrir el asistente',
    viewPage: 'Ver página',
    comingSoon: 'Esta parte llega en una próxima versión.',
    readTime_one: '{{count}} minuto',
    readTime_other: '{{count}} minutos',
    bookmark: 'Guardar',
    bookmarked: 'Guardado',
  },
  tabs: { dashboard: 'Inicio', regulations: 'Mis prestaciones', settings: 'Ajustes' },
  dashboard: {
    title: 'Inicio',
    greetingMorning: 'Buenos días',
    greetingAfternoon: 'Buenas tardes',
    greetingEvening: 'Buenas tardes',
    greetingNight: 'Buenas noches',
    search: '¿Qué estás buscando?',
    search_formal: '¿Qué está buscando?',
    themes: 'Temas',
    lifeEvents: 'Momentos vitales',
    viewLifeEvent: 'Ver momento vital',
    news: 'Noticias y consejos',
  },
  regulations: {
    title: 'Mis prestaciones',
    emptyTitle: 'Aún no hay prestaciones',
    emptyBody:
      'Aquí verás las prestaciones que encajan con tu situación. Completa tus datos o pregunta al asistente.',
    emptyBody_formal:
      'Aquí verá las prestaciones que encajan con su situación. Complete sus datos o pregunte al asistente.',
    available: 'Disponibles',
    pending: 'Pendientes',
    activated: 'Activadas',
  },
  settings: {
    title: 'Ajustes',
    language: 'Idioma',
    languageHint: 'La app y el asistente usan este idioma.',
    followDevice: 'Idioma de mi teléfono',
    formOfAddress: 'Tratamiento',
    informal: 'Tú',
    formal: 'Usted',
    myData: 'Mis datos',
    accessibility: 'Accesibilidad',
    security: 'Seguridad y privacidad',
    about: 'Acerca de la PRA',
    developer: 'Para desarrolladores',
    spikes: 'Comprobaciones técnicas (fase 0)',
    designSystem: 'Sistema de diseño',
    translationNotice: 'Esta traducción aún no se ha revisado. El texto neerlandés es el que vale.',
  },
  demo: {
    themes: {
      taxes: 'Impuestos',
      income: 'Trabajo e ingresos',
      housing: 'Vivienda',
      family: 'Familia',
      care: 'Salud',
      education: 'Educación',
      traffic: 'Transporte',
    },
    lifeEvents: {
      retirement: {
        title: 'Jubilarse: ¿qué debo organizar?',
        description:
          'Recibes la pensión estatal (AOW) y una pensión. Comprueba que se retiene el impuesto correcto, para no tener que pagar después.',
      },
      turning18: {
        title: 'Cumplir 18: ¿qué debo organizar?',
        description: 'Acabas de cumplir 18 años. Hay algunas cosas importantes que debes organizar.',
      },
      baby: {
        title: 'Tener un hijo: ¿qué debo organizar?',
        description: 'Inscribir el nacimiento, solicitar la prestación por hijo y organizar el permiso.',
      },
    },
    news: [
      'Impuestos 2026: ¿tendrás que pagar más?',
      '¿Varias prestaciones o pensiones? Atención a la deducción en nómina',
      '¿Qué cambia en 2027?',
    ],
  },
};

export default es;
