// The Flevoland home-battery subsidy (plan phase 8a): a second service, with its own My Data
// fields, a conversion from the place of residence to the province, and two decisions.
import { describe, expect, it } from 'vitest';

import paBinding from '../content/services/pa-prognose-inkomstenbelasting-2026/binding.json';
import binding from '../content/services/subsidie-thuisbatterij-flevoland/binding.json';
import { checkBinding } from '../src/domain/content/validate';
import { Model, myDataContext } from '../src/domain/model';
import { demoProfile } from '../src/domain/mydata/demo-profiles';
import { emptyMyData, focusService, setField, type MyData, type Value } from '../src/domain/mydata/mydata';
import { collectServiceFields, fieldsOfBinding, orderServices, ownFields, serviceData } from '../src/domain/mydata/service-fields';
import { validateField } from '../src/domain/mydata/validate';
import type { DecisionBinding } from '../src/domain/rules/binding';
import { mapInputs } from '../src/domain/rules/mapper';
import type { LoadedRules, RuleSource } from '../src/domain/rules/ports';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import xml from './fixtures/flevoland/RechtEnHoogteSubsidieThuisbatterij.dmn?raw';

const BATTERY = binding as DecisionBinding;
const NOW = new Date('2026-12-13T10:00:00Z');
const rules: RuleSource = {
  load: async (): Promise<LoadedRules> => ({
    decisionKey: 'RechtOpSubsidieThuisbatterij',
    version: 26,
    xml,
    publicationId: 'test',
    origin: 'cache',
    fetchedAt: NOW.toISOString(),
    checkedAt: NOW.toISOString(),
  }),
};
const model = () =>
  new Model(
    { id: 'subsidie-thuisbatterij-flevoland', title: 'Thuisbatterij', organisation: 'Provincie Flevoland', validFrom: '2026-01-12', validUntil: '2027-10-02' },
    BATTERY,
    rules,
    new EdgeRuleEngine(),
  );

const fill = (d: MyData, values: Record<string, Value>) => Object.entries(values).reduce((acc, [id, v]) => setField(acc, id, v, NOW), d);
const owner = (more: Record<string, Value> = {}) =>
  fill(emptyMyData(), {
    A04: 'Almere',
    'woning.relatie': 'EIGENAAR',
    'energie.rekeningOpEigenNaam': true,
    'persoon.failliet': false,
    'thuisbatterij.kosten': 6000,
    ...more,
  });
const test = (d: MyData) => model().test(myDataContext(d, NOW));

describe('home-battery binding', () => {
  it('is a valid binding', () => {
    expect(checkBinding(BATTERY)).toEqual([]);
  });

  it('converts the place of residence to the province, without regard to case', () => {
    const province = (place: string) => mapInputs(BATTERY, myDataContext(fill(emptyMyData(), { A04: place }), NOW)).inputs.provincieWoning;
    expect(province('Almere')).toBe('Flevoland');
    expect(province(' lelystad ')).toBe('Flevoland');
    expect(province('Utrecht')).toBe('buiten Flevoland');
    expect(mapInputs(BATTERY, myDataContext(emptyMyData(), NOW)).inputs.provincieWoning).toBeNull();
  });

  it('feeds one answer to two inputs, today as the application date, and fixed counts', () => {
    const { inputs, missing } = mapInputs(BATTERY, myDataContext(owner(), NOW));
    expect(missing).toEqual([]);
    expect(inputs).toMatchObject({
      relatieTotWoning: 'eigenaar',
      aanvragerType: 'eigenaar',
      aanvraagDatum: '2026-12-13',
      reedsGesubsidieerdEigenaren: 0,
      reedsGesubsidieerdHuurders: 0,
      gemaakteKosten: 6000,
    });
  });
});

describe('home-battery check on the DMN', () => {
  it('an owner in Almere with a €6,000 battery gets the maximum, €1,250', async () => {
    const r = await test(owner());
    expect(r.status).toBe('computed');
    expect(r.outcome).toMatchObject({ rechtOpSubsidie: true, hoogteSubsidie: 1250 });
    expect(r.scopeReason).toBe('Aanvrager heeft recht op subsidie');
  });

  it('25% of €3,500 is €875', async () => {
    expect((await test(owner({ 'thuisbatterij.kosten': 3500 }))).outcome).toMatchObject({ hoogteSubsidie: 875 });
  });

  it('a tenant needs the landlord’s permission', async () => {
    const without = await test(owner({ 'woning.relatie': 'HUURDER', 'woning.toestemmingVerhuurder': false }));
    expect(without.status).toBe('notApplicable');
    expect(without.scopeReason).toBe('Huurder heeft geen toestemming van eigenaar');
    const withPermission = await test(owner({ 'woning.relatie': 'HUURDER', 'woning.toestemmingVerhuurder': true }));
    expect(withPermission.status).toBe('computed');
  });

  it('outside Flevoland it does not apply, before anything else is asked', async () => {
    const r = await test(fill(emptyMyData(), { A04: 'Utrecht' }));
    expect(r.status).toBe('notApplicable');
    expect(r.scopeReason).toBe('Woning ligt niet in Flevoland');
    expect(r.missing).toEqual([]);
  });

  it('asks for the answers it needs', async () => {
    const r = await test(fill(emptyMyData(), { A04: 'Almere' }));
    expect(r.status).toBe('missingData');
    expect(r.missing.map((m) => m.code)).toEqual(['woning.relatie', 'energie.rekeningOpEigenNaam', 'persoon.failliet', 'thuisbatterij.kosten']);
  });

  it('Bram (Almere, owner) is asked only for the battery’s cost', async () => {
    const r = await test(demoProfile('bram', NOW));
    expect(r.status).toBe('missingData');
    expect(r.missing).toEqual([{ code: 'thuisbatterij.kosten' }]);
  });
});

