# PRA — Persoonlijke Regelingen Assistent

A mobile app (iOS and Android) that shows which government schemes fit your situation, and
checks them **on your own phone** against the official decision rules. No account, no login:
your data stays on the device, encrypted behind an access code.

This is a working demonstration of the PRA architecture and the 2024 PRA designs, built on
open standards: rules as [DMN](https://www.omg.org/dmn/) decision models fetched through the
[CPRMV](https://github.com/open-regels/cprmv) API, services described in a CPSV-AP style
register, and an on-device rule engine,
[edge-rule-engine](https://github.com/open-regels/edge-rule-engine).

> **Nederlands, in het kort.** De PRA is een demo-app die laat zien welke regelingen bij
> jouw situatie passen, en die dat met de officiële beslisregels uitrekent op je eigen
> telefoon. Bekijk de [demovideo](docs/demo/pra-demo-nl.mp4) voor een indruk.

## Demo

[![The PRA demo: the dashboard of the app](docs/demo/pra-demo-poster.png)](docs/demo/pra-demo-en.mp4)

Watch the demo video, about 2½ minutes: **[in English](docs/demo/pra-demo-en.mp4)** or
**[in het Nederlands](docs/demo/pra-demo-nl.mp4)**. It walks through Bram's example profile:
his data, the themes and life events, both checks with their outcomes and legal basis, and
the assistant. The videos show the app's open look (the system font and open icons); see
[Design assets](#design-assets). The narration is also written out:
[English](docs/demo/transcript-en.md), [Nederlands](docs/demo/transcript-nl.md).

## What the app does

- **Mijn Regelingen** — checks every scheme in the register against *My Data* and shows the
  outcome: computed, more data needed, or not applicable. Two schemes for now:
  - a prognosis of 2026 income tax for pensioners with several incomes (will Bram have to
    pay extra?);
  - the home-battery subsidy of the Province of Flevoland.
- **Explanations and legal basis** — every outcome comes with what it means, why, what to
  do, and per rule the law or regulation it rests on, linked to wetten.overheid.nl or
  lokaleregelgeving.overheid.nl.
- **Themes and life events** — schemes grouped by the 16 TOP themes of the Dutch government
  and by the EU's life events, with the Dutch life events under them.
- **My Data** — personal details, address and income sources; per scheme, the data that
  scheme uses. Data shared between schemes is entered once: change it, and every scheme
  using it is checked again.
- **The assistant** — answers questions in plain language in six languages. A small
  sentence model on the phone recognises the question; the answer is built from the app's
  own texts and outcomes, so it cannot make things up.
- **Six languages** — Dutch, English, French, Greek, Spanish and German, addressing you
  informally or formally as you choose.
- **Private by design** — no account; an access code, optionally Face ID or fingerprint; an
  encrypted database; works offline after the first use.

## How it works

```
Service register (content/)  ──►  service, explanation, binding ─┐
                                                                  │
My Data (encrypted, on the phone) ──► binding maps it to DMN inputs ├─► edge-rule-engine ─► outcome ─► explanation
                                                                  │       (on the phone)
Operaton (decision key → version) ──► CPRMV /raw ──► DMN (cached) ─┘
```

1. **The register** describes each service: what it is, who provides it, how to reach them,
   its legal resources, an explanation of every possible outcome, and a *binding* that says
   which My Data fields feed which DMN input (with conversions where formats differ). Until
   CPRMV publishes this, it lives in [`content/`](content/) and is published on GitHub
   Pages; the build carries a copy for offline use.
2. **The rules** are DMN models on [Operaton](https://operaton.org/), fetched through the
   CPRMV API and cached on the phone.
3. **The check** runs the DMN with edge-rule-engine on the phone and turns its output into
   an outcome with the explanation texts. Nothing about the citizen leaves the device.

More: [docs/PLAN.md](docs/PLAN.md) (architecture, decisions and phases),
[docs/rules.md](docs/rules.md) (the rule chain), [docs/security.md](docs/security.md).

## Getting started

### What you need

- **Node.js** (a current LTS release) and npm.
- **For iOS:** a Mac with Xcode and an iOS simulator.
- **For Android:** Android Studio with an emulator or a phone in developer mode.

Expo Go is not enough: the app uses native modules (SQLCipher for the encrypted database
and its own assistant module), so it runs as a development build.

### Run it

```bash
git clone https://github.com/open-regels/pra.git
cd pra
npm ci                 # also generates icons, fixtures and the asset module
npx expo run:ios       # builds and opens the iOS simulator (first build takes a while)
npx expo run:android   # or Android
```

In the app: choose a language, set an access code, and choose **Voorbeeldprofiel laden**
(load example profile) to use Bram's fictional data. A release build of the same app is
`npx expo run:ios --configuration Release`.

### Check your changes

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint (expo lint)
npm test            # Vitest: domain, rules (including the DMNs as fixtures), content, assistant
```

### Change the content

The services come from the service model repository
([open-regels/service-repository](https://github.com/open-regels/service-repository)), read
through the CPRMV API (`src/infra/content/repository-register.ts`): its CPSV-AP description,
and the explanations and binding the CPSV editor publishes with it. A service shows in the
app when its execution has a PRA channel and follows a binding and an explanation. Change a
service in the CPSV editor; the app picks it up within an hour, without a new build. After a
change, run `npm run content:record` (network) to update the copy the app carries offline
(`src/infra/content/repository.seed.json`) and the answers the tests run on
(`test/fixtures/repository/answers.json`); `npm test` checks every document.

Themes and life events are JSON-LD files in [`content/`](content/). After editing, run
`npm run content:seed` to update the offline copy. A push to `acc` or `main` publishes them
on GitHub Pages (`/pra/acc/content/` and `/pra/content/`).

## Project layout

| Path | What is there |
| --- | --- |
| `src/app/` | Screens (Expo Router: every file is a route) |
| `src/domain/` | The core, free of React and the platform: content types and validation, My Data, rules (binding, mapping, interpreting outcomes), the assistant's logic, security rules |
| `src/infra/` | The outside world: content registers, CPRMV and Operaton, the rule engine, encrypted storage, the assistant runtime |
| `src/features/` | Screen-level state and parts shared by screens |
| `src/ui/` | The design system (tokens from the 2024 PRA design system) and components |
| `src/i18n/` | Translations for the six languages |
| `content/` | The service register's content, published on GitHub Pages |
| `modules/pra-assistant/` | The Expo module with the sentence model (Core ML on iOS, ONNX Runtime on Android) |
| `scripts/` | Generators: icons and assets, content seed, taxonomies, the sentence model |
| `test/` | Vitest tests and fixtures (the DMNs and pa's reference outcomes) |
| `docs/` | Plan, architecture notes, testing guide; `docs/demo/` has the demo videos |

`ios/` and `android/` are generated (Expo's Continuous Native Generation) and not in git;
configure native behaviour in `app.json` and config plugins.

## Design assets

The app follows the 2024 PRA design system. Its token values are in the repository; its
font (Rijksoverheid Sans), illustrations and pictograms are not, because their licence does
not allow publishing them. Without them the app uses the system font and open
[Tabler](https://tabler.io/icons) icons, and runs the same. See
[docs/assets.md](docs/assets.md) for how a local build can include them.

## Trying it on a phone

- **Android:** a preview build (APK) is made with EAS (`eas.json`, profile `preview`); ask
  the maintainers for a link.
- **iPhone:** through TestFlight, once the project's Apple Developer account is in place.

The [testing guide](docs/testing-guide.md) (Dutch and English) is written for testers.

## Status

A demonstration, not a production service. The outcomes are indications, not advice. Done:
the app shell and design system, onboarding and security, My Data, the rule chain, the
service register, Mijn Regelingen with explanations, the assistant, distribution builds, and
themes, life events and a second service. Next: CPRMV as the source of the register
content, and Android parity. See [docs/PLAN.md](docs/PLAN.md), section 10.

## Related repositories

- [open-regels/edge-rule-engine](https://github.com/open-regels/edge-rule-engine) — the DMN
  engine that runs on the phone
- [open-regels/cprmv](https://github.com/open-regels/cprmv) — the vocabulary and API for
  rules, methods and values
- [open-regels/pa](https://github.com/open-regels/pa) — the tax prognosis this app's first
  check comes from
