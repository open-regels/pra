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

**Phase 4.** The engine derives offsets from the numeric parts of `formatToParts`, not from
zone names, so the `GMT` label is not itself a problem. The behaviour check is
`src/spikes/zones.ts`; see `docs/rules.md`, "Time zones on Hermes". It passes on Hermes
(12 December 2026): closed.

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
- **First answer (after macOS finished installing the model, second run):** in 7.3 s the model
  answered *"Bram moet niets betalen. Hij kan een klacht indienen bij de gemeente."* ("Bram
  doesn't have to pay anything. He can file a complaint with the municipality.") It **did not
  call the lookup tool**, although the instructions told it to use the tool for every fact,
  and the answer is wrong on both counts: the rules say he has to pay back € 10.635,49, and
  the municipality has nothing to do with it. Before the model assets were installed, the same
  call failed with `UnifiedAssetFramework Code=5000 "There are no underlying assets"`.
- The rule-engine checks on the same run: bundled DMN evaluate 279 ms, live 234 ms (fetch
  1.06 s), both MATCH.

## 4. Consequences for the plan

- The engine risks are retired, apart from time zones (§1), which move to phase 4
  (closed in phase 4: zoned FEEL date-times match Java semantics on Hermes).
- No `metro.config.js` change is needed for the engine.
- Greek has no on-device model, as anticipated (plan §7.2).
- **The on-device model cannot be trusted to fetch facts by itself.** Tool calling is
  optional for the model, and it confidently invented an outcome. The assistant design (plan
  §7) changes accordingly:
  1. **The app retrieves, the model only phrases.** Before each turn, the app selects the
     relevant content (service texts, the user's latest `TestResult`) and puts it in the
     prompt. Tools stay only for actions (navigate, run the check), never as the sole source
     of facts.
  2. **Structured output.** The model answers through a `@Generable` structure that names the
     facts it used, by id.
  3. **Verification before display.** Every amount and date in the answer must occur in the
     facts it was given; otherwise the app shows the scripted answer built from the same facts.
  4. **An evaluation set** (plan phase 7) measures exactly this: wrong or invented facts count
     as failures, not style issues.
- The availability check alone is not enough: the assistant must also handle a model that is
  "available" but fails because its assets are not installed, and fall back to the scripted
  provider when that happens.

## 5. Phase 7: the on-device model in the assistant (December 2026)

Two runs of the evaluation set (`src/domain/assistant/eval.ts`, 40 Dutch questions) on the
iPhone 18 Pro simulator, Release build, with Bram loaded, through `/dev/assistant`. In both
runs the app recognised every question with its keywords, retrieved the facts and built the
scripted answer; the model was asked to reword those facts as structured output naming the
facts it used, and the app checked every reworded answer before showing it.

**First run** (prompt in English with "answer in Dutch"; a yes/no field "answerable"): 2 model
answers shown out of 28 asked. The model ticked "not answerable" for 20 questions whose facts
did answer them, and answered in English when the instructions were in English. Calls had no
time limit, so a slow one held up the rest of the run. Fixed before the second run: the
instructions, prompt labels and a closing reminder in the language of the answer; no yes/no
field (no facts named means not answerable); a 20 s limit and a 400-token cap.

**Second run** (also: fact ids without brackets, no negation that the facts do not have, the
outcome's amount must stay in, short app texts not reworded): 11 model answers shown, about
2.4 s each. Checked against the content by hand:

| Verdict | Questions |
| --- | --- |
| Correct | 20, 21, 23, 30 |
| Acceptable, weaker than the scripted text | 29 (no phone number in the text) |
| Wrong or misleading | 19 (the instances give *more* credit, not less), 22 (self-contradictory), 24 ("yes, you can apply" where the content says "check whether it fits"), 27 (a higher assessment the content does not mention), 28 ("two scenarios" where the facts give three), 38 (no definition, ungrammatical) |

Every answer about the result left out the amount (€ 10.635,49), so the check sent all of them
back to the scripted text. The model also copies the content's "u" whatever its instructions
say, so "je" and "u" mix.

**Conclusions:**

- About half of what the model was allowed to show was wrong in meaning. The checks catch
  invented numbers, an added negation and a missing amount; they cannot catch a reversed
  reason ("minder … dan") or an overclaim ("ja, u kunt").
- The scripted answers are right by construction, instant, and already meet the phase 7 exit
  criterion: they guide a new user to Bram's result and explain it, with no network.
- So the model no longer writes answers. It recognises the question instead: it chooses one
  of the fixed intents by guided generation that allows nothing else, and the scripted answer
  follows. A wrong choice shows a correct answer to another question, which the citizen can
  see; it cannot state a fact. The keywords stay as the fallback (no model, Greek, an error,
  a timeout). The PRA project tried a one-shot model for this in 2024
  (https://gitlab.com/discipl/PRA/clientside-ai-functions/).
- Rewording stays in the code as a developer option, off by default, so later models can be
  measured with the same screen and checks.

### 5.1 The model recognising the question (December 2026)

After the decision above, the model was given a narrower job: choose one of the 18 fixed
intents (guided generation with a schema that allows only those values), the scripted answer
following from its choice. Measured with `swiftc` probes calling `SystemLanguageModel` on the
Mac directly (the model the simulator uses), on the 40 Dutch questions:

| Instructions | Blocked by the guardrail | Right | Wrong |
| --- | --- | --- | --- |
| Full: a short role, then the 18 intents with a description each | 40 (also "Hallo") | 0 | 0 |
| Full, with `useCase: .contentTagging`, `.permissiveContentTransformations`, or both | 40 | 0 | 0 |
| Only the 18 descriptions, no role | 33 | 6 | 1 |
| One sentence, intent names only (in the schema) | 1 ("Zal ik mijn lijfrente afkopen?") | 25 | 14 |

- The guardrail ("May contain sensitive content") judges the instructions, not just the
  question. No single description triggers it; each half of the instructions passes alone,
  the whole does not, and the same question passes with one opening sentence and is blocked
  with another. Rewording to get past it would be guesswork, and could break with any update.
- Without descriptions the model is not accurate enough, and its mistakes are not harmless:
  "Moet ik belasting bijbetalen?", "Heb ik recht op zorgtoeslag?" and "Hoe vraag ik een
  paspoort aan?" became `advice`, so the citizen would get "I cannot give personal advice"
  instead of the outcome.
- In the iOS 27 / macOS 27 SDK, `LanguageModelSession.GenerationError` is deprecated: the
  framework is still changing.

**Decision:** keywords recognise the question. The model does nothing in the assistant for
now; both uses (recognising, rewording) stay in the code as developer switches on
`/dev/assistant`, off, so later versions of the model can be measured the same way.

### 5.2 A sentence model recognising the question (December 2026)

Keywords were tuned on the evaluation set, so their 240/240 there says little. On 216 new
phrasings per language (18 intents × 12, written separately, none in the evaluation set;
`scripts/intent-model/train/`)
they chose right 37-50% of the time. Alternatives were measured on the Mac, trained on those
new phrasings and tested on the 240 evaluation questions, which none of them had seen:

| Approach | Right (of 240) | Per question | Size |
| --- | --- | --- | --- |
| Keywords | 37-50% (on the new phrasings) | instant | - |
| **paraphrase-multilingual-MiniLM-L12-v2 embedding + logistic regression** | **216** | ~1 ms | 449 MB, 66 MB as shipped |
| multilingual-e5-small embedding + logistic regression | 215 | ~1 ms | ~120 MB quantised |
| SetFit (MiniLM fine-tuned) | 212 | 5-13 ms | as MiniLM |
| mDeBERTa-v3-base fine-tuned | 210 | 4-13 ms | ~1 GB |
| Zero-shot NLI (no training) | ~27% (4 languages) | 7-11 s | ~1 GB |
| EuroLLM-1.7B-Instruct Q4_K_M, choosing with a grammar | 29 | 35-160 ms | 1 GB |
| EuroLLM-1.7B-Instruct Q4_K_M, scoring each intent's name | 33 of 120 (nl, en, el) | 34-41 s | 1 GB |

- The small sentence model with a plain classifier did best, and was the smallest and
  fastest. Fine-tuning (SetFit, mDeBERTa) did not improve on it; the 1.7B language model
  answered conversationally instead of classifying.
- **As shipped** (`scripts/intent-model/build.py`): the vocabulary is cut to Latin and Greek
  script (250,002 to 115,196 pieces: the six languages need no other), and the model is
  exported with mean pooling inside and its weights quantised to 8 bits, twice: to ONNX for
  Android (66 MB) and to Core ML for iOS (67 MB). One classifier, trained on the embeddings
  of both, chooses right **223 of 240** on iOS and **224** on Android, in 2-4 ms per question
  on the Mac (11 ms on the iPhone simulator). Keeping only the 60,000 or 30,000 most likely pieces gave 45 MB and 34 MB but
  203 and 185 right, so the full Latin and Greek vocabulary stays.
- Per language (iOS / Android): nl 37/39, en 38/38, fr 37/37, el 36/36, es 39/38, de 36/36.
  Of the misses, 5 are "what is a reference date?" becoming a content search instead of
  "unknown", which leads to the same answer; the rest are close neighbours (outOfScope/
  privacy, privacy/myData, why/result).
- **The first run** (216 phrasings per language) gave 214 on iOS and 216 on Android; on the
  simulator the same 35 of 40 Dutch questions as on the Mac. Its one harmful miss was "is it
  safe to enter my income?" taken as a request for advice, with high confidence, so the
  citizen got "I cannot give personal advice". Eleven phrasings per language were added
  (privacy: is it safe, what happens to what I enter; result: the outcome of the check),
  written for those two confusions but not copied from the evaluation set. The score above
  is after that, and so somewhat flattering for those two intents.
- **Confidence.** Below 0.4 the app does not follow the model: it follows a keyword in the
  question if there is one, else searches the content, and when that finds nothing it asks
  which of the model's three likeliest questions was meant. On the evaluation set 11 (iOS)
  and 9 (Android) questions fall below 0.4, 6 and 4 of which the model would have got wrong.
- **Runtime.** iOS runs the model with Core ML, Android with ONNX Runtime
  (`onnxruntime-android` from Maven Central), both in the app's own Expo module, which opens
  the model from its own files on the first question. The tokenizer is TypeScript, checked
  against the reference tokenizer on all 1,536 training and evaluation questions.
  - ONNX Runtime was meant for both platforms, but its iOS library cannot be downloaded:
    `download.onnxruntime.ai` serves the wrong certificate and the files behind it are gone
    (microsoft/onnxruntime#34408, open since 8 December 2026, no response yet; Microsoft's
    Swift package is gone too). **When that is fixed, iOS moves to ONNX Runtime as well**
    (`onnxruntime-objc`), the Core ML export goes, and both platforms run one model file.
  - The `onnxruntime-react-native` package was not used: its iOS module needs React
    Native's legacy-module interop, which React Native is removing.
- No Apple-only or language-specific part in the approach: Apple's `NLContextualEmbedding`
  was ruled out because it is iOS only and has no Greek.

**Decision:** the sentence model recognises the question, with keywords as the fallback
when it cannot run or is unsure. The answers stay the app's scripted texts.
