// DecisionEngine on edge-rule-engine. Parsing a DMN takes milliseconds, but it is still kept
// per publication, so repeated checks only evaluate.
import { parseDmn, type DmnModel } from 'edge-rule-engine';

import type { DecisionEngine, Evaluation, LoadedRules } from '@/domain/rules/ports';

const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

export class EdgeRuleEngine implements DecisionEngine {
  private parsed = new Map<string, DmnModel>();

  evaluate(rules: LoadedRules, inputs: Record<string, unknown>, decisions?: string[]): Evaluation {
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
    const run = (key: string) => model!.evaluateDecision(key, structuredClone(inputs) as never);
    const failuresOf = (r: ReturnType<typeof run>) => r.failures.flatMap((f) => f.failures.map((x) => `${f.decision}: ${x.type} ${x.message}`));
    let output: Record<string, unknown> | null;
    const failures: string[] = [];
    if (!decisions) {
      const result = run(rules.decisionKey);
      output = (result.singleEntry() as Record<string, unknown> | null) ?? null;
      failures.push(...failuresOf(result));
    } else {
      // Several decisions: one output, by output name. A decision without a result leaves the
      // whole output null, as a single decision without a result does.
      output = {};
      for (const key of decisions) {
        const result = run(key);
        failures.push(...failuresOf(result));
        const entry = result.singleResult();
        if (!entry) {
          output = null;
          break;
        }
        Object.assign(output, entry);
      }
    }
    const t2 = now();
    return { output, failures, parseMs: t1 - t0, evaluateMs: t2 - t1 };
  }
}
