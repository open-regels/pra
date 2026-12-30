// The service register of the service model repository (plan phase 8 of the CPSV editor, 7b),
// on the CPRMV answers recorded by `npm run content:record` (test/fixtures/repository).
import { describe, expect, it, vi } from 'vitest';

import { CONTENT_LANGUAGES, ContentUnavailableError } from '../src/domain/content/register';
import type { ServiceDocument } from '../src/domain/content/types';
import { cacheKeyOf, MemoryContentCache, type Fetcher } from '../src/infra/content/document-register';
import { CPRMV_BASE } from '../src/infra/content/registers';
import { explanationLanguage, readService, recordedFetcher, RepositoryServiceRegister, topThemes, type Recording } from '../src/infra/content/repository-register';
import REPOSITORY_SEED from '../src/infra/content/repository.seed.json';
import { ModelSearchEngine, myDataContext } from '../src/domain/model';
import { DEMO_AS_OF, demoProfile } from '../src/domain/mydata/demo-profiles';
import type { RuleSource } from '../src/domain/rules/ports';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import ANSWERS from './fixtures/repository/answers.json';
import { dmnXml } from './helpers/trace';

const answers = ANSWERS as Recording;
const PAGES = 'https://open-regels.github.io/pra/content';
const TOP = 'https://identifier.overheid.nl/tooi/def/thes/top/';
const LIST = `${CPRMV_BASE}/services?register=git-service-repository&page_size=100`;

const counting = (fetcher: Fetcher) => {
  const asked: string[] = [];
  const f: Fetcher = (url, init) => (asked.push(url), fetcher(url, init));
  return { f, asked };
};
const registerOn = (fetcher: Fetcher, seed: Record<string, unknown> = {}) => new RepositoryServiceRegister(CPRMV_BASE, PAGES, new MemoryContentCache(), seed, fetcher);
const without = (urls: (url: string) => boolean): Recording => Object.fromEntries(Object.entries(answers).filter(([u]) => !urls(u)));

