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
    greetingWithName: "{{greeting}}, {{name}}",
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
  onboarding: {
    "infoTitle": "Wat kun je doen met jouw PRA?",
    "infoTitle_formal": "Wat kunt u doen met uw PRA?",
    "slide1Title": "Regelingen die bij je passen",
    "slide1Title_formal": "Regelingen die bij u passen",
    "slide1Body": "De PRA laat zien op welke regelingen van de overheid je misschien recht hebt, en wat je daarvoor moet doen.",
    "slide1Body_formal": "De PRA laat zien op welke regelingen van de overheid u misschien recht hebt, en wat u daarvoor moet doen.",
    "slide2Title": "Je gegevens blijven op je telefoon",
    "slide2Title_formal": "Uw gegevens blijven op uw telefoon",
    "slide2Body": "De PRA rekent op je eigen telefoon, met de officiële regels. Je gegevens gaan nergens heen, tenzij je dat zelf kiest.",
    "slide2Body_formal": "De PRA rekent op uw eigen telefoon, met de officiële regels. Uw gegevens gaan nergens heen, tenzij u dat zelf kiest.",
    "slide3Title": "De assistent helpt je",
    "slide3Title_formal": "De assistent helpt u",
    "slide3Body": "Stel je vraag aan de assistent. Die legt uit, rekent met de officiële regels en wijst je de weg.",
    "slide3Body_formal": "Stel uw vraag aan de assistent. Die legt uit, rekent met de officiële regels en wijst u de weg.",
    "next": "Volgende",
    "start": "Aan de slag",
    "skip": "Overslaan",
    "stepOf": "Stap {{step}} van {{total}}",
    "languageTitle": "Kies je taal",
    "languageTitle_formal": "Kies uw taal",
    "profileTitle": "Hoe mogen we je noemen?",
    "profileTitle_formal": "Hoe mogen we u noemen?",
    "nameLabel": "Voornaam (mag leeg blijven)",
    "namePlaceholder": "Voornaam",
    "addressQuestion": "Hoe wil je aangesproken worden?",
    "addressQuestion_formal": "Hoe wilt u aangesproken worden?",
    "pinTitle": "Kies een toegangscode",
    "pinBody": "Met deze code van 5 cijfers open je de PRA. Zo kan niemand anders bij je gegevens. Je hebt geen account nodig.",
    "pinBody_formal": "Met deze code van 5 cijfers opent u de PRA. Zo kan niemand anders bij uw gegevens. U hebt geen account nodig.",
    "pinConfirmTitle": "Typ de code nog een keer",
    "pinTooSimple": "Deze code is te makkelijk te raden. Kies een andere.",
    "pinMismatch": "De codes zijn niet hetzelfde. Kies opnieuw een code.",
    "bioTitleFace": "Face ID gebruiken?",
    "bioTitleFingerprint": "Vingerafdruk gebruiken?",
    "bioBody": "Dan open je de PRA zonder code te typen. Je code blijft ook werken.",
    "bioBody_formal": "Dan opent u de PRA zonder code te typen. Uw code blijft ook werken.",
    "bioEnableFace": "Gebruik Face ID",
    "bioEnableFingerprint": "Gebruik vingerafdruk",
    "bioSkip": "Niet nu",
    "dataTitle": "Hoe wil je je gegevens toevoegen?",
    "dataTitle_formal": "Hoe wilt u uw gegevens toevoegen?",
    "dataBody": "Later kun je gegevens ophalen uit je wallet. Voor nu kies je:",
    "dataBody_formal": "Later kunt u gegevens ophalen uit uw wallet. Voor nu kiest u:",
    "dataSelf": "Zelf invullen",
    "dataSelfHint": "In Mijn gegevens vul je zelf in wat nodig is.",
    "dataSelfHint_formal": "In Mijn gegevens vult u zelf in wat nodig is.",
    "dataDemo": "Voorbeeldprofiel laden",
    "dataDemoHint": "Probeer de PRA met de gegevens van Bram, een gepensioneerde met vier inkomens.",
    "dataLater": "Dat doe ik later",
    "doneTitle": "Gelukt!",
    "doneBody": "Je PRA is klaar. Je gegevens staan alleen op deze telefoon.",
    "doneBody_formal": "Uw PRA is klaar. Uw gegevens staan alleen op deze telefoon.",
    "doneButton": "Naar het dashboard"
  },
  lock: {
    "title": "Voer je toegangscode in",
    "title_formal": "Voer uw toegangscode in",
    "wrong": "Onjuiste code.",
    "remaining_one": "Na nog {{count}} onjuiste code wordt de app gewist.",
    "remaining_other": "Na nog {{count}} onjuiste codes wordt de app gewist.",
    "blocked": "Te vaak een onjuiste code. Probeer het over {{seconds}} seconden opnieuw.",
    "useFace": "Ontgrendel met Face ID",
    "useFingerprint": "Ontgrendel met vingerafdruk",
    "prompt": "Ontgrendel de PRA",
    "useCode": "Gebruik code",
    "forgot": "Code vergeten?",
    "forgotBody": "Zonder code kun je alleen opnieuw beginnen. Dan worden al je gegevens in de app gewist.",
    "forgotBody_formal": "Zonder code kunt u alleen opnieuw beginnen. Dan worden al uw gegevens in de app gewist.",
    "erase": "Wis de app en begin opnieuw",
    "cancel": "Annuleren",
    "delete": "Wis laatste cijfer",
    "digit": "Cijfer {{d}}"
  },
  mydata: {
    "title": "Mijn gegevens",
    "intro": "Met deze gegevens rekent de PRA. Ze staan alleen op deze telefoon.",
    "sections": {
      "person": "Persoonsgegevens",
      "address": "Adres",
      "income": "Inkomsten",
      "assessment": "Belastingaanslag"
    },
    "sectionHints": {
      "person": "Geboortedatum, woonland, partner en AOW",
      "address": "Straat, postcode en woonplaats",
      "income_one": "{{count}} inkomstenbron",
      "income_other": "{{count}} inkomstenbronnen",
      "assessment": "Box 2, box 3, aftrekposten en voorlopige aanslag"
    },
    "notFilled": "Nog niet ingevuld",
    "fields": {
      "D02": "Geboortedatum",
      "D03": "Fiscaal woonland",
      "D20": "Fiscale partner",
      "D04": "Ingangsdatum AOW",
      "D21": "AOW voor alleenstaanden",
      "A01": "Straat",
      "A02": "Huisnummer",
      "A03": "Postcode",
      "A04": "Woonplaats",
      "D17": "Inkomen box 2",
      "D18": "Inkomen box 3",
      "D19": "Aftrekposten",
      "D22": "Voorlopige aanslag",
      "D06": "Soort inkomen",
      "D09": "Uitbetaald door",
      "D07": "Ingangsdatum",
      "D08": "Einddatum",
      "D10": "Loonheffingskorting toegepast",
      "D11": "Bruto ontvangen tot nu",
      "D12": "Bruto nog te ontvangen dit jaar",
      "D13": "Vakantiegeld en andere bijzondere uitkeringen",
      "D14": "Ingehouden loonheffing",
      "D15": "Ingehouden bijdrage Zvw",
      "verwachtLh": "Verwachte loonheffing rest van het jaar",
      "verwachtZvw": "Verwachte bijdrage Zvw rest van het jaar"
    },
    "hints": {
      "D08": "Leeg laten als het inkomen doorloopt.",
      "D10": "Houdt deze instantie rekening met de loonheffingskorting?",
      "D11": "Dit jaar tot nu toe, vóór belasting.",
      "verwachtLh": "Leeg laten als je het niet weet: de PRA schat het dan.",
      "verwachtLh_formal": "Leeg laten als u het niet weet: de PRA schat het dan."
    },
    "codes": {
      "D03": {
        "NL": "Nederland",
        "BUITENLAND": "Buiten Nederland"
      },
      "D06": {
        "AOW": "AOW",
        "PENSIOEN": "Pensioen",
        "LIJFRENTE": "Lijfrente",
        "LOON": "Loon"
      },
      "D10": {
        "JA": "Ja",
        "NEE": "Nee",
        "ONBEKEND": "Weet ik niet"
      }
    },
    "yes": "Ja",
    "no": "Nee",
    "unknown": "Onbekend",
    "provenance": {
      "user": "Ingevuld door jou",
      "user_formal": "Ingevuld door u",
      "demo": "Voorbeeldprofiel · {{registry}}"
    },
    "sourceFromRegistry": "Gegevens van {{registry}}",
    "sourceFromYou": "Door jou opgegeven",
    "sourceFromYou_formal": "Door u opgegeven",
    "errors": {
      "date": "Vul een datum in als dd-mm-jjjj.",
      "dateRange": "De einddatum ligt vóór de ingangsdatum.",
      "amount": "Vul een bedrag in, bijvoorbeeld 1.234,56.",
      "negative": "Een bedrag kan niet negatief zijn.",
      "option": "Kies een van de mogelijkheden.",
      "postcode": "Vul een postcode in als 1234 AB.",
      "required": "Dit is nodig."
    },
    "datePlaceholder": "dd-mm-jjjj",
    "save": "Opslaan",
    "cancel": "Annuleren",
    "addIncome": "Inkomstenbron toevoegen",
    "newIncome": "Nieuwe inkomstenbron",
    "removeIncome": "Verwijder deze inkomstenbron",
    "removeConfirm": "Weet je zeker dat je deze inkomstenbron wilt verwijderen?",
    "removeConfirm_formal": "Weet u zeker dat u deze inkomstenbron wilt verwijderen?",
    "remove": "Verwijderen",
    "incomeEmpty": "Nog geen inkomstenbronnen.",
    "confirmTitle": "Zijn dit al je inkomsten?",
    "confirmTitle_formal": "Zijn dit al uw inkomsten?",
    "confirmBody": "De berekening klopt alleen als de lijst compleet is. Mis je iets, zoals een lijfrente of een buitenlands pensioen? Voeg het dan toe.",
    "confirmBody_formal": "De berekening klopt alleen als de lijst compleet is. Mist u iets, zoals een lijfrente of een buitenlands pensioen? Voeg het dan toe.",
    "confirmSwitch": "Ja, de lijst is compleet",
    "demoBanner": "Je gebruikt het voorbeeldprofiel ‘{{name}}’. Dit zijn verzonnen gegevens.",
    "demoBanner_formal": "U gebruikt het voorbeeldprofiel ‘{{name}}’. Dit zijn verzonnen gegevens.",
    "demoTitle": "Voorbeeldprofielen",
    "demoIntro": "Probeer de PRA met verzonnen gegevens. Wat nu in Mijn gegevens staat, wordt vervangen.",
    "demoLoad": "Gebruik dit profiel",
    "demoActive": "In gebruik",
    "demos": {
      "bram": {
        "name": "Bram",
        "body": "Met pensioen sinds 2025: AOW, twee pensioenen en een lijfrente die hij zelf heeft opgegeven. Alle instanties passen de loonheffingskorting toe."
      },
      "lhk-een": {
        "name": "Bram, korting bij één instantie",
        "body": "Alleen de SVB past de loonheffingskorting toe. De twee pensioenfondsen houden loonheffing in."
      },
      "lhk-onbekend": {
        "name": "Bram, korting onbekend",
        "body": "Van één pensioenfonds is niet bekend of het de loonheffingskorting toepast."
      },
      "lh-ontbreekt": {
        "name": "Bram, loonheffing ontbreekt",
        "body": "Van één pensioenfonds ontbreekt de ingehouden loonheffing."
      }
    },
    "clearAll": "Wis al mijn gegevens",
    "clearConfirm": "Alles in Mijn gegevens wordt gewist. Je toegangscode blijft.",
    "clearConfirm_formal": "Alles in Mijn gegevens wordt gewist. Uw toegangscode blijft.",
    "fillTitle": "Vul je gegevens in",
    "fillTitle_formal": "Vul uw gegevens in",
    "fillBody": "Dan ziet de PRA welke regelingen bij je passen.",
    "fillBody_formal": "Dan ziet de PRA welke regelingen bij u passen.",
    "fillAction": "Naar Mijn gegevens"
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
