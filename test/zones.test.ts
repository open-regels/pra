import { describe, expect, it } from 'vitest';

import { runZoneCheck } from '../src/spikes/zones';

describe('FEEL zoned date-times (reference for the Hermes check)', () => {
  it('evaluates IANA zones with Java semantics in Node', () => {
    const r = runZoneCheck();
    expect(r.failures).toEqual([]);
    expect(r.diffs).toEqual([]);
  });
});
