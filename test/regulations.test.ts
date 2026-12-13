import { describe, expect, it } from 'vitest';

import { CONTENT_LANGUAGES } from '../src/domain/content/register';
import { render, type RenderEnv } from '../src/domain/content/render';
import type { ExplanationDocument } from '../src/domain/content/types';
import { DEMO_PROFILES, demoProfile } from '../src/domain/mydata/demo-profiles';
import { emptyMyData, sourceValue, type MyData } from '../src/domain/mydata/mydata';
import { ModelSearchEngine, myDataContext } from '../src/domain/model';
import type { LoadedRules, RuleSource } from '../src/domain/rules/ports';
import { at, type TestResult } from '../src/domain/rules/test-result';
import { missingTarget } from '../src/features/regulations/missing';
import { cardStatus, statusKey } from '../src/features/regulations/status';
import { MemoryContentCache } from '../src/infra/content/document-register';
import { PublishedContentServiceRegister } from '../src/infra/content/registers';
import { SEED } from '../src/infra/content/seed.generated';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import { dmnXml } from './helpers/trace';

const SERVICE = 'pa-prognose-inkomstenbelasting-2026';
const NOW = new Date('2026-12-12T10:00:00Z');
const bundled: LoadedRules = { decisionKey: 'pa_prognose_2026', version: 2, xml: dmnXml(), publicationId: 't', origin: 'cache', fetchedAt: '', checkedAt: '' };
const rules: RuleSource = { load: async () => bundled };
const offline = async () => {
  throw new TypeError('offline');
};
const register = new PublishedContentServiceRegister('https://open-regels.github.io/pra/content', new MemoryContentCache(), SEED, offline);

async function check(data: MyData): Promise<TestResult> {
  const engine = await ModelSearchEngine.fromRegister(register, 'nl', rules, new EdgeRuleEngine());
  return engine.getById(SERVICE)!.test(myDataContext(data, NOW));
}

const envFor = (doc: ExplanationDocument, language: string, result: TestResult, data: MyData): RenderEnv => ({
  doc,
  language,
  output: result.outcome,
  payerName: (id) => {
    const s = data.incomeSources.find((x) => x.id === id);
    return s ? (sourceValue(s, 'D09') as string) : null;
  },
  missing: result.missing,
  peildatum: result.peildatum,
});

describe('regulation card status', () => {
  it('Bram: pays extra, so the card is red', async () => {
    const r = await check(demoProfile('bram'));
    expect(r).toMatchObject({ status: 'computed', indicative: true, attention: true });
    expect(cardStatus(r)).toMatchObject({ tone: 'red', key: 'regulations.statusAttention' });
    expect(statusKey(r)).toBe('indicative');
  });

  it.each(DEMO_PROFILES)('%s: a card status and an explanation status exist', async (id) => {
    const r = await check(demoProfile(id));
    expect(['green', 'orange', 'red', 'grey']).toContain(cardStatus(r).tone);
    const nl = SEED[`services/${SERVICE}/explanation.nl.json`] as ExplanationDocument;
    expect(nl.status[statusKey(r)]).toBeDefined();
  });

  it('no data: missing items, an orange card', async () => {
    const r = await check(emptyMyData());
    expect(r.status).toBe('missingData');
    expect(cardStatus(r)).toMatchObject({ tone: 'orange', count: r.missing.length });
    expect(cardStatus(null).key).toBe('regulations.checking');
  });
});

describe('missing data leads to the right My Data screen', () => {
  const page = { pathname: '/mydata/regeling/[id]', params: { id: 'pa', from: 'service' } };
  it.each([
    [{ code: 'D02' }, page],
    [{ code: 'D22' }, page],
    [{ code: 'D14', sourceId: 'b-7m2x' }, { pathname: '/mydata/income/[id]', params: { id: 'b-7m2x' } }],
    [{ code: 'D05' }, { pathname: '/mydata/income/[id]', params: { id: 'new' } }],
    [{ code: 'PEILDATUM' }, null],
  ])('%j', (item, target) => expect(missingTarget(item, 'pa')).toEqual(target));

  it('a field a service declares is on that service’s page too', () => {
    expect(missingTarget({ code: 'thuisbatterij.kosten' }, 'accu', ['thuisbatterij.kosten'])).toEqual({ pathname: '/mydata/regeling/[id]', params: { id: 'accu', from: 'service' } });
    expect(missingTarget({ code: 'thuisbatterij.kosten' }, 'accu')).toBeNull();
  });
});

describe('result texts', () => {
  it.each(CONTENT_LANGUAGES)('%s: every persona’s headline, reasons and missing items have a text', async (lang) => {
    const doc = SEED[`services/${SERVICE}/explanation.${lang}.json`] as ExplanationDocument;
    for (const id of DEMO_PROFILES) {
      const data = demoProfile(id);
      const r = await check(data);
      const env = envFor(doc, lang, r, data);
      if (r.status === 'computed') expect(render(doc.summary.texts[String(at(r.outcome, doc.summary.output))], env), `${id} headline`).toBeTruthy();
      for (const item of [...r.reasons, ...r.missing]) {
        const table = r.reasons.includes(item) ? doc.reasons : doc.missing;
        expect(render(table[item.code], { ...env, item }), `${id} ${item.code}`).toBeTruthy();
      }
      for (const a of r.actions) expect(doc.actions[a], `${id} ${a}`).toBeDefined();
    }
  });

  it('Bram’s headline in Dutch', async () => {
    const data = demoProfile('bram');
    const r = await check(data);
    const doc = SEED[`services/${SERVICE}/explanation.nl.json`] as ExplanationDocument;
    expect(render(doc.summary.texts[String(at(r.outcome, doc.summary.output))], envFor(doc, 'nl', r, data))).toBe('U moet over 2026 waarschijnlijk € 10.635,49 bijbetalen.');
  });
});
