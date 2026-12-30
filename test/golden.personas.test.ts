import { describe, expect, it } from 'vitest';

import { runGolden } from '../src/spikes/golden';
import { dmnXml, expectedOf, goldenBramInput, inputFromTrace, PERSONAS, traceOf } from './helpers/trace';

describe('pa_prognose_2026: the four pa personas', () => {
  it('the input rebuilt from the Bram trace is the golden Bram input', () => {
    expect(inputFromTrace(traceOf('bram'))).toEqual(goldenBramInput());
  });

  it.each(PERSONAS)('%s: reproduces the pa outcome exactly', (persona) => {
    const report = runGolden(dmnXml(), inputFromTrace(traceOf(persona)), expectedOf(persona));
    expect(report.diffs).toEqual([]);
  });
});
