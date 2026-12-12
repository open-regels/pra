// Display and edit formats for My Data values, per language.
import type { FieldDef } from '@/domain/mydata/catalogue';
import type { Value } from '@/domain/mydata/mydata';
import { parseDate, parseEuro } from '@/domain/mydata/validate';

const LOCALES: Record<string, string> = { nl: 'nl-NL', en: 'en-GB', fr: 'fr-FR', el: 'el-GR', es: 'es-ES', de: 'de-DE' };
export const localeOf = (language: string) => LOCALES[language] ?? 'nl-NL';

export function formatEuro(n: number, language: string): string {
  return new Intl.NumberFormat(localeOf(language), { style: 'currency', currency: 'EUR' }).format(n);
}

export function formatDate(iso: string, language: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

type T = (key: string, opts?: Record<string, unknown>) => string;

/** A value as read-only text; null as "not filled in". */
export function displayValue(def: FieldDef, value: Value, language: string, t: T): string {
  if (value === null || value === '') return t('mydata.notFilled');
  switch (def.type) {
    case 'euro':
      return formatEuro(value as number, language);
    case 'date':
      return formatDate(value as string, language);
    case 'boolean':
      return value ? t('mydata.yes') : t('mydata.no');
    case 'code':
      return t(`mydata.codes.${def.id}.${value}`);
    default:
      return String(value);
  }
}

// ---- editing ----

/** What a form holds while editing: text for typed fields, the value itself for choices. */
export type Draft = string | boolean | null;

export function toDraft(def: FieldDef, value: Value, language: string): Draft {
  if (value === null) return def.type === 'boolean' || def.type === 'code' ? null : '';
  switch (def.type) {
    case 'date': {
      const [y, m, d] = (value as string).split('-');
      return `${d}-${m}-${y}`;
    }
    case 'euro': {
      const n = value as number;
      const s = Number.isInteger(n) ? String(n) : n.toFixed(2);
      return language === 'en' ? s : s.replace('.', ',');
    }
    case 'boolean':
      return value as boolean;
    default:
      return String(value);
  }
}

/** Parses a draft. `undefined` means the text is not a valid value of the field's type. */
export function fromDraft(def: FieldDef, draft: Draft): Value | undefined {
  if (draft === null) return null;
  if (typeof draft === 'boolean') return draft;
  switch (def.type) {
    case 'date':
      return parseDate(draft);
    case 'euro':
      return parseEuro(draft);
    case 'postcode': {
      const p = draft.trim().toUpperCase().replace(/^(\d{4}) ?([A-Z]{2})$/, '$1 $2');
      return p === '' ? null : p;
    }
    default: {
      const s = draft.trim();
      return s === '' ? null : s;
    }
  }
}
