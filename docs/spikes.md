# Phase 0 — spike results

Run on 12 December 2026, with a Release build (JavaScript bundle embedded, Hermes) on the
iPhone 18 Pro simulator (iOS 27.0), on an M3 Mac with 16 GB running macOS 27.2.1. The screen
is `src/app/index.tsx`; it runs everything below when you tap "Voer de checks uit".

## 1. Hermes runtime (the engine risks from the plan, §9)

| Check | Result |
| --- | --- |
| `\p{L}` Unicode property regex (FEEL lexer) | **ok** |
| `performance.timeOrigin` (`now()`, `today()`) | **present** (`number`) |
| `Intl.DateTimeFormat` with `timeZone` + `formatToParts` | runs, but `Europe/Amsterdam` at 1 January 1970 reports `GMT` where Node reports `GMT+1` |
| Engine | Hermes 260318099.0.5 |

**Follow-up for phase 4.** The time-zone result suggests Hermes may not apply IANA zone
offsets the way Node does. The Bram decision uses no zoned date-times, so it is unaffected, but
FEEL `date and time` values with a zone could evaluate differently on the phone. Phase 4 adds
a Hermes check of the engine's zone functions (`src/feel/zones.ts` in `edge-rule-engine`); if
they differ, the fix goes upstream as a pull request to `edge-rule-engine`.

## 2. Bram on the device

| Run | Outcome | Parse | Evaluate |
| --- | --- | --- | --- |
| Bundled DMN (`test/fixtures/pa`) | **MATCH** with `uitkomst-bram.json`: A BIJBETALEN € 10.635,49 · B € 8.555,97 · C € 0,00 | 12 ms | 188 ms |
| Live: IOU Operaton v2 via CPRMV acc `/raw` | **MATCH**, same amounts; 57,127 bytes, identical to the bundled copy | 7 ms | 198 ms |

- Evaluating on Hermes takes about 4× as long as in Node (≈50 ms), inside the 100–250 ms the
  plan estimated. A short progress state on the check screen is enough; no worker is needed.
- Fetching took 1.7 s (two Operaton GETs and one CPRMV GET over the simulator's network). That
  happens once; afterwards the DMN comes from the cache.
- The 3 warnings are the same non-fatal `NO_VARIABLE_FOUND 'item'` / `NO_CONTEXT_ENTRY_FOUND`
  messages as in Node and Operaton.
- Metro resolved `edge-rule-engine`'s `import`-only `exports` map without configuration.

The same checks run in Node: `npm test` (golden test, offline) and `npm run test:live` (the live
chain).

## 3. On-device model (Apple Foundation Models)

- The local module `modules/pra-assistant` compiles against the iOS 27 SDK and loads.
- `SystemLanguageModel.default` reports **24 supported languages, including Dutch; Greek is
  not supported.** As the plan anticipated, the Greek UI will use the scripted assistant.
- **First answer: not yet obtained.** The model reported itself available, but `respond`
  failed with `UnifiedAssetFramework Code=5000 "There are no underlying assets … for asset set
  com.apple.modelcatalog"`, while macOS was still finishing the Apple Intelligence install
  ("Siri wordt bijgewerkt"). This section is completed when that has finished.

## 4. Consequences for the plan

- The engine risks are retired, apart from time zones (§1), which move to phase 4.
- No `metro.config.js` change is needed for the engine.
- Greek has no on-device model, as anticipated (plan §7.2).
- The availability check alone is not enough: the assistant must also handle a model that is
  "available" but fails because its assets are not installed, and fall back to the scripted
  provider when that happens.
