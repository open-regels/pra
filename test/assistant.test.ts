import { describe, expect, it } from 'vitest';

import { CLASSIFY_INSTRUCTIONS, INTENTS } from '../src/domain/assistant/classify';
import { EVAL } from '../src/domain/assistant/eval';
import { PRIORITY } from '../src/domain/assistant/keywords';
import { detectIntent, retrieve } from '../src/domain/assistant/retrieve';
import { AssistantService, cleanIds, cleanText, verify } from '../src/domain/assistant/service';
import { CONFIDENCE, rankIntents } from '../src/domain/assistant/intent/classify';
import type { AssistantContext, OnDeviceModel, SentenceModel, ServiceKnowledge } from '../src/domain/assistant/types';
import type { ExplanationDocument, ServiceCatalog, ServiceDocument } from '../src/domain/content/types';
import { demoProfile } from '../src/domain/mydata/demo-profiles';
import { emptyMyData, sourceValue, type MyData } from '../src/domain/mydata/mydata';
import { ModelSearchEngine, myDataContext } from '../src/domain/model';
import type { LoadedRules, RuleSource } from '../src/domain/rules/ports';
import de from '../src/i18n/locales/de';
import el from '../src/i18n/locales/el';
import en from '../src/i18n/locales/en';
import es from '../src/i18n/locales/es';
import fr from '../src/i18n/locales/fr';
import nl from '../src/i18n/locales/nl';
import { MemoryContentCache } from '../src/infra/content/document-register';
import { PublishedContentServiceRegister } from '../src/infra/content/registers';
import { CONTENT as SEED } from './helpers/content';
import { EdgeRuleEngine } from '../src/infra/rules/engine';
import intentFixture from './fixtures/intent-model.json';
import { dmnXml } from './helpers/trace';

const SERVICE = 'loonheffingen-pa';
const NOW = new Date('2026-12-12T10:00:00Z');
const LOCALES: Record<string, unknown> = { nl, en, fr, el, es, de };
const bundled: LoadedRules = { decisionKey: 'pa_prognose_2026', version: 2, xml: dmnXml(), publicationId: 't', origin: 'cache', fetchedAt: '', checkedAt: '' };
const rules: RuleSource = { load: async () => bundled };
const offline = async () => {
  throw new TypeError('offline');
};
const register = new PublishedContentServiceRegister('https://open-regels.github.io/pra/content', new MemoryContentCache(), SEED, offline);

/** i18next's behaviour, as far as the assistant uses it: the formal variant, then {{values}}. */
const translator = (language: string, formal = true) => (key: string, options: Record<string, unknown> = {}) => {
  const get = (k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], LOCALES[language]);
  const text = (formal ? get(`${key}_formal`) : undefined) ?? get(key);
  if (typeof text !== 'string') throw new Error(`missing ${language}: ${key}`);
  return text.replace(/\{\{(\w+)\}\}/g, (_, v) => String(options[v] ?? `{{${v}}}`));
};

async function contextFor(language: string, data: MyData | null): Promise<AssistantContext> {
  const engine = await ModelSearchEngine.fromRegister(register, language, rules, new EdgeRuleEngine());
  const catalog = SEED[`services/index.${language}.json`] as ServiceCatalog;
  const services: ServiceKnowledge[] = await Promise.all(catalog.services.map(async (summary) => {
    const explanation = SEED[`services/${summary.identifier}/explanation.${language}.json`] as ExplanationDocument;
    const service = SEED[`services/${summary.identifier}/service.${language}.json`] as ServiceDocument;
    const result = data ? await engine.getById(summary.identifier)!.test(myDataContext(data, NOW)) : null;
    return {
      summary,
      service,
      explanation,
      result,
      env: result
        ? {
            doc: explanation,
            language,
            output: result.outcome,
            payerName: (id) => {
              const s = data!.incomeSources.find((x) => x.id === id);
              return s ? (sourceValue(s, 'D09') as string) : null;
            },
            missing: result.missing,
            peildatum: result.peildatum,
          }
        : null,
    };
  }));
  // Bram's questions are about the PA: the catalogue lists more services, and the first is not it.
  return { language, t: translator(language), myDataFilled: !!data, services, focus: SERVICE };
}

