import { describe, expect, it } from 'vitest';

import { bramExpected, bramInput, paPrognoseDmn } from '../src/spikes/fixtures.generated';
import { runGolden } from '../src/spikes/golden';

describe('pa_prognose_2026 on edge-rule-engine', () => {
  it('reproduces the pa fixture for Bram exactly', () => {
    const report = runGolden(paPrognoseDmn, structuredClone(bramInput) as any, bramExpected);
    expect(report.diffs).toEqual([]);
    expect(report.summary).toEqual({ saldoA: 10635.49, soortA: 'BIJBETALEN', saldoB: 8555.97, saldoC: 0 });
  });
});
