// Writes the themes and life events of the service register publication (plan phase 8a):
//   content/themes/index.{lang}.json       the 16 top themes of the TOP list (TOOI)
//   content/life-events/index.{lang}.json  the 13 EU life events and the Dutch ones under them
// Both are SKOS concept schemes; services link to them by IRI (thematicAreas, lifeEvents).
//
// Sources, checked 13 December 2026:
// - TOP-lijst, TOOI thesaurus `tooitop` 1.1.5 (CC BY 4.0), https://identifier.overheid.nl/tooi/def/thes/top
//   Dutch labels only; the others here are machine translations.
// - EU Life Events 1.1 (CPSV-AP 3.2.0), http://data.europa.eu/ox8/life-event/LE
//   English labels only; the others here are machine translations.
// - rijksoverheid.nl "Overzicht levensgebeurtenissen", 41 life events (HTML only, no URIs):
//   https://www.rijksoverheid.nl/themas/levensgebeurtenissen/overzicht-levensgebeurtenissen
//   Each is placed under an EU life event (skos:broader) where one fits; that mapping is ours.
// - EU Data Theme (CPSV-AP `sector`), http://publications.europa.eu/resource/authority/data-theme
//
// Run: node scripts/gen-taxonomies.mjs, then npm run gen:seed (or the script that writes the seed).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['nl', 'en', 'fr', 'el', 'es', 'de'];
const BASE = 'https://open-regels.github.io/pra/content';
const TOOI_TOP = 'https://identifier.overheid.nl/tooi/def/thes/top';
const EU_LE = 'http://data.europa.eu/ox8/life-event';
const DATA_THEME = 'http://publications.europa.eu/resource/authority/data-theme';
const RO = 'https://www.rijksoverheid.nl/themas/levensgebeurtenissen/overzicht-levensgebeurtenissen';

/** Labels in the order of LANGS. */
const L = (...labels) => Object.fromEntries(LANGS.map((l, i) => [l, labels[i]]));

// ---------------------------------------------------------------------------- themes
// icon: a Tabler icon name; the app shows the 2024 design's pictogram for it when it has one.
const THEMES = [
  ['overheidsfinancien', 'c_391585db', 'receipt-tax', 'ECON', L('Overheidsfinanciën', 'Public finances', 'Finances publiques', 'Δημόσια οικονομικά', 'Finanzas públicas', 'Öffentliche Finanzen')],
  ['sociale-zekerheid', 'c_d4890526', 'heart-handshake', 'SOCI', L('Sociale zekerheid', 'Social security', 'Sécurité sociale', 'Κοινωνική ασφάλιση', 'Seguridad social', 'Soziale Sicherheit')],
  ['werk', 'c_9d1917e9', 'briefcase', 'ECON', L('Werk', 'Work', 'Travail', 'Εργασία', 'Trabajo', 'Arbeit')],
  ['wonen', 'c_124eaf3a', 'home-2', 'SOCI', L('Wonen', 'Housing', 'Logement', 'Στέγαση', 'Vivienda', 'Wohnen')],
  ['zorg-en-gezondheid', 'c_d0463fb7', 'stethoscope', 'HEAL', L('Zorg en gezondheid', 'Care and health', 'Soins et santé', 'Φροντίδα και υγεία', 'Atención y salud', 'Pflege und Gesundheit')],
  ['onderwijs-en-wetenschap', 'c_c232ae4a', 'school', 'EDUC', L('Onderwijs en wetenschap', 'Education and science', 'Éducation et science', 'Εκπαίδευση και επιστήμη', 'Educación y ciencia', 'Bildung und Wissenschaft')],
  ['verkeer', 'c_849842ac', 'car', 'TRAN', L('Verkeer', 'Traffic and transport', 'Circulation et transports', 'Κυκλοφορία και μεταφορές', 'Tráfico y transporte', 'Verkehr')],
  ['economie', 'c_d363776f', 'coins', 'ECON', L('Economie', 'Economy', 'Économie', 'Οικονομία', 'Economía', 'Wirtschaft')],
  ['migratie-en-integratie', 'c_399f194b', 'id', 'SOCI', L('Migratie en integratie', 'Migration and integration', 'Migration et intégration', 'Μετανάστευση και ένταξη', 'Migración e integración', 'Migration und Integration')],
  ['natuur-en-milieu', 'c_afa30a11', 'leaf', 'ENVI', L('Natuur en milieu', 'Nature and environment', 'Nature et environnement', 'Φύση και περιβάλλον', 'Naturaleza y medio ambiente', 'Natur und Umwelt')],
  ['cultuur-en-recreatie', 'c_0361ffb3', 'palette', 'EDUC', L('Cultuur en recreatie', 'Culture and recreation', 'Culture et loisirs', 'Πολιτισμός και αναψυχή', 'Cultura y ocio', 'Kultur und Freizeit')],
  ['ruimte-en-infrastructuur', 'c_cfc7d5ab', 'map-2', 'REGI', L('Ruimte en infrastructuur', 'Spatial planning and infrastructure', 'Aménagement du territoire et infrastructures', 'Χωροταξία και υποδομές', 'Ordenación del territorio e infraestructuras', 'Raumordnung und Infrastruktur')],
  ['openbare-orde-en-veiligheid', 'c_d58b78ca', 'shield', 'JUST', L('Openbare orde en veiligheid', 'Public order and safety', 'Ordre public et sécurité', 'Δημόσια τάξη και ασφάλεια', 'Orden público y seguridad', 'Öffentliche Ordnung und Sicherheit')],
  ['recht', 'c_f4679acc', 'scale', 'JUST', L('Recht', 'Law and justice', 'Droit et justice', 'Δίκαιο και δικαιοσύνη', 'Derecho y justicia', 'Recht und Justiz')],
  ['internationaal', 'c_f47ad6ca', 'world', 'INTR', L('Internationaal', 'International affairs', 'Affaires internationales', 'Διεθνείς υποθέσεις', 'Asuntos internacionales', 'Internationales')],
  ['organisatie-en-bedrijfsvoering', 'c_3eb6243b', 'building-bank', 'GOVE', L('Organisatie en bedrijfsvoering', 'Government organisation and operations', "Organisation et fonctionnement de l'administration", 'Οργάνωση και λειτουργία της διοίκησης', 'Organización y gestión pública', 'Organisation und Betrieb der Verwaltung')],
];

