// Rebuilds the DMN input of a pa calculation from its trace (`invoer`: one entry per data
// item, with its catalogue code, value and provenance). Test-only: the app builds its input
// from My Data through the service binding (phase 4).
import { paPrognoseDmn } from '../../src/spikes/fixtures.generated';
import bramExpected from '../fixtures/pa/bram.expected.json';
import bramInput from '../fixtures/pa/bram.input.json';
import bramTrace from '../fixtures/pa/bram.trace.json';
import lhOntbreektExpected from '../fixtures/pa/lh-ontbreekt.expected.json';
import lhOntbreektTrace from '../fixtures/pa/lh-ontbreekt.trace.json';
import lhkEenExpected from '../fixtures/pa/lhk-een.expected.json';
import lhkEenTrace from '../fixtures/pa/lhk-een.trace.json';
import lhkOnbekendExpected from '../fixtures/pa/lhk-onbekend.expected.json';
import lhkOnbekendTrace from '../fixtures/pa/lhk-onbekend.trace.json';

export type TraceEntry = {
  gegeven: string;
  waarde: unknown;
  waardeTekst?: string;
  bronId?: string;
  herkomst: 'BRON' | 'BURGER';
  peildatum: string;
};

export const PERSONAS = ['bram', 'lhk-een', 'lhk-onbekend', 'lh-ontbreekt'] as const;
export type Persona = (typeof PERSONAS)[number];

const TRACES: Record<Persona, { invoer: unknown[] }> = {
  bram: bramTrace,
  'lhk-een': lhkEenTrace,
  'lhk-onbekend': lhkOnbekendTrace,
  'lh-ontbreekt': lhOntbreektTrace,
};
const EXPECTED: Record<Persona, Record<string, unknown>> = {
  bram: bramExpected,
  'lhk-een': lhkEenExpected,
  'lhk-onbekend': lhkOnbekendExpected,
  'lh-ontbreekt': lhOntbreektExpected,
};

export const traceOf = (p: Persona) => structuredClone(TRACES[p].invoer) as TraceEntry[];
export const expectedOf = (p: Persona) => structuredClone(EXPECTED[p]);
export const goldenBramInput = () => structuredClone(bramInput);
export const dmnXml = () => paPrognoseDmn;

const PERSOON: Record<string, string> = {
  D02: 'geboortedatum',
  D04: 'aowIngangsdatum',
  D03: 'fiscaleWoonplaats',
  D20: 'fiscalePartner',
  D21: 'aowNormAlleenstaande',
};
const AANSLAG: Record<string, string> = { D17: 'box2', D18: 'box3', D19: 'aftrekposten', D22: 'voorlopigeAanslag' };
export const BRON: Record<string, string> = {
  D06: 'type',
  D07: 'ingangsdatum',
  D08: 'einddatum',
  D09: 'inhoudingsplichtigeId',
  D10: 'lhkStatus',
  D11: 'brutoGerealiseerd',
  D12: 'brutoVerwacht',
  D13: 'bijzondereUitkeringen',
  D14: 'ingehoudenLh',
  D15: 'ingehoudenZvw',
  verwachtLh: 'verwachtLh',
  verwachtZvw: 'verwachtZvw',
};

export function inputFromTrace(trace: TraceEntry[]) {
  const persoon: Record<string, unknown> = {};
  const aanslag: Record<string, unknown> = {};
  const context: Record<string, unknown> = {};
  const bronnen = new Map<string, Record<string, unknown>>();
  for (const e of trace) {
    if (e.bronId) {
      let b = bronnen.get(e.bronId);
      if (!b) bronnen.set(e.bronId, (b = { bronId: e.bronId, herkomst: e.herkomst, peildatum: e.peildatum }));
      b[BRON[e.gegeven]] = e.waarde;
    } else if (PERSOON[e.gegeven]) persoon[PERSOON[e.gegeven]] = e.waarde;
    else if (AANSLAG[e.gegeven]) aanslag[AANSLAG[e.gegeven]] = e.waarde;
    else context[e.gegeven] = e.waarde;
  }
  return { persoon, bronnen: [...bronnen.values()], aanslag, context };
}
