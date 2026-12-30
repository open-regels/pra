# Rules on the device

How a check runs (plan §4 and §5), as built in phase 4.

```
My Data ─► DecisionBinding ─► DMN inputs ─┐
                                          ├─► edge-rule-engine ─► output ─► TestResult
Operaton (key → version) ─► CPRMV /raw ───┘      (cached DMN)
```

| Piece | Where |
| --- | --- |
| `Model`, `ModelSearchEngine`, contexts | `src/domain/model.ts` |
| `DecisionBinding` format | `src/domain/rules/binding.ts` |
| Mapper (My Data → inputs, payer aliases, reference date) | `src/domain/rules/mapper.ts` |
| `TestResult` and output interpretation | `src/domain/rules/test-result.ts` |
| `RuleSource`, `DecisionEngine` interfaces | `src/domain/rules/ports.ts` |
| CPRMV rule source with cache | `src/infra/rules/cprmv-rule-source.ts`, `kv-rule-cache.ts` |
| Engine adapter | `src/infra/rules/engine.ts` |
| Network allowlist and timeout | `src/infra/http.ts` |
| The pa binding | `BIND_loonheffingen-pa_…` of `loonheffingen-pa` in the service model repository; offline: `src/infra/content/repository.seed.json` |
| Wiring | `src/infra/services.ts` |

## The binding

The binding is JSON that comes with the service content (phase 5 publishes it with the
register), so another service needs content, not an app release. Its `inputs` mirror the
DMN's input structure; every leaf names where its value comes from: a My Data field by
catalogue code (`{ "field": "D02" }`), a source's own id or herkomst inside the income
collection, a system value (`peildatum`, `taxYear`), the completeness confirmation, or a
what-if option. `outputs` names the paths in the decision output that make up the
`TestResult`: status and its mapping to the card states, missing data, reasons, scope,
actions and the trace.

Choices for `pa_prognose_2026`:

- **No required fields.** The DMN reports missing data itself, per D-code and per source
  (`F12.ontbrekend`), even for completely empty input. The binding can mark fields
  `"required"` for services whose DMN doesn't, and the engine is then not called while they
  are empty.
- **Empty stays null, never 0** (pa's rule): the DMN treats a missing amount differently
  from a zero one.
- **Reference date (`peildatum`).** The user's own data refers to today. A demo profile
  carries the date of pa's mock extract (31 August 2026), so the demo reproduces pa
  exactly. Bram's balance doesn't depend on it; the monthly amount in scenario B and the
  instalments in scenario C do, because they spread over the remaining months.
- **Payer aliases.** As in pa's `invoer.js`: `P1`, `P2`, … over the sources sorted by id;
  registry sources with the same payer name share an alias; a source the citizen reported
  is always its own payer. Payer names never reach the engine.

### Open point: the binding repeats what the DMN implies

The field part of the binding (`"geboortedatum": { "field": "D02" }`) restates the DMN's
input structure, because the DMN doesn't declare it in a form the app can read:

- `pa_prognose_2026` declares `persoon` with no type and has no `itemDefinition`s.
- The components (`persoon.geboortedatum`) exist only in FEEL expressions.
- The link to the catalogue code appears only as prose in the input's `description`
  ("geboortedatum (D02), …") and in the missing-data rule
  (`{ code: "D02", ontbreekt: persoon.geboortedatum = null }`).

In the app, D02 is defined once, service-independent, in the field catalogue
(`src/domain/mydata/catalogue.ts`: a date, in the person section; its `concept` is
documentation only). The binding connects it to one DMN's name for it, and the labels are
in the i18n catalogues. A My Data record holds only values under D02, with provenance.

Recommendation, recorded for the CPRMV service register proposal (plan §6.2): published
DMNs declare typed `itemDefinition`s for their inputs, each component tagged with its data
concept (a URI for D02). The field part of a binding is then generated from the DMN and
checked against it.

Until then, `test/rules.test.ts` checks that every input path the binding fills is read
somewhere in the DMN's FEEL. On 12 December 2026 that found two inputs `pa_prognose_2026`
accepts but never reads:

- `persoon.fiscalePartner` (D20) is listed in the input's description, but no rule uses it.
- `bronnen.bijzondereUitkeringen` (D13): per F04, special payments are already included in
  D11, so D13 is information only.

The binding still passes both, as pa's API does (the golden tests compare whole inputs),
and the test lists them as known exceptions, so a DMN change shows up there. Two questions
follow for pa and for phase 6:

- Should the check ask the user for D20 and D13 at all?
- Should D13 have a hint that it is part of D11, so nobody adds it twice?

Typed inputs with data concepts would make this visible in the DMN itself.

## Status

| DMN | `TestResult.status` | Card |
| --- | --- | --- |
| `F01.binnenScope = false` | `notApplicable` | red |
| `NIET_BEREKENBAAR`, or anything missing | `missingData` | orange |
| `BEREKEND`, `INDICATIEF` | `computed` (`indicative` for `INDICATIEF`) | green |
| no output, or rules unavailable | `error` | – |

`Model.test` never throws. Without a network and without a cached DMN, the result is an
`error` with `error: 'rulesUnavailable'`, which the screens turn into "rules cannot be
retrieved now".

## Retrieval and cache

- **First use** resolves the latest version of the decision key at the IOU Operaton (two
  GETs, no personal data), then fetches the DMN unchanged through CPRMV acc `/raw` and checks
  that the body is DMN XML (CPRMV reports errors as HTTP 200).
- **The cache** keeps the XML with its version, publication id, `fetchedAt` and `checkedAt`
  in the plain kv-store: rules are public, and this way they load before the app is
  unlocked.
- **Re-checks** happen at most once a day: if the version is unchanged only `checkedAt`
  moves; a new version is downloaded. `ModelSearchEngine.checkForModelUpdates()` forces the
  check.
- **Offline**, the cache is used however old it is.
- **Network** goes through `safeFetch`: only `operaton.open-regels.nl` and
  `acc.cprmv.open-regels.nl`, a 15 s timeout, no credentials.

## Time zones on Hermes

Phase 0 saw `Intl` report `GMT` for Europe/Amsterdam in 1970 where Node reports `GMT+1`.
The engine computes zone offsets from the numeric parts of `formatToParts`, not from zone
names, so phase 4 checks the behaviour itself: `src/spikes/zones.ts` evaluates eight zoned
FEEL date-times (summer and winter offsets, Athens, a daylight-saving gap and overlap, the
instant difference, the local date) against Java semantics. Node passes
(`test/zones.test.ts`), and so does Hermes: all eight values match on the iPhone 18 Pro
simulator (Hermes 260318099.0.5, 12 December 2026; Settings → For developers → Technical
checks, "FEEL zones"). The follow-up from phase 0 is closed; no change to
`edge-rule-engine` is needed.

## Tests

- `test/rules.test.ts`:
  - each demo profile maps to exactly pa's input, rebuilt from pa's traces;
  - each persona's check reproduces pa's outcome from My Data;
  - status mapping, scope, missing data and an edited lijfrente;
  - the cache and offline behaviour;
  - the network allowlist.
- `test/golden.personas.test.ts`: the four pa traces straight through the engine.
- `npm run test:live`: the live chain, Operaton → CPRMV acc → engine.
