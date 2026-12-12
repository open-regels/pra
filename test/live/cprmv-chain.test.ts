// Live chain: IOU Operaton key lookup -> CPRMV acc /raw -> edge-rule-engine.
// Network-dependent, so it only runs with LIVE=1 (npm run test:live).
import { describe, expect, it } from 'vitest';

import { CprmvClient } from '../../src/infra/rules/cprmv-client';
import { OperatonKeyResolver } from '../../src/infra/rules/operaton-key-resolver';
import { bramExpected, bramInput, paPrognoseDmn } from '../../src/spikes/fixtures.generated';
import { runGolden } from '../../src/spikes/golden';

describe.runIf(process.env.LIVE)('live CPRMV chain', () => {
  it('fetches pa_prognose_2026 through CPRMV and evaluates Bram', async () => {
    const resolved = await new OperatonKeyResolver().resolve('pa_prognose_2026');
    const xml = await new CprmvClient().getRawDmn(resolved.cprmvId);
    expect(xml).toBe(paPrognoseDmn);
    expect(runGolden(xml, structuredClone(bramInput) as any, bramExpected).diffs).toEqual([]);
  }, 30_000);
});