describe('fields services declare', () => {
  const decl = (identifier: string, type: 'boolean' | 'euro') => ({
    service: { identifier, title: identifier },
    fields: [{ id: 'woning.relatie', type: 'code' as const, options: ['EIGENAAR', 'HUURDER'] }, { id: 'x', type }],
    labels: { 'woning.relatie': { label: `${identifier} label` } },
  });

  it('one field per id, used by every service that declares it; a clashing type is left out', () => {
    const fields = collectServiceFields([decl('a', 'boolean'), decl('b', 'euro')]);
    expect(fields.map((f) => f.id)).toEqual(['woning.relatie', 'x']);
    expect(fields[0].usedBy.map((s) => s.identifier)).toEqual(['a', 'b']);
    expect(fields[0].labels).toEqual({ label: 'a label' });
    expect(fields[1].type).toBe('boolean');
    expect(fields[1].usedBy.map((s) => s.identifier)).toEqual(['a']);
  });

  it('validates a declared field by its definition', () => {
    const [relatie] = collectServiceFields([decl('a', 'boolean')]);
    expect(validateField(relatie, 'EIGENAAR')).toBeNull();
    expect(validateField(relatie, 'KRAAKPAND')).toBe('option');
  });
});

describe('My Data per service', () => {
  const PA = paBinding as DecisionBinding;
  const services = serviceData([
    { service: { identifier: 'pa', title: 'Belastingprognose' }, binding: PA },
    { service: { identifier: 'accu', title: 'Thuisbatterij' }, binding: BATTERY },
  ]);
  const [pa, accu] = services;

  it('reads the fields a binding uses, and whether it reads the income list', () => {
    expect(fieldsOfBinding(BATTERY)).toEqual({
      fields: ['A04', 'woning.relatie', 'woning.toestemmingVerhuurder', 'energie.rekeningOpEigenNaam', 'persoon.failliet', 'thuisbatterij.kosten'],
      usesIncome: false,
    });
    expect(fieldsOfBinding(PA).usesIncome).toBe(true);
  });

  it('the tax assessment belongs to the tax service, the battery’s questions to the battery', () => {
    expect(ownFields(pa).map((f) => f.def.group)).toEqual(expect.arrayContaining(['assessment']));
    expect(ownFields(pa).some((f) => f.def.group === 'service')).toBe(false);
    expect(ownFields(accu).map((f) => f.def.id)).toEqual(['woning.relatie', 'woning.toestemmingVerhuurder', 'energie.rekeningOpEigenNaam', 'persoon.failliet', 'thuisbatterij.kosten']);
    expect(pa.fields.some((f) => f.def.group === 'income')).toBe(false);
  });

  it('knows which services share a field', () => {
    const shared = (s: typeof pa, id: string) => s.fields.find((f) => f.def.id === id)?.usedBy.map((x) => x.identifier);
    expect(shared(accu, 'thuisbatterij.kosten')).toEqual(['accu']);
    // The battery reads the place of residence; the tax service does not.
    expect(shared(accu, 'A04')).toEqual(['accu']);
  });

  it('lists the services looked at first, then those with data, then the rest', () => {
    const none = () => false;
    expect(orderServices(services, [], none).map((s) => s.service.identifier)).toEqual(['pa', 'accu']);
    expect(orderServices(services, ['accu'], none).map((s) => s.service.identifier)).toEqual(['accu', 'pa']);
    expect(orderServices(services, [], (id) => id === 'thuisbatterij.kosten').map((s) => s.service.identifier)).toEqual(['accu', 'pa']);
  });

  it('remembers the services looked at, most recent first', () => {
    const d = focusService(focusService(focusService(emptyMyData(), 'pa'), 'accu'), 'pa');
    expect(d.focus).toEqual(['pa', 'accu']);
    expect(focusService(d, 'pa')).toBe(d);
  });
});
