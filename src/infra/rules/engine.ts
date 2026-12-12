// DecisionEngine on edge-rule-engine. Parsing a DMN takes milliseconds, but it is still kept
// per publication, so repeated checks only evaluate.
import { parseDmn, type DmnModel } from 'edge-rule-engine';

import type { DecisionEngine, Evaluation, LoadedRules } from '@/domain/rules/ports';

const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

export class EdgeRuleEngine implements DecisionEngine {
  private parsed = new Map<string, DmnModel>();

  evaluate(rules: LoadedRules, inputs: Record<string, unknown>): Evaluation {
    const key = `${rules.publicationId}#${rules.xml.length}`;
    const t0 = now();
    let model = this.parsed.get(key);
    if (!model) {
      model = parseDmn(rules.xml);
      this.parsed.clear(); // one version at a time is enough
      this.parsed.set(key, model);
    }
    const t1 = now();
    // The engine may adjust what it is given; keep the caller's inputs untouched.
    const result = model.evaluateDecision(rules.decisionKey, structuredClone(inputs) as never);
    const t2 = now();
    return {
      output: (result.singleEntry() as Record<string, unknown> | null) ?? null,
      failures: result.failures.flatMap((f) => f.failures.map((x) => `${f.decision}: ${x.type} ${x.message}`)),
      parseMs: t1 - t0,
      evaluateMs: t2 - t1,
    };
  }
}
