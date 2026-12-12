// Fills explanation templates with values from a check's outcome. Only presentation:
// formatting amounts, joining names. A placeholder without a value makes the text fall back
// (to `fallback`, else null): a missing amount is never shown as € 0 (pa's rule).

import { at, type CodeItem } from '../rules/test-result';
import type { ExplanationDocument, TemplateLike, ValueFormat, ValueSpec } from './types';

const LOCALES: Record<string, string> = { nl: 'nl-NL', en: 'en-GB', fr: 'fr-FR', el: 'el-GR', es: 'es-ES', de: 'de-DE' };
const localeOf = (lang: string) => LOCALES[lang] ?? 'nl-NL';

export type RenderEnv = {
  doc: ExplanationDocument;
  language: string;
  output: Record<string, unknown> | null;
  /** The payer name of an income source, from My Data (names never go through the engine). */
  payerName: (sourceId: string) => string | null;
  /** The sources the result reports missing data for. */
  missing?: CodeItem[];
  /** The item being explained, for `{ payer: 'item' }`. */
  item?: CodeItem;
  peildatum?: string;
};

/** € 38.883 for whole euros, € 10.635,49 otherwise (pa's euro()). Plain spaces. */
export function formatEuro(n: number, language: string, cents = false): string {
  const whole = !cents && Number.isInteger(n);
  return new Intl.NumberFormat(localeOf(language), {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })
    .format(n)
    .replace(/\s/g, ' ');
}

// Hermes has no Intl.ListFormat (`new Intl.ListFormat` throws there), so lists are joined
// here: `SVB, Metabo BV en Recycle Steel BV`. English uses no serial comma, as GOV.UK.
const AND: Record<string, string> = { nl: 'en', en: 'and', fr: 'et', el: 'και', es: 'y', de: 'und' };
export const joinList = (items: string[], language: string): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${AND[language] ?? AND.nl} ${items[items.length - 1]}`;

function format(v: unknown, fmt: ValueFormat | undefined, env: RenderEnv, codes?: string): string | null {
  if (v === null || v === undefined) return null;
  switch (fmt) {
    case 'euro':
    case 'euroCents':
      return typeof v === 'number' && Number.isFinite(v) ? formatEuro(v, env.language, fmt === 'euroCents') : null;
    case 'percent':
      return typeof v === 'number' ? `${new Intl.NumberFormat(localeOf(env.language), { maximumFractionDigits: 3 }).format(v)}%` : null;
    case 'number':
      return typeof v === 'number' ? new Intl.NumberFormat(localeOf(env.language)).format(v) : null;
    case 'code':
      return (codes && env.doc.codes[codes]?.[String(v)]) ?? null;
    default:
      return String(v);
  }
}

function value(name: string, env: RenderEnv): string | null {
  const spec: ValueSpec | undefined = env.doc.values[name];
  if (!spec) return null;
  if ('output' in spec) return format(at(env.output, spec.output), spec.format, env, spec.codes);
  if ('parameter' in spec) {
    const list = at(env.output, 'parameters.waarden');
    const p = Array.isArray(list) ? list.find((x) => x?.code === spec.parameter) : undefined;
    return format(p?.waarde, spec.format, env);
  }
  if ('payer' in spec) return env.item?.sourceId ? env.payerName(env.item.sourceId) : null;
  if ('payers' in spec) {
    const found = spec.payers === 'missing' ? [...new Set((env.missing ?? []).flatMap((m) => (m.sourceId ? [m.sourceId] : [])))] : at(env.output, spec.payers);
    // A single id (scenario B's chosen payer) or a list of them.
    const ids = typeof found === 'string' ? [found] : found;
    if (!Array.isArray(ids) || ids.length === 0) return null;
    const names = ids.map((id) => env.payerName(String(id)));
    return names.every((n): n is string => !!n) ? joinList(names, env.language) : null;
  }
  if (spec.system === 'monthAfterPeildatum' && env.peildatum) {
    const [y, m] = env.peildatum.split('-').map(Number);
    return new Intl.DateTimeFormat(localeOf(env.language), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m % 12, 1)));
  }
  return null;
}

/** Fills `{name}` placeholders; null if one has no value. */
export function fill(text: string, env: RenderEnv): string | null {
  let ok = true;
  const out = text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = value(name, env);
    if (v === null) ok = false;
    return v ?? '';
  });
  return ok ? out : null;
}

/** A template with its fallback; null when neither can be filled. */
export function render(t: TemplateLike | undefined, env: RenderEnv): string | null {
  if (t === undefined) return null;
  if (typeof t === 'string') return fill(t, env);
  return fill(t.text, env) ?? (t.fallback !== undefined ? fill(t.fallback, env) : null);
}

/** Every placeholder name a template uses (for content checks). */
export function placeholders(t: TemplateLike | undefined): string[] {
  if (t === undefined) return [];
  const texts = typeof t === 'string' ? [t] : [t.text, t.fallback ?? ''];
  return texts.flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
}