// ---------------------------------------------------------------------------- life events
// EU life events: code, icon, title, description.
const EU = [
  ['BIR', 'baby-carriage', L('Geboorte', 'Birth', 'Naissance', 'Γέννηση', 'Nacimiento', 'Geburt'),
    L('Een kind krijgen, erkennen of opvoeden: wat er bij de geboorte en daarna te regelen is.',
      'Having, recognising or raising a child: what to arrange at birth and afterwards.',
      "Avoir, reconnaître ou élever un enfant : ce qu'il faut régler à la naissance et ensuite.",
      'Απόκτηση, αναγνώριση ή ανατροφή παιδιού: τι πρέπει να τακτοποιήσετε στη γέννηση και μετά.',
      'Tener, reconocer o criar un hijo: lo que hay que gestionar al nacer y después.',
      'Ein Kind bekommen, anerkennen oder großziehen: was bei der Geburt und danach zu regeln ist.')],
  ['BSC', 'heart-handshake', L('Zorgen voor een ander', 'Becoming a (social) caretaker', 'Devenir aidant ou tuteur', 'Ανάληψη φροντίδας άλλου προσώπου', 'Convertirse en cuidador o tutor', 'Pflege oder Vormundschaft übernehmen'),
    L('Zorgen voor een ouder, partner of het kind van een ander: voogdij, pleegzorg en mantelzorg.',
      "Caring for a parent, a partner or someone else's child: guardianship, foster care and informal care.",
      "S'occuper d'un parent, d'un partenaire ou de l'enfant d'un autre : tutelle, accueil familial et aide aux proches.",
      'Φροντίδα γονέα, συντρόφου ή παιδιού άλλου: επιτροπεία, αναδοχή και άτυπη φροντίδα.',
      'Cuidar de un progenitor, de la pareja o del hijo de otra persona: tutela, acogimiento y cuidados informales.',
      'Für einen Elternteil, den Partner oder das Kind eines anderen sorgen: Vormundschaft, Pflegefamilie und Angehörigenpflege.')],
  ['CRS', 'users', L('Relatie verandert', 'Changing relationship status', 'Changement de situation familiale', 'Αλλαγή οικογενειακής κατάστασης', 'Cambio de situación sentimental', 'Änderung des Familienstands'),
    L('Samenwonen, trouwen, een partnerschap aangaan of uit elkaar gaan.',
      'Living together, getting married, entering a partnership or separating.',
      'Vivre ensemble, se marier, conclure un partenariat ou se séparer.',
      'Συμβίωση, γάμος, σύμφωνο συμβίωσης ή χωρισμός.',
      'Convivir, casarse, formalizar una pareja de hecho o separarse.',
      'Zusammenziehen, heiraten, eine Partnerschaft eingehen oder sich trennen.')],
  ['DRE', 'heart', L('Overlijden van een naaste', 'Death of a relative', "Décès d'un proche", 'Θάνατος συγγενή', 'Fallecimiento de un familiar', 'Tod eines Angehörigen'),
    L('Wat er te regelen is na een overlijden, en bij een erfenis.',
      'What to arrange after a death, and when you inherit.',
      "Ce qu'il faut régler après un décès, et en cas d'héritage.",
      'Τι πρέπει να τακτοποιήσετε μετά από έναν θάνατο και σε περίπτωση κληρονομιάς.',
      'Lo que hay que gestionar tras un fallecimiento y al recibir una herencia.',
      'Was nach einem Todesfall und bei einem Erbe zu regeln ist.')],
  ['DRV', 'car', L('Een voertuig besturen', 'Driving a vehicle', 'Conduire un véhicule', 'Οδήγηση οχήματος', 'Conducir un vehículo', 'Ein Fahrzeug fahren'),
    L('Rijbewijs, kenteken en verzekering van een voertuig.',
      'Driving licence, registration and insurance of a vehicle.',
      "Permis de conduire, immatriculation et assurance d'un véhicule.",
      'Άδεια οδήγησης, ταξινόμηση και ασφάλιση οχήματος.',
      'Permiso de conducir, matriculación y seguro de un vehículo.',
      'Führerschein, Zulassung und Versicherung eines Fahrzeugs.')],
  ['FCR', 'shield', L('Slachtoffer van een misdrijf', 'Facing a crime', "Être victime d'une infraction", 'Θύμα εγκλήματος', 'Ser víctima de un delito', 'Opfer einer Straftat'),
    L('Aangifte doen, en hulp en schadevergoeding na een misdrijf.',
      'Reporting a crime, and help and compensation afterwards.',
      "Porter plainte, et obtenir de l'aide et une indemnisation après une infraction.",
      'Καταγγελία, βοήθεια και αποζημίωση μετά από έγκλημα.',
      'Denunciar, y recibir ayuda e indemnización tras un delito.',
      'Anzeige erstatten, Hilfe und Entschädigung nach einer Straftat.')],
  ['FEHP', 'stethoscope', L('Ziekte of noodsituatie', 'Facing an emergency or health problem', 'Urgence ou problème de santé', 'Έκτακτη ανάγκη ή πρόβλημα υγείας', 'Emergencia o problema de salud', 'Notfall oder Gesundheitsproblem'),
    L('Zorg en ondersteuning als uw gezondheid achteruitgaat, of in een noodsituatie.',
      'Care and support when your health declines, or in an emergency.',
      "Soins et soutien quand votre santé se dégrade, ou en cas d'urgence.",
      'Φροντίδα και υποστήριξη όταν η υγεία σας επιδεινώνεται ή σε έκτακτη ανάγκη.',
      'Atención y apoyo cuando su salud empeora o en una emergencia.',
      'Pflege und Unterstützung, wenn Ihre Gesundheit nachlässt, oder in einem Notfall.')],
  ['GMS', 'flag', L('In militaire dienst gaan', 'Going into military service', 'Effectuer son service militaire', 'Στρατιωτική θητεία', 'Incorporarse al servicio militar', 'Wehrdienst leisten'),
    L('Dienstplicht, vrijwillige dienst en terugkeer naar burgerwerk.',
      'Conscription, voluntary service and returning to civilian work.',
      'Service obligatoire ou volontaire, et retour à la vie civile.',
      'Υποχρεωτική ή εθελοντική θητεία και επιστροφή στην πολιτική ζωή.',
      'Servicio obligatorio o voluntario, y vuelta a la vida civil.',
      'Wehrpflicht, freiwilliger Dienst und Rückkehr ins zivile Berufsleben.')],
  ['MOV', 'home-move', L('Verhuizen', 'Moving', 'Déménager', 'Μετακόμιση', 'Mudarse', 'Umziehen'),
    L('Een woning huren of kopen, een hypotheek, en uw verhuizing doorgeven.',
      'Renting or buying a home, a mortgage, and reporting your move.',
      'Louer ou acheter un logement, un prêt immobilier, et déclarer votre déménagement.',
      'Ενοικίαση ή αγορά κατοικίας, στεγαστικό δάνειο και δήλωση της μετακόμισής σας.',
      'Alquilar o comprar una vivienda, una hipoteca, y comunicar su mudanza.',
      'Eine Wohnung mieten oder kaufen, eine Hypothek, und den Umzug melden.')],
  ['RES', 'world', L('Verblijf in een ander land', 'Residence', 'Séjour dans un autre pays', 'Διαμονή σε άλλη χώρα', 'Residencia en otro país', 'Aufenthalt in einem anderen Land'),
    L('Naar Nederland komen voor werk of familie, en uw verblijf regelen.',
      'Coming to the Netherlands for work or family, and arranging your stay.',
      'Venir aux Pays-Bas pour le travail ou la famille, et régler votre séjour.',
      'Έλευση στις Κάτω Χώρες για εργασία ή οικογένεια και ρύθμιση της διαμονής σας.',
      'Venir a los Países Bajos por trabajo o familia, y regular su estancia.',
      'Für Arbeit oder Familie in die Niederlande kommen und den Aufenthalt regeln.')],
  ['RET', 'old', L('Met pensioen gaan', 'Retiring', 'Partir à la retraite', 'Συνταξιοδότηση', 'Jubilarse', 'In Rente gehen'),
    L('AOW, pensioen en belasting: wat er verandert als u met pensioen gaat.',
      'State pension, pension and tax: what changes when you retire.',
      'Pension de l’État, retraite complémentaire et impôts : ce qui change à la retraite.',
      'Κρατική σύνταξη, επαγγελματική σύνταξη και φόροι: τι αλλάζει όταν συνταξιοδοτείστε.',
      'Pensión estatal, plan de pensiones e impuestos: lo que cambia al jubilarse.',
      'Staatliche Rente, Betriebsrente und Steuern: was sich beim Renteneintritt ändert.')],
  ['STU', 'school', L('Studeren', 'Studying', 'Faire des études', 'Σπουδές', 'Estudiar', 'Studieren'),
    L('Naar school, studeren in Nederland of in het buitenland, en studiefinanciering.',
      'Going to school, studying in the Netherlands or abroad, and student finance.',
      "Aller à l'école, étudier aux Pays-Bas ou à l'étranger, et le financement des études.",
      'Σχολείο, σπουδές στις Κάτω Χώρες ή στο εξωτερικό και φοιτητική χρηματοδότηση.',
      'Ir a la escuela, estudiar en los Países Bajos o en el extranjero, y la financiación de los estudios.',
      'Schule, Studium in den Niederlanden oder im Ausland und Studienfinanzierung.')],
  ['WOR', 'briefcase', L('Werken', 'Working', 'Travailler', 'Εργασία', 'Trabajar', 'Arbeiten'),
    L('Werk vinden of verliezen, ontslag nemen en werken met een beperking.',
      'Finding or losing work, resigning, and working with a disability.',
      'Trouver ou perdre un emploi, démissionner et travailler avec un handicap.',
      'Εύρεση ή απώλεια εργασίας, παραίτηση και εργασία με αναπηρία.',
      'Encontrar o perder un empleo, dimitir y trabajar con una discapacidad.',
      'Arbeit finden oder verlieren, kündigen und mit einer Behinderung arbeiten.')],
];