describe('the repository register', () => {
  it('makes from the answers exactly the build’s copy (run `npm run content:record` after a change)', async () => {
    const register = registerOn(recordedFetcher(answers));
    for (const [key, doc] of Object.entries(REPOSITORY_SEED)) {
      const [, identifier, file] = /^services\/(?:([^/]+)\/)?(.+)$/.exec(key)!;
      const [kind, language] = file === 'binding.json' ? ['binding'] : file.split('.');
      const loaded =
        kind === 'index'
          ? await register.catalog(language)
          : kind === 'binding'
            ? await register.binding(identifier)
            : kind === 'service'
              ? await register.service(identifier, language)
              : await register.explanation(identifier, language);
      expect(loaded.origin, key).toBe('network');
      expect(loaded.doc, key).toEqual(doc);
    }
  });

  it('lists only what the PRA can show: a PRA channel, a binding and an explanation', async () => {
    const { doc } = await registerOn(recordedFetcher(answers)).catalog('nl');
    expect(doc.services.map((s) => s.identifier).sort()).toEqual(['isde-isolatie', 'loonheffingen-pa', 'thuisbatterij', 'zorgtoeslag']);
    // dakisolatie has no PRA channel any more; thuisbatterij2test follows no binding
    expect(Object.keys(answers).some((u) => u.includes(',dakisolatie?'))).toBe(true);
    expect(Object.keys(answers).some((u) => u.includes(',thuisbatterij2test?'))).toBe(true);
  });

  it('describes a service as the repository does, with its authority from ROO', async () => {
    const { doc } = await registerOn(recordedFetcher(answers)).service('loonheffingen-pa', 'nl');
    expect(doc).toMatchObject({
      id: 'https://identifier.overheid.nl/tooi/id/upl/oorg/directoraat-generaal-belastingdienst/loonheffingen-pa/',
      competentAuthority: { id: 'https://identifier.overheid.nl/tooi/id/oorg/oorg12368', name: 'Directoraat-generaal Belastingdienst' },
      publisher: { name: 'Directoraat-generaal Belastingdienst' },
      output: { type: 'cprmv:DecisionModel', decisionKey: 'pa_prognose_2026' },
      contactPoints: [{ name: 'BelastingTelefoon. Gratis.', telephone: '0800-0543' }],
    } satisfies Partial<ServiceDocument>);
    expect(doc.legalResources.map((l) => l.uri)).toContain('https://wetten.overheid.nl/BWBR0011353/');
    // the law's title is its identifier until CPRMV gives one
    expect(doc.legalResources.every((l) => l.title === l.identifier)).toBe(true);
  });

  it('gives the field labels of the explanation in the asked language', async () => {
    // No explanation in the repository labels its fields yet: one is given labels here.
    const url = Object.keys(answers).find((u) => u.includes(',EXPL_isde-isolatie-en_'))!;
    const fields = { 'dak.oppervlakte': { label: 'Roof area', hint: 'In square metres.' } };
    const recording: Recording = { ...answers, [url]: { status: 200, body: { ...(answers[url].body as object), fields } } };
    expect((await registerOn(recordedFetcher(recording)).service('isde-isolatie', 'en')).doc.fields).toEqual(fields);
    expect((await registerOn(recordedFetcher(answers)).service('isde-isolatie', 'en')).doc.fields).toBeUndefined();
  });

  it('asks each answer once while composing the catalogue', async () => {
    const { f, asked } = counting(recordedFetcher(answers));
    await registerOn(f).catalog('nl');
    expect(asked.length).toBe(new Set(asked).size);
    expect(asked.filter((u) => u === LIST)).toHaveLength(1);
  });

  it('falls back to Dutch for an explanation it does not have in the language', async () => {
    const loaded = await registerOn(recordedFetcher(answers)).explanation('zorgtoeslag', 'fr');
    expect(loaded.language).toBe('nl');
  });

  it('offline: the build’s copy', async () => {
    const offline: Fetcher = async () => {
      throw new TypeError('offline');
    };
    const loaded = await registerOn(offline, REPOSITORY_SEED).binding('thuisbatterij');
    expect(loaded.origin).toBe('seed');
    await expect(registerOn(offline).binding('thuisbatterij')).rejects.toBeInstanceOf(ContentUnavailableError);
  });

  it('answers from its copy at once, and has the repository’s answer the next time', async () => {
    let release!: () => void;
    const held = new Promise<void>((ok) => (release = ok));
    const { f, asked } = counting(async (url, init) => (await held, recordedFetcher(answers)(url, init)));
    const stale = structuredClone(REPOSITORY_SEED) as unknown as Record<string, { services: { title: string }[] }>;
    stale['services/index.nl.json'].services[0].title = 'Old title';
    const register = registerOn(f, stale);
    const first = await register.catalog('nl');
    expect(first).toMatchObject({ origin: 'seed' });
    expect(first.doc.services[0].title).toBe('Old title');
    release();
    await vi.waitFor(() => expect(asked.length).toBeGreaterThan(0));
    await vi.waitFor(async () => expect((await register.catalog('nl')).origin).toBe('cache'));
    expect((await register.catalog('nl')).doc).toEqual(REPOSITORY_SEED['services/index.nl.json']);
  });

  it('waits for the repository when asked to refresh, and keeps its copy when the repository fails', async () => {
    expect((await registerOn(recordedFetcher(answers), REPOSITORY_SEED).catalog('nl', { refresh: true })).origin).toBe('network');
    const failing: Fetcher = async () => {
      throw new TypeError('offline');
    };
    const register = registerOn(failing, REPOSITORY_SEED);
    expect((await register.catalog('nl')).origin).toBe('seed');
    expect((await register.catalog('nl')).origin).toBe('seed');
  });

  it('a service the repository does not have is not published', async () => {
    await expect(registerOn(recordedFetcher(answers)).binding('geen-dienst')).rejects.toThrow(/^Not published: services\/geen-dienst\/binding.json/);
  });

  it('leaves out a service CPRMV cannot describe, and names an authority ROO does not know by its code', async () => {
    const recording = without((u) => u.includes(',isde-isolatie?') || u.includes('/organisations?'));
    const { doc } = await registerOn(recordedFetcher(recording)).catalog('nl');
    expect(doc.services.map((s) => s.identifier)).not.toContain('isde-isolatie');
    expect(doc.services.find((s) => s.identifier === 'loonheffingen-pa')!.competentAuthority.name).toBe('oorg12368');
  });

  it('pages through the services list', async () => {
    const first = answers[LIST].body as { items: unknown[] };
    const second = `/services?register=git-service-repository&page=2`;
    const recording: Recording = {
      ...answers,
      [LIST]: { status: 200, body: { ...first, items: first.items.slice(0, 2), next: second } },
      [`${CPRMV_BASE}${second}`]: { status: 200, body: { items: first.items.slice(2), next: null } },
    };
    const { doc } = await registerOn(recordedFetcher(recording)).catalog('nl');
    expect(doc.services).toHaveLength(4);
  });

  it('reads an error answer as unavailable, not as no such document', async () => {
    const recording: Recording = { ...answers, [LIST]: { status: 500, body: null } };
    await expect(registerOn(recordedFetcher(recording)).catalog('nl')).rejects.toThrow(/Content unavailable: .*HTTP 500/);
  });

  it('asks Pages for themes and life events', async () => {
    const { f, asked } = counting(async () => new Response('{}', { status: 404 }));
    await registerOn(f).themes('nl').catch(() => null);
    await registerOn(f).lifeEvents('en').catch(() => null);
    expect(asked).toEqual([`${PAGES}/themes/index.nl.json`, `${PAGES}/life-events/index.en.json`, `${PAGES}/themes/index.nl.json`, `${PAGES}/life-events/index.nl.json`].filter((u, i, a) => a.indexOf(u) === i));
  });

  it('keys its documents as the seed does', () => {
    for (const language of CONTENT_LANGUAGES) expect(REPOSITORY_SEED).toHaveProperty([cacheKeyOf({ kind: 'catalog', language })]);
  });
});

