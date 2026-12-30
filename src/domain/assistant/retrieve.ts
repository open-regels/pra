// Retrieval: from a question to the facts that answer it, the links onward, the next
// questions, and the scripted answer built from those facts. The app decides all of this;
// a model may only rephrase the facts (plan §7.2).

import { render, type RenderEnv } from '../content/render';
import type { TemplateLike } from '../content/types';
import { FIELDS } from '../mydata/catalogue';
import { at } from '../rules/test-result';
import { KEYWORDS, PRIORITY } from './keywords';
import type { AssistantContext, Fact, Intent, Link, ServiceKnowledge } from './types';

export type Retrieval = {
  intent: Intent;
  facts: Fact[];
  links: Link[];
  suggestions: string[];
  /** The answer without a model: the lead sentence and the facts. */
  scripted: string;
};

/** Intents answered by the app's own words only: no model, so no surprises. */
export const SCRIPTED_ONLY: Intent[] = ['greeting', 'thanks', 'advice', 'outOfScope', 'unknown', 'privacy'];

/**
 * Intents the model may rephrase: the longer explanations. The app's own short texts (what the
 * app is, how to start, My Data, missing data, the laws) are clear as they are, and the
 * evaluation showed the model turning them into wrong statements ("you cannot use an example
 * profile").
 */
export const MODEL_INTENTS: Intent[] = ['result', 'why', 'whatToDo', 'scenarios', 'contact', 'search'];

export const normalise = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

export function detectIntent(question: string, language: string): Intent | null {
  const q = normalise(question);
  const words = KEYWORDS[language] ?? KEYWORDS.nl;
  for (const intent of PRIORITY) {
    // Keywords match at the start of a word ("dag" is not in "vandaag"); short ones only as a
    // whole word ("hola" is not in "holandesa"), longer ones also as a stem ("ξεκιν").
    if ((words[intent] ?? []).some((k) => q.includes(k.length <= 4 ? ` ${k} ` : ` ${k}`))) return intent;
  }
  return null;
}

/** Words worth matching: five letters or more, which leaves out most function words. */
const tokens = (s: string) => normalise(s).split(' ').filter((w) => w.length >= 5);

const plain = (t: TemplateLike | undefined, env: RenderEnv | null) => (!t ? '' : env ? (render(t, env) ?? '') : typeof t === 'string' ? t : (t.fallback ?? t.text));