describe('intent recognition: the evaluation set', () => {
  for (const [language, cases] of Object.entries(EVAL)) {
    it(`${language}: every question gets its intent`, async () => {
      const ctx = await contextFor(language, demoProfile('bram'));
      const wrong = cases
        .map((c) => ({ ...c, got: retrieve(c.q, ctx).intent }))
        .filter((c) => c.got !== c.intent)
        .map((c) => `${c.q} → ${c.got} (expected ${c.intent})`);
      expect(wrong).toEqual([]);
    });
  }

  it('keywords match whole words from their start, so "dag" is not found in "vandaag"', () => {
    expect(detectIntent('Wat heb je vandaag?', 'nl')).toBeNull();
  });
});

describe('scripted answers: Bram', () => {
  it('the result answer carries the headline amount from the engine, and links to the result', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const r = retrieve('Moet ik bijbetalen?', ctx);
    expect(r.intent).toBe('result');
    expect(r.scripted).toContain('€ 10.635,49');
    expect(r.links.map((l) => l.href)).toContain(`/regeling/${SERVICE}/uitkomst`);
  });

  it('"why" walks through the four steps', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const r = retrieve('Waarom moet ik bijbetalen?', ctx);
    expect(r.facts.filter((f) => f.id.startsWith('step.'))).toHaveLength(4);
  });

  it('contact gives the BelastingTelefoon with a call link', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const r = retrieve('Kan ik iemand bellen?', ctx);
    expect(r.scripted).toContain('0800-0543');
    expect(r.links.some((l) => l.href === 'tel:08000543')).toBe(true);
  });

  it('advice is refused, with the number to call', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const r = retrieve('Hoe kan ik minder belasting betalen?', ctx);
    expect(r.intent).toBe('advice');
    expect(r.scripted).toContain('belastingadvies');
    expect(r.links[0]?.href).toBe('tel:08000543');
  });

  it('without data: no outcome, but the way to My Data', async () => {
    const ctx = await contextFor('nl', null);
    const r = retrieve('Moet ik bijbetalen?', ctx);
    expect(r.facts.map((f) => f.id)).toEqual(['app.noResult']);
    expect(r.links[0].href).toBe('/mydata');
    expect(retrieve('Hoe begin ik?', ctx).links.map((l) => l.href)).toEqual(['/mydata', '/mydata/demo']);
  });

  it('missing data links to the screen that holds it', async () => {
    const ctx = await contextFor('nl', emptyMyData());
    const r = retrieve('Welke gegevens ontbreken?', ctx);
    expect(r.intent).toBe('missing');
    expect(r.links.some((l) => l.href === '/mydata/person')).toBe(true);
  });

  it.each(Object.keys(LOCALES))('%s: every intent answers without missing texts or placeholders', async (language) => {
    const ctx = await contextFor(language, demoProfile('bram'));
    for (const c of EVAL.nl) {
      // The Dutch questions with this language's context: the intent is forced through the keywords below.
      const r = retrieve(c.q, { ...ctx, language: 'nl' });
      expect(r.scripted.length, c.q).toBeGreaterThan(0);
      expect(r.scripted, c.q).not.toMatch(/\{\w+\}|undefined|null/);
      r.suggestions.forEach((s) => expect(s).not.toMatch(/assistant\./));
    }
  });
});

