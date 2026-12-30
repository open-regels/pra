// Checks a published document before the app uses it. Content arrives from the network and
// can be edited without a new build, so a broken document must be refused (the app keeps its
// cached or bundled copy) rather than break a screen. Returns the problems found; [] is valid.

import { placeholders } from './render';
import type { TemplateLike } from './types';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

class Checker {
  problems: string[] = [];
  need(ok: boolean, what: string) {
    if (!ok) this.problems.push(what);
    return ok;
  }
  str(o: Obj, key: string, at: string) {
    return this.need(isStr(o[key]), `${at}.${key}: text expected`);
  }
}

const REVIEW = ['reviewed', 'draft', 'machine-translated'];
const FIELD_TYPES = ['date', 'boolean', 'euro', 'code', 'text'];

function summary(c: Checker, s: unknown, at: string) {
  if (!c.need(isObj(s), `${at}: object expected`)) return;
  const o = s as Obj;
  for (const k of ['id', 'identifier', 'title', 'description']) c.str(o, k, at);
  c.need(isObj(o.competentAuthority) && isStr(o.competentAuthority.name), `${at}.competentAuthority.name: text expected`);
  c.need(o.validFrom === undefined || isDate(o.validFrom), `${at}.validFrom: date expected`);
  c.need(o.validUntil === undefined || isDate(o.validUntil), `${at}.validUntil: date expected`);
  c.need(isObj(o.output) && isStr(o.output.decisionKey), `${at}.output.decisionKey: text expected`);
  for (const k of ['thematicAreas', 'lifeEvents']) c.need(o[k] === undefined || Array.isArray(o[k]), `${at}.${k}: list expected`);
}

function header(c: Checker, o: Obj, language: string) {
  c.need(o.language === language, `language: "${language}" expected, got ${JSON.stringify(o.language)}`);
  c.need(REVIEW.includes(o.reviewStatus as string), 'reviewStatus: unknown value');
}

export function checkCatalog(doc: unknown, language: string): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  header(c, doc, language);
  if (c.need(Array.isArray(doc.services), 'services: list expected')) (doc.services as unknown[]).forEach((s, i) => summary(c, s, `services[${i}]`));
  return c.problems;
}

export function checkService(doc: unknown, language: string): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  header(c, doc, language);
  summary(c, doc, 'service');
  if (c.need(Array.isArray(doc.contactPoints), 'contactPoints: list expected'))
    (doc.contactPoints as unknown[]).forEach((p, i) => c.need(isObj(p) && isStr(p.name), `contactPoints[${i}].name: text expected`));
  if (c.need(Array.isArray(doc.legalResources), 'legalResources: list expected'))
    (doc.legalResources as unknown[]).forEach((r, i) => c.need(isObj(r) && isStr(r.title) && isStr(r.uri), `legalResources[${i}]: title and uri expected`));
  return c.problems;
}

const isTemplate = (t: unknown): t is TemplateLike => isStr(t) || (isObj(t) && isStr(t.text) && (t.fallback === undefined || typeof t.fallback === 'string'));

const STATUS_KEYS = ['computed', 'indicative', 'missingData', 'notApplicable', 'error', 'rulesUnavailable'];

export function checkExplanation(doc: unknown, language: string): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  header(c, doc, language);
  c.str(doc, 'explains', 'explanation');
  const values: Obj = isObj(doc.values) ? doc.values : {};
  c.need(isObj(doc.values), 'values: object expected');
  // A value with a code table shows its codes only with format 'code'; otherwise the raw code appears.
  for (const [name, spec] of Object.entries(values))
    if (isObj(spec) && spec.codes !== undefined) {
      c.need(spec.format === 'code', `values.${name}: a code table needs format 'code'`);
      c.need(isObj(doc.codes) && isObj((doc.codes as Obj)[spec.codes as string]), `values.${name}: unknown code table ${String(spec.codes)}`);
    }
  c.need(isObj(doc.codes), 'codes: object expected');

  // Every template must be a text, and name only values the document defines: an unknown
  // placeholder would never fill, and the reader would only ever see the fallback.
  const template = (t: unknown, at: string) => {
    if (!isTemplate(t)) return void c.need(false, `${at}: text expected`);
    for (const p of placeholders(t)) c.need(p in values, `${at}: unknown value {${p}}`);
  };
  const table = (key: string, each: (v: unknown, at: string) => void) => {
    const t = doc[key];
    if (!isObj(t)) return void c.need(false, `${key}: object expected`);
    for (const [k, v] of Object.entries(t)) each(v, `${key}.${k}`);
  };

  c.str(doc, 'resultTitle', 'explanation');
  if (isObj(doc.summary) && isStr(doc.summary.output) && isObj(doc.summary.texts))
    for (const [k, v] of Object.entries(doc.summary.texts)) template(v, `summary.texts.${k}`);
  else c.need(false, 'summary: output and texts expected');
  if (c.need(Array.isArray(doc.sections), 'sections: list expected'))
    (doc.sections as unknown[]).forEach((s, i) => c.need(isObj(s) && isStr(s.id) && isStr(s.title) && isStr(s.body), `sections[${i}]: id, title and body expected`));
  table('status', (v, at) => c.need(isObj(v) && isStr(v.title) && isStr(v.body), `${at}: title and body expected`));
  if (isObj(doc.status)) for (const k of STATUS_KEYS) c.need(k in doc.status, `status.${k}: missing`);
  table('scope', template);
  table('reasons', template);
  table('missing', template);
  if (c.need(Array.isArray(doc.steps), 'steps: list expected'))
    (doc.steps as unknown[]).forEach((s, i) => {
      if (c.need(isObj(s) && isStr(s.id) && isStr(s.title), `steps[${i}]: id and title expected`)) template((s as Obj).text, `steps[${i}].text`);
    });
  table('scenarios', (v, at) => {
    if (c.need(isObj(v) && isStr(v.title), `${at}.title: text expected`) && (v as Obj).text !== undefined) template((v as Obj).text, `${at}.text`);
  });
  table('actions', (v, at) => {
    if (!c.need(isObj(v) && isStr(v.title), `${at}.title: text expected`)) return;
    template((v as Obj).text, `${at}.text`);
  });
  table('rules', (v, at) => {
    if (!c.need(isObj(v) && isStr(v.description) && typeof v.legalBasis === 'string', `${at}: description and legalBasis expected`)) return;
    if ((v as Obj).outcome !== undefined) template((v as Obj).outcome, `${at}.outcome`);
    const articles = (v as Obj).articles;
    if (articles !== undefined && c.need(Array.isArray(articles), `${at}.articles: list expected`))
      (articles as unknown[]).forEach((a, i) => c.need(isObj(a) && isStr(a.title) && isStr(a.uri), `${at}.articles[${i}]: title and uri expected`));
  });
  table('inputLabels', (v, at) => c.need(isStr(v), `${at}: text expected`));
  table('parameterLabels', (v, at) => c.need(isStr(v), `${at}: text expected`));
  return c.problems;
}

