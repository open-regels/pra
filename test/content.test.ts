import { describe, expect, it } from 'vitest';

import { CONTENT_LANGUAGES, ContentUnavailableError, contentLanguage } from '../src/domain/content/register';
import { fill, formatEuro, joinList, placeholders, render, type RenderEnv } from '../src/domain/content/render';
import type { ExplanationDocument, LifeEventScheme, ServiceCatalog, ServiceDocument, ThemeScheme } from '../src/domain/content/types';
import { checkBinding, checkCatalog, checkExplanation, checkLifeEvents, checkService, checkThemes } from '../src/domain/content/validate';
import { demoProfile } from '../src/domain/mydata/demo-profiles';
import { sourceValue } from '../src/domain/mydata/mydata';
import { ModelSearchEngine, myDataContext } from '../src/domain/model';
import type { LoadedRules, RuleSource } from '../src/domain/rules/ports';
import { ALLOWED_HOSTS } from '../src/infra/http';
import { CONTENT_CHECK_INTERVAL_MS, MemoryContentCache, type Fetcher, type Seed } from '../src/infra/content/document-register';
import { CprmvServiceRegister, PublishedContentServiceRegister, publishedContentBase } from '../src/infra/content/registers';
import { SEED } from '../src/infra/content/seed.generated';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import { CONTENT, PA } from './helpers/content';
import { dmnXml } from './helpers/trace';

// The themes and life events of content/, keyed as the seed keys them (path under content/).
const FILES = Object.fromEntries(
  Object.entries(import.meta.glob('../content/**/*.json', { eager: true, import: 'default' })).map(([p, d]) => [p.replace('../content/', ''), d]),
);
const SERVICE = PA;
// A document the app has offline: themes and life events from content/, services from the repository.
const doc = <T,>(path: string) => CONTENT[path] as T;
const NL = doc<ExplanationDocument>(`services/${SERVICE}/explanation.nl.json`);

