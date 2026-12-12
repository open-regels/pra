import { describe, expect, it } from 'vitest';

import { DEMO_PROFILES, demoProfile } from '../src/domain/mydata/demo-profiles';
import {
  confirmIncomeList,
  emptyMyData,
  removeIncomeSource,
  saveIncomeSource,
  setField,
  sourceValue,
  valueOf,
} from '../src/domain/mydata/mydata';
import { parseDate, parseEuro, validateField, validateIncomeSource } from '../src/domain/mydata/validate';
import { BRON, traceOf } from './helpers/trace';

const PROFILE_CODES = ['D02', 'D03', 'D04', 'D20', 'D21', 'D17', 'D18', 'D19', 'D22'] as const;

describe('demo profiles match the pa traces', () => {
  it.each(DEMO_PROFILES)('%s', (id) => {
    const d = demoProfile(id);
    const trace = traceOf(id);
    for (const e of trace) {
      if (e.bronId) {
        const s = d.incomeSources.find((x) => x.id === e.bronId);
        expect(s, e.bronId).toBeDefined();
        expect(s!.herkomst, `${e.bronId} herkomst`).toBe(e.herkomst);
        // D09 in a trace is the per-calculation payer alias, not the payer's name.
        if (e.gegeven === 'D09') continue;
        expect(sourceValue(s!, e.gegeven as never), `${e.bronId}.${BRON[e.gegeven]}`).toEqual(e.waarde);
      } else if ((PROFILE_CODES as readonly string[]).includes(e.gegeven)) {
        expect(valueOf(d, e.gegeven as never), e.gegeven).toEqual(e.waarde);
      } else if (e.gegeven === 'compleetBevestigd') {
        expect(d.incomeListConfirmed?.value ?? false).toBe(e.waarde);
      }
    }
    const traceSources = new Set(trace.filter((e) => e.bronId).map((e) => e.bronId));
    expect(d.incomeSources.map((s) => s.id).sort()).toEqual([...traceSources].sort());
  });

  it('labels every demo value with the registry it stands in for', () => {
    const d = demoProfile('bram');
    expect(d.fields.D02?.provenance).toEqual({ origin: 'demo', registry: 'BRP' });
    expect(d.incomeSources[0].fields.D11?.provenance).toEqual({ origin: 'demo', registry: 'UWV Polisadministratie' });
    expect(d.incomeSources.find((s) => s.id === 'b-9fwd')!.fields.D11?.provenance).toEqual({ origin: 'demo', registry: 'Burgeropgave' });
  });
});

describe('editing My Data', () => {
  const now = new Date('2026-12-12T10:00:00Z');

  it('a changed field becomes the user’s; an unchanged one keeps its provenance', () => {
    const d = demoProfile('bram');
    expect(setField(d, 'D02', '1958-05-12', now)).toBe(d);
    const changed = setField(d, 'D20', false, now);
    expect(changed.fields.D20).toEqual({ value: false, provenance: { origin: 'user' }, updatedAt: now.toISOString() });
    expect(changed.fields.D02).toBe(d.fields.D02);
  });

  it('changing Bram’s lijfrente keeps the other values and needs a new confirmation', () => {
    const d = demoProfile('bram');
    const lijfrente = d.incomeSources.find((s) => s.id === 'b-9fwd')!;
    const { data, id } = saveIncomeSource(d, 'b-9fwd', { D11: 3500, D14: 598 }, now);
    const after = data.incomeSources.find((s) => s.id === id)!;
    expect(id).toBe('b-9fwd');
    expect(after.herkomst).toBe('BURGER');
    expect(after.fields.D11).toEqual({ value: 3500, provenance: { origin: 'user' }, updatedAt: now.toISOString() });
    expect(after.fields.D14).toBe(lijfrente.fields.D14);
    expect(data.incomeListConfirmed).toBeNull();
    expect(confirmIncomeList(data, true, now).incomeListConfirmed?.value).toBe(true);
  });

  it('saving without changes keeps the confirmation', () => {
    const d = demoProfile('bram');
    const { data } = saveIncomeSource(d, 'b-9fwd', { D11: 3350 }, now);
    expect(data.incomeListConfirmed).toBe(d.incomeListConfirmed);
  });

  it('leaving an empty field empty stores nothing', () => {
    const d = emptyMyData();
    expect(setField(d, 'A01', null, now)).toBe(d);
    const { data } = saveIncomeSource(d, null, { D06: 'LOON', D09: 'X', D08: null }, now);
    expect(Object.keys(data.incomeSources[0].fields).sort()).toEqual(['D06', 'D09']);
  });

  it('a new source is the citizen’s, with a fresh id', () => {
    const { data, id } = saveIncomeSource(emptyMyData(), null, { D06: 'LIJFRENTE', D09: 'Verzekeraar' }, now);
    expect(id).toMatch(/^b-[a-z2-9]{4}$/);
    expect(data.incomeSources).toHaveLength(1);
    expect(data.incomeSources[0].herkomst).toBe('BURGER');
    expect(removeIncomeSource(data, id).incomeSources).toEqual([]);
  });
});

describe('validation and parsing', () => {
  it('checks values by field type', () => {
    expect(validateField('D02', '1958-02-30')).toBe('date');
    expect(validateField('D02', '1958-05-12')).toBeNull();
    expect(validateField('D11', -1)).toBe('negative');
    expect(validateField('D11', 10.005)).toBe('amount');
    expect(validateField('D11', 162.48)).toBeNull();
    expect(validateField('D06', 'HUUR')).toBe('option');
    expect(validateField('A03', '1234 ab')).toBeNull();
    expect(validateField('A03', '0123 AB')).toBe('postcode');
    expect(validateField('D11', null)).toBeNull();
  });

  it('checks an income source across its fields', () => {
    expect(validateIncomeSource({ D06: 'LIJFRENTE', D09: 'X', D07: '2026-06-01', D08: '2026-01-01' })).toEqual({ D08: 'dateRange' });
    expect(validateIncomeSource({ D06: null, D09: '' })).toEqual({ D06: 'required', D09: 'required' });
  });

  it('parses Dutch and English amounts', () => {
    expect(parseEuro('1.234,56')).toBe(1234.56);
    expect(parseEuro('€ 598')).toBe(598);
    expect(parseEuro('162,48')).toBe(162.48);
    expect(parseEuro('1,234.56')).toBe(1234.56);
    expect(parseEuro('162.48')).toBe(162.48);
    expect(parseEuro('')).toBeNull();
    expect(parseEuro('twaalf')).toBeUndefined();
  });

  it('parses dates as typed', () => {
    expect(parseDate('12-05-1958')).toBe('1958-05-12');
    expect(parseDate('1/5/2026')).toBe('2026-05-01');
    expect(parseDate('1958-05-12')).toBe('1958-05-12');
    expect(parseDate('31-02-2026')).toBeUndefined();
    expect(parseDate('')).toBeNull();
  });
});
