# Design assets and their licences

The app follows the 2024 PRA design system. Its **token values** (colours, sizes, spacing)
are in `src/ui/tokens.ts`. Its **assets** come from two sources with different licences.

| Asset | Source | Licence | In this repository? |
| --- | --- | --- | --- |
| Functional icons (24 px) | [Tabler Icons](https://tabler.io/icons), via `@tabler/icons` | MIT | Yes: `src/ui/icons.generated.ts` |
| Rijksoverheid Sans Text (regular, bold, italic) | 2024 PRA design system, `proprietary/font` | Copyright reservation of the State of the Netherlands (Ministry of General Affairs) on the central government's visual identity, including this font | **No** |
| Illustrations (12 PNG) | 2024 PRA design system, `proprietary/assets/src/images` | "All rights reserved" | **No** |
| NLDS "toptaak" pictograms, incl. *Gezicht* (the assistant's face) | 2024 PRA design system, `proprietary/assets/src/icons/toptaak` | "All rights reserved" | **No** |

## How the proprietary assets get into a build

1. Put the design system's `proprietary/` folder at `design2024/pra-design-system/proprietary/`
   (from [gitlab.com/discipl/PRA/pra-design-system](https://gitlab.com/discipl/PRA/pra-design-system)).
   Git ignores it.
2. `npm install` runs `scripts/sync-assets.mjs`, which converts the fonts from WOFF to TrueType
   and writes `assets/proprietary/` and `src/ui/proprietary.generated.ts`. Both are ignored by
   git.
3. Without step 1, the script writes a fallback: the app then uses the system font, Tabler
   icons instead of the pictograms, and no illustrations. It still builds and runs.

Rijksoverheid Sans has no Greek glyphs, so the Greek interface always uses the system font.

## Open question before distribution (phase 8)

A TestFlight or Android build that includes these files distributes them to testers. Whether
that is allowed — the font is reserved for the central government's visual identity — has to
be settled before phase 8. Until then, builds for anyone outside the team should use the
fallback.
