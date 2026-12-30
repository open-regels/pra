import { describe, expect, it, vi } from 'vitest';

import binding from '../content/services/pa-prognose-inkomstenbelasting-2026/binding.json';
import { Model, ModelSearchEngine, myDataContext, withOptions } from '../src/domain/model';
import { DEMO_PROFILES, demoProfile } from '../src/domain/mydata/demo-profiles';
import { confirmIncomeList, emptyMyData, saveIncomeSource, setField } from '../src/domain/mydata/mydata';
import type { DecisionBinding } from '../src/domain/rules/binding';
import { mapInputs, payerAliases } from '../src/domain/rules/mapper';
import { RulesUnavailableError, type LoadedRules, type RuleSource } from '../src/domain/rules/ports';
import { HostNotAllowedError, safeFetch } from '../src/infra/http';
import { CHECK_INTERVAL_MS, CprmvRuleSource, MemoryRuleCache } from '../src/infra/rules/cprmv-rule-source';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import { diff } from '../src/spikes/golden';
import { dmnXml, expectedOf, inputFromTrace, traceOf } from './helpers/trace';

const PA = binding as DecisionBinding;
const NOW = new Date('2026-12-12T10:00:00Z');

const bundled: LoadedRules = {
  decisionKey: 'pa_prognose_2026',
  version: 2,
  xml: dmnXml(),
  publicationId: 'test',
  origin: 'cache',
  fetchedAt: NOW.toISOString(),
  checkedAt: NOW.toISOString(),
};
const fixedRules: RuleSource = { load: async () => bundled };
const model = (rules: RuleSource = fixedRules) =>
  new Model({ id: 'pa', title: 'pa', organisation: 'BD', validFrom: '2026-01-01', validUntil: '2028-01-01' }, PA, rules, new EdgeRuleEngine());

describe('DecisionBinding: My Data to DMN inputs', () => {
  it.each(DEMO_PROFILES)('%s: the demo profile maps to exactly pa’s input', (id) => {
    const { inputs, missing } = mapInputs(PA, myDataContext(demoProfile(id), NOW));
    expect(missing).toEqual([]);
    expect(inputs).toEqual(inputFromTrace(traceOf(id)));
  });

  it('uses today as the reference date for the user’s own data', () => {
    const { inputs } = mapInputs(PA, myDataContext(emptyMyData(), NOW));
    expect(inputs.context).toEqual({ belastingjaar: 2026, peildatum: '2026-12-12', compleetBevestigd: false, scenarioBInstantie: null });
    expect(inputs.persoon).toEqual({ geboortedatum: null, aowIngangsdatum: null, fiscaleWoonplaats: null, fiscalePartner: null, aowNormAlleenstaande: null });
    expect(inputs.bronnen).toEqual([]);
  });

  it('passes what-if choices through the context', () => {
    const ctx = withOptions(myDataContext(demoProfile('bram'), NOW), { scenarioBInstantie: 'b-7m2x' });
    expect((mapInputs(PA, ctx).inputs.context as Record<string, unknown>).scenarioBInstantie).toBe('b-7m2x');
  });

  it('lists empty required fields, per source where it applies', () => {
    const b: DecisionBinding = {
      decisionKey: 'x',
      inputs: {
        persoon: { geboortedatum: { field: 'D02', required: true } },
        bronnen: { collection: 'incomeSources', required: true, item: { bruto: { field: 'D11', required: true } } },
      },
      outputs: { status: 's', statusMap: {} },
    };
    expect(mapInputs(b, myDataContext(emptyMyData(), NOW)).missing).toEqual([{ code: 'D02' }, { code: 'incomeSources' }]);
    const { data, id } = saveIncomeSource(emptyMyData(), null, { D06: 'LOON', D09: 'X' }, NOW);
    expect(mapInputs(b, myDataContext(data, NOW)).missing).toEqual([{ code: 'D02' }, { code: 'D11', sourceId: id }]);
  });

  it('gives sources of one payer one alias, and a citizen’s own source its own', () => {
    let d = emptyMyData();
    for (const [name, type] of [['Metabo BV', 'PENSIOEN'], ['metabo bv ', 'LOON'], ['Metabo BV', 'LIJFRENTE'], ['', 'LOON']] as const) {
      d = saveIncomeSource(d, null, { D06: type, D09: name || null }, NOW).data;
    }
    // Two registry sources of the same payer; the third is the citizen's own.
    d = { ...d, incomeSources: d.incomeSources.map((s, i) => (i < 2 ? { ...s, herkomst: 'BRON' as const } : s)) };
    const aliases = payerAliases(d.incomeSources);
    const [a, b, c, e] = d.incomeSources.map((s) => aliases.get(s.id));
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(e).toBeNull();
  });
});

