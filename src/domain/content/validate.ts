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

function summary(c: Checker, s: unknown, at: string) {
  if (!c.need(isObj(s), `${at}: object expected`)) return;
  const o = s as Obj;
  for (const k of ['id', 'identifier', 'title', 'description']) c.str(o, k, at);
  c.need(isObj(o.competentAuthority) && isStr(o.competentAuthority.name), `${at}.competentAuthority.name: text expected`);
  c.need(isDate(o.validFrom), `${at}.validFrom: date expected`);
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
  });
  table('inputLabels', (v, at) => c.need(isStr(v), `${at}: text expected`));
  table('parameterLabels', (v, at) => c.need(isStr(v), `${at}: text expected`));
  return c.problems;
}

export function checkBinding(doc: unknown): string[] {
  const c = new Checker();
  if (!isObj(doc)) return ['document: object expected'];
  c.str(doc, 'decisionKey', 'binding');
  c.str(doc, 'explains', 'binding');
  c.need(isObj(doc.inputs), 'inputs: object expected');
  c.need(isObj(doc.outputs) && isStr(doc.outputs.status), 'outputs.status: text expected');
  return c.problems;
}
