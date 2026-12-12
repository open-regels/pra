// AssistantService (plan §7.2): recognises the question with the sentence model (keywords
// where it cannot run or is unsure), retrieves the facts and answers with the scripted text
// built from them. Two developer options: the on-device language model recognising the
// question instead, and the model rewording the answer (checked, and replaced by the scripted
// text when a check fails). See docs/spikes.md §5.

import { CLASSIFY_INSTRUCTIONS, CLASSIFY_TIMEOUT_SECONDS, INTENTS } from './classify';
import { CONFIDENCE, rankIntents } from './intent/classify';
import { tokenizer } from './intent/tokenize';
import { detectIntent, MODEL_INTENTS, normalise, retrieve } from './retrieve';
import type { Answer, AssistantContext, Fact, Intent, OnDeviceModel, Recognition, SentenceModel, Turn } from './types';

/** How long the model may take; a slower answer is replaced by the scripted one. */
export const MODEL_TIMEOUT_SECONDS = 20;

/** How long the sentence model may take (the first time it also loads, about a second). */
export const SENTENCE_TIMEOUT_MS = 5000;

/**
 * The model's prompt, in the language of the answer: the model leans towards the language it
 * is spoken to in, so labels and the closing reminder are in that language too.
 */
export function buildPrompt(question: string, facts: Fact[], history: Turn[], t: AssistantContext['t']): string {
  const past = history.slice(-4).map((h) => `${h.role === 'user' ? 'Q' : 'A'}: ${h.text}`);
  return [
    past.length ? `${t('assistant.model.promptHistory')}:\n${past.join('\n')}\n` : '',
    `${t('assistant.model.promptFacts')}:`,
    ...facts.map((f) => `[${f.id}] ${f.text}`),
    '',
    `${t('assistant.model.promptQuestion')}: ${question}`,
    '',
    t('assistant.model.answerIn'),
  ]
    .filter((l, i) => i > 0 || l)
    .join('\n');
}

/** Words that turn a statement around, per language (after normalising, as the keywords). */
const NEGATIONS: Record<string, string[]> = {
  nl: ['niet', 'geen', 'niets', 'nooit', 'niemand', 'nergens'],
  en: ['not', 'no', 'none', 'never', 'nothing', 'cannot', 'can t', 'don t', 'doesn t', 'won t', 'isn t'],
  fr: ['ne', 'pas', 'aucun', 'aucune', 'jamais', 'rien', 'personne'],
  el: ['δεν', 'μην', 'μη', 'κανενα', 'κανεις', 'ποτε', 'τιποτα'],
  es: ['no', 'ningun', 'ninguno', 'ninguna', 'nunca', 'nada', 'nadie'],
  de: ['nicht', 'kein', 'keine', 'keinen', 'keiner', 'nie', 'niemals', 'nichts', 'niemand'],
};
const words = (s: string) => new Set(normalise(s).trim().split(' '));