describe('published content', () => {
  it('the bundled seed is exactly content/ (run `npm run content:seed` after editing)', () => {
    expect(Object.keys(SEED).sort()).toEqual(Object.keys(FILES).sort());
    for (const k of Object.keys(FILES)) expect(SEED[k]).toEqual(FILES[k]);
  });

  it.each(CONTENT_LANGUAGES)('%s: catalogue, service and explanation are published and pass their checks', (lang) => {
    const catalog = doc<ServiceCatalog>(`services/index.${lang}.json`);
    expect(checkCatalog(catalog, lang)).toEqual([]);
    for (const s of catalog.services) {
      expect(checkService(doc(`services/${s.identifier}/service.${lang}.json`), lang)).toEqual([]);
      // Dakisolatie and Zorgtoeslag explain themselves in Dutch and English only: the others read Dutch.
      const explanation = doc(`services/${s.identifier}/explanation.${lang}.json`);
      if (explanation) expect(checkExplanation(explanation, lang)).toEqual([]);
      else expect(checkExplanation(doc(`services/${s.identifier}/explanation.nl.json`), 'nl')).toEqual([]);
      expect(checkBinding(doc(`services/${s.identifier}/binding.json`))).toEqual([]);
    }
  });

  it.each(CONTENT_LANGUAGES)('%s: themes and life events are published and pass their checks', (lang) => {
    expect(checkThemes(doc(`themes/index.${lang}.json`), lang)).toEqual([]);
    expect(checkLifeEvents(doc(`life-events/index.${lang}.json`), lang)).toEqual([]);
  });

  it('themes and life events: the same concepts in every language, 16 TOP themes and 13 EU life events', () => {
    const ids = (d: { concepts: { id: string }[] }) => d.concepts.map((c) => c.id);
    const themes = doc<ThemeScheme>('themes/index.nl.json');
    const events = doc<LifeEventScheme>('life-events/index.nl.json');
    expect(themes.concepts).toHaveLength(16);
    expect(events.concepts.filter((e) => e.id.startsWith('http://data.europa.eu/ox8/life-event/'))).toHaveLength(13);
    for (const lang of CONTENT_LANGUAGES) {
      expect(ids(doc<ThemeScheme>(`themes/index.${lang}.json`))).toEqual(ids(themes));
      expect(ids(doc<LifeEventScheme>(`life-events/index.${lang}.json`))).toEqual(ids(events));
    }
  });

  it('a service links only to published themes and life events', () => {
    const themes = new Set(doc<ThemeScheme>('themes/index.nl.json').concepts.map((c) => c.id));
    const events = new Set(doc<LifeEventScheme>('life-events/index.nl.json').concepts.map((c) => c.id));
    for (const lang of CONTENT_LANGUAGES)
      for (const s of doc<ServiceCatalog>(`services/index.${lang}.json`).services) {
        for (const t of s.thematicAreas) expect(themes, `${s.identifier}: ${t}`).toContain(t);
        for (const e of s.lifeEvents) expect(events, `${s.identifier}: ${e}`).toContain(e);
      }
  });

  it('every rule’s law is one of its service’s laws, and its article links go to that law', () => {
    const explanations = Object.entries(CONTENT).filter(([p]) => /^services\/[^/]+\/explanation\.\w+\.json$/.test(p));
    expect(explanations.length).toBeGreaterThan(6);
    for (const [path, doc] of explanations) {
      const service = CONTENT[path.replace('explanation.', 'service.')] as ServiceDocument;
      const laws = new Map(service.legalResources.map((r) => [r.identifier, r]));
      for (const [code, rule] of Object.entries((doc as ExplanationDocument).rules)) {
        if (!rule.legalResource) continue;
        const law = laws.get(rule.legalResource);
        expect(law, `${path} ${code}`).toBeDefined();
        for (const a of rule.articles ?? []) {
          const otherLaw = [...laws.values()].find((l) => a.uri.startsWith(l.uri));
          expect(otherLaw, `${path} ${code}: ${a.uri}`).toBeDefined();
        }
      }
    }
  });

  it('a life event whose broader one is missing is refused', () => {
    const d = structuredClone(doc<LifeEventScheme>('life-events/index.nl.json'));
    d.concepts = d.concepts.filter((c) => c.identifier !== 'ret');
    expect(checkLifeEvents(d, 'nl')).toContain(`concepts[${d.concepts.findIndex((c) => c.identifier === 'met-pensioen')}].broader: not in this list`);
  });

  it('only Dutch is a source text; every translation says it is machine-translated', () => {
    for (const lang of CONTENT_LANGUAGES.filter((l) => l !== 'nl'))
      for (const kind of ['index', `${SERVICE}/service`, `${SERVICE}/explanation`])
        expect((doc<{ reviewStatus: string }>(`services/${kind}.${lang}.json`)).reviewStatus).toBe('machine-translated');
    expect(NL.reviewStatus).toBe('draft');
  });

  // The translation has the same shape: same keys, list lengths and placeholders, and the
  // same values wherever the text is not for reading (codes, links, telephone numbers).
  const VERBATIM = new Set(['@context', 'type', 'identifier', 'explains', 'href', 'uri', 'contactPage', 'legalResource', 'telephone', 'telephoneAbroad', 'opens', 'closes', 'validFrom', 'validUntil', 'decisionKey', 'values', 'thematicAreas', 'lifeEvents']);
  const compare = (nl: unknown, tr: unknown, path: string, out: string[]) => {
    if (Array.isArray(nl)) {
      if (!Array.isArray(tr) || tr.length !== nl.length) return void out.push(`${path}: list length`);
      nl.forEach((v, i) => compare(v, tr[i], `${path}[${i}]`, out));
    } else if (nl && typeof nl === 'object') {
      if (!tr || typeof tr !== 'object') return void out.push(`${path}: object expected`);
      const a = Object.keys(nl), b = Object.keys(tr);
      if (a.join() !== b.join()) out.push(`${path}: keys ${a.filter((k) => !b.includes(k))} / ${b.filter((k) => !a.includes(k))}`);
      for (const k of a) {
        const nv = (nl as Record<string, unknown>)[k], tv = (tr as Record<string, unknown>)[k];
        if (VERBATIM.has(k)) expect(tv, `${path}.${k}`).toEqual(nv);
        else compare(nv, tv, `${path}.${k}`, out);
      }
    } else if (typeof nl === 'string') {
      if (typeof tr !== 'string' || tr.length === 0) out.push(`${path}: text expected`);
      else if (placeholders(nl).sort().join() !== placeholders(tr).sort().join()) out.push(`${path}: placeholders`);
    }
  };
  it.each(CONTENT_LANGUAGES.filter((l) => l !== 'nl'))('%s: the translations have the Dutch shape', (lang) => {
    const problems: string[] = [];
    for (const kind of ['index', `${SERVICE}/service`, `${SERVICE}/explanation`]) {
      const nl = doc<Record<string, unknown>>(`services/${kind}.nl.json`);
      const tr = doc<Record<string, unknown>>(`services/${kind}.${lang}.json`);
      const strip = ({ id, language, reviewStatus, ...rest }: Record<string, unknown>) => rest;
      compare(strip(nl), strip(tr), kind, problems);
    }
    expect(problems).toEqual([]);
  });

  it('the explanation has a text for every code the DMN can report', () => {
    for (const c of ['PARAMETERS_TE_BEVESTIGEN', 'BURGEROPGAVE', 'LHK_ONBEKEND', 'COMPLEETHEID_NIET_BEVESTIGD', 'AOW_NIET_HEEL_JAAR', 'UITKOMST_ONVOLLEDIG'])
      expect(NL.reasons[c], c).toBeDefined();
    for (const c of ['D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D09', 'D10', 'D11', 'D12', 'D14', 'D15', 'D17', 'D18', 'D19', 'D21', 'D22'])
      expect(NL.missing[c], c).toBeDefined();
    for (const a of ['vraag-advies-belastingdienst', 'inkomsten-toevoegen', 'controleer-loonheffingskorting', 'overweeg-voorlopige-aanslag', 'vraag-ontbrekende-gegevens-op', 'bereken-later-opnieuw'])
      expect(NL.actions[a], a).toBeDefined();
  });

  it('a placeholder the document does not define is refused', () => {
    const broken = { ...NL, reasons: { ...NL.reasons, X: 'Bij {onbekend}.' } };
    expect(checkExplanation(broken, 'nl')).toEqual(['reasons.X: unknown value {onbekend}']);
    expect(checkExplanation(NL, 'en')[0]).toMatch(/^language/);
  });
});

