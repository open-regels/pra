// Phase 4 follow-up from docs/spikes.md: do FEEL date-times with an IANA zone evaluate the
// same on Hermes as on Node? One literal-expression decision with zoned values; the
// expected strings are Java/Operaton semantics, which Node reproduces (test/zones.test.ts).
import { parseDmn } from 'edge-rule-engine';

const DMN = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/" id="zones" name="zones" namespace="https://open-regels.nl/pra/zones">
  <decision id="zones" name="zones">
    <variable name="zones"/>
    <literalExpression>
      <text>{
        winter1970: string(date and time("1970-01-01T00:00:00@Europe/Amsterdam").time offset),
        summer2026: string(date and time("2026-07-01T12:00:00@Europe/Amsterdam").time offset),
        winter2026: string(date and time("2026-12-12T12:00:00@Europe/Amsterdam").time offset),
        athens2026: string(date and time("2026-07-01T12:00:00@Europe/Athens").time offset),
        instantDiff: string(date and time("2026-07-01T12:00:00@Europe/Amsterdam") - date and time("2026-07-01T12:00:00Z")),
        dstGap: string(date and time("2026-03-29T02:30:00@Europe/Amsterdam")),
        dstOverlap: string(date and time("2026-10-25T02:30:00@Europe/Amsterdam").time offset),
        sameDay: date(date and time("2026-12-31T23:30:00@Europe/Amsterdam")) = date("2026-12-31")
      }</text>
    </literalExpression>
  </decision>
</definitions>`;

export const ZONE_EXPECTED: Record<string, unknown> = {
  winter1970: 'PT1H',
  summer2026: 'PT2H',
  winter2026: 'PT1H',
  athens2026: 'PT3H',
  instantDiff: '-PT2H',
  dstGap: '2026-03-29T03:30:00@Europe/Amsterdam',
  dstOverlap: 'PT2H',
  sameDay: true,
};

export function runZoneCheck(): { ok: boolean; actual: Record<string, unknown> | null; diffs: string[]; failures: string[] } {
  const r = parseDmn(DMN).evaluateDecision('zones', {});
  const actual = (r.singleEntry() as Record<string, unknown> | null) ?? null;
  const diffs = Object.entries(ZONE_EXPECTED)
    .filter(([k, v]) => actual?.[k] !== v)
    .map(([k, v]) => `${k}: got ${JSON.stringify(actual?.[k])}, want ${JSON.stringify(v)}`);
  const failures = r.failures.flatMap((f) => f.failures.map((x) => `${f.decision}: ${x.message}`));
  return { ok: diffs.length === 0 && failures.length === 0, actual, diffs, failures };
}
