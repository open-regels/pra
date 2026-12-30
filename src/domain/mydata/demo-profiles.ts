// Demo profiles: the four simulated citizens of open-regels/pa (api/src/mock/scenarios.js at
// 4634679, December 2026), as My Data. Fictional people; figures from the pa specification's
// mock data. Each value is labelled with the registry it stands in for.
//
// Bram is loaded as he is after the pa walkthrough: with the lijfrente he reported himself
// (herkomst BURGER) and the income list confirmed complete, which is the input of the
// golden case (test/fixtures/pa/bram.input.json). The other three are the registry data
// only, unconfirmed, as in their pa traces.

import type { IncomeFieldId, ProfileFieldId } from './catalogue';
import type { FieldValue, IncomeSource, MyData, Value } from './mydata';

/** The date of pa's mock registry extract (scenarios.js PEILDATUM). */
export const DEMO_AS_OF = '2026-08-31';

export const DEMO_PROFILES = ['bram', 'lhk-een', 'lhk-onbekend', 'lh-ontbreekt'] as const;
export type DemoProfileId = (typeof DEMO_PROFILES)[number];

const BRP = 'BRP';
const SVB = 'SVB';
const BD = 'Belastingdienst';
const POLIS = 'UWV Polisadministratie';

type RawSource = { id: string; herkomst: 'BRON' | 'BURGER'; values: Partial<Record<IncomeFieldId, Value>> };

const polis = (id: string, values: Partial<Record<IncomeFieldId, Value>>): RawSource => ({
  id,
  herkomst: 'BRON',
  values: { D07: '2026-01-01', D08: null, D10: 'JA', D14: 0, verwachtLh: 0, ...values },
});

const SVB_AOW = polis('b-3k9q', {
  D06: 'AOW', D09: 'SVB',
  D11: 8300, D12: 3700, D13: 900, D15: 402.55, verwachtZvw: 179.45,
});
const METABO = polis('b-7m2x', {
  D06: 'PENSIOEN', D09: 'Metabo BV',
  D11: 13850, D12: 6150, D13: 1550, D15: 671.73, verwachtZvw: 298.27,
});
const RECYCLE_STEEL = polis('b-p4tz', {
  D06: 'PENSIOEN', D09: 'Recycle Steel BV',
  D11: 12500, D12: 5500, D13: 1500, D15: 606.25, verwachtZvw: 266.75,
});
const with_ = (s: RawSource, values: Partial<Record<IncomeFieldId, Value>>): RawSource => ({ ...s, values: { ...s.values, ...values } });

/** Bram's own lijfrente (pa walkthrough): reported by him, expected withholdings unknown. */
const LIJFRENTE: RawSource = {
  id: 'b-9fwd',
  herkomst: 'BURGER',
  values: {
    D06: 'LIJFRENTE', D09: 'Verzekeraar Zekerheid', D07: '2026-01-01', D08: null, D10: 'NEE',
    D11: 3350, D12: 1650, D13: 0, D14: 598, D15: 162.48, verwachtLh: null, verwachtZvw: null,
  },
};

const SOURCES: Record<DemoProfileId, { sources: RawSource[]; confirmed: boolean }> = {
  bram: { sources: [SVB_AOW, METABO, RECYCLE_STEEL, LIJFRENTE], confirmed: true },
  // LHK at the SVB only; both pensions withhold 17,85 % on their own gross (pa derivation).
  'lhk-een': {
    sources: [
      SVB_AOW,
      with_(METABO, { D10: 'NEE', D11: 15850, D12: 7150, D14: 2829.23, verwachtLh: 1276.27, D15: 768.73, verwachtZvw: 346.77 }),
      with_(RECYCLE_STEEL, { D10: 'NEE', D11: 13833.33, D12: 6166.67, D14: 2469.25, verwachtLh: 1100.75, D15: 670.9, verwachtZvw: 299.1 }),
    ],
    confirmed: false,
  },
  'lhk-onbekend': { sources: [SVB_AOW, METABO, with_(RECYCLE_STEEL, { D10: 'ONBEKEND' })], confirmed: false },
  'lh-ontbreekt': { sources: [SVB_AOW, with_(METABO, { D14: null }), RECYCLE_STEEL], confirmed: false },
};

const PERSON: [ProfileFieldId, Value, string][] = [
  ['D02', '1958-05-12', BRP],
  ['D03', 'NL', BD],
  ['D20', true, BD],
  ['D04', '2025-05-12', SVB],
  ['D21', false, SVB],
  // A fictional street in a real place: Almere, so the Flevoland home-battery subsidy applies.
  ['A01', 'Voorbeeldlaan', BRP],
  ['A02', '12', BRP],
  ['A03', '1300 AB', BRP],
  ['A04', 'Almere', BRP],
  ['D17', 0, BD],
  ['D18', 0, BD],
  ['D19', 0, BD],
  ['D22', 0, BD],
];

/**
 * Bram owns his home and has solar panels (decided 13 December 2026), so the home-battery
 * subsidy is worth a look. These are the fields that subsidy declares; the battery's cost is
 * left out, so the check asks for it.
 */
const BRAM_SERVICE_FIELDS: [string, Value, string][] = [
  ['woning.relatie', 'EIGENAAR', 'Kadaster'],
  ['energie.rekeningOpEigenNaam', true, 'Burgeropgave'],
  ['persoon.failliet', false, 'Centraal Insolventieregister'],
  // ISDE: his house is from before 2019, with a thinly insulated roof of 60 to 80 m².
  ['woning.gebouwdVoor2019', true, 'Kadaster'],
  ['dak.isolatie', 'DUN', 'Burgeropgave'],
  ['dak.oppervlakte', 'M2_60_80', 'Burgeropgave'],
  // Zorgtoeslag: his toetsingsinkomen is this year's income so far (38.000 by August) for the whole year.
  ['persoon.leeftijdsgroep', '18_OF_OUDER', BRP],
  ['persoon.woonland', 'NL', BRP],
  ['persoon.rechtmatigVerblijf', true, BRP],
  ['zorgverzekering.soort', 'NEDERLANDS', 'Zorgverzekeraar'],
  ['persoon.gedetineerd', false, 'Dienst Justitiële Inrichtingen'],
  ['inkomen.toetsingsinkomen', 57000, BD],
];

export function demoProfile(id: DemoProfileId, now = new Date()): MyData {
  const at = now.toISOString();
  const demo = (value: Value, registry: string): FieldValue => ({ value, provenance: { origin: 'demo', registry }, updatedAt: at });
  const { sources, confirmed } = SOURCES[id];
  return {
    version: 1,
    demoProfile: id,
    asOf: DEMO_AS_OF,
    fields: Object.fromEntries([...PERSON, ...(id === 'bram' ? BRAM_SERVICE_FIELDS : [])].map(([f, v, r]) => [f, demo(v, r)])),
    incomeSources: sources.map(
      (s): IncomeSource => ({
        id: s.id,
        herkomst: s.herkomst,
        fields: Object.fromEntries(
          Object.entries(s.values).map(([f, v]) => [f, demo(v as Value, s.herkomst === 'BRON' ? POLIS : 'Burgeropgave')]),
        ),
      }),
    ),
    incomeListConfirmed: confirmed ? demo(true, 'Burgeropgave') : null,
  };
}
