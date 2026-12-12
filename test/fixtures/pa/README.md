# Fixtures from open-regels/pa

Copied unchanged from [open-regels/pa](https://github.com/open-regels/pa), branch `acc`, commit
`4634679326b9fb23d78ec259d74bfb5cbd0711e1` (11 December 2026, release 2026.12.0). EUPL-1.2.

| File | Source in pa |
| --- | --- |
| `pa_prognose_2026.dmn` | `dmn/pa_prognose_2026.dmn`. Byte-identical to version 2 of `pa_prognose_2026` on the IOU Operaton, as served by CPRMV acc `/raw` on 12 December 2026. |
| `bram.expected.json` | `api/test/fixtures/uitkomst-bram.json`: the expected output of decision `pa_prognose_2026` for Bram. |
| `bram.input.json` | Not a file in pa. The DMN input pa's API builds for Bram after the walkthrough (lijfrente added, list confirmed complete), derived from `api/src/mock/scenarios.js`, `api/src/sources/gegevens.js` and `api/src/operaton/invoer.js`, and checked against `api/test/dmn/traces/bram.json`. |

When pa changes the DMN or the fixtures, copy them again and update the commit above.
`scripts/gen-fixtures.mjs` turns these files into `src/spikes/fixtures.generated.ts` so the
app can run the golden check without network.
