// Validation of My Data input. Returns error codes; the UI turns them into text
// (`mydata.errors.<code>`). Empty is allowed here: whether a value is needed is the
// service's business (its binding and the DMN report missing data).

import { fieldDef, type FieldDef, type FieldId, type IncomeFieldId } from './catalogue';
import type { Value } from './mydata';

export type FieldError = 'date' | 'dateRange' | 'amount' | 'negative' | 'option' | 'postcode' | 'required';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(s: string): boolean {
  const m = ISO_DATE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d && y >= 1900 && y <= 2100;
}

/** Checks a value against a catalogue field (by id) or any field definition. */
export function validateField(field: FieldId | FieldDef, value: Value): FieldError | null {
  if (value === null || value === '') return null;
  const def = typeof field === 'string' ? fieldDef(field) : field;
  switch (def.type) {
    case 'date':
      return typeof value === 'string' && isValidIsoDate(value) ? null : 'date';
    case 'euro':
      if (typeof value !== 'number' || !Number.isFinite(value)) return 'amount';
      if (value < 0) return 'negative';
      return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6 ? null : 'amount'; // whole cents
    case 'code':
      return def.options?.includes(String(value)) ? null : 'option';
    case 'boolean':
      return typeof value === 'boolean' ? null : 'option';
    case 'postcode':
      return typeof value === 'string' && /^[1-9]\d{3} ?[A-Z]{2}$/i.test(value.trim()) ? null : 'postcode';
    case 'text':
      return null;
  }
}

/** All errors of an income-source form, including the checks across fields. */
export function validateIncomeSource(values: Partial<Record<IncomeFieldId, Value>>): Partial<Record<IncomeFieldId, FieldError>> {
  const errors: Partial<Record<IncomeFieldId, FieldError>> = {};
  for (const [id, v] of Object.entries(values) as [IncomeFieldId, Value][]) {
    const e = validateField(id, v);
    if (e) errors[id] = e;
  }
  for (const id of ['D06', 'D09'] as const) {
    if (values[id] === null || values[id] === undefined || values[id] === '') errors[id] ??= 'required';
  }
  const start = values.D07;
  const end = values.D08;
  if (!errors.D07 && !errors.D08 && typeof start === 'string' && typeof end === 'string' && end < start) errors.D08 = 'dateRange';
  return errors;
}

/** Parses a Dutch or English amount ("1.234,56", "1234.56", "€ 598") to euros, or null. */
export function parseEuro(text: string): number | null | undefined {
  const t = text.replace(/[€\s]/g, '');
  if (t === '') return null;
  let normal: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) || /^\d+(,\d{1,2})$/.test(t)) normal = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) normal = t.replace(/,/g, '');
  else if (/^\d+(\.\d{1,2})?$/.test(t)) normal = t;
  else return undefined; // not an amount
  return Math.round(Number(normal) * 100) / 100;
}

/** Parses "12-05-1958", "12/5/1958" or "1958-05-12" to an ISO date, or null. */
export function parseDate(text: string): string | null | undefined {
  const t = text.trim();
  if (t === '') return null;
  if (isValidIsoDate(t)) return t;
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (!m) return undefined;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isValidIsoDate(iso) ? iso : undefined;
}