// ---------------------------------------------------------------- rendering

const bundled: LoadedRules = { decisionKey: 'pa_prognose_2026', version: 2, xml: dmnXml(), publicationId: 't', origin: 'cache', fetchedAt: '', checkedAt: '' };
const rules: RuleSource = { load: async () => bundled };
const NOW = new Date('2026-12-12T10:00:00Z');

async function bramEnv(explanation = NL, language = 'nl'): Promise<RenderEnv> {
  const engine = await ModelSearchEngine.fromRegister(registerWith(fakeFetcher({})).register, 'nl', rules, new EdgeRuleEngine());
  const my = demoProfile('bram');
  const result = await engine.getById(SERVICE)!.test(myDataContext(my, NOW));
  return {
    doc: explanation,
    language,
    output: result.outcome as Record<string, unknown>,
    payerName: (id) => {
      const s = my.incomeSources.find((x) => x.id === id);
      return s ? (sourceValue(s, 'D09') as string) : null;
    },
    missing: result.missing,
    peildatum: result.peildatum,
  };
}

describe('rendering explanation texts', () => {
  it('Bram: the steps read as in pa, with his amounts', async () => {
    const env = await bramEnv();
    const step = (id: string) => render(NL.steps.find((s) => s.id === id)!.text, env);
    expect(step('SAMENVOEGEN')).toBe('De berekening kijkt naar al uw inkomsten samen: € 55.000 in 2026. Elke instantie ziet alleen haar eigen uitkering.');
    expect(step('TARIEVEN')).toBe('Over de eerste € 38.883 betaalt u 17,85%. Over wat u daarboven verdient betaalt u 37,56%. Elke instantie rekent alleen met het lage tarief, omdat zij uw andere inkomsten niet ziet.');
    expect(step('HEFFINGSKORTINGEN')).toBe('Hoe hoger uw inkomen, hoe minder korting u krijgt. Uw algemene heffingskorting is € 748,82 en uw ouderenkorting € 717,30. De instanties gaan uit van de volle korting.');
    expect(render(NL.actions['controleer-loonheffingskorting'].text, env)).toMatch(/^Uw loonheffingskorting staat bij SVB, Metabo BV en Recycle Steel BV aan\./);
    expect(render(NL.scenarios.B.text, env)).toBe('Laat de korting alleen bij SVB aanstaan. Vanaf september wordt er per maand ongeveer € 519,88 meer ingehouden. Bij de aanslag: Bijbetalen € 8.555,97.');
    expect(render(NL.rules.F10.outcome, env)).toBe('Bijbetalen € 10.635,49');
    expect(render(NL.reasons.BURGEROPGAVE, env)).toBe('U hebt de lijfrente zelf opgegeven. Die gegevens komen niet van de uitvoerder.');
  });

  it('a missing amount falls back to the general text, never € 0', async () => {
    const env = { ...(await bramEnv()), output: null };
    expect(render(NL.steps[0].text, env)).toBe('De berekening kijkt naar al uw inkomsten samen. Elke instantie ziet alleen haar eigen uitkering.');
    expect(fill('Saldo {saldoA}', env)).toBeNull();
  });

  it('names the payer of a missing item, or falls back', async () => {
    const env = await bramEnv();
    expect(render(NL.missing.D14, { ...env, item: { code: 'D14', sourceId: 'b-7m2x' } })).toBe('Metabo BV heeft niet doorgegeven hoeveel loonheffing is ingehouden.');
    expect(render(NL.missing.D14, { ...env, item: { code: 'D14', sourceId: 'b-onbekend' } })).toBe('Een instantie heeft niet doorgegeven hoeveel loonheffing is ingehouden.');
  });

  it('renders without Intl.ListFormat, which Hermes lacks', async () => {
    const env = await bramEnv();
    const original = Intl.ListFormat;
    (Intl as { ListFormat?: unknown }).ListFormat = undefined;
    try {
      expect(render(NL.actions['controleer-loonheffingskorting'].text, env)).toMatch(/bij SVB, Metabo BV en Recycle Steel BV aan/);
    } finally {
      (Intl as { ListFormat?: unknown }).ListFormat = original;
    }
    expect(joinList(['A'], 'en')).toBe('A');
    expect(joinList(['A', 'B'], 'de')).toBe('A und B');
    expect(joinList(['A', 'B', 'C'], 'el')).toBe('A, B και C');
  });

  it('formats amounts per language', () => {
    expect(formatEuro(38883, 'nl')).toBe('€ 38.883');
    expect(formatEuro(717.3, 'nl', true)).toBe('€ 717,30');
    expect(formatEuro(717.3, 'en', true)).toBe('€717.30');
    expect(formatEuro(717.3, 'de', true)).toBe('717,30 €');
  });

  it.each(CONTENT_LANGUAGES)('%s: every Bram template fills', async (lang) => {
    const explanation = doc<ExplanationDocument>(`services/${SERVICE}/explanation.${lang}.json`);
    const env = await bramEnv(explanation, lang);
    for (const s of explanation.steps) expect(fill(typeof s.text === 'string' ? s.text : s.text.text, env), s.id).not.toBeNull();
    for (const [k, s] of Object.entries(explanation.scenarios)) if (s.text && typeof s.text !== 'string') expect(fill(s.text.text, env), k).not.toBeNull();
  });
});

