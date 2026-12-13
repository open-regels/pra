// TestResult (plan §4.2): what one check of a service says, built from the decision output
// through the binding's output spec. Texts are not here: codes are explained by the
// service's explanation content.

import type { OutputSpec } from './binding';
import type { MissingItem } from './mapper';
import type { Evaluation, LoadedRules } from './ports';

/** The 2024 card states: green, orange, red; plus the check could not run. */
export type TestStatus = 'computed' | 'missingData' | 'notApplicable' | 'error';

export type CodeItem = { code: string; sourceId?: string };
export type TraceStep = { decision: string; value: unknown };

export type TestResult = {
  serviceId: string;
  status: TestStatus;
  /** The DMN's own status code (e.g. INDICATIEF). */
  dmnStatus: string | null;
  /** The outcome is an indication, not a final figure. */
  indicative: boolean;
  /** The outcome asks the citizen to act (binding `attention`); only for a computed result. */
  attention: boolean;
  /** The whole decision output; screens read the parts they show (scenarios, amounts). */
  outcome: Record<string, unknown> | null;
  missing: CodeItem[];
  reasons: CodeItem[];
  scopeReason: string | null;
  actions: string[];
  trace: TraceStep[];
  /** Engine failures, for the developer screen; not shown to users. */
  failures: string[];
  rules: { decisionKey: string; version: number; origin: LoadedRules['origin']; fetchedAt: string; publicationId: string } | null;
  /** The reference date the check used. */
  peildatum: string;
  evaluatedAt: string;
  timings: { rulesMs: number; parseMs: number; evaluateMs: number };
  error?: string;
};

/** Reads a dot path ("F12.status") from an output. */
export function at(output: unknown, path: string | undefined): unknown {
  if (!path) return undefined;
  return path.split('.').reduce<unknown>((v, k) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), output);
}

const codeItems = (v: unknown): CodeItem[] =>
  Array.isArray(v)
    ? v.flatMap((x) =>
        x && typeof x === 'object' && typeof (x as { code?: unknown }).code === 'string'
          ? [{ code: (x as { code: string }).code, ...((x as { bronId?: string }).bronId ? { sourceId: (x as { bronId: string }).bronId } : {}) }]
          : typeof x === 'string'
            ? [{ code: x }]
            : [],
      )
    : [];

const sameItem = (a: CodeItem, b: CodeItem) => a.code === b.code && a.sourceId === b.sourceId;

/** Interprets a decision output. `preMissing`: required fields the mapper found empty. */
export function interpret(
  spec: OutputSpec,
  evaluation: Evaluation,
  preMissing: MissingItem[],
): Pick<TestResult, 'status' | 'dmnStatus' | 'indicative' | 'attention' | 'outcome' | 'missing' | 'reasons' | 'scopeReason' | 'actions' | 'trace' | 'failures'> {
  const out = evaluation.output;
  const dmnStatusRaw = at(out, spec.status);
  const dmnStatus = typeof dmnStatusRaw === 'string' ? dmnStatusRaw : null;
  const missing = [...preMissing];
  for (const m of codeItems(at(out, spec.missing))) if (!missing.some((x) => sameItem(x, m))) missing.push(m);

  let status: TestStatus;
  if (out === null) status = 'error';
  else if (at(out, spec.inScope) === false) status = 'notApplicable';
  else if (dmnStatus && spec.statusMap?.[dmnStatus]) status = spec.statusMap[dmnStatus];
  else if (!spec.status && spec.inScope && at(out, spec.inScope) === true) status = 'computed';
  else status = missing.length > 0 ? 'missingData' : 'error';
  if (status === 'computed' && missing.length > 0) status = 'missingData';

  const scope = at(out, spec.scopeReason);
  const actions = at(out, spec.actions);
  return {
    status,
    dmnStatus,
    indicative: dmnStatus !== null && (spec.indicative ?? []).includes(dmnStatus),
    attention: status === 'computed' && !!spec.attention && spec.attention.values.includes(String(at(out, spec.attention.path))),
    outcome: out,
    missing,
    reasons: codeItems(at(out, spec.reasons)),
    scopeReason: typeof scope === 'string' ? scope : null,
    actions: Array.isArray(actions) ? actions.filter((a): a is string => typeof a === 'string') : [],
    trace: (spec.trace ?? []).map((k) => ({ decision: k, value: at(out, k) ?? null })),
    failures: evaluation.failures,
  };
}