/** Fact ids as the model writes them: "[result.headline]" is "result.headline". */
export const cleanIds = (ids: string[]) => [...new Set(ids.map((id) => id.replace(/[[\]\s"'`]/g, '')).filter(Boolean))];

/** The answer without field names the model sometimes leaves in it ("usedFacts: [...]"). */
export const cleanText = (text: string) => text.replace(/\s*usedFacts\b[\s\S]*$/i, '').trim();

/** Every number in a text, without separators: "€ 10.635,49" gives "1063549". */
const numbers = (s: string) => (s.match(/\d[\d.,\s]*\d|\d/g) ?? []).map((n) => n.replace(/\D/g, ''));

/**
 * Whether a model's answer only says what the facts say, as far as can be checked: every
 * number in it occurs in the facts it names, and it names only facts it was given.
 */
export function verify(text: string, usedFacts: string[], facts: Fact[], question = '', language = 'nl'): boolean {
  const given = new Map(facts.map((f) => [f.id, f]));
  if (usedFacts.length === 0 || usedFacts.some((id) => !given.has(id))) return false;
  // A negation the facts do not have turns a fact around ("you cannot use an example profile").
  const factWords = words(usedFacts.map((id) => given.get(id)!.text).join(' ') + ' ' + question);
  const said = words(text);
  if ((NEGATIONS[language] ?? []).some((n) => (n.includes(' ') ? normalise(text).includes(` ${n} `) && !normalise([...factWords].join(' ')).includes(` ${n} `) : said.has(n) && !factWords.has(n)))) return false;
  // The outcome's amount must not be left out.
  const inText = new Set(numbers(text));
  if (facts.some((f) => f.essential && numbers(f.text).some((n) => !inText.has(n)))) return false;
  // Numbers may come from the facts it names, or be repeated from the question (2026).
  const sources = [...usedFacts.map((id) => given.get(id)!.text), question];
  const allowed = new Set(sources.flatMap(numbers));
  // A number may also be part of a larger one in the facts (2026 in "2026-01-01").
  const allowedText = sources.map((s) => s.replace(/\D/g, ' ')).join(' ');
  return numbers(text).every((n) => allowed.has(n) || allowedText.includes(n));
}

export type AssistantOptions = {
  /**
   * What recognises the question. `sentences`, the app's choice: the sentence model, right 223
   * (iOS) or 224 (Android) times in 240 on questions it was not trained on (docs/spikes.md §5.2). `keywords`: right
   * 37-50% of the time on such questions. `model`: the on-device language model, a developer
   * option; Apple's guardrail blocks its instructions, and without them it chose right 25
   * times in 40 (§5.1).
   */
  recognise: 'sentences' | 'keywords' | 'model';
  /**
   * Let the model reword the facts. Off: in the phase 7 evaluation about half of the reworded
   * answers that passed every check still said something the facts do not (docs/spikes.md §5).
   */
  phrase: boolean;
};

export class AssistantService {
  constructor(
    private readonly model: OnDeviceModel | null,
    readonly options: AssistantOptions = { recognise: 'sentences', phrase: false },
    private readonly sentences: SentenceModel | null = null,
  ) {}

  /** Whether the on-device model can be used in this language. */
  modelAvailable(language: string): boolean {
    return !!this.model?.available(language);
  }

  /** The intent of a question: the model's choice where it can make one, else the keywords'. */
  async recognise(question: string, ctx: AssistantContext): Promise<Recognition & { intent: Intent }> {
    const keywordIntent = retrieve(question, ctx).intent;
    const byKeywords = { intent: keywordIntent, by: 'keywords' as const, keywordIntent };
    if (this.options.recognise === 'sentences') return this.bySentences(question, ctx, byKeywords);
    if (this.options.recognise !== 'model' || !this.modelAvailable(ctx.language)) return byKeywords;
    try {
      const r = await withTimeout(this.model!.classify(question, CLASSIFY_INSTRUCTIONS, INTENTS, CLASSIFY_TIMEOUT_SECONDS), (CLASSIFY_TIMEOUT_SECONDS + 3) * 1000);
      const modelIntent = INTENTS.find((i) => i === r.intent);
      if (!modelIntent) return { ...byKeywords, error: 'invalid', detail: r.intent, ms: r.ms };
      return { intent: modelIntent, by: 'model', keywordIntent, modelIntent, ms: r.ms };
    } catch (e) {
      return { ...byKeywords, error: /timeout/i.test(String(e)) ? 'timeout' : 'modelError', detail: String(e).slice(0, 300) };
    }
  }

  /**
   * The sentence model's choice when it is confident. When it is not: a keyword the question
   * has, or else the content search with the likely intents, so that the assistant can ask
   * which one was meant when the search finds nothing.
   */
  private async bySentences(question: string, ctx: AssistantContext, byKeywords: Recognition & { intent: Intent }): Promise<Recognition & { intent: Intent }> {
    if (!this.sentences) return byKeywords;
    try {
      const ids = (await tokenizer())(question);
      const r = await withTimeout(this.sentences.embed(ids), SENTENCE_TIMEOUT_MS);
      const ranked = rankIntents(r.embedding);
      const [top] = ranked;
      const seen = { keywordIntent: byKeywords.keywordIntent, sentenceIntent: top.intent, confidence: top.p, ms: r.ms };
      if (top.p >= CONFIDENCE) return { ...seen, intent: top.intent, by: 'sentences' };
      if (detectIntent(question, ctx.language)) return { ...seen, intent: byKeywords.intent, by: 'keywords' };
      return { ...seen, intent: 'search', by: 'sentences', alternatives: ranked.slice(0, 3).map((x) => x.intent) };
    } catch (e) {
      return { ...byKeywords, error: /timeout/i.test(String(e)) ? 'timeout' : 'modelError', detail: String(e).slice(0, 300) };
    }
  }

  async ask(question: string, ctx: AssistantContext, history: Turn[] = []): Promise<Answer> {
    const { intent: recognised, ...recognition } = await this.recognise(question, ctx);
    const found = retrieve(question, ctx, recognition.by === 'keywords' ? undefined : recognised, recognition.alternatives);
    const scripted: Answer = {
      intent: found.intent,
      text: found.scripted,
      facts: found.facts,
      links: found.links,
      suggestions: found.suggestions,
      provider: 'scripted',
      recognition,
    };
    if (!this.options.phrase || !this.modelAvailable(ctx.language)) return scripted;
    if (!MODEL_INTENTS.includes(found.intent) || found.facts.length === 0) return { ...scripted, fallback: 'scriptedIntent' };

    try {
      const prompt = buildPrompt(question, found.facts, history, ctx.t);
      const r = await withTimeout(this.model!.phrase(prompt, ctx.t('assistant.model.instructions'), MODEL_TIMEOUT_SECONDS), (MODEL_TIMEOUT_SECONDS + 5) * 1000);
      const model = { text: cleanText(r.text), usedFacts: cleanIds(r.usedFacts) };
      if (model.usedFacts.length === 0) return { ...scripted, fallback: 'notAnswerable', ms: r.ms, model };
      if (!verify(model.text, model.usedFacts, found.facts, question, ctx.language)) return { ...scripted, fallback: 'unverified', ms: r.ms, model };
      const used = found.facts.filter((f) => model.usedFacts.includes(f.id));
      return { ...scripted, text: model.text, facts: used, provider: 'model', ms: r.ms, model };
    } catch (e) {
      return { ...scripted, fallback: /timeout/i.test(String(e)) ? 'timeout' : 'modelError' };
    }
  }
}

/** A guard in the app as well: the native call cancels itself, but never wait for ever. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => (clearTimeout(id), resolve(v)),
      (e) => (clearTimeout(id), reject(e)),
    );
  });
}