// ---------------------------------------------------------------- the register

type Route = { status: number; body?: unknown; etag?: string };
function fakeFetcher(routes: Record<string, Route | (() => Route)>) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const r = routes[url];
    if (!r) throw new TypeError('Network request failed');
    const { status, body, etag } = typeof r === 'function' ? r() : r;
    return new Response(status === 304 ? null : JSON.stringify(body), { status, headers: etag ? { etag } : {} });
  };
  return { fetcher, calls };
}

const BASE = publishedContentBase('main');
const url = (p: string) => `${BASE}/${p}`;

function registerWith(f: { fetcher: Fetcher }, seed: Seed = CONTENT) {
  let now = NOW.getTime();
  const cache = new MemoryContentCache();
  const register = new PublishedContentServiceRegister(BASE, cache, seed, f.fetcher, () => now);
  return { register, cache, later: (ms: number) => (now += ms) };
}

describe('PublishedContentServiceRegister', () => {
  const svcPath = `services/${SERVICE}/service.nl.json`;
  const svc = doc<ServiceDocument>(svcPath);

  it('publishes on GitHub Pages, a host the app may reach', () => {
    expect(BASE).toBe('https://open-regels.github.io/pra/content');
    expect(publishedContentBase('acc')).toBe('https://open-regels.github.io/pra/acc/content');
    expect(ALLOWED_HOSTS).toContain('open-regels.github.io');
  });

  it('an update on Pages appears without a new build (the phase 5 exit test)', async () => {
    let title = svc.title;
    const f = fakeFetcher({ [url(svcPath)]: () => ({ status: 200, body: { ...svc, title } }) });
    const { register, later } = registerWith(f);
    expect((await register.service(SERVICE, 'nl')).doc.title).toBe(svc.title);

    title = 'Nieuwe titel van de dienst';
    expect((await register.service(SERVICE, 'nl')).origin).toBe('cache'); // checked less than an hour ago
    later(CONTENT_CHECK_INTERVAL_MS);
    const updated = await register.service(SERVICE, 'nl');
    expect(updated).toMatchObject({ origin: 'network', doc: { title: 'Nieuwe titel van de dienst' } });
    title = 'Nog een titel';
    expect((await register.service(SERVICE, 'nl', { refresh: true })).doc.title).toBe('Nog een titel');
  });

  it('asks with the ETag and keeps its copy on 304', async () => {
    let calls = 0;
    const f = fakeFetcher({ [url(svcPath)]: () => (calls++ === 0 ? { status: 200, body: svc, etag: '"v1"' } : { status: 304 }) });
    const { register, later } = registerWith(f);
    await register.service(SERVICE, 'nl');
    later(CONTENT_CHECK_INTERVAL_MS);
    const again = await register.service(SERVICE, 'nl');
    expect(f.calls[1].headers['If-None-Match']).toBe('"v1"');
    expect(again).toMatchObject({ origin: 'cache', checkedAt: NOW.getTime() + CONTENT_CHECK_INTERVAL_MS });
  });

  it('offline: the device’s copy, else the build’s', async () => {
    const offline = registerWith(fakeFetcher({}));
    expect((await offline.register.service(SERVICE, 'nl')).origin).toBe('seed');

    // Fetched once, then offline: the copy from the network, even long after.
    let online = true;
    const once = fakeFetcher({ [url(svcPath)]: () => (online ? { status: 200, body: { ...svc, title: 'Van internet' } } : { status: 503 }) });
    const { register, later } = registerWith(once);
    await register.service(SERVICE, 'nl');
    online = false;
    later(CONTENT_CHECK_INTERVAL_MS * 3);
    expect(await register.service(SERVICE, 'nl', { refresh: true })).toMatchObject({ origin: 'cache', doc: { title: 'Van internet' } });
  });

  it('refuses a broken publication and keeps what it had', async () => {
    const f = fakeFetcher({ [url(svcPath)]: { status: 200, body: { ...svc, validFrom: 'soon', title: '' } } });
    const { register } = registerWith(f);
    const got = await register.service(SERVICE, 'nl');
    expect(got).toMatchObject({ origin: 'seed', doc: { title: svc.title } });
  });

  it('falls back to Dutch for a language that is not published', async () => {
    const seedWithoutFr = Object.fromEntries(Object.entries(CONTENT).filter(([k]) => !k.includes('.fr.')));
    const f = fakeFetcher({ [url(svcPath)]: { status: 200, body: svc }, [url(`services/${SERVICE}/service.fr.json`)]: { status: 404 } });
    const { register } = registerWith(f, seedWithoutFr);
    expect(await register.service(SERVICE, 'fr')).toMatchObject({ language: 'nl', origin: 'network' });
    expect(contentLanguage('pt')).toBe('nl');
  });

  it('nothing anywhere: ContentUnavailableError', async () => {
    const { register } = registerWith(fakeFetcher({}), {});
    await expect(register.catalog('nl')).rejects.toBeInstanceOf(ContentUnavailableError);
  });
});