// Dutch life events of rijksoverheid.nl: identifier, EU code it falls under (or null),
// the path of its checklist under RO's "vraag-en-antwoord", title.
const NL = [
  ['kind-krijgen', 'BIR', 'zwangerschap-en-geboorte/checklist-kind-krijgen', L('Kind krijgen', 'Having a baby', 'Avoir un enfant', 'Απόκτηση παιδιού', 'Tener un hijo', 'Ein Kind bekommen')],
  ['kind-erkennen', 'BIR', 'ouderlijk-gezag/checklist-kind-erkennen', L('Kind erkennen en ouderlijk gezag', 'Recognising a child and parental authority', 'Reconnaître un enfant et autorité parentale', 'Αναγνώριση τέκνου και γονική μέριμνα', 'Reconocer a un hijo y patria potestad', 'Ein Kind anerkennen und elterliche Sorge')],
  ['ouderschapsplan', 'CRS', 'scheiden/checklist-ouderschapsplan-maken', L('Ouderschapsplan maken', 'Making a parenting plan', 'Établir un plan parental', 'Κατάρτιση σχεδίου γονικής μέριμνας', 'Elaborar un plan de parentalidad', 'Einen Elternplan aufstellen')],
  ['18-jaar-worden', null, 'achttien-jaar-worden/checklist-bij-18-jaar-worden', L('18 jaar worden', 'Turning 18', 'Avoir 18 ans', 'Ενηλικίωση στα 18', 'Cumplir 18 años', '18 Jahre alt werden')],
  ['voogdij', 'BSC', 'ouderlijk-gezag/checklist-voogdij-aanvragen', L('Voogdij regelen', 'Arranging guardianship', 'Organiser une tutelle', 'Ρύθμιση επιτροπείας', 'Organizar una tutela', 'Vormundschaft regeln')],
  ['pleegouder', 'BSC', 'jeugdhulp/checklist-bij-pleegkind-krijgen', L('Pleegouder worden', 'Becoming a foster parent', "Devenir famille d'accueil", 'Ανάδοχος γονέας', 'Ser familia de acogida', 'Pflegeeltern werden')],
  ['basisschool', 'STU', 'basisonderwijs/checklist-kind-naar-basisschool', L('Kind gaat naar basisschool', 'Child starts primary school', "L'enfant entre à l'école primaire", 'Το παιδί πηγαίνει στο δημοτικό', 'El niño empieza la escuela primaria', 'Das Kind kommt in die Grundschule')],
  ['samenlevingscontract', 'CRS', 'trouwen-samenlevingscontract-en-geregistreerd-partnerschap/checklist-samenlevingscontract', L('Samenlevingscontract afsluiten', 'Drawing up a cohabitation agreement', 'Conclure un contrat de cohabitation', 'Σύναψη συμφώνου συγκατοίκησης', 'Firmar un contrato de convivencia', 'Einen Partnerschaftsvertrag abschließen')],
  ['samenwonen', 'CRS', 'trouwen-samenlevingscontract-en-geregistreerd-partnerschap/checklist-samenwonen', L('Samenwonen', 'Living together', 'Vivre ensemble', 'Συγκατοίκηση', 'Vivir juntos', 'Zusammenleben')],
  ['geregistreerd-partnerschap', 'CRS', 'trouwen-samenlevingscontract-en-geregistreerd-partnerschap/checklist-geregistreerd-partnerschap', L('Geregistreerd partnerschap', 'Registered partnership', 'Partenariat enregistré', 'Καταχωρισμένη συμβίωση', 'Pareja de hecho registrada', 'Eingetragene Partnerschaft')],
  ['trouwen', 'CRS', 'trouwen-samenlevingscontract-en-geregistreerd-partnerschap/checklist-trouwen', L('Trouwen', 'Getting married', 'Se marier', 'Γάμος', 'Casarse', 'Heiraten')],
  ['scheiden', 'CRS', 'scheiden/checklist-bij-scheiden-of-uit-elkaar-gaan', L('Scheiden of uit elkaar gaan', 'Divorce or separation', 'Divorcer ou se séparer', 'Διαζύγιο ή χωρισμός', 'Divorciarse o separarse', 'Scheidung oder Trennung')],
  ['studeren', 'STU', 'hoger-onderwijs/checklist-studeren', L('Studeren', 'Going into higher education', 'Faire des études supérieures', 'Ανώτατη εκπαίδευση', 'Cursar estudios superiores', 'Ein Studium beginnen')],
  ['stoppen-met-studie', 'STU', 'middelbaar-beroepsonderwijs/checklist-stoppen-met-mijn-studie', L('Stoppen met mijn studie', 'Quitting my studies', 'Arrêter mes études', 'Διακοπή σπουδών', 'Dejar mis estudios', 'Mein Studium abbrechen')],
  ['studeren-buitenland', 'STU', 'onderwijs-en-internationalisering/checklist-studeren-in-het-buitenland', L('Studeren of stage in het buitenland', 'Studying or an internship abroad', "Études ou stage à l'étranger", 'Σπουδές ή πρακτική άσκηση στο εξωτερικό', 'Estudiar o hacer prácticas en el extranjero', 'Studium oder Praktikum im Ausland')],
  ['tussenjaar', 'STU', 'voortgezet-onderwijs/tussenjaar-nemen-wat-moet-ik-regelen', L('Tussenjaar nemen', 'Taking a gap year', 'Prendre une année de césure', 'Ένα έτος διαλείμματος', 'Tomarse un año sabático', 'Ein Zwischenjahr einlegen')],
  ['studeren-vanuit-caribisch-gebied', 'STU', 'hoger-onderwijs/ik-woon-in-het-caribisch-gebied-en-ik-wil-in-nederland-studeren-wat-moet-ik-regelen', L('Vanuit het Caribisch gebied in Nederland studeren', 'Studying in the Netherlands as a Caribbean student', 'Venir étudier aux Pays-Bas depuis les Caraïbes', 'Σπουδές στις Κάτω Χώρες από την Καραϊβική', 'Estudiar en los Países Bajos desde el Caribe', 'Aus der Karibik zum Studium in die Niederlande')],
  ['op-kamers', 'STU', 'huurwoning-zoeken/op-kamers-wat-moet-ik-regelen', L('Op kamers tijdens je studie', 'Renting a room while studying', 'Louer une chambre pendant ses études', 'Ενοικίαση δωματίου κατά τις σπουδές', 'Alquilar una habitación durante los estudios', 'Ein Zimmer während des Studiums')],
  ['zorg-nodig', 'FEHP', 'zorg-en-ondersteuning-thuis/ik-heb-zorg-en-ondersteuning-nodig-wat-moet-ik-weten-en-regelen', L('Ik heb zorg en ondersteuning nodig', 'I need care and support', "J'ai besoin de soins et de soutien", 'Χρειάζομαι φροντίδα και υποστήριξη', 'Necesito atención y apoyo', 'Ich brauche Pflege und Unterstützung')],
  ['ouder-heeft-zorg-nodig', 'BSC', 'zorg-en-ondersteuning-thuis/mijn-ouder-heeft-zorg-en-ondersteuning-nodig-wat-moet-ik-regelen-en-weten', L('Mijn ouder heeft zorg en ondersteuning nodig', 'My parent needs care and support', 'Mon parent a besoin de soins et de soutien', 'Ο γονέας μου χρειάζεται φροντίδα και υποστήριξη', 'Mi padre o mi madre necesita atención y apoyo', 'Mein Elternteil braucht Pflege und Unterstützung')],
  ['partner-heeft-zorg-nodig', 'BSC', 'zorg-en-ondersteuning-thuis/mijn-partner-heeft-zorg-en-ondersteuning-nodig-wat-moet-ik-regelen-en-weten', L('Mijn partner heeft zorg en ondersteuning nodig', 'My partner needs care and support', 'Mon partenaire a besoin de soins et de soutien', 'Ο σύντροφός μου χρειάζεται φροντίδα και υποστήριξη', 'Mi pareja necesita atención y apoyo', 'Mein Partner braucht Pflege und Unterstützung')],
  ['dementie', 'FEHP', 'dementie/checklist-dementie', L('Dementie', 'Dementia', 'Démence', 'Άνοια', 'Demencia', 'Demenz')],
  ['verpleeghuis', 'FEHP', 'verpleeghuizen-en-zorginstellingen/checklist-verhuizen-naar-verpleeghuis', L('Naar een verpleeghuis verhuizen', 'Moving to a nursing home', 'Emménager en maison de soins', 'Μετάβαση σε οίκο φροντίδας', 'Mudarse a una residencia', 'In ein Pflegeheim ziehen')],
  ['woning-huren', 'MOV', 'huurwoning-zoeken/wat-moet-ik-regelen-als-ik-een-woning-ga-huren', L('Woning huren', 'Renting a home', 'Louer un logement', 'Ενοικίαση κατοικίας', 'Alquilar una vivienda', 'Eine Wohnung mieten')],
  ['woning-kopen', 'MOV', 'huis-kopen/checklist-woning-kopen', L('Woning kopen', 'Buying a home', 'Acheter un logement', 'Αγορά κατοικίας', 'Comprar una vivienda', 'Eine Wohnung kaufen')],
  ['hypotheek', 'MOV', 'huis-kopen/hypotheek-aanvragen-wat-moet-ik-regelen', L('Hypotheek aanvragen', 'Applying for a mortgage', 'Demander un prêt immobilier', 'Αίτηση για στεγαστικό δάνειο', 'Solicitar una hipoteca', 'Eine Hypothek beantragen')],
  ['woning-verhuren', null, 'woning-verhuren/checklist-woning-verhuren', L('Woning verhuren', 'Letting a home', 'Mettre un logement en location', 'Εκμίσθωση κατοικίας', 'Alquilar su vivienda a otros', 'Eine Wohnung vermieten')],
  ['kamer-verhuren', null, 'woning-verhuren/checklist-hospitaverhuur', L('Kamer verhuren (hospitaverhuur)', 'Letting a room in your home', 'Louer une chambre chez soi', 'Εκμίσθωση δωματίου στο σπίτι σας', 'Alquilar una habitación de su casa', 'Ein Zimmer in der eigenen Wohnung vermieten')],
  ['rondkomen', null, 'armoedebestrijding/checklist-geldzorgen', L('Rondkomen met weinig geld', 'Making ends meet on a tight budget', 'Joindre les deux bouts avec peu d’argent', 'Τα βγάζω πέρα με λίγα χρήματα', 'Llegar a fin de mes con poco dinero', 'Mit wenig Geld auskommen')],
  ['schulden', null, 'schulden/checklist-schulden', L('Schulden', 'Getting out of debt', "Sortir de l'endettement", 'Απαλλαγή από χρέη', 'Salir de las deudas', 'Aus den Schulden kommen')],
  ['naar-nederland-voor-werk', 'RES', 'immigratie-naar-nederland/naar-nederland-komen-voor-werk-wat-moet-ik-regelen', L('Naar Nederland komen voor werk', 'Coming to the Netherlands for work', 'Venir aux Pays-Bas pour travailler', 'Έλευση στις Κάτω Χώρες για εργασία', 'Venir a los Países Bajos por trabajo', 'Zum Arbeiten in die Niederlande kommen')],
  ['partner-naar-nederland', 'RES', 'immigratie-naar-nederland/partner-naar-nederland-halen-wat-moet-ik-regelen', L('Buitenlandse partner naar Nederland halen', 'Bringing a foreign partner to the Netherlands', 'Faire venir un partenaire étranger aux Pays-Bas', 'Μετάκληση αλλοδαπού συντρόφου στις Κάτω Χώρες', 'Traer a una pareja extranjera a los Países Bajos', 'Einen ausländischen Partner in die Niederlande holen')],
  ['kind-naar-nederland', 'RES', 'immigratie-naar-nederland/minderjarig-kind-naar-nederland-halen-wat-moet-ik-regelen', L('Kind naar Nederland halen', 'Bringing a child under 18 to the Netherlands', 'Faire venir un enfant mineur aux Pays-Bas', 'Μετάκληση ανήλικου παιδιού στις Κάτω Χώρες', 'Traer a un hijo menor a los Países Bajos', 'Ein minderjähriges Kind in die Niederlande holen')],
  ['overlijden', 'DRE', 'overlijden/checklist-bij-overlijden', L('Overlijden', 'After a death', 'Après un décès', 'Μετά από έναν θάνατο', 'Tras un fallecimiento', 'Nach einem Todesfall')],
  ['eigen-overlijden', null, 'overlijden/overlijden-hoe-bereid-ik-me-voor-op-mijn-eigen-overlijden', L('Voorbereiden op eigen overlijden', 'Preparing for your own death', 'Se préparer à son propre décès', 'Προετοιμασία για τον δικό σας θάνατο', 'Prepararse para el propio fallecimiento', 'Sich auf den eigenen Tod vorbereiten')],
  ['erfenis', 'DRE', 'erven/erven-wat-moet-ik-regelen', L('Erfenis krijgen', 'Receiving an inheritance', 'Recevoir un héritage', 'Λήψη κληρονομιάς', 'Recibir una herencia', 'Ein Erbe erhalten')],
  ['werkloos', 'WOR', 'werkloos-worden/checklist-werkloos-worden', L('Werkloos worden', 'Becoming unemployed', 'Perdre son emploi', 'Ανεργία', 'Quedarse sin empleo', 'Arbeitslos werden')],
  ['ontslag-nemen', 'WOR', 'ontslag/checklist-ontslag-nemen', L('Zelf ontslag nemen', 'Resigning', 'Démissionner', 'Παραίτηση', 'Dimitir', 'Selbst kündigen')],
  ['met-pensioen', 'RET', 'algemene-ouderdomswet-aow/checklist-met-pensioen-gaan', L('Met pensioen gaan', 'Retiring', 'Partir à la retraite', 'Συνταξιοδότηση', 'Jubilarse', 'In Rente gehen')],
  ['langdurig-ziek', 'WOR', 'ziekteverzuim-van-het-werk/ik-heb-werk-en-ik-ben-langdurig-ziek-wat-moet-ik-regelen', L('Werk en langdurige ziekte', 'Long-term illness while working', 'Travail et maladie de longue durée', 'Εργασία και μακροχρόνια ασθένεια', 'Trabajo y enfermedad de larga duración', 'Arbeit und Langzeiterkrankung')],
  ['arbeidsbeperking', 'WOR', 'werken-met-arbeidsbeperking/checklist-werken-met-arbeidsbeperking', L('Werken met arbeidsbeperking', 'Working with a disability', 'Travailler avec un handicap', 'Εργασία με αναπηρία', 'Trabajar con una discapacidad', 'Arbeiten mit Behinderung')],
];

