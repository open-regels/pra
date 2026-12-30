// Maps a context (My Data plus what-if options) onto DMN inputs through a binding, and lists
// the required fields that are still empty. Nothing is decided here: values are copied as
// they are, and an empty value stays null.

import { sourceValue, type IncomeSource, type MyData, type Value } from '../mydata/mydata';
import { isCollection, isLeaf, type DecisionBinding, type InputLeaf, type InputSpec } from './binding';

export type Context = {
  myData: MyData;
  /** Today, for the reference date of the user's own data. */
  now: Date;
  /** What-if choices (SearchFilterProfileContext); null or absent means not chosen. */
  options?: Record<string, Value>;
};

export type MissingItem = { code: string; sourceId?: string };

export type Mapped = { inputs: Record<string, unknown>; missing: MissingItem[] };

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** The date the data refers to: a demo profile's own date, otherwise today. */
export const referenceDate = (ctx: Context): string => ctx.myData.asOf ?? isoDay(ctx.now);

/**
 * pa's payer aliases (api/src/operaton/invoer.js): P1, P2, … over the sources sorted by id;
 * sources with the same payer share an alias, and a citizen's own source is always its own
 * payer. The payer's name never reaches the decision.
 */
export function payerAliases(sources: IncomeSource[]): Map<string, string | null> {
  const byPayer = new Map<string, string>();
  const result = new Map<string, string | null>();
  for (const s of [...sources].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const name = sourceValue(s, 'D09');
    if (name === null || name === '') {
      result.set(s.id, null);
      continue;
    }
    const payer = s.herkomst === 'BURGER' ? `BURGER-${s.id}` : `BRON-${String(name).trim().toLowerCase()}`;
    if (!byPayer.has(payer)) byPayer.set(payer, `P${byPayer.size + 1}`);
    result.set(s.id, byPayer.get(payer)!);
  }
  return result;
}

const norm = (v: Value) => String(v).trim().toLowerCase();

/** A binding's conversion table: keys compared without case or surrounding spaces. */
function convert(table: Record<string, Value>, value: Value, otherwise: Value | undefined): Value {
  const key = Object.keys(table).find((k) => norm(k) === norm(value));
  return key !== undefined ? table[key] : (otherwise ?? null);
}

export function mapInputs(binding: DecisionBinding, ctx: Context): Mapped {
  const missing: MissingItem[] = [];
  const peildatum = referenceDate(ctx);
  const aliases = payerAliases(ctx.myData.incomeSources);

  const leaf = (spec: InputLeaf, source?: IncomeSource): unknown => {
    if ('field' in spec) {
      const raw = source ? sourceValue(source, spec.field as never) : (ctx.myData.fields[spec.field] ?? null)?.value ?? null;
      const empty = raw === null || raw === '';
      if (spec.required && empty) missing.push(source ? { code: spec.field, sourceId: source.id } : { code: spec.field });
      if (spec.transform === 'payerAlias') return source ? (aliases.get(source.id) ?? null) : null;
      if (spec.map) return empty ? null : convert(spec.map, raw, spec.default);
      return raw;
    }
    if ('source' in spec) {
      if (!source) throw new Error(`"source" is only valid inside a collection`);
      return spec.source === 'id' ? source.id : source.herkomst;
    }
    if ('system' in spec) return spec.system === 'peildatum' ? peildatum : spec.system === 'today' ? isoDay(ctx.now) : Number(peildatum.slice(0, 4));
    if ('confirmation' in spec) return ctx.myData.incomeListConfirmed?.value === true;
    if ('constant' in spec) return spec.constant;
    return ctx.options?.[spec.option] ?? null;
  };

  const build = (spec: InputSpec): unknown => {
    if (isLeaf(spec)) return leaf(spec);
    if (isCollection(spec)) {
      if (spec.required && ctx.myData.incomeSources.length === 0) missing.push({ code: spec.collection });
      return ctx.myData.incomeSources.map((s) => Object.fromEntries(Object.entries(spec.item).map(([k, v]) => [k, leaf(v, s)])));
    }
    return Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, build(v)]));
  };

  const inputs = Object.fromEntries(Object.entries(binding.inputs).map(([k, v]) => [k, build(v)]));
  return { inputs, missing };
}