describe('CprmvServiceRegister (proposed endpoints)', () => {
  const CPRMV = 'https://acc.cprmv.open-regels.nl';
  const svc = doc<ServiceDocument>(`services/${SERVICE}/service.nl.json`);

  it('asks the proposed paths with _language', async () => {
    const f = fakeFetcher({ [`${CPRMV}/services/${SERVICE}?_language=nl&format=pra-jsonld`]: { status: 200, body: svc } });
    const register = new CprmvServiceRegister(CPRMV, new MemoryContentCache(), {}, f.fetcher, () => NOW.getTime());
    expect((await register.service(SERVICE, 'nl')).origin).toBe('network');
    await register.catalog('nl').catch(() => undefined);
    await register.explanation(SERVICE, 'nl').catch(() => undefined);
    await register.binding(SERVICE).catch(() => undefined);
    expect(f.calls.map((c) => c.url.replace(CPRMV, ''))).toEqual([
      `/services/${SERVICE}?_language=nl&format=pra-jsonld`,
      '/services?_language=nl&format=pra-jsonld',
      `/services/${SERVICE}/explanation?_language=nl&format=pra-jsonld`,
      `/services/${SERVICE}/binding?format=pra-jsonld`,
    ]);
  });

  it('reads CPRMV’s HTTP 200 error bodies as errors', async () => {
    const f = fakeFetcher({ [`${CPRMV}/services/${SERVICE}?_language=nl&format=pra-jsonld`]: { status: 200, body: { error: 'unknown service' } } });
    const register = new CprmvServiceRegister(CPRMV, new MemoryContentCache(), CONTENT, f.fetcher, () => NOW.getTime());
    expect((await register.service(SERVICE, 'nl')).origin).toBe('seed');
  });
});

describe('models from the register', () => {
  it('builds a model per catalogued service, with the register’s description', async () => {
    const { register } = registerWith(fakeFetcher({}));
    const engine = await ModelSearchEngine.fromRegister(register, 'en', rules, new EdgeRuleEngine());
    const m = engine.getById(SERVICE)!;
    // The repository gives a service no period: it applies on any day.
    expect(m.description).toMatchObject({ organisation: 'Directoraat-generaal Belastingdienst', validFrom: undefined, validUntil: undefined });
    expect(m.validOnDate('2026-08-31')).toBe(true);
    expect(m.validOnDate('2028-01-01')).toBe(true);
    const r = await m.test(myDataContext(demoProfile('bram'), NOW));
    expect(r).toMatchObject({ status: 'computed', indicative: true });
  });

  it('leaves out a service whose binding cannot be loaded', async () => {
    const seed = Object.fromEntries(Object.entries(CONTENT).filter(([k]) => !k.endsWith('binding.json')));
    const { register } = registerWith(fakeFetcher({}), seed);
    expect((await ModelSearchEngine.fromRegister(register, 'nl', rules, new EdgeRuleEngine())).models).toEqual([]);
  });
});