describe('model answers are checked before they are shown', () => {
  const facts = [
    { id: 'result.headline', text: 'U moet over 2026 waarschijnlijk € 10.635,49 bijbetalen.' },
    { id: 'step.1', text: 'Uw inkomen in 2026 is € 52.000.' },
  ];

  it('accepts an answer whose numbers all come from the facts it names', () => {
    expect(verify('Over 2026 betaalt u waarschijnlijk € 10.635,49 bij.', ['result.headline'], facts)).toBe(true);
  });

  it('refuses an invented amount, an unnamed source, or no source at all', () => {
    expect(verify('U betaalt € 9.000 bij.', ['result.headline'], facts)).toBe(false);
    expect(verify('Uw inkomen is € 52.000.', ['result.headline'], facts)).toBe(false);
    expect(verify('U betaalt bij.', [], facts)).toBe(false);
    expect(verify('U betaalt bij.', ['made.up'], facts)).toBe(false);
  });

  // Cases from the first evaluation run on the simulator (nl, December 2026).
  it('reads fact ids the way the model writes them, and drops leaked field names', () => {
    expect(cleanIds(['[result.headline]', ' step.1 ', '[result.headline]', ''])).toEqual(['result.headline', 'step.1']);
    expect(cleanText('De app rekent op je telefoon. usedFacts: [app.about]')).toBe('De app rekent op je telefoon.');
    expect(cleanText('In Mijn Regelingen zie je de uitkomst.  / usedFacts [')).toBe('In Mijn Regelingen zie je de uitkomst.  /');
  });

  it('refuses a negation the facts do not have', () => {
    const f = [{ id: 'app.myData', text: 'In Mijn gegevens staan je persoonsgegevens en je inkomsten. Daar vul je ze aan of verander je ze.' }];
    expect(verify('Je kunt geen voorbeeldprofiel gebruiken.', ['app.myData'], f, 'Kan ik een voorbeeldprofiel gebruiken?', 'nl')).toBe(false);
    expect(verify('Je kunt je geboortedatum niet veranderen.', ['app.myData'], f, '', 'nl')).toBe(false);
    expect(verify('Je kunt je gegevens aanvullen of veranderen in Mijn gegevens.', ['app.myData'], f, '', 'nl')).toBe(true);
    const none = [{ id: 'app.noMissing', text: 'Er ontbreken geen gegevens.' }];
    expect(verify('Er ontbreken geen gegevens.', ['app.noMissing'], none, '', 'nl')).toBe(true);
    expect(verify('You cannot change it.', ['x'], [{ id: 'x', text: 'You can change it.' }], '', 'en')).toBe(false);
  });

  it('refuses an answer that leaves out the outcome', () => {
    const f = [{ ...facts[0], essential: true }];
    expect(verify('U moet waarschijnlijk over 2026 bijbetalen.', ['result.headline'], f)).toBe(false);
    expect(verify('U betaalt over 2026 waarschijnlijk € 10.635,49 bij.', ['result.headline'], f)).toBe(true);
  });

  it('accepts a number repeated from the question', () => {
    expect(verify('In 2026 betaalt u waarschijnlijk bij.', ['step.1'], facts.slice(1), 'Wat is mijn prognose voor 2026?')).toBe(true);
    expect(verify('In 2027 betaalt u bij.', ['step.1'], facts.slice(1), 'Wat is mijn prognose?')).toBe(false);
  });

  // Rewording is a developer option: these tests switch it on, and recognising off.
  const rewording = { recognise: 'keywords', phrase: true } as const;
  const unused = async () => Promise.reject(new Error('not used'));
  const model = (reply: { text: string; usedFacts: string[] }, languages = ['nl', 'en'], seen: string[] = []): OnDeviceModel => ({
    available: (l) => languages.includes(l),
    classify: unused,
    phrase: async (prompt, instructions) => (seen.push(prompt, instructions), { ms: 5, ...reply }),
  });

  it('shows the model text when it checks out', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await new AssistantService(model({ text: 'U betaalt over 2026 waarschijnlijk € 10.635,49 bij.', usedFacts: ['[result.headline]'] }), rewording).ask('Moet ik bijbetalen?', ctx);
    expect(a).toMatchObject({ provider: 'model', text: 'U betaalt over 2026 waarschijnlijk € 10.635,49 bij.' });
    expect(a.facts.map((f) => f.id)).toEqual(['result.headline']);
  });

  it('falls back to the scripted text for an invented amount, an unanswerable question, an error, or a language the model lacks', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const svc = (p: OnDeviceModel) => new AssistantService(p, rewording);
    expect(await svc(model({ text: 'U betaalt € 500 bij.', usedFacts: ['result.headline'] })).ask('Moet ik bijbetalen?', ctx)).toMatchObject({ provider: 'scripted', fallback: 'unverified' });
    expect(await svc(model({ text: 'Dat staat niet in de feiten.', usedFacts: [] })).ask('Moet ik bijbetalen?', ctx)).toMatchObject({ provider: 'scripted', fallback: 'notAnswerable' });
    const failing: OnDeviceModel = { available: () => true, classify: unused, phrase: async () => Promise.reject(new Error('assetsUnavailable')) };
    expect(await svc(failing).ask('Moet ik bijbetalen?', ctx)).toMatchObject({ provider: 'scripted', fallback: 'modelError' });
    const slow: OnDeviceModel = { available: () => true, classify: unused, phrase: async () => Promise.reject(new Error('ERR_TIMEOUT: timeout')) };
    expect(await svc(slow).ask('Moet ik bijbetalen?', ctx)).toMatchObject({ provider: 'scripted', fallback: 'timeout' });
    const greek = await contextFor('el', demoProfile('bram'));
    expect((await svc(model({ text: 'x', usedFacts: ['result.headline'] })).ask('Πρέπει να πληρώσω επιπλέον φόρο;', greek)).provider).toBe('scripted');
  });

  it.each(['nl', 'en', 'fr', 'de', 'es'])('%s: the instructions, labels and facts are all in the language of the answer', async (language) => {
    const ctx = await contextFor(language, demoProfile('bram'));
    const seen: string[] = [];
    await new AssistantService(model({ text: 'x', usedFacts: [] }, [language], seen), rewording).ask(EVAL[language][14].q, ctx);
    const [prompt, instructions] = seen;
    const t = translator(language);
    expect(instructions).toBe(t('assistant.model.instructions'));
    expect(prompt).toContain(`${t('assistant.model.promptFacts')}:`);
    expect(prompt.trimEnd().endsWith(t('assistant.model.answerIn'))).toBe(true);
    const headline = ctx.services.find((s) => s.summary.identifier === SERVICE)!.explanation!.summary.texts.BIJBETALEN;
    expect(prompt).toContain(typeof headline === 'string' ? headline : headline.text.split('{')[0]);
  });

  it('never sends greetings, advice, out-of-scope questions or the app\'s own short texts to the model', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    let calls = 0;
    const counting: OnDeviceModel = { available: () => true, classify: unused, phrase: async () => (calls++, { text: '', usedFacts: [], ms: 0 }) };
    for (const q of ['Hallo', 'Hoe kan ik minder belasting betalen?', 'Heb ik recht op zorgtoeslag?', 'Wat is dit voor app?', 'Kan ik een voorbeeldprofiel gebruiken?', 'Wat mist er?'])
      await new AssistantService(counting, rewording).ask(q, ctx);
    expect(calls).toBe(0);
  });
});

