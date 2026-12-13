// The My Data field catalogue. Field ids are the codes of the pa data catalogue (D02–D22),
// which the DMN uses itself when it reports missing data, plus a few without a pa code
// (address, the expected withholdings, the completeness confirmation). A service binding
// (plan §4.3) names fields by these ids; labels live in the i18n catalogues under
// `mydata.fields.<id>`.

export type FieldType = 'date' | 'boolean' | 'euro' | 'code' | 'text' | 'postcode';
/** 'service': declared by a service's binding (service-fields.ts), not in FIELDS. */
export type FieldGroup = 'person' | 'address' | 'assessment' | 'income' | 'service';

export type FieldDef = {
  id: string;
  /** The DMN input path or a stable concept name. */
  concept: string;
  type: FieldType;
  group: FieldGroup;
  /** For 'code' fields: the allowed values (labels under `mydata.codes.<id>.<value>`). */
  options?: readonly string[];
  /** May stay empty without making the record incomplete. */
  optional?: boolean;
};

export const INCOME_TYPES = ['AOW', 'PENSIOEN', 'LIJFRENTE', 'LOON'] as const;
export const LHK_STATUSES = ['JA', 'NEE', 'ONBEKEND'] as const;
export const RESIDENCES = ['NL', 'BUITENLAND'] as const;

export const FIELDS = [
  // Person (BRP, SVB, Belastingdienst in the demo profiles)
  { id: 'D02', concept: 'persoon.geboortedatum', type: 'date', group: 'person' },
  { id: 'D03', concept: 'persoon.fiscaleWoonplaats', type: 'code', group: 'person', options: RESIDENCES },
  { id: 'D20', concept: 'persoon.fiscalePartner', type: 'boolean', group: 'person' },
  { id: 'D04', concept: 'persoon.aowIngangsdatum', type: 'date', group: 'person' },
  { id: 'D21', concept: 'persoon.aowNormAlleenstaande', type: 'boolean', group: 'person' },

  // Address: not used by the first service; kept for the profile and later services.
  { id: 'A01', concept: 'adres.straat', type: 'text', group: 'address', optional: true },
  { id: 'A02', concept: 'adres.huisnummer', type: 'text', group: 'address', optional: true },
  { id: 'A03', concept: 'adres.postcode', type: 'postcode', group: 'address', optional: true },
  { id: 'A04', concept: 'adres.woonplaats', type: 'text', group: 'address', optional: true },

  // Tax assessment data (Belastingdienst)
  { id: 'D17', concept: 'aanslag.box2', type: 'euro', group: 'assessment' },
  { id: 'D18', concept: 'aanslag.box3', type: 'euro', group: 'assessment' },
  { id: 'D19', concept: 'aanslag.aftrekposten', type: 'euro', group: 'assessment' },
  { id: 'D22', concept: 'aanslag.voorlopigeAanslag', type: 'euro', group: 'assessment' },

  // One income source (UWV Polisadministratie, or entered by the user)
  { id: 'D06', concept: 'bron.type', type: 'code', group: 'income', options: INCOME_TYPES },
  { id: 'D09', concept: 'bron.inhoudingsplichtige', type: 'text', group: 'income' },
  { id: 'D07', concept: 'bron.ingangsdatum', type: 'date', group: 'income' },
  { id: 'D08', concept: 'bron.einddatum', type: 'date', group: 'income', optional: true },
  { id: 'D10', concept: 'bron.lhkStatus', type: 'code', group: 'income', options: LHK_STATUSES },
  { id: 'D11', concept: 'bron.brutoGerealiseerd', type: 'euro', group: 'income' },
  { id: 'D12', concept: 'bron.brutoVerwacht', type: 'euro', group: 'income' },
  { id: 'D13', concept: 'bron.bijzondereUitkeringen', type: 'euro', group: 'income' },
  { id: 'D14', concept: 'bron.ingehoudenLh', type: 'euro', group: 'income' },
  { id: 'D15', concept: 'bron.ingehoudenZvw', type: 'euro', group: 'income' },
  // Expected withholdings for the rest of the year: a registry delivers them; for a source
  // the user enters they stay empty and the rules estimate them.
  { id: 'verwachtLh', concept: 'bron.verwachtLh', type: 'euro', group: 'income', optional: true },
  { id: 'verwachtZvw', concept: 'bron.verwachtZvw', type: 'euro', group: 'income', optional: true },
] as const satisfies readonly FieldDef[];

export type FieldId = (typeof FIELDS)[number]['id'];
export type IncomeFieldId = Extract<(typeof FIELDS)[number], { group: 'income' }>['id'];
export type ProfileFieldId = Exclude<FieldId, IncomeFieldId>;

const byId = new Map<string, FieldDef>(FIELDS.map((f) => [f.id, f]));
export const fieldDef = (id: FieldId): FieldDef => byId.get(id)!;
export const fieldsIn = (group: FieldGroup): FieldDef[] => FIELDS.filter((f) => f.group === group);