/** Content search: explanation sections and service descriptions that share words with the question. */
function search(question: string, ctx: AssistantContext): Fact[] {
  const q = new Set(tokens(question));
  if (q.size === 0) return [];
  const scored: { fact: Fact; score: number }[] = [];
  for (const k of ctx.services) {
    const id = k.summary.identifier;
    const e = k.explanation;
    const onResult = k.result ? resultLink(ctx, k) : explanationLink(ctx, k);
    const candidates: Fact[] = [
      { id: `${id}.description`, text: `${k.summary.title}. ${k.summary.description}`, source: explanationLink(ctx, k) },
      ...(e?.sections ?? []).map((s) => ({ id: `${id}.section.${s.id}`, text: `${s.title}. ${s.body}`, source: explanationLink(ctx, k) })),
      ...Object.entries(e?.actions ?? {}).map(([a, x]) => ({ id: `action.${a}`, text: `${x.title}. ${plain(x.text, k.env)}`, source: onResult })),
      ...Object.entries(e?.rules ?? {}).map(([r, x]) => ({ id: `rule.${r}`, text: `${x.description} (${x.legalBasis}).`, source: onResult })),
    ];
    for (const fact of candidates) {
      const score = tokens(fact.text).filter((w) => q.has(w)).length;
      if (score > 0) scored.push({ fact, score });
    }
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((s) => s.fact);
}

const explanationLink = (ctx: AssistantContext, k: ServiceKnowledge): Link => ({
  label: ctx.t('assistant.links.explanation'),
  href: `/regeling/${k.summary.identifier}`,
});
const resultLink = (ctx: AssistantContext, k: ServiceKnowledge): Link => ({
  label: ctx.t('assistant.links.result'),
  href: `/regeling/${k.summary.identifier}/uitkomst`,
});

/** Where a missing item is filled in, as an app path. */
export function missingPath(item: { code: string; sourceId?: string }): string | null {
  if (item.code === 'D05') return '/mydata/income/new';
  if (item.sourceId) return `/mydata/income/${item.sourceId}`;
  const group = FIELDS.find((f) => f.id === item.code)?.group;
  if (!group) return null; // Not something the citizen enters.
  return group === 'income' ? '/mydata' : `/mydata/${group}`;
}

function serviceList(ctx: AssistantContext) {
  return ctx.services.map((k) => k.summary.title).join('; ');
}

/** The service a question is about: the one the assistant was opened from, else the first. */
function focusOf(ctx: AssistantContext): ServiceKnowledge | null {
  return ctx.services.find((k) => k.summary.identifier === ctx.focus) ?? ctx.services[0] ?? null;
}

/** Intents the assistant can offer as a question to ask (assistant.suggest.*). */
const SUGGESTABLE: Intent[] = ['about', 'start', 'result', 'why', 'whatToDo', 'missing', 'contact', 'privacy', 'scenarios', 'law'];

/**
 * `recognised`: the intent a model chose; without it, the keywords decide. `alternatives`: the
 * intents the sentence model found most likely when it was unsure; when the content search
 * finds nothing either, the answer asks which of them was meant.
 */
export function retrieve(question: string, ctx: AssistantContext, recognised?: Intent, alternatives: Intent[] = []): Retrieval {
  const { t } = ctx;
  const k = focusOf(ctx);
  const r = k?.result ?? null;
  const e = k?.explanation ?? null;
  const env = k?.env ?? null;
  const facts: Fact[] = [];
  const links: Link[] = [];
  const add = (id: string, text: string | null | undefined, source?: Link) => {
    if (text) facts.push({ id, text, source });
  };
  const suggest = (...keys: string[]) => keys.map((s) => t(`assistant.suggest.${s}`));
  let suggestions: string[] = [];

  // "unknown" still gets a content search: the model may not know a term the content explains.
  let intent: Intent = (recognised === 'unknown' ? 'search' : recognised) ?? detectIntent(question, ctx.language) ?? 'search';
  // Questions about the outcome need an outcome.
  const needsResult: Intent[] = ['result', 'why', 'whatToDo', 'missing', 'scenarios'];
  if (needsResult.includes(intent) && (!k || !r || !e || !env)) {
    add('app.noResult', t('assistant.facts.noResult'));
    links.push(ctx.myDataFilled ? { label: t('assistant.links.regulations'), href: '/regelingen' } : { label: t('assistant.links.mydata'), href: '/mydata' });
    return { intent, facts, links, suggestions: suggest('start', 'about'), scripted: facts.map((f) => f.text).join('\n\n') };
  }

  switch (intent) {
    case 'greeting':
      add('app.greeting', t('assistant.facts.greeting'));
      suggestions = suggest('about', 'start', 'result');
      break;
    case 'thanks':
      add('app.thanks', t('assistant.facts.thanks'));
      suggestions = suggest('result', 'whatToDo');
      break;
    case 'about':
      add('app.about', t('assistant.facts.about'));
      add('app.services', t('assistant.facts.services', { list: serviceList(ctx) }));
      suggestions = suggest('start', 'privacy');
      break;
    case 'start':
      if (ctx.myDataFilled) {
        add('app.startFilled', t('assistant.facts.startFilled'));
        links.push({ label: t('assistant.links.regulations'), href: '/regelingen' });
        suggestions = suggest('result', 'why');
      } else {
        add('app.startEmpty', t('assistant.facts.startEmpty'));
        links.push({ label: t('assistant.links.mydata'), href: '/mydata' }, { label: t('assistant.links.demo'), href: '/mydata/demo' });
        suggestions = suggest('about', 'privacy');
      }
      break;
    case 'privacy':
      add('app.privacy', t('assistant.facts.privacy'));
      suggestions = suggest('start', 'about');
      break;
    case 'myData':
      add('app.myData', t('assistant.facts.myData'));
      links.push({ label: t('assistant.links.mydata'), href: '/mydata' }, { label: t('assistant.links.demo'), href: '/mydata/demo' });
      suggestions = suggest('start', 'result');
      break;
    case 'addIncome':
      add('app.myData', t('assistant.facts.myData'));
      add('app.addIncome', t('assistant.facts.addIncome'));
      links.push({ label: t('assistant.links.addIncome'), href: '/mydata/income/new' }, { label: t('assistant.links.mydata'), href: '/mydata' });
      suggestions = suggest('result', 'missing');
      break;
    case 'result': {
      const code = String(at(r!.outcome, e!.summary.output));
      const status = e!.status[r!.error === 'rulesUnavailable' ? 'rulesUnavailable' : r!.status === 'computed' && r!.indicative ? 'indicative' : r!.status];
      if (r!.status === 'computed') add('result.headline', render(e!.summary.texts[code], env!), resultLink(ctx, k!));
      const headline = facts.find((f) => f.id === 'result.headline');
      if (headline) headline.essential = true;
      if (status) add('result.status', `${status.title}. ${status.body}`, resultLink(ctx, k!));
      if (r!.scopeReason) add('result.scope', e!.scope[r!.scopeReason], resultLink(ctx, k!));
      r!.reasons.forEach((item) => add(`result.reason.${item.code}`, render(e!.reasons[item.code], { ...env!, item }), resultLink(ctx, k!)));
      links.push(resultLink(ctx, k!));
      suggestions = suggest('why', 'whatToDo', 'missing');
      break;
    }
    case 'why':
      if (r!.status === 'computed') e!.steps.forEach((s) => add(`step.${s.id}`, `${s.title}: ${render(s.text, env!)}`, resultLink(ctx, k!)));
      else e!.sections.forEach((s) => add(`${k!.summary.identifier}.section.${s.id}`, `${s.title}. ${s.body}`, explanationLink(ctx, k!)));
      links.push(resultLink(ctx, k!));
      suggestions = suggest('whatToDo', 'scenarios', 'law');
      break;
    case 'whatToDo':
      for (const a of r!.actions) {
        const text = e!.actions[a];
        if (!text) continue;
        add(`action.${a}`, `${text.title}. ${render(text.text, env!) ?? ''}`, resultLink(ctx, k!));
        if (text.href && text.linkText && !text.href.startsWith('pra:')) links.push({ label: text.linkText, href: text.href });
      }
      if (facts.length === 0) add('app.noActions', t('assistant.facts.noActions'));
      links.push(resultLink(ctx, k!));
      suggestions = suggest('scenarios', 'contact');
      break;
    case 'missing':
      for (const item of r!.missing) {
        const path = missingPath(item);
        add(`missing.${item.code}${item.sourceId ? `.${item.sourceId}` : ''}`, render(e!.missing[item.code], { ...env!, item }) ?? e!.inputLabels[item.code]);
        if (path && !links.some((l) => l.href === path)) links.push({ label: t('assistant.links.fill', { item: e!.inputLabels[item.code] ?? item.code }), href: path });
      }
      if (r!.missing.length === 0) add('app.noMissing', t('assistant.facts.noMissing'));
      suggestions = suggest('result', 'why');
      break;
    case 'scenarios':
      if (r!.status === 'computed')
        for (const [key, s] of Object.entries(e!.scenarios)) add(`scenario.${key}`, `${key}. ${s.title}: ${render(s.text, env!) ?? ''}`, resultLink(ctx, k!));
      else add('app.noResult', t('assistant.facts.noResult'));
      links.push(resultLink(ctx, k!));
      suggestions = suggest('whatToDo', 'why');
      break;
    case 'contact':
      for (const k2 of k ? [k] : []) {
        (k2.service?.contactPoints ?? []).forEach((p, i) => {
          const hours = (p.openingHours ?? []).map((h) => `${h.days} ${h.opens}–${h.closes}`).join('; ');
          add(`contact.${i}`, [p.name, p.telephone, p.description, hours].filter(Boolean).join('. '), explanationLink(ctx, k2));
          if (p.telephone) links.push({ label: t('assistant.links.call', { number: p.telephone }), href: `tel:${p.telephone.replace(/[^\d+]/g, '')}` });
        });
      }
      suggestions = suggest('result', 'whatToDo');
      break;
    case 'law':
      if (k?.service) {
        add('law.list', k.service.legalResources.map((l) => l.title).join('; '), explanationLink(ctx, k));
        if (k.result?.outcome) links.push({ label: t('assistant.links.basis'), href: `/regeling/${k.summary.identifier}/onderbouwing` });
      }
      suggestions = suggest('why', 'contact');
      break;
    case 'advice':
      add('app.noAdvice', t('assistant.facts.noAdvice'));
      (k?.service?.contactPoints ?? []).slice(0, 1).forEach((p) => {
        if (p.telephone) links.push({ label: t('assistant.links.call', { number: p.telephone }), href: `tel:${p.telephone.replace(/[^\d+]/g, '')}` });
      });
      suggestions = suggest('result', 'whatToDo');
      break;
    case 'outOfScope':
      add('app.outOfScope', t('assistant.facts.outOfScope', { list: serviceList(ctx) }));
      suggestions = suggest('about', 'result');
      break;
    default: {
      const found = search(question, ctx);
      if (found.length > 0) {
        facts.push(...found);
        found.forEach((f) => f.source && !links.some((l) => l.href === f.source!.href) && links.push(f.source));
        suggestions = suggest('result', 'why');
      } else {
        intent = 'unknown';
        const options = alternatives.filter((a) => SUGGESTABLE.includes(a));
        if (options.length > 0) {
          add('app.clarify', t('assistant.facts.clarify'));
          suggestions = suggest(...options);
        } else {
          add('app.unknown', t('assistant.facts.unknown', { list: serviceList(ctx) }));
          suggestions = suggest('about', 'result', 'contact');
        }
      }
    }
  }
  return { intent, facts, links, suggestions, scripted: facts.map((f) => f.text).join('\n\n') };
}