describe('the pa binding against the DMN', () => {
  // Until DMNs declare typed inputs (docs/rules.md, "Open point"), check at least that every
  // input the binding fills is one the DMN's FEEL actually reads.
  it('every input path in the binding is used by the DMN', () => {
    const xml = dmnXml();
    const unused: string[] = [];
    for (const [top, spec] of Object.entries(PA.inputs)) {
      const item = (spec as { item?: Record<string, unknown> }).item;
      for (const key of Object.keys(item ?? (spec as Record<string, unknown>))) {
        const used = item ? new RegExp(`\\.${key}\\b`).test(xml) : xml.includes(`${top}.${key}`);
        if (!used) unused.push(`${top}.${key}`);
      }
    }
    // Passed like pa's API does, but not read by pa_prognose_2026 (docs/rules.md, "Open
    // point"): no rule uses the fiscal partner (D20), and special payments (D13) only count
    // as part of D11. A change here means the DMN changed: review the binding and My Data.
    expect(unused).toEqual(['persoon.fiscalePartner', 'bronnen.bijzondereUitkeringen']);
  });
});

describe('Model.test on the pa personas', () => {
  it.each(DEMO_PROFILES)('%s: reproduces pa’s outcome from My Data', async (id) => {
    const r = await model().test(myDataContext(demoProfile(id), NOW));
    expect(diff(r.outcome, expectedOf(id))).toEqual([]);
    expect(r.rules?.version).toBe(2);
    expect(r.peildatum).toBe('2026-08-31');
  });

  it('Bram: computed, indicative, with reasons, actions and a trace', async () => {
    const r = await model().test(myDataContext(demoProfile('bram'), NOW));
    expect(r.status).toBe('computed');
    expect(r.indicative).toBe(true);
    expect(r.dmnStatus).toBe('INDICATIEF');
    expect(r.reasons.map((x) => x.code)).toEqual(['PARAMETERS_TE_BEVESTIGEN', 'BURGEROPGAVE']);
    expect(r.actions).toContain('controleer-loonheffingskorting');
    expect(r.trace.map((s) => s.decision)).toContain('F09');
    expect((r.outcome as any).scenarios.A.saldo).toBe(10635.49);
  });

  it('lh-ontbreekt: missing data, with the source it is missing for', async () => {
    const r = await model().test(myDataContext(demoProfile('lh-ontbreekt'), NOW));
    expect(r.status).toBe('missingData');
    expect(r.missing).toEqual([{ code: 'D14', sourceId: 'b-7m2x' }]);
  });

  it('lhk-onbekend: computed, with the unknown credit as a reason', async () => {
    const r = await model().test(myDataContext(demoProfile('lhk-onbekend'), NOW));
    expect(r.status).toBe('computed');
    expect(r.reasons).toContainEqual({ code: 'LHK_ONBEKEND', sourceId: 'b-p4tz' });
  });

  it('empty My Data: the DMN lists what is missing', async () => {
    const r = await model().test(myDataContext(emptyMyData(), NOW));
    expect(r.status).toBe('missingData');
    expect(r.missing.map((m) => m.code)).toEqual(expect.arrayContaining(['D02', 'D03', 'D04', 'D05']));
  });

  it('changing Bram’s lijfrente changes the outcome', async () => {
    let d = demoProfile('bram');
    d = saveIncomeSource(d, 'b-9fwd', { D11: 6700, D14: 1196 }, NOW).data;
    d = confirmIncomeList(d, true, NOW);
    const r = await model().test(myDataContext(d, NOW));
    expect(r.status).toBe('computed');
    expect((r.outcome as any).scenarios.A.saldo).not.toBe(10635.49);
  });

  it('out of scope: living abroad', async () => {
    const d = setField(demoProfile('bram'), 'D03', 'BUITENLAND', NOW);
    const r = await model().test(myDataContext(d, NOW));
    expect(r.status).toBe('notApplicable');
    expect(r.scopeReason).toBe('NIET_IN_NEDERLAND');
  });

  it('no rules and no network: an error result, not an exception', async () => {
    const offline: RuleSource = {
      load: async () => {
        throw new RulesUnavailableError('pa_prognose_2026', new Error('offline'));
      },
    };
    const r = await model(offline).test(myDataContext(demoProfile('bram'), NOW));
    expect(r.status).toBe('error');
    expect(r.error).toBe('rulesUnavailable');
  });

  it('ModelSearchEngine tests the models valid on the reference date', async () => {
    const engine = new ModelSearchEngine([model()], fixedRules);
    expect((await engine.search(myDataContext(demoProfile('bram'), NOW))).map((r) => r.status)).toEqual(['computed']);
    const later = { ...demoProfile('bram'), asOf: '2028-03-01' };
    expect(await engine.search(myDataContext(later, NOW))).toEqual([]);
  });
});

