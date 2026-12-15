# PRA app — build plan

**Status:** proposal, 12 December 2026. Nothing below is built yet.

The Persoonlijke Regelingen Assistent (PRA, "Personal Regulation Assistant") is a mobile
app that helps a citizen find out which government services and arrangements ("regelingen")
apply to them. It does that **on the phone, with the person's own data, which never leaves
the device**. The 2024 project ended as a prototype. This plan rebuilds it as an iOS app
first, with Android support at no extra architectural cost. The new app:

- keeps the 2024 functional design and the pixel-level design system (NL Design System-based);
- evaluates official DMN decision models **on the device** with
  [edge-rule-engine](https://github.com/open-regels/edge-rule-engine);
- retrieves those models **through the CPRMV API** from the IOU Operaton 2.1.5 server, when
  they are first needed;
- gets everything else it shows about a service (description, explanation, contact details)
  from a **service register and explanation publication**. CPRMV does not offer that yet, so
  the app is built against a planned contract, with a stand-in until CPRMV implements it;
- offers an **assistant that runs on the device** (Apple Foundation Models on iOS);
- starts in six languages: Dutch, English, French, Greek, Spanish and German;
- is locked behind a PIN and Face ID / Touch ID / fingerprint;
- can be installed by testers on their own phone, through TestFlight and an Android
  internal-distribution link.

The demonstration case is **Bram**, from [open-regels/pa](https://github.com/open-regels/pa):
a pensioner with income from four sources. The tax withheld at each source is too low, so
without action he will have to pay back about €10,600 in 2027.

---

## 1. What the research established

The sources are the five 2024 documents in `design2024/`, the public GitLab group
`discipl/PRA` (including work item #486), the public design-system repository and Storybook,
the `edge-rule-engine` and `cprmv` repositories, and `open-regels/pa` (branch `acc`). The
detailed notes are not kept in this repository. The findings that shape this plan are:

### 1.1 The rule chain works end to end, today

Verified on 12 December 2026 against the live services:

1. `GET https://operaton.open-regels.nl/engine-rest/decision-definition?key=pa_prognose_2026&latestVersion=true`
   returns version 2, deployment `f59b56f7-f4cc-11f1-938d-9ede454954c0`.
2. `GET …/engine-rest/deployment/{deploymentId}/resources` returns resource
   `f59b56f9-f4cc-11f1-938d-9ede454954c0` (`pa_prognose_2026.dmn`).
3. `GET https://acc.cprmv.open-regels.nl/raw/DMN1.3_{deploymentId}R{resourceId}_2026-01-01_1`
   returns the DMN XML (57 KB, 0.23 s). It is byte-for-byte identical to
   `pa/dmn/pa_prognose_2026.dmn`.
4. `edge-rule-engine` 0.1.0 parses it in 5 ms and evaluates `pa_prognose_2026` for Bram in
   about 50 ms (Node). **Every field of the expected outcome in
   `pa/api/test/fixtures/uitkomst-bram.json` matches.** The two warnings it reports
   (`NO_VARIABLE_FOUND 'item'`) are non-fatal; the same filter expressions produce them in
   Operaton.

So the hardest functional risk, whether this DMN (18 decisions written as large FEEL
expressions with `partial`, `sort` lambdas, `context put` and so on) runs off-server, is
retired. What remains is whether it behaves the same on **Hermes**, React Native's JavaScript
engine (see §9).

### 1.2 Points that constrain the design

| Finding | Consequence |
| --- | --- |
| CPRMV can only address a DMN by Operaton deployment id + resource id. "Reference by name" is roadmap item 0.4.4. | The app resolves decision key → ids itself through Operaton's public REST API (two GETs) until CPRMV offers it. This is isolated in one class so it disappears when 0.4.4 lands. |
| CPRMV reports errors as **HTTP 200** with a JSON body. | The client checks that the body is DMN XML, not just the status code. |
| CPRMV has no CORS (preflight answers 405). | Irrelevant for the native app. It matters only if an Expo Web build is ever wanted. |
| CPRMV has no service-register, explanation or contact endpoint. The vocabulary has the terms (`cpsv:PublicService` via `cprmv:isOutputOf`, `ServiceRegister`, `ServiceCatalog`, `AcknowledgedService`, `Explanation`); `ServiceRegister.py` is a stub; `/rules` returns a hard-coded Flevoland placeholder for every service. | We specify the endpoints (§6), build the app against that contract, and serve a stand-in from this repository. The proposal goes to the CPRMV maintainers as a separate pull request, only when you say so. |
| `edge-rule-engine` is ES-module only and not on npm. | Install from its GitHub release tarball. Metro must resolve a package whose `exports` has only an `import` condition. |
| The 2024 architecture: on-device and offline. Servers only deliver content; personal data leaves the device only on explicit consent (applying, contact). | Kept as the leading principle. No backend stores personal data, and none is built. |
| Work item #486 has a class diagram (PlantUML in the 14 February 2024 refinement note, and the appendix of the end-of-project architecture). | It becomes the domain layer (§4), keeping its class names so the 2024 documents stay readable against the code. |
| The 2024 functional design makes the assistant the only search entry point, with "Zoeken" (search), "PRAatjes" (saved conversations) and "Meldingen" (notifications). It was scripted, not real AI. | The new assistant is real on-device AI where the phone supports it, and the scripted assistant remains the fallback (§7). |
| Two visual references disagree: the Storybook design-system code (violet buttons, 3 tabs) and the final Figma frames of July 2024 (navy buttons, "< terug" header with assistant avatar and "Hulp nodig?" bubble, peach "Nieuws & Tips" card). | Decided (§11, D1): the Figma final look, with all values taken from the exported design tokens. |
| The fonts are Rijksoverheid Sans Text/Serif, `.woff` only, under a separate proprietary licence. They probably have **no Greek glyphs**. | Decided (§11, D2): Rijksoverheid Sans, with an open fallback font for Greek. |
| The Figma style library contains a stock photo of a real celebrity. | Never ship it. Only the token values and our own illustrations are used. |

---

## 2. Scope

### 2.1 First release (the demo)

- Onboarding: info carousel, profile wizard (language, name, "je" or "u" form of address,
  accessibility), access code, choice to enter data yourself.
- App lock: a 5-digit access code, plus Face ID / Touch ID / fingerprint when available.
- Dashboard, Mijn Regelingen (My Regulations), Mijn Gegevens (My Data), Instellingen
  (Settings).
- My Data that the user edits, with a **demo-profile loader** (Bram and the three other pa
  personas), so a tester sees a result within a minute.
- The service "Belasting 2026: moet ik straks bijbetalen?" ("Tax 2026: will I have to pay
  back?"), built on `pa_prognose_2026`, with:
  - an explanation page;
  - "Doe de check" (do the check), which first asks for missing data;
  - a result showing scenarios A/B/C, the four-step "why" explanation, actions, and a legal
    basis for each rule (the 2024 "gavel" icon);
  - contact details.
- An assistant overlay: on-device model on supported iPhones, scripted guide elsewhere.
- Six languages, switchable at runtime.
- Distribution: TestFlight public link (iOS); internal-distribution link (Android).

### 2.2 Explicitly later

Wallet integration (NL Wallet, EUDI, OpenID4VP); applying with DigiD/eID signing; proactive
background notifications (the 2024 `Notifier`); "Kijk vooruit" (look ahead) beyond what the
Bram DMN's scenarios already show; themes and life-event catalogues with many services;
iCalendar tasks; the business (orange) variant; the remaining EU languages.

The architecture leaves a place for each, so none of them needs a rewrite (§4).

---

## 3. Technology choices

| Concern | Choice | Why |
| --- | --- | --- |
| App framework | **Expo (SDK 58, React Native, New Architecture), TypeScript** | One codebase for iOS and Android. The engine is TypeScript and runs unchanged. EAS gives cloud builds, TestFlight submission and over-the-air updates, so testers need no Xcode and the Android SDK is optional locally. |
| Builds | **Development builds**, not Expo Go | The on-device model and SQLCipher need native code that Expo Go cannot load. |
| Navigation | `expo-router` (file-based) | Tabs, stacks and modals (assistant overlay, lock screen), with deep links for the assistant's "take me there". |
| State | `zustand` for UI state; the domain layer (§4) is plain TypeScript classes with no React | The class diagram stays testable without a renderer. |
| Storage | `expo-sqlite` with **SQLCipher** for My Data, conversations, bookmarks and cache index; `expo-secure-store` for the database key and PIN verifier; `expo-file-system` for cached DMN and content | Personal data is encrypted at rest; the key lives in the Keychain/Keystore. |
| App lock | `expo-local-authentication` for biometrics; our own PIN screen | §8. |
| i18n | `i18next` + `react-i18next` + `expo-localization`; `Intl` for numbers, currency and dates | Six languages now, all EU languages later. UI strings are separate from service content (which comes from the register in each language). |
| Rules | `edge-rule-engine` 0.1.0 from its GitHub release tarball | §5. |
| On-device AI (iOS) | Apple **Foundation Models** framework (iOS 26+), through a small Expo module in Swift (`modules/pra-assistant`), with tool calling | Free, private, offline. A community wrapper (`@react-native-ai/apple`) gets evaluated first in the phase-0 spike; we write our own module only if it falls short. |
| On-device AI (Android) | Gemini Nano through ML Kit GenAI (Prompt API), same TypeScript interface | Only on supported devices; otherwise the scripted assistant. |
| Tests | Jest (`jest-expo`) for components; Jest or Vitest for the domain layer, including **golden tests** that run the four pa personas through the real DMN and compare with the pa fixtures | The golden tests guard against engine or model regressions. |
| Quality | ESLint, Prettier, `tsc --noEmit`, a pre-commit hook; GitHub Actions for lint, typecheck and tests | Same habits as the other open-regels repositories. |
| Licence | EUPL-1.2, matching `edge-rule-engine` | To be confirmed (§11, D5). |

---

## 4. Software architecture

### 4.1 Layers

```
app/            expo-router screens (thin: compose components, call use cases)
src/ui/         design system: tokens, fonts, components (Button, Card, RegulationCard, …)
src/features/   onboarding, lock, dashboard, regulations, mydata, settings, assistant
src/domain/     the #486 class model, framework-free
src/infra/      adapters: CPRMV, Operaton key resolver, service register client,
                encrypted storage, engine adapter, on-device LLM bridge
src/i18n/       UI string catalogues (nl, en, fr, el, es, de)
modules/        local Expo native modules (pra-assistant: Swift + Kotlin)
content/        stand-in service register publication (§6)
```

Dependencies point inward: `app → features → domain`, and `infra` implements interfaces
declared in `domain`. The domain never imports React, Expo or `fetch`.

### 4.2 Domain model, after work item #486

The 2024 diagram is "a sketch, not a full specification". We keep its names and relations,
and fill in what it left open:

```mermaid
classDiagram
    class Model {
      +id  +title  +organisation  +validFrom  +validUntil
      +explain(lang) Explanation
      +test(Context) TestResult
      +match(Context, matchOnTest) MatchResult
      +request(Context) RequestResult
      +notify(Context) NotificationResult
      +validOnDate(date) boolean
    }
    class ServiceDescription
    class DecisionBinding {
      +decisionKey  +operatonKey  +inputMapping  +outputMapping
    }
    class RuleSource {
      <<interface>>
      +load(DecisionBinding) DmnModel
    }
    class ServiceRegister {
      <<interface>>
      +listServices(lang)  +getService(id, lang)
      +getExplanation(id, lang)  +getContact(id, lang)
    }
    class Context
    class MyDataContext
    class SearchFilterProfileContext {
      +matchMyData  +addFilterToContext()  +removeFilterFromContext()
    }
    class MyDataField {
      +id  +concept  +type  +source  +value  +provenance
    }
    class SearchFilter
    class ModelSearchEngine {
      +search(Context, matchOnTest) MatchResult[]
      +getByLegalReference(ref)
      +getMostRefiningFilters(n, prefs) SearchFilter[]
      +checkForModelUpdates()
    }
    class Notifier
    class UserProfile
    class TestResult {
      +status  +outcome  +missing[]  +trace[]
    }

    Model *-- ServiceDescription
    Model *-- DecisionBinding
    Model o-- Model : contained in
    Model ..> RuleSource : loads DMN lazily
    Model ..> ServiceRegister : content
    Model ..> Context : uses
    Model ..> TestResult : generates
    Context <|-- MyDataContext
    Context <|-- SearchFilterProfileContext
    SearchFilterProfileContext --> MyDataContext : optionally overrides
    MyDataContext o-- MyDataField
    MyDataField <|-- SearchFilter
    ModelSearchEngine o-- Model
    Notifier --> ModelSearchEngine
    UserProfile *-- MyDataContext
    UserProfile o-- SearchFilterProfileContext
    UserProfile o-- Model : bookmarks
```

What the additions mean:

- **`Model`** is one service ("regeling") as the app knows it. It combines a
  `ServiceDescription` (from the register) with a `DecisionBinding` (which DMN decision
  computes it, and how My Data maps onto its inputs). The DMN is loaded only on the first
  `test()`, which is the "retrieve when needed" requirement.
- **`test(Context)`** does four things:
  1. maps the context to DMN inputs through the binding;
  2. lists any **missing** required fields without calling the engine. This drives the
     2024 "missing data first" flow and the orange card state;
  3. evaluates the decision;
  4. turns the output into a `TestResult` with a status (green/orange/red, per the 2024
     cards), the outcome, and a trace that links each rule to its legal basis.
- **`SearchFilterProfileContext`** stays in the model for "Kijk vooruit" (what-if values
  that override My Data). The first release uses it for one thing only: trying another
  loonheffingskorting choice for Bram (the DMN's `scenarioBInstantie`).
- **`request`**, **`notify`** and **`Notifier`** exist as interfaces with a "not available
  yet" implementation, so wallets, applying and background checks can be added later without
  changing callers.

### 4.3 From My Data to DMN inputs

The binding is **declarative and comes with the service content**, not hard-coded in the
app. That way a second service needs content, not a new app release. Each binding entry
names a My Data field by a stable id (the pa data catalogue codes D02–D23, given URIs) and
the DMN input path it fills:

```json
{
  "decisionKey": "pa_prognose_2026",
  "inputs": {
    "persoon.geboortedatum":     { "field": "D02", "required": true },
    "persoon.fiscaleWoonplaats": { "field": "D03", "required": true },
    "persoon.aowIngangsdatum":   { "field": "D04", "required": true },
    "bronnen":                   { "collection": "inkomstenbronnen", "map": { "type": "D06", "lhkStatus": "D10", "...": "..." } },
    "aanslag.box2":              { "field": "D17", "default": 0 },
    "context.peildatum":         { "system": "today" }
  }
}
```

Missing required fields produce the "Gegevens toevoegen" (add data) prompt, linked straight
to the right My Data form. Output texts (scenario names, "why" steps, actions) come from the
explanation content, keyed by the DMN's output codes, never from the app's string files.

---

## 5. Rules: CPRMV → device

```mermaid
sequenceDiagram
    participant UI as Check screen
    participant M as Model
    participant RS as CprmvRuleSource
    participant OP as Operaton (IOU)
    participant CP as CPRMV acc
    participant C as Device cache
    participant E as edge-rule-engine
    UI->>M: test(MyDataContext)
    M->>RS: load(binding)
    RS->>C: cached DMN for key, still current?
    alt no cache or stale
        RS->>OP: GET decision-definition?key=…&latestVersion=true
        RS->>OP: GET deployment/{id}/resources
        RS->>CP: GET /raw/DMN1.3_{dep}R{res}_{date}_1
        RS->>RS: check body is DMN XML (CPRMV errors are HTTP 200)
        RS->>C: store XML + version + fetched-at
    end
    RS->>E: parseDmn(xml)
    M->>E: evaluateDecision(key, inputs)
    E-->>M: resultList, failures
    M-->>UI: TestResult
```

- **Cache and offline use.** The XML is cached with its Operaton version. Once fetched, the
  check works offline. An update check (`checkForModelUpdates`) compares the latest version
  when the app is online, at most daily. If the network fails and there is no cache, the
  check shows "rules cannot be retrieved now", and the assistant offers to try again later.
- **Which version.** The register names the decision key and, optionally, a pinned version.
  For the demo we take the latest version and show it on the result screen, for
  transparency.
- **Temporary key resolution.** `OperatonKeyResolver` is the only class that talks to
  Operaton directly. When CPRMV 0.4.4 offers reference by name, it is replaced by one CPRMV
  call. The two Operaton GETs carry no personal data.
- **Where it runs.** The engine runs on the JavaScript thread. About 50 ms in Node suggests
  roughly 100–250 ms on Hermes. The check screen shows a short progress state; no worker
  thread is needed. If profiling says otherwise, the engine moves to a background JS runtime.
- **Golden tests.** CI runs the four pa personas (Bram, `lhk-een`, `lhk-onbekend`,
  `lh-ontbreekt`) through the DMN and compares with the pa fixtures. A copy of the DMN and
  the fixtures is vendored under `test/fixtures/pa/`, with the source commit recorded.

---

## 6. Service register and explanation content (to be added to CPRMV)

### 6.1 What the app needs from it

For each service:

- **Identity and description:** name, short description, responsible organisation, legal
  basis (links to wetten.overheid.nl), validity period, themes and life events.
- **Decision binding:** the decision key and the input/output mapping (§4.3).
- **Explanation:** reading time, "Is dit iets voor mij?" (is this for me?), how the check
  works, the "why" steps, scenario and action texts, missing-data texts, and a per-rule legal
  basis.
- **Contact:** organisation, phone, web form, opening hours, visiting addresses (IDO
  walk-in points).
- **Every text in each supported language**, with the language tag and a review status
  (`reviewed` or `machine-translated`).

### 6.2 Proposed CPRMV endpoints

These follow CPRMV's existing style (JSON-LD on the CPRMV/CPSV-AP vocabularies, publication
ids, valid-on dates):

| Endpoint | Returns |
| --- | --- |
| `GET /services?_language=nl&valid-on=2026-12-12` | the service catalogue: `cpsv:PublicService` summaries |
| `GET /services/{id}?_language=…` | one service: description, `cv:hasCompetentAuthority`, `cv:hasContactPoint`, legal resources, and the `cprmv:isOutputOf` link to its DMN publication |
| `GET /services/{id}/explanation?_language=…` | `cprmv:Explanation` content |
| `GET /services/{id}/binding` | the decision binding (no language) |
| `GET /raw/{publication id}` | unchanged: the DMN |

A short proposal (`docs/cprmv-service-register-proposal.md`) will contain this contract, a
JSON-LD example for the Bram service, and the SHACL shapes. It uses core SHACL only, so the
output validates standalone, as CPRMV already requires.

The proposal also covers **DMN inputs with their data concepts** (open point, raised
12 December 2026 in phase 4). Today the binding restates what the DMN only implies:
`pa_prognose_2026` declares its inputs (`persoon`, `bronnen`, `aanslag`, `context`) without
types or `itemDefinition`s, and links components to catalogue codes (D02 →
`persoon.geboortedatum`) only in description text and in its missing-data FEEL. The proposal
recommends that a published DMN declare typed `itemDefinition`s for its inputs, each component
tagged with its data concept (a URI for the catalogue code, as an extension attribute or a
CPRMV annotation). The field part of a binding can then be generated from the DMN and checked
against it. Only what is not a one-to-one field stays declared: the reference date,
per-calculation aliases, a source's own id and herkomst, confirmations, what-if options, and the
output mapping. This needs a change in pa's DMN or a CPRMV publishing convention, so it is a
recommendation, not something the app can do alone. See `docs/rules.md`, "Open point".

### 6.3 Until CPRMV implements it

The app has a `ServiceRegister` interface with two implementations:

- `CprmvServiceRegister`: calls the endpoints above. It is selected by configuration once
  they exist.
- `PublishedContentServiceRegister`: reads **the same JSON-LD documents** from `content/` in
  this repository, published as static files on GitHub Pages
  (`open-regels.github.io/pra/content/…`). The app fetches them over the network exactly as
  it will fetch from CPRMV, so caching, languages and errors behave the same. A copy is
  bundled into the app as the offline seed.

Switching is a single configuration value. The content files double as the example payloads
in the CPRMV proposal, so the two cannot drift apart.

### 6.4 Bram content

The Dutch texts (plain-language B1 level) are taken from `pa` (`api/src/mock/teksten.js` and
the functional design, used for content only, not for UI design): service framing, the four
"why" steps, scenarios A/B/C, actions with links, missing-data texts, and the rule register
with legal basis. The other five languages are translated by us and marked
`machine-translated` until a native speaker reviews them. The app shows a small notice for
such texts.

---

## 7. The assistant

### 7.1 What it does

The 2024 design names three roles; the first release delivers them as follows:

- **Zoeken (search) and guidance.** "What is this app for?", "Do I have to pay back tax?",
  "Where do I enter my pension?" The assistant answers from service content and **navigates**
  (deep links into the app). For questions the content cannot answer, it says so and offers
  the contact details.
- **Explaining a result.** Opened from the result screen, it explains the outcome in plain
  language, using the result and the "why" texts. **It never calculates anything itself**:
  numbers come only from the engine, through a tool.
- **PRAatjes (conversations).** Conversations are saved locally and encrypted, and can be
  resumed. **Meldingen** (notifications) appear as a read-only list for now.

### 7.2 How it runs

Changed after the phase 7 evaluation (docs/spikes.md §5): the on-device language model
neither writes answers nor recognises questions. A small sentence model recognises them
(§5.2), with keywords as the fallback.

```
AssistantService (TypeScript, one interface)
 ├─ recognise   the sentence model (MiniLM, 66 MB, in the app: Core ML on iOS, ONNX Runtime
 │              on Android) and a classifier over
 │              the fixed intents; keywords when it cannot run or is unsure, and a question
 │              back when nothing fits. Developer option: the on-device language model
 │              choosing one of the fixed intents (guided generation)
 ├─ retrieve    the app selects the facts and links for that intent: service content,
 │              the user's latest TestResult, contact points, My Data screens
 └─ answer      the scripted text built from those facts, with link chips and suggested
                next questions. Developer option, off: the model rewording it.
```

- **The language model is not used.** The phase 0 spike showed it skipping its lookup tool
  and inventing an outcome; the phase 7 evaluation showed it rewording correct facts into
  wrong statements about half the time, and its safety guardrail blocking the instructions
  for recognising questions (docs/spikes.md §5 and §5.1).
- **The sentence model only chooses.** It can pick the wrong intent, but it cannot write
  anything: the answer is still the app's text. It recognised 223 (iOS) and 224 (Android) of
  240 evaluation questions it was not trained on, against 37-50% for keywords on new
  phrasing (§5.2). It runs on every phone the app supports and needs no network.
- **Back to one runtime.** iOS uses Core ML only because ONNX Runtime's iOS library cannot
  be downloaded (microsoft/onnxruntime#34408). When that is fixed, iOS moves to ONNX
  Runtime, so both platforms run the same model file.
- **No tools.** Navigation is done by link chips under each answer, which the citizen taps;
  running the check stays with the app. The tool list in earlier versions of this plan is
  dropped.
- **Refusals are scripted.** Personal tax advice is refused with the number to call;
  questions outside the app's services get the list of what it does cover.
- **Privacy.** Everything stays on the device. There is no cloud fallback, which is a
  deliberate choice matching the 2024 principle. Phones without an on-device model get the
  scripted assistant, which the 2024 design already described.
- **Languages.** The sentence model's training phrasings, the keywords and the evaluation
  questions exist for all six languages. (Apple Foundation Models does not support Greek,
  verified in phase 0.)
- **Device reach.** The sentence model runs on any phone the app supports. The developer
  options need Apple Intelligence: an iPhone 15 Pro or newer, and on the simulator the Mac's
  model (Apple Intelligence must be on in macOS).

---

## 8. Security and privacy

- **App lock.** At first use the user sets a 5-digit access code (the 2024 design) and may
  enable Face ID / Touch ID / fingerprint. The code is never stored itself: only a salted
  PBKDF2 hash, in the Keychain/Keystore.
  - The lock applies at cold start and after 60 s in the background (configurable).
  - After 5 wrong attempts there is a growing delay. After 10, the user may reset the app,
    which erases the data. There is no remote recovery, because there is no account.
  - The biometric prompt uses the device's own enrolled biometrics with the system fallback.
- **Encryption at rest.** SQLCipher database. Its random 256-bit key is in the
  Keychain/Keystore, readable only when the device is unlocked
  (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), so it is not in backups.
- **App switcher.** A privacy cover hides the screen in the app switcher and screenshots of
  sensitive screens.
- **No personal data on the network.** Outgoing requests go to the Operaton GETs, CPRMV and
  the content host, and contain only public identifiers. This is enforced by having one HTTP
  client with an allowlist of hosts. No analytics, crash reporting or third-party SDKs in the
  first release.
- **The 2024 wording is kept.** No "account" and no "inloggen" (log in): the code protects
  the app, not an identity.

---

## 9. Risks and how each is retired

| Risk | Retired in | How |
| --- | --- | --- |
| Engine on Hermes: the `\p{L}` regex, `performance.timeOrigin` in `now()`/`today()`, `Intl` time zones and `formatToParts` | Phase 0 | Run the Bram golden test inside the app on the iOS simulator and a device; patch the engine upstream if needed (separate PR to `edge-rule-engine`). |
| Metro resolving an `import`-only `exports` package from a tarball | Phase 0 | Same spike; fallback: a `resolver.resolveRequest` hook in `metro.config.js`. |
| Foundation Models from React Native, tool calling, languages | Phase 0 | A spike module answering one question with one tool. |
| TestFlight external testing needs Apple's beta review | Phase 8 | Submit early with the demo profile documented for the reviewer. Internal testers (up to 100) need no review. |
| Rijksoverheid Sans has no Greek glyphs | Phase 1 | An open fallback font for Greek, matched in size and weight (D2). |
| CPRMV contract changes when implemented | Ongoing | A single adapter, plus content files that are the proposal's examples. |
| Machine-translated legal content may mislead | Phase 5 | Mark it in the app; the Dutch text is authoritative and one tap away. |

---

## 10. Phases

Each phase ends with something a tester can see, a set of passing checks, and a stop for your
review. Work happens on a feature branch per phase, with a pull request into `acc`;
releases go from `acc` to `main` by pull request (§11, D6). Nothing is committed without asking you.

### Phase 0 — Spikes (de-risking)

- Expo SDK 58 app skeleton with a development build on the iOS 27 simulator.
- `edge-rule-engine` from the release tarball; a debug screen that runs Bram on Hermes and
  shows "MATCH" against the fixture, plus the timing.
- The live chain in the app: Operaton key resolver → CPRMV `/raw` → engine.
- A Foundation Models spike: one prompt, one tool call, answered in Dutch.
- **Exit:** Bram's €10.635,49 on the simulator, fetched live; one on-device model answer;
  findings recorded in `docs/spikes.md`.

### Phase 1 — App shell and design system

- Tokens (colours, typography, spacing, radii) generated from the 2024 token JSON into
  `src/ui/tokens.ts`. Rijksoverheid Sans converted to `.ttf`, with an open fallback font for
  Greek (D2).
- Core components: Page, Header ("< terug", title, assistant avatar with "Hulp nodig?"
  bubble), TabBar, Button, Link, Card, RegulationCard, Accordion, Stepper, TextInput,
  Select, Checkbox, Radio, Chip, Toast, Spinner, illustrations.
- Tab navigation: Dashboard, Mijn Regelingen, Instellingen (with My Data reached from the
  profile).
- i18n scaffolding with all six languages; language switch in settings; Greek text checked.
- Accessibility: Dynamic Type, VoiceOver labels, 44 pt touch targets, contrast checked with
  the tokens, reduced motion. "Lees voor" (read aloud) uses `expo-speech`.
- **Exit:** the dashboard matches the Figma frame side by side; you review it on your phone.

### Phase 2 — Onboarding and security

- Info carousel; profile wizard (language → name and form of address → accessibility →
  access code and biometrics → "enter data yourself" or "load a demo profile"); "Gelukt!"
  screen; welcome bubble.
- App lock, encrypted storage, privacy cover, reset.
- **Exit:** a fresh install goes through onboarding, and is locked after the background
  timeout.

### Phase 3 — My Data

- Sections: personal data, address, income sources (list and add/edit), tax assessment data.
- Validation, provenance labels ("entered by you", "demo profile"), and "confirm the list is
  complete" (`compleetBevestigd`).
- Demo profiles: Bram, `lhk-een`, `lhk-onbekend`, `lh-ontbreekt`.
- **Exit:** load Bram, change his lijfrente, and see the change persist across restarts.

### Phase 4 — Domain core and rules

- The §4 classes, the `DecisionBinding` mapper with missing-field detection,
  `CprmvRuleSource` with cache and update check, the engine adapter, and `TestResult` with
  trace.
- Golden tests for the four personas; unit tests for the mapper and the cache.
- **Exit:** `npm test` green; the check computes from My Data with no network after the first
  fetch.

### Phase 5 — Service register and content

- `ServiceRegister` interface and both implementations; JSON-LD content for the Bram service
  in six languages; GitHub Pages publication of `content/`.
- `docs/cprmv-service-register-proposal.md` with the endpoint contract, examples and SHACL.
- **Exit:** content updates published to Pages show up in the app without a new build.
- Built (December 2026): the proposal uses CPRMV's own `_language` parameter rather than
  `lang`, and serves the binding at its own path; `acc` content is published under
  `/pra/acc/content/` for builds with `EXPO_PUBLIC_CONTENT_CHANNEL=acc`.

### Phase 6 — Mijn Regelingen, check and result

- Regulation cards with the green/orange/red status, the explanation page (reading time,
  bookmark, sections, "Doe de check", contact), and the missing-data flow.
- Result screen: the amount to pay back, scenarios A/B/C side by side, the four "why"
  steps, actions with links, status INDICATIEF explained, a legal-basis sheet per rule, and
  the DMN version used.
- **Exit:** the complete Bram walkthrough in all six languages.
- Built (December 2026): Mijn Regelingen with the card status (red when the binding's
  `attention` output says the citizen should act), the explanation page, the result screen
  and the legal-basis sheet, a top-3 preview on the dashboard, bookmarks in the vault, and
  the Dutch text one tap away from a machine translation. Left for later: "Aanvragen" (the
  request function), the "Kijk vooruit" tab, and the "In afwachting" and "Geactiveerd" tabs.

### Phase 7 — Assistant

- Overlay UI (chat, chips, source links, PRAatjes history, Meldingen list).
- `ScriptedProvider` (intents, content search, navigation).
- `AppleFoundationModelProvider` with the §7 tools and grounding.
- An evaluation set of about 40 questions per language, with expected tool use and refusals,
  run on the simulator.
- **Exit:** the assistant guides a new user from "what is this?" to Bram's result and
  explains it, with no network.
- Built (December 2026):
  - One `AssistantService`: keywords recognise the question, the app retrieves the facts and
    links, and the answer is the scripted text built from them. Two developer options, off:
    the on-device model recognising the question, and the model rewording the answer with
    the checks from the evaluation (numbers from the facts, no added negation, the outcome's
    amount kept).
  - Overlay: Vragen (conversation with suggestion chips and link chips), PRAatjes (encrypted
    in the vault, newest 30) and Meldingen (read-only, from the latest checks). Opened from a
    regulation, it talks about that regulation; the dashboard search asks its question
    straight away.
  - Evaluation set: 40 questions in each of the six languages, in natural phrasing per
    language. In `npm test` every question must get its intent from the keywords; they were
    tuned on this set, so that score overstates how well new phrasing is recognised.
    `/dev/assistant` runs the set on the device, compares keywords with the model per
    question when that switch is on, and shares its results as text.
  - Findings, and the decisions not to use the model for answers or for recognition:
    docs/spikes.md §5 and §5.1.
  - Recognition by a sentence model (MiniLM in the app's Expo module: Core ML on iOS, ONNX
    Runtime on Android), built by `scripts/intent-model/build.py` from phrasings in
    `scripts/intent-model/train/`; keywords as the fallback; a question back when it is unsure and the content has
    nothing. `/dev/assistant` compares it with keywords and the language model. Findings:
    docs/spikes.md §5.2.
  - Content gap: the explanation names the peildatum but never defines it, so "what is a
    peildatum?" gets "I don't know". A glossary belongs in the service register's
    explanation document.

### Phase 8 — Distribution to testers

- EAS project, `eas.json` profiles (development, preview, production), app icons and splash,
  bundle id, privacy manifest and the App Store privacy "nutrition label" (no data
  collected), export compliance (standard encryption only).
- iOS: TestFlight internal group, then external group with a **public link**.
- Android: an EAS APK link, or the Play internal testing track.
- EAS Update channels for JavaScript fixes without reinstalling.
- `docs/testing-guide.md` for testers, in Dutch and English: install, demo profile, what to
  try, how to give feedback.
- **Exit:** someone outside the team installs the app from a link and runs the Bram case.
- Built so far (December 2026), before any account is connected:
  - **Tester builds use the fallback look.** EAS builds from what git tracks, and the 2024
    design assets (Rijksoverheid Sans, illustrations, pictograms) are not in git: tester
    builds get the system font and the open icons. Nothing proprietary leaves the Mac. A
    clean copy of the tracked files bundles without them.
  - **App icon and splash:** an original icon (a speech bubble with a check, on the PRA
    blue-violet `#3737EE`, with an orange dot), for iOS (Icon Composer, `assets/pra.icon`)
    and Android (adaptive icon with a monochrome layer). It uses the design tokens'
    colours only, no proprietary artwork.
  - **Privacy manifest** in `app.json`: no tracking, no data collected, and the
    required-reason APIs that React Native and the Expo modules declare (collected from
    their own `PrivacyInfo.xcprivacy` files, since Apple does not always read those of
    static pods).
  - **`eas.json`:** `preview` (internal distribution; Android APK) and `production`
    (TestFlight and the Play internal track; build numbers kept by EAS, channel
    `production`). No `development` profile: local development uses `npx expo run:ios`.
  - **`docs/testing-guide.md`** in Dutch and English.
  - **Expo project** `@bkaptijn/pra` (linked by `eas init`), and **EAS Update** with
    `expo-updates`: runtime version from the app version, channels `preview` and
    `production` from the build profiles.
- Still to do:
  - The Apple Developer account (personal or ICTU, not decided): the App Store Connect app
    record for `nl.openregels.pra`, then `eas build --platform ios --profile production`
    and `eas submit`.
  - **Export compliance** is answered in App Store Connect at the first upload, not in
    `app.json`: the app encrypts its own database with SQLCipher (AES), a standard
    algorithm, which is not "Apple's encryption only". To be settled before the first
    upload.
  - The App Store privacy label (no data collected), the TestFlight internal group, then
    the external group with a public link (Apple's beta review; give the reviewer the
    demo profile steps from the testing guide).
  - Android: `eas build --platform android --profile preview` for an APK link.

### Phase 8a — Themes, life events and a second service (proposal, 13 December 2026)

Added between phases 8 and 9 to give outsiders a better first impression. The UPL is left
out for now: it is a list of names that municipalities agree on, far from complete, and
the second service below is not in it.

**Principle.** For the app, themes and life events are special kinds of service content.
They load the way a service does: from the register publication (`content/`), bundled as
the offline seed. Later they come through the CPRMV API, which then also lets a member
state's own lists be found.
- A **theme** only groups services: a name and a pictogram.
- A **life event** is described like a service: a title and an explanatory description.
  Later it can also have a short questionnaire, possibly on a DMN, that uses My Data.

Services are not linked to themes and life events today, so their links are a best guess,
recorded in the service content.

**1. Themes.**
- The 16 top themes of the TOP list (TOOI `tooitop`, CC BY 4.0), with their TOOI URIs.
- The subthemes stay out of the app for now.
- Each theme gets a pictogram from the app's set.
- Each theme also maps to the EU Data Theme (the CPSV-AP `sector`), which has official
  labels in all six languages.
- `content/themes/index.{lang}.json`, a SKOS concept scheme.

**2. Life events.**
- The 13 EU life events (`data.europa.eu/ox8/life-event`, the list CPSV-AP 3.2.0 refers
  to) are the top level.
- The 41 Dutch life events of rijksoverheid.nl are narrower concepts under them
  (`skos:broader`).
- Not every Dutch group has an EU counterpart ("Geld": rondkomen, schulden). Those life
  events are kept as Dutch additions without a broader EU concept.
- Each life event gets a document like a service:
  `content/life-events/<id>/life-event.{lang}.json`, with a title and a description.
  Later it can get a binding and a questionnaire.
- The descriptions are written for the life events that have services first:
  - Met pensioen gaan (Bram);
  - Woning kopen and Woning huren (home battery), if those links hold.

**3. Linking services.**
- `thematicAreas` and `lifeEvents` in the service content become IRIs instead of free
  text.
- Bram's service: themes overheidsfinanciën (belasting) and sociale zekerheid (ouderen);
  life event Met pensioen gaan (EU: Retiring).
- The home battery: themes economie (energie) and wonen (bouwen en verbouwen); no clear
  life event.

**4. The second service: home-battery subsidy, Provincie Flevoland.**
- Content: service, explanation and binding, as for Bram. The texts come from
  flevoland.nl: 25% of the costs excluding VAT, at least €750, at most €1,250, for owners
  and tenants in Flevoland.
- The page states that applications are closed for 2026 and open again in early 2027.
  The content shows that as a notice.
- DMN in Operaton: `RechtEnHoogteSubsidieThuisbatterij.dmn` (deployment
  "dynamischeSubsidie"), served by CPRMV.
  - Two decisions: `RechtOpSubsidieThuisbatterij` (eligible, with a reason) and
    `BehaalbareHoogteSubsidie` (the amount).
  - Both run on edge-rule-engine.
- **Binding with more than one decision.** The binding lists decisions, not one key, and
  merges their outputs. The engine adapter also reads results with several outputs (now it
  expects one).
- **Questions and My Data.** Every input the DMN needs lives in My Data, also fields that
  only one service uses. Different rule sets name and format the same fact differently
  ("date_of_birth", "birthdate"). Connecting them properly is a later puzzle. For the demo,
  the service's binding does it explicitly:
  - an input that matches a field already in My Data **refers to that field**, with a
    conversion where the format differs (for example the province from the municipality);
  - an input My Data does not have yet is **declared by the binding as a new field**, with
    its type and labels in the service content. The app adds it to My Data and asks for it
    the first time the service is checked. For the home battery: owner or tenant, the
    costs, the landlord's permission, bankruptcy.
  So My Data is the app's base fields plus the fields that services declare.
- **Not asked of the citizen:** the amount already granted, which the citizen cannot know.
  It is set to 0, so the result is "what you can get if budget remains". The application
  date is the reference date: today (§5, peildatum).

**5. Screens.**
- The dashboard's themes and life events link to real overview pages. Now they open the
  assistant.
- A **theme page** lists its services.
- A **life event page** shows its description and its services; for an EU life event, also
  its Dutch narrower events.
- The **dashboard** highlights a few life events (marked in the content).
- **Later, the newer dashboard design:**
  - After onboarding, the app checks every service it can run on My Data alone.
  - It shows those with an interesting result: money to receive, or something to pay
    unless you act.
  - Services that need a questionnaire show as a suggestion only when My Data does not
    already rule them out: in Flevoland, the home battery; elsewhere not.

**6. Order of work.**
1. Themes and life events as content, with their loading, validation and pages, and the
   dashboard wired up.
2. Links from Bram's service.
3. The second service: multi-decision bindings, the questionnaire and the new My Data
   fields.
4. The dashboard scan.

**Decided (13 December 2026):**
- The home battery's links: themes economie and wonen, no life event.
- Every input lives in My Data; services link shared fields by explicit bindings (above).
- Bram's demo profile lives in Almere, Flevoland: a homeowner with solar panels.
- Machine translations, marked as such, for the themes and life events.

**Built (13 December 2026), on `feat/catalogue`:**
- Themes and life events as content (`content/themes/`, `content/life-events/`, generated
  by `scripts/gen-taxonomies.mjs`), with the theme and life-event pages and the dashboard's
  carousels.
- The home-battery service `subsidie-thuisbatterij-flevoland`: service and explanation in six
  languages (Dutch draft, the rest machine-translated) and a binding that extends the binding
  format:
  - `decisions`: several decisions of one DMN, their outputs merged by name
    (`RechtOpSubsidieThuisbatterij` and `BehaalbareHoogteSubsidie`);
  - `fields`: My Data fields the service declares (`woning.relatie`,
    `woning.toestemmingVerhuurder`, `energie.rekeningOpEigenNaam`, `persoon.failliet`,
    `thuisbatterij.kosten`). The service document gives their words. Services that declare
    the same id share the answer;
  - `map` and `default` on a field leaf: a conversion table, here from the place of
    residence (A04) to the province, and from the owner/tenant code to the DMN's values;
  - `{ "system": "today" }` and `{ "constant": … }` leaves: today's date for the
    application date, and 0 for the subsidies already granted, which the citizen cannot
    know;
  - `appliesWhen`: outside Flevoland the service does not apply, before anything is asked;
  - `outputs.status` is optional: `inScope` true means computed.
- Bram lives at a fictional address in Almere. The demo profile records him as the owner
  (Kadaster), with the energy bill in his name and not bankrupt. The battery's cost is
  left empty, so the check asks for it.
- **My Data per service** (decided by the user, 13 December 2026: one page of all extra
  fields of all services would not scale to thousands of services):
  - My Data keeps the general sections (person, address, income) and gets "Gegevens per
    regeling": a list of services. Those the citizen looked at come first, most recent
    first, then those with some of their own data filled in, then the rest.
  - Each service has a data page (`/mydata/regeling/[id]`) with every field its binding
    reads: the person and address fields it uses, its own fields (the tax assessment for
    the tax prognosis, the declared fields for the home battery), and a link to the income
    list when it reads that.
  - A field other services read too says so ("Ook gebruikt door"). Changing it on one page
    changes it for all, and they are checked again. That is meant: the citizen sees which
    services a change affects.
  - The service page and the result screen link to the service's data page. Missing data
    links there too. Saving goes back to the service.
- **Legal references** (13 December 2026): a law reference is a BWB or CVDR id, so
  regulations of provinces and municipalities link the same way national law does. A rule
  in an explanation can list the articles it applies (`articles`); the Onderbouwing links
  each. The home battery cites the Nadere regels Subsidie Thuisbatterij (CVDR750157,
  version 2, in force since 1 October 2026) and article 12 of the Algemene
  Subsidieverordening Flevoland 2023 (CVDR698884), which has the bankruptcy ground.
- **For the CPRMV work** (found while doing the above, 13 December 2026):
  - `/mcp` answers 307 with `Location: http://…/mcp/`, a downgrade to plain HTTP; `/mcp/`
    works.
  - `/raw` serves the CVDR XML as `application/octet-stream`, and a missing version
    (`CVDR750157_3`) as an HTTP 200 JSON error.
  - `/raw` sends no `Access-Control-Allow-Origin`, so a web page cannot read its answer;
    allowing browser requests (FastAPI's `CORSMiddleware`, `GET` only) lets the web demo
    (phase 9) drop its stopgap. Found 15 December 2026.
  - `/rules` for `CVDR750157_2`: `providedBy` is an OWMS literal (`Provincie: Flevoland`)
    rather than a TOOI URI; `isOutputOf` names a service
    `tooi/id/upl/cvdr/CVDR750157_2`, which is not a UPL entry; part ids carry spaces
    (`"lid  1. "`).
  - The CVDR metadata has the links a reader needs: `dcterms:isFormatOf` (the publication
    in the Provinciaal Blad, `prb-2026-10902`) and `dcterms:source` (the legal basis, ASF
    article 4). The CPRMV output could carry them.
  - The DMN (version 26): the description of the 2027 ceiling says owners and tenants
    have separate ceilings until 30 September 2027; article 6, third paragraph, says until
    30 June 2027. Article 5 of version 2 sets a minimum cost of € 3,000 instead of a
    minimum amount of € 750; the effect is the same. The DMN has no KnowledgeSource
    elements, so the legal references live in the explanation for now.
- The DMN is a test fixture (`test/fixtures/flevoland/`), with tests for the conversions,
  the amounts and the not-applicable cases.

### Phase 9 — Web demo on GitHub Pages (decided 15 December 2026)

A page on the existing GitHub Pages site that runs the PRA in the browser, inside the outline
of a phone. **For demonstration only.** It shows that the same code, the same DMNs and the
same rule engine can run entirely in a browser, as an organisation might offer the PRA on
its own website. It does not simulate iOS: it is the app's own web build.

- **Where:** `https://open-regels.github.io/pra/demo/` from `main`, and
  `https://open-regels.github.io/pra/acc/demo/` from `acc`, published by the existing Pages
  workflow next to the content. The build uses the app's open look (no proprietary assets
  in CI).
- **The page:** a phone outline (CSS, not an image of an iPhone) around the app, with a
  short text beside it on what the demo is. On a narrow screen the app fills the page
  without the outline. Direct links (`/pra/demo/regelingen` and the like) open the right
  screen.
- **The build:** Expo's web target (react-native-web). `app.json` gets a static web output
  and a base path; the native-only parts get web versions as platform files
  (`*.web.ts`), so the phone apps do not change.
- **Storage in the browser:**
  - The personal data is encrypted with AES-GCM (WebCrypto). The key is derived from the
    access code with PBKDF2 and kept in memory only while the app is unlocked. The
    encrypted data is kept in the browser's local storage. On the phone the key lives in
    the Keychain or Keystore instead, which a browser does not have.
  - There is no Face ID or fingerprint in the browser: only the access code.
- **What the user is told** (on the page beside the phone, and in the app on the web
  before onboarding):
  - The demo stores what you enter encrypted, in this browser only. Nothing is sent to a
    server.
  - This is less safe than the app on a phone: the browser has no secure key store, and
    browser extensions and anyone using this browser profile can reach the stored data.
    Use the example profile, not your own details.
  - **Retention:** the data stays in this browser until you remove it. You can remove it
    with "Remove my data" in Settings, or by clearing this site's data in the browser. The
    demo also removes it by itself when it has not been opened for 30 days.
- **The decision models:** fetched as on the phone. Operaton already allows browser
  requests (`Access-Control-Allow-Origin: *`) for the key lookup. CPRMV `/raw` already
  fetches the DMN from Operaton and passes it through (it does not redirect), but does not
  send `Access-Control-Allow-Origin`, so a browser cannot read the answer.
  - **The intended way (decided):** CPRMV allows browser requests. A small change in the
    CPRMV API (FastAPI's CORS middleware); planned for the CPRMV work.
  - **Until then, a stopgap:** the Pages workflow publishes a copy of each DMN the content
    binds next to the demo, and the web build reads it from there **only** when CPRMV
    cannot be reached from the browser. The code that does this says plainly that it is
    a stopgap and that the app gets its rules through the CPRMV API. Removed once CPRMV
    allows browser requests.
- **The assistant's sentence model (MiniLM):** onnxruntime-web runs the same `.onnx` in the
  browser; the tokenizer and the classifier are already TypeScript. It is loaded after the
  page is shown; until then, and if it fails, the assistant works as before without it. The
  file is 66 MB; a quantized model (about 17 MB) is tried, and kept only if the intent
  tests still pass.
- **The demo opens on Bram's example profile**, with onboarding still reachable, so a visitor
  sees results at once.
- **Order of work:** web storage and access code; the build, the Pages workflow and the DMN
  stopgap; the phone-outline page and the notices; the sentence model.
- **Exit:** the demo URL opens Bram's results in a desktop browser and on a phone's browser,
  with the rules fetched from CPRMV (or the marked stopgap), and "Remove my data" leaves
  nothing behind in the browser.

### Phase 10 — Android parity

- Run on the Android emulator, fix platform differences, and add the `GeminiNanoProvider`
  where supported.

### Later

Wallets (OpenID4VP; the 2024 EUDI work), applying with signing, background notifications
(2024 issue #487), Kijk vooruit, more services and life events, the remaining EU languages,
and the business variant.

### Ideas to explore (after phase 10)

Recorded in December 2026, after the phase 7 evaluation. None of these is planned yet.

- **App Intents (iOS) and AppFunctions (Android), without AI first.** Actions such as "Toon
  mijn belastingprognose" in Shortcuts or Spotlight, which open the app at the result after
  the PIN. Private and useful by themselves, and the base for any later integration with
  Siri or Gemini.
- **Letting Siri or Gemini use those actions.** Constraints to settle first:
  - the vault key is derived from the PIN, so an action run in the background cannot read
    personal data; every action that touches it must open the app and ask for the PIN;
  - the user's own assistant processes what the app exposes, under the user's agreement with
    Apple or Google, but the government decides what it exposes: a DPIA is needed;
  - Apple's Private Cloud Compute promises privacy but, as far as known, not processing in
    Europe; Gemini processes in Google's cloud. A policy decision, not a test;
  - whatever Siri or Gemini says is read as the app's answer;
  - both platforms were still changing at the time (Siri's use of app actions was delayed;
    AppFunctions was experimental).
- **An optional cloud model chosen by the government.** Hosted in the EU under a processing
  agreement, switched on explicitly by the citizen, and given only the engine's facts for one
  question. Control, location and contracts stay with the government. Needs a DPIA and a
  check against the government's rules for generative AI; its answers would need the same
  checks against the facts, and the evaluation set to measure them.

---

## 11. Decisions

Taken on 12 December 2026:

| # | Decision | Outcome |
| --- | --- | --- |
| D1 | Visual reference | **Figma final (July 2024)** for look and layout, with exact values from the exported design tokens. The Storybook snapshots fill in screens the Figma export lacks. |
| D2 | Font | **Rijksoverheid Sans** (Text and Serif), converted from `.woff` to `.ttf`. Greek (and any other script it lacks) falls back to an open font with matching metrics, chosen in phase 1. |
| D6 | Branching | **`acc` + `main` with pull requests**, as in the other open-regels repositories: feature branch → PR into `acc`; release → PR `acc` → `main`. |
| D7 | `design2024/` | **Commit the three PDFs and the README only.** The `.fig` files (proprietary assets, including a stock photo of a real celebrity) stay local and are ignored by git. |
| D8 | What the on-device model does in the assistant | **Only recognising the question, with a sentence model.** MiniLM (in the app; Core ML on iOS until ONNX Runtime's iOS library can be downloaded again, ONNX Runtime on Android) chooses the intent, with keywords as the fallback; the answers are the app's scripted texts. Recognising and rewording by Apple's language model stay developer options, off. Taken after the phase 7 evaluation (docs/spikes.md §5, §5.1, §5.2). |

Still open, with the recommendation we follow unless you say otherwise:

| # | Decision | Recommendation |
| --- | --- | --- |
| D3 | App name and bundle id | "PRA – Persoonlijke Regelingen Assistent", `nl.openregels.pra`. |
| D4 | Machine translations for the demo | Acceptable, marked in the app, with Dutch authoritative. |
| D5 | Licence of this repository | EUPL-1.2. |

## 12. What you need to set up

- **Now (phase 0):** the iOS 27 simulator runtime (downloading); `brew install cocoapods
  watchman`; Apple Intelligence switched on in macOS.
- **By phase 8:** an Apple Developer Program membership (personal or ICTU) and a free Expo
  account (`npx eas-cli login`).
- **By phase 10:** Android Studio (SDK and emulator).