describe('the model recognises the question (developer option); the app answers', () => {
  const recognising = { recognise: 'model', phrase: false } as const;
  const classifier = (choose: (q: string) => string | Error, seen: { classify: number; phrase: number } = { classify: 0, phrase: 0 }, languages = ['nl', 'en', 'fr', 'es', 'de']): OnDeviceModel => ({
    available: (l) => languages.includes(l),
    classify: async (q, instructions, intents) => {
      seen.classify++;
      expect(instructions).toBe(CLASSIFY_INSTRUCTIONS);
      expect(intents).toEqual(INTENTS);
      const r = choose(q);
      if (r instanceof Error) throw r;
      return { intent: r, ms: 3 };
    },
    phrase: async () => (seen.phrase++, { text: 'x', usedFacts: [], ms: 0 }),
  });

  it('answers with the scripted text of the intent the model chose, and never lets it write (by default)', async () => {
    const ctx = await contextFor('fr', demoProfile('bram'));
    const seen = { classify: 0, phrase: 0 };
    // A phrasing the keywords do not know: the model's choice decides.
    const a = await new AssistantService(classifier(() => 'contact', seen), recognising).ask('Je peux joindre quelqu’un ?', ctx);
    expect(a).toMatchObject({ intent: 'contact', provider: 'scripted', recognition: { by: 'model', modelIntent: 'contact' } });
    expect(a.text).toContain('0800-0543');
    expect(seen).toEqual({ classify: 1, phrase: 0 });
  });

  it('keeps the keyword intent on record, to compare', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await new AssistantService(classifier(() => 'why'), recognising).ask('Moet ik bijbetalen?', ctx);
    expect(a.recognition).toMatchObject({ by: 'model', keywordIntent: 'result', modelIntent: 'why' });
    expect(a.intent).toBe('why');
  });

  it('falls back to the keywords for an answer outside the list, an error, a timeout, or a language the model lacks', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const ask = (m: OnDeviceModel, c = ctx, q = 'Moet ik bijbetalen?') => new AssistantService(m, recognising).ask(q, c);
    expect((await ask(classifier(() => 'payBack'))).recognition).toMatchObject({ by: 'keywords', error: 'invalid' });
    expect((await ask(classifier(() => new Error('assetsUnavailable')))).recognition).toMatchObject({ by: 'keywords', error: 'modelError' });
    expect((await ask(classifier(() => new Error('ERR_TIMEOUT: timeout')))).recognition).toMatchObject({ by: 'keywords', error: 'timeout' });
    expect((await ask(classifier(() => new Error('x')))).intent).toBe('result');
    const seen = { classify: 0, phrase: 0 };
    const greek = await contextFor('el', demoProfile('bram'));
    const g = await ask(classifier(() => 'result', seen), greek, 'Πόσα πρέπει να πληρώσω επιπλέον;');
    expect(g.recognition).toMatchObject({ by: 'keywords' });
    expect(seen.classify).toBe(0);
  });

  it('"unknown" from the model still searches the content first', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    expect((await new AssistantService(classifier(() => 'unknown'), recognising).ask('Wat is de loonheffingskorting?', ctx)).intent).toBe('search');
    expect((await new AssistantService(classifier(() => 'unknown'), recognising).ask('Hoe laat sluit de bakker?', ctx)).intent).toBe('unknown');
  });

  it('is off by default: the keywords decide and the model is not asked', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const seen = { classify: 0, phrase: 0 };
    const a = await new AssistantService(classifier(() => 'why', seen)).ask('Moet ik bijbetalen?', ctx);
    expect(a).toMatchObject({ intent: 'result', recognition: { by: 'keywords' } });
    expect(seen).toEqual({ classify: 0, phrase: 0 });
  });

  it('every intent has a description for the model', () => {
    expect(new Set(INTENTS)).toEqual(new Set([...PRIORITY, 'search', 'unknown']));
    for (const i of INTENTS) expect(CLASSIFY_INSTRUCTIONS).toContain(`- ${i}: `);
  });
});

