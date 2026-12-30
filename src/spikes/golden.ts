// Phase 0 spike: run the Bram case through edge-rule-engine and compare with pa's fixture.
// Plain TypeScript with no React or Expo imports, so Vitest and the app share it.
import { parseDmn } from 'edge-rule-engine';

export type GoldenReport = {
  match: boolean;
  diffs: string[];
  warnings: string[];
  parseMs: number;
  evaluateMs: number;
  summary: { saldoA?: number; soortA?: string; saldoB?: number; saldoC?: number };
};

const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

/** Compares every field present in `expected` (extra fields in `actual` are ignored). */
export function diff(actual: unknown, expected: unknown, path = '$', out: string[] = []): string[] {
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (Math.abs(actual - expected) > 1e-9) out.push(`${path}: got ${actual}, want ${expected}`);
  } else if (expected !== null && typeof expected === 'object') {
    if (actual === null || typeof actual !== 'object') {
      out.push(`${path}: got ${JSON.stringify(actual)}, want an object`);
      return out;
    }
    for (const [k, v] of Object.entries(expected)) {
      diff((actual as Record<string, unknown>)[k], v, `${path}.${k}`, out);
    }
  } else if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    out.push(`${path}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);
  }
  return out;
}

export function runGolden(
  dmnXml: string,
  input: Record<string, unknown>,
  expected: Record<string, unknown>,
  decisionKey = 'pa_prognose_2026',
): GoldenReport {
  const t0 = now();
  const model = parseDmn(dmnXml);
  const t1 = now();
  const result = model.evaluateDecision(decisionKey, input);
  const t2 = now();

  const actual = result.singleEntry() as Record<string, any> | null;
  const diffs = diff(actual, expected);
  const warnings = result.failures.flatMap((f) =>
    f.failures.map((x) => `${f.decision}: ${x.type} ${x.message}`),
  );
  const s = actual?.scenarios ?? {};
  return {
    match: diffs.length === 0,
    diffs,
    warnings,
    parseMs: t1 - t0,
    evaluateMs: t2 - t1,
    summary: {
      saldoA: s.A?.saldo,
      soortA: s.A?.soort,
      saldoB: s.B?.saldo,
      saldoC: s.C?.saldo,
    },
  };
}