// Highlighted on the dashboard, with a description of their own.
const FEATURED = {
  'met-pensioen': L(
    'U krijgt AOW en pensioen. Kijk of de belasting goed wordt ingehouden, zodat u achteraf niet hoeft bij te betalen.',
    'You receive a state pension and a pension. Check that the right tax is withheld, so you do not have to pay extra later.',
    "Vous percevez la pension de l'État et une retraite complémentaire. Vérifiez que l'impôt retenu est correct, pour ne pas devoir payer un complément plus tard.",
    'Λαμβάνετε κρατική και επαγγελματική σύνταξη. Ελέγξτε ότι παρακρατείται ο σωστός φόρος, ώστε να μη χρειαστεί να πληρώσετε επιπλέον αργότερα.',
    'Recibe la pensión estatal y un plan de pensiones. Compruebe que se retiene el impuesto correcto, para no tener que pagar más después.',
    'Sie erhalten die staatliche Rente und eine Betriebsrente. Prüfen Sie, ob die richtige Steuer einbehalten wird, damit Sie später nichts nachzahlen müssen.'),
  '18-jaar-worden': L(
    'U bent onlangs 18 jaar geworden. Er zijn een aantal belangrijke zaken die u moet regelen, zoals uw zorgverzekering.',
    'You have recently turned 18. There are a few important things to arrange, such as your health insurance.',
    "Vous venez d'avoir 18 ans. Il y a quelques démarches importantes à faire, comme votre assurance maladie.",
    'Μόλις κλείσατε τα 18. Υπάρχουν ορισμένα σημαντικά ζητήματα να τακτοποιήσετε, όπως η ασφάλιση υγείας σας.',
    'Acaba de cumplir 18 años. Hay algunos asuntos importantes que debe gestionar, como su seguro médico.',
    'Sie sind gerade 18 geworden. Einige wichtige Dinge sind zu regeln, etwa Ihre Krankenversicherung.'),
  'kind-krijgen': L(
    'De geboorte aangeven, kinderbijslag aanvragen en verlof regelen: dit komt erbij kijken.',
    'Registering the birth, applying for child benefit and arranging leave: here is what is involved.',
    "Déclarer la naissance, demander les allocations familiales et organiser le congé : voici ce qu'il faut faire.",
    'Δήλωση γέννησης, αίτηση για επίδομα τέκνων και ρύθμιση άδειας: αυτά χρειάζεται να κάνετε.',
    'Inscribir el nacimiento, solicitar la prestación por hijo y organizar el permiso: esto es lo que conlleva.',
    'Die Geburt anmelden, Kindergeld beantragen und die Elternzeit regeln: Das gehört dazu.'),
};

