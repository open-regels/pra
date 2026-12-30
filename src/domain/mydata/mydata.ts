// My Data: the user's own data, each value with its provenance (plan §4.2 MyDataField).
// Pure functions on plain JSON, so the record can be stored as is and tested in Node.
// A missing value is `null`, never 0 (pa rule): the rules treat them differently.

import { FIELDS, type IncomeFieldId, type ProfileFieldId } from './catalogue';

const isIncomeField = (id: string) => FIELDS.some((f) => f.id === id && f.group === 'income');

export type Value = string | number | boolean | null;

/**
 * Where a value came from. `user`: typed in by the user. `demo`: from a demo profile, with
 * the registry it stands in for (BRP, SVB, Belastingdienst, UWV Polisadministratie).
 */
export type Provenance = { origin: 'user' } | { origin: 'demo'; registry: string };

export type FieldValue = { value: Value; provenance: Provenance; updatedAt: string };

/**
 * One income source. `herkomst` is the DMN's notion: BRON (delivered by a registry) or
 * BURGER (reported by the citizen). It belongs to the source, not to one field: correcting
 * an amount of a registry source does not make it the citizen's source.
 */
export type IncomeSource = {
  id: string;
  herkomst: 'BRON' | 'BURGER';
  fields: Partial<Record<IncomeFieldId, FieldValue>>;
};

export type MyData = {
  version: 1;
  /** Which demo profile was loaded, if any. */
  demoProfile: string | null;
  /**
   * The date the data refers to, when it is not today: a demo profile's data is as of its
   * registry extract. The rules use it as the reference date (peildatum).
   */
  asOf?: string;
  /** The services whose data the citizen looked at, most recent first (the order of "per service"). */
  focus?: string[];
  /** The app's own profile fields (ProfileFieldId) and the fields services declare. */
  fields: Partial<Record<string, FieldValue>>;
  incomeSources: IncomeSource[];
  /** The user confirmed the list of income sources is complete (DMN `context.compleetBevestigd`). */
  incomeListConfirmed: FieldValue | null;
};

export const emptyMyData = (): MyData => ({
  version: 1,
  demoProfile: null,
  fields: {},
  incomeSources: [],
  incomeListConfirmed: null,
});

const userValue = (value: Value, now: Date): FieldValue => ({
  value,
  provenance: { origin: 'user' },
  updatedAt: now.toISOString(),
});

/** The value of a profile field, or null. */
export const valueOf = (d: MyData, id: ProfileFieldId | string): Value => d.fields[id]?.value ?? null;

/** Sets a profile field as entered by the user. An unchanged value keeps its provenance. */
export function setField(d: MyData, id: ProfileFieldId | string, value: Value, now = new Date()): MyData {
  if (isIncomeField(id)) throw new Error(`${id} belongs to an income source`);
  if ((d.fields[id]?.value ?? null) === value) return d; // unchanged, or still empty
  return { ...d, fields: { ...d.fields, [id]: userValue(value, now) } };
}

/**
 * Adds or replaces an income source from a form. Values the user did not change keep their
 * provenance. A changed list is no longer confirmed complete.
 */
export function saveIncomeSource(
  d: MyData,
  id: string | null,
  values: Partial<Record<IncomeFieldId, Value>>,
  now = new Date(),
): { data: MyData; id: string } {
  const existing = id ? d.incomeSources.find((s) => s.id === id) : undefined;
  const sourceId = existing?.id ?? newSourceId(d);
  const fields: IncomeSource['fields'] = { ...existing?.fields };
  for (const [k, v] of Object.entries(values) as [IncomeFieldId, Value][]) {
    if ((fields[k]?.value ?? null) !== v) fields[k] = userValue(v, now); // only what changed
  }
  const source: IncomeSource = { id: sourceId, herkomst: existing?.herkomst ?? 'BURGER', fields };
  const incomeSources = existing
    ? d.incomeSources.map((s) => (s.id === sourceId ? source : s))
    : [...d.incomeSources, source];
  const changed = !existing || JSON.stringify(existing) !== JSON.stringify(source);
  return { data: { ...d, incomeSources, incomeListConfirmed: changed ? null : d.incomeListConfirmed }, id: sourceId };
}

export function removeIncomeSource(d: MyData, id: string): MyData {
  return { ...d, incomeSources: d.incomeSources.filter((s) => s.id !== id), incomeListConfirmed: null };
}

export function confirmIncomeList(d: MyData, confirmed: boolean, now = new Date()): MyData {
  return { ...d, incomeListConfirmed: confirmed ? userValue(true, now) : null };
}

/** `b-` and four characters, like the pa source ids; unique within the record. */
function newSourceId(d: MyData): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  for (;;) {
    let id = 'b-';
    for (let i = 0; i < 4; i++) id += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!d.incomeSources.some((s) => s.id === id)) return id;
  }
}

export const sourceValue = (s: IncomeSource, id: IncomeFieldId): Value => s.fields[id]?.value ?? null;

/** Puts a service first in the "per service" list. */
export function focusService(d: MyData, id: string): MyData {
  if (d.focus?.[0] === id) return d;
  return { ...d, focus: [id, ...(d.focus ?? []).filter((x) => x !== id)].slice(0, 20) };
}