describe('the example profiles with the repository’s services', () => {
  it('Bram, on his data’s own day, gets a result from every service', async () => {
    const register = registerOn(recordedFetcher(answers));
    const pa = (await register.binding('loonheffingen-pa')).doc.decisionKey;
    const rules: RuleSource = { load: async (req) => ({ decisionKey: req.decisionKey, version: 1, xml: req.decisionKey === pa ? dmnXml() : '<definitions/>', publicationId: 't', origin: 'cache', fetchedAt: '', checkedAt: '' }) };
    const engine = await ModelSearchEngine.fromRegister(register, 'nl', rules, new EdgeRuleEngine());
    const bram = demoProfile('bram');
    expect(bram.asOf).toBe(DEMO_AS_OF);
    const results = await engine.search(myDataContext(bram, new Date('2026-12-30T10:00:00Z')));
    expect(results.map((r) => r.serviceId).sort()).toEqual(['isde-isolatie', 'loonheffingen-pa', 'thuisbatterij', 'zorgtoeslag']);
    expect(results.find((r) => r.serviceId === 'loonheffingen-pa')).toMatchObject({ status: 'computed' });
    // His data answers every service but one: the home battery asks what it costs.
    expect(Object.fromEntries(results.map((r) => [r.serviceId, r.missing.map((m) => m.code)]))).toEqual({
      'isde-isolatie': [],
      'loonheffingen-pa': [],
      thuisbatterij: ['thuisbatterij.kosten'],
      zorgtoeslag: [],
    });
  });
});

describe('reading the repository', () => {
  it('an explanation’s language from its id', () => {
    expect(explanationLanguage('EXPL_isde-isolatie-en_oorg10005_2026-12-29_1')).toBe('en');
    expect(explanationLanguage('EXPL_loonheffingen-pa-nl_oorg12368_2026-12-29_1')).toBe('nl');
    expect(explanationLanguage('BIND_isde-isolatie_oorg10005_2026-12-29_1')).toBeUndefined();
  });

  it('a narrower TOP theme as its top concept, once', () => {
    expect(topThemes([`${TOP}c_25e30d03`, `${TOP}c_4348dad1`, `${TOP}c_d4890526`, 'https://example.org/x'])).toEqual([`${TOP}c_391585db`, `${TOP}c_d4890526`, 'https://example.org/x']);
  });

  it('no service in a document without a catalog', () => {
    expect(readService([], 'SC_x,y')).toBeNull();
    expect(readService({ '@graph': [{ '@id': 'x' }] }, 'SC_x,y')).toBeNull();
  });
});