// ---------------------------------------------------------------------------- write
const write = (rel, doc) => {
  const file = join(root, 'content', rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(doc, null, 2) + '\n');
};
// The Dutch TOP and rijksoverheid labels are the sources; the EU labels are English. Every
// other label is a machine translation nobody has checked.
const reviewOf = (lang, sourceLangs) => (sourceLangs.includes(lang) ? 'draft' : 'machine-translated');

for (const lang of LANGS) {
  write(`themes/index.${lang}.json`, {
    '@context': '../context.jsonld',
    id: `${BASE}/themes/index.${lang}`,
    type: 'skos:ConceptScheme',
    language: lang,
    reviewStatus: reviewOf(lang, ['nl']),
    title: L("Thema's", 'Themes', 'Thèmes', 'Θεματικές ενότητες', 'Temas', 'Themen')[lang],
    source: TOOI_TOP,
    concepts: THEMES.map(([identifier, code, icon, sector, title]) => ({
      id: `${TOOI_TOP}/${code}`,
      type: 'skos:Concept',
      identifier,
      title: title[lang],
      icon,
      sector: `${DATA_THEME}/${sector}`,
    })),
  });

  const euIds = new Set(EU.map(([code]) => code));
  for (const [, broader] of NL) if (broader && !euIds.has(broader)) throw new Error(`Unknown EU life event ${broader}`);
  write(`life-events/index.${lang}.json`, {
    '@context': '../context.jsonld',
    id: `${BASE}/life-events/index.${lang}`,
    type: 'skos:ConceptScheme',
    language: lang,
    reviewStatus: reviewOf(lang, ['nl']),
    title: L('Levensgebeurtenissen', 'Life events', 'Événements de vie', 'Γεγονότα ζωής', 'Hechos vitales', 'Lebensereignisse')[lang],
    source: [`${EU_LE}/LE`, RO],
    concepts: [
      ...EU.map(([code, icon, title, description]) => ({
        id: `${EU_LE}/${code}`,
        type: 'cv:LifeEvent',
        identifier: code.toLowerCase(),
        title: title[lang],
        description: description[lang],
        icon,
      })),
      ...NL.map(([identifier, broader, path, title]) => ({
        id: `${BASE}/life-events/${identifier}`,
        type: 'cv:LifeEvent',
        identifier,
        title: title[lang],
        ...(FEATURED[identifier] ? { description: FEATURED[identifier][lang], featured: true } : {}),
        ...(broader ? { broader: `${EU_LE}/${broader}` } : {}),
        page: `${RO}/vraag-en-antwoord/${path}`,
      })),
    ],
  });
}
console.log(`gen-taxonomies: ${THEMES.length} themes, ${EU.length} EU and ${NL.length} Dutch life events, ${LANGS.length} languages`);