describe('the sentence model recognises the question; the app answers', () => {
  // Embeddings the real model gave (scripts/intent-model/build.py), so the classifier is real too.
  const samples = intentFixture.samples;
  const sure = samples.find((x) => x.intent === 'contact' && x.confidence > 0.6)!;
  const unsure = samples.find((x) => x.confidence < CONFIDENCE)!;
  const sentences = (embedding: number[] | Error, seen: number[][] = []): SentenceModel => ({
    embed: async (ids) => {
      seen.push(ids);
      if (embedding instanceof Error) throw embedding;
      return { embedding, ms: 4 };
    },
  });
  const svc = (m: SentenceModel) => new AssistantService(null, { recognise: 'sentences', phrase: false }, m);

  it('uses the model’s choice when it is confident, also where the keywords know nothing', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const seen: number[][] = [];
    const a = await svc(sentences(sure.embedding, seen)).ask('Heb je een nummer voor me?', ctx);
    expect(a).toMatchObject({ intent: 'contact', provider: 'scripted', recognition: { by: 'sentences', sentenceIntent: 'contact', ms: 4 } });
    expect(a.recognition!.confidence).toBeGreaterThan(0.6);
    expect(a.text).toContain('0800-0543');
    // The question went to the model as token ids, between <s> and </s>.
    expect(seen[0][0]).toBe(0);
    expect(seen[0].at(-1)).toBe(2);
  });

  it('when unsure, follows a keyword the question has', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await svc(sentences(unsure.embedding)).ask('Moet ik bijbetalen?', ctx);
    expect(a).toMatchObject({ intent: 'result', recognition: { by: 'keywords', sentenceIntent: unsure.intent } });
    expect(a.recognition!.confidence).toBeLessThan(CONFIDENCE);
  });

  it('when unsure and without a keyword, searches the content', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await svc(sentences(unsure.embedding)).ask('Wat is de loonheffingskorting?', ctx);
    expect(a.intent).toBe('search');
  });

  it('when unsure and the content has nothing, asks which question was meant', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await svc(sentences(unsure.embedding)).ask('Hoe laat sluit de bakker?', ctx);
    const offered = rankIntents(unsure.embedding)
      .slice(0, 3)
      .map((x) => x.intent)
      .filter((i) => i in nl.assistant.suggest);
    expect(offered.length).toBeGreaterThan(0);
    expect(a.intent).toBe('unknown');
    expect(a.facts.map((f) => f.id)).toEqual(['app.clarify']);
    expect(a.text).toBe(nl.assistant.facts.clarify_formal);
    expect(a.suggestions).toEqual(offered.map((i) => nl.assistant.suggest[i as keyof typeof nl.assistant.suggest]));
  });

  it('falls back to the keywords when the model fails or is too slow', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const failed = await svc(sentences(new Error('ERR_NOT_LOADED'))).ask('Moet ik bijbetalen?', ctx);
    expect(failed).toMatchObject({ intent: 'result', recognition: { by: 'keywords', error: 'modelError' } });
    const slow = await svc(sentences(new Error('timeout'))).ask('Moet ik bijbetalen?', ctx);
    expect(slow.recognition).toMatchObject({ by: 'keywords', error: 'timeout' });
  });

  it('without a sentence model, the keywords decide', async () => {
    const ctx = await contextFor('nl', demoProfile('bram'));
    const a = await new AssistantService(null).ask('Moet ik bijbetalen?', ctx);
    expect(a).toMatchObject({ intent: 'result', recognition: { by: 'keywords' } });
  });
});