function scheme(doc: unknown, language: string, each: (c: Checker, o: Obj, at: string) => void): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  header(c, doc, language);
  c.str(doc, 'title', 'scheme');
  if (!c.need(Array.isArray(doc.concepts), 'concepts: list expected')) return c.problems;
  const seen = new Set<string>();
  (doc.concepts as unknown[]).forEach((x, i) => {
    const at = `concepts[${i}]`;
    if (!c.need(isObj(x), `${at}: object expected`)) return;
    const o = x as Obj;
    for (const k of ['id', 'identifier', 'title']) c.str(o, k, at);
    c.need(!seen.has(o.identifier as string), `${at}.identifier: duplicate`);
    seen.add(o.identifier as string);
    each(c, o, at);
  });
  return c.problems;
}

const optionalStr = (c: Checker, o: Obj, k: string, at: string) => c.need(o[k] === undefined || isStr(o[k]), `${at}.${k}: text expected`);

export const checkThemes = (doc: unknown, language: string) =>
  scheme(doc, language, (c, o, at) => {
    c.str(o, 'icon', at);
    optionalStr(c, o, 'sector', at);
  });

export function checkLifeEvents(doc: unknown, language: string): string[] {
  const problems = scheme(doc, language, (c, o, at) => {
    for (const k of ['description', 'icon', 'broader', 'page']) optionalStr(c, o, k, at);
    c.need(o.featured === undefined || typeof o.featured === 'boolean', `${at}.featured: true or false expected`);
  });
  if (problems.length > 0) return problems;
  // A broader life event must be in the same list, so the app can group under it.
  const concepts = (doc as { concepts: Obj[] }).concepts;
  const ids = new Set(concepts.map((o) => o.id));
  concepts.forEach((o, i) => {
    if (o.broader !== undefined && !ids.has(o.broader)) problems.push(`concepts[${i}].broader: not in this list`);
  });
  return problems;
}

export function checkBinding(doc: unknown): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  c.str(doc, 'decisionKey', 'binding');
  c.str(doc, 'explains', 'binding');
  c.need(isObj(doc.inputs), 'inputs: object expected');
  c.need(isObj(doc.outputs) && (isStr(doc.outputs.status) || isStr(doc.outputs.inScope)), 'outputs: status or inScope expected');
  if (isObj(doc.outputs) && isStr(doc.outputs.status)) c.need(isObj(doc.outputs.statusMap), 'outputs.statusMap: object expected');
  if (doc.decisions !== undefined)
    c.need(Array.isArray(doc.decisions) && doc.decisions.length > 0 && doc.decisions.every(isStr), 'decisions: list of decision keys expected');
  if (doc.fields !== undefined && c.need(Array.isArray(doc.fields), 'fields: list expected'))
    (doc.fields as unknown[]).forEach((f, i) => {
      const at = `fields[${i}]`;
      if (!c.need(isObj(f) && isStr(f.id), `${at}.id: text expected`)) return;
      const o = f as Obj;
      c.need(FIELD_TYPES.includes(o.type as string), `${at}.type: one of ${FIELD_TYPES.join(', ')} expected`);
      if (o.type === 'code') c.need(Array.isArray(o.options) && o.options.length > 0 && o.options.every(isStr), `${at}.options: list expected`);
    });
  return c.problems;
}
