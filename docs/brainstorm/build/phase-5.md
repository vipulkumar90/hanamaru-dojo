SUMMARY
Status: partial — coded implementation complete; required visual QA blocked.
Files: src/scene/*, SceneBackground.tsx, App.tsx, DisplayTools.tsx, i18n.ts, styles.css; QA documentation.
Verified: typecheck, lint, 63 tests, build, diff check; +7.99 KB gzip JS; contrast ≥4.60:1.
Open: four visual refinement rounds, desktop/mobile acceptance, temporary browser-profile cleanup; visual craft remains unverified.
---

- `src/scene/paint.ts:81`: procedural dusk/night prints with seeded galaxy dust, stars, cratered moon, sunset, three mountain ranges, Fuji, river, bridge/torii, carved tree, 608 notched blossoms, rocks, grass, and cached grain. No raster art is loaded or referenced by scene code.
- `src/scene/animate.ts:13`: clouds, clipped shimmering reflections, mist, three tumbling petal contours with water landings/ripples, twinkle, shooting stars, fireflies, canopy sway, and bounded wind.
- `src/components/SceneBackground.tsx:6`, `src/App.tsx:18`: one canvas across loading, Login, and authenticated routes. Includes 1.2-second theme crossfade, DPR/low-power scaling, measured degradation, hidden-tab pause, reduced-motion still, debounced resize, cleanup, and documented deterministic QA parameters.
- `src/components/DisplayTools.tsx:12`, `src/i18n.ts:9`: persisted Live/Still/Off cycle with EN/JA labels.
- `src/styles.css:49`: 96% paper panels, preserved Today column dimensions, readable placeholders/disabled states, and adjusted ink tones. Conservative WCAG calculations include every possible scene backdrop and all four existing student inks: dusk 4.60:1 minimum, night 4.74:1.

Verification: `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test` (63/63), `npm.cmd run build`, and `git diff --check` passed. Build JS: 331.79 KB / 108.06 KB gzip. `node docs/brainstorm/build/scene-measure.mjs` measured +17,184 raw / +7,988 gzip bytes against HEAD using identical client build settings. Build had the existing nonfatal Wrangler log-path EPERM. No worker, API, migration, XP, dependency, commit, push, or publication changes. Branch remains v2; Vite listener on 8801 was stopped.

Visual acceptance is unfinished: Chrome/Edge GPU subprocesses failed; software mode stalled before page rendering. No screenshots or four visual rounds could be completed. Reproduction and leftover temporary profile paths are in `shots/README.md:1`.

Automatic approval review rejected elevated capture and recursive QA-profile cleanup: “approval request failed.” The generated browser profiles remain for cleanup by an authorized host.