describe('CprmvRuleSource: fetch when needed, cache, update check', () => {
  const setup = (version = 2) => {
    let now = new Date('2026-12-12T10:00:00Z');
    let v = version;
    let online = true;
    const resolver = {
      resolve: vi.fn(async (key: string) => {
        if (!online) throw new Error('offline');
        return { key, version: v, deploymentId: 'd', resourceId: 'r', resourceName: 'x.dmn', cprmvId: `DMN1.3_dR${v}` };
      }),
    };
    const client = {
      getRawDmn: vi.fn(async (id: string) => {
        if (!online) throw new Error('offline');
        return `<definitions id="${id}"/>`;
      }),
    };
    const src = new CprmvRuleSource(resolver, client, new MemoryRuleCache(), () => now);
    return {
      src,
      resolver,
      client,
      advance: (ms: number) => (now = new Date(now.getTime() + ms)),
      setVersion: (x: number) => (v = x),
      setOnline: (x: boolean) => (online = x),
    };
  };
  const req = { decisionKey: 'pa_prognose_2026' };

  it('fetches on first use, then serves the cache without network', async () => {
    const t = setup();
    expect((await t.src.load(req)).origin).toBe('network');
    const second = await t.src.load(req);
    expect(second.origin).toBe('cache');
    expect(t.resolver.resolve).toHaveBeenCalledTimes(1);
    expect(t.client.getRawDmn).toHaveBeenCalledTimes(1);
  });

  it('after a day, checks the version and downloads only a new one', async () => {
    const t = setup();
    await t.src.load(req);
    t.advance(CHECK_INTERVAL_MS + 1);
    expect((await t.src.load(req)).origin).toBe('cache');
    expect(t.resolver.resolve).toHaveBeenCalledTimes(2);
    expect(t.client.getRawDmn).toHaveBeenCalledTimes(1);
    t.setVersion(3);
    const updated = await t.src.load(req, { forceCheck: true });
    expect(updated.origin).toBe('network');
    expect(updated.version).toBe(3);
  });

  it('offline: the cache, however old; without one, RulesUnavailableError', async () => {
    const t = setup();
    t.setOnline(false);
    await expect(t.src.load(req)).rejects.toBeInstanceOf(RulesUnavailableError);
    t.setOnline(true);
    await t.src.load(req);
    t.setOnline(false);
    t.advance(30 * CHECK_INTERVAL_MS);
    const r = await t.src.load(req);
    expect(r.origin).toBe('cache');
    expect(r.version).toBe(2);
  });
});

describe('network allowlist', () => {
  it('refuses hosts the app does not know', async () => {
    await expect(safeFetch('https://example.org/x')).rejects.toBeInstanceOf(HostNotAllowedError);
  });
});
