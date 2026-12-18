SUMMARY: status: done — implementation and offline QA; browser acceptance remains with the main session.
Changed only public/scene/main.js, public/scene/index.html, new public/scene/particles.js, and this note.
Branch-grown noise foliage/heightfield relief; native-vsync air; shrine, cottages/smoke, moored lantern boat.
Verified syntax, 10 engine seam/seek configurations, and 60/144 Hz overlay mocks; 222 engine palette colours per mood.
Open: final GPU appearance, phone cadence, and real Canvas2D <1.5 ms/frame measurement; no Chrome run here.

## Main-session captures

Set `$SceneUrl` to the actual running `/scene/index.html` URL. Run from the repository root. Do not force fallback. The normal shot path adds `paused=1`, deliberately disabling the overlay for exact engine comparisons. `--live --page` is required to capture the native overlay: engine canvas exports alone cannot include it.

```powershell
$Pixelcore = 'C:/Users/vipul/.claude/skills/pixelcore'
# Example only: replace with the main session's running server.
$SceneUrl = 'http://localhost:5173/scene/index.html'

# Inspect the canopy silhouette at native 1x; normal must show irregular relief, light must model its clumps.
# Also inspect shrine, cottage windows/smoke, mooring rope, lantern pool, and reflected light.
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1600x900 --params "mood=dusk&seed=61723" --step 0 --view final,normal,light,albedo --scale 1 --strict --page --wait 2500 --out scene-lab/phase11-dusk.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1600x900 --params "mood=night&seed=61723" --step 0 --view final,normal,light,albedo --scale 1 --strict --page --wait 2500 --out scene-lab/phase11-night.png

# Engine-only seam: first/last should match byte-for-byte, including boat, smoke, reflections and crown movement.
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1920x1080 --params "mood=dusk&seed=61723" --at start=0 --at breeze=96 --at boatBob=180 --at close=720 --scale 1 --strict --out scene-lab/phase11-seam-dusk.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1920x1080 --params "mood=night&seed=61723" --at start=0 --at breeze=96 --at boatBob=180 --at close=720 --scale 1 --strict --out scene-lab/phase11-seam-night.png

# LIVE page images include petals/birds or fireflies, sparkles, and the meteor around 8 seconds after overlay reveal.
# Read the *_page.png files. A still cannot establish cadence; watch/record a live page at native refresh as well.
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1600x900 --params "mood=dusk&seed=61723" --live --page --wait 5000 --strict --out scene-lab/phase11-live-dusk.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 1600x900 --params "mood=night&seed=61723" --live --page --wait 9000 --strict --out scene-lab/phase11-live-night.png

# Phone: inspect the whole composition, narrow branch masses, separate houses, and smaller lantern boat.
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 390x844 --params "mood=dusk&seed=61723" --live --page --wait 5000 --strict --out scene-lab/phase11-phone-dusk.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --viewport 390x844 --params "mood=night&seed=61723" --live --page --wait 9000 --strict --out scene-lab/phase11-phone-night.png
```

For the small landscape, repeat at `--viewport 960x540` (427x240 art). The commands above also cover 533x300, 640x360, and 130x281 phone art. At 1x the canopy should read as irregular boughs with sky channels and hanging edges, with no domed stamps. Look for twig attachment during sway, a soft warm pool around the boat, and a quiet value hierarchy.

On a live page, inspect `window.__sceneParticles`: 110 petals in bands 26/50/34; 133 total records at dusk, 141 at night; `refreshHz` should follow the display rather than the engine pacing. `meanMs` and `maxMs` measure the overlay callback (including Canvas2D submission). Profile actual browser drawing/GC too before accepting the <1.5 ms/frame budget. Confirm no overlay canvas with `?paused=1` or reduced motion enabled; hide/reveal the tab and rotate/resize the viewport. Native motion intentionally integrates elapsed time and does not participate in engine seek/12-second byte comparisons.

## Implementation

- `public/scene/main.js`: the actual branch curves now generate seven distinct warped-fbm foliage masks. Their lower edges grow noise-shaped pendants; thresholds cut bites and branch windows. Finite gradients of domed, lumpy heightfields provide normals, with two cavity ramp decrements and three-level baked occlusion. Small asymmetric 3–5 blossom sprays follow local branch tangents, favour key-facing normals, carry pale centres, and include sparse shaded bronze/green leaves. No tree blobs, dome forms, or blossom ellipses remain. Widths adapt to portrait framing.
- Same file: fbm ridgelines and pointed distant treelines; a two-roof ridge shrine, three cottages with emitting windows/two smoke wisps, and a moored wooden boat. Its paper lantern is an emitting surface plus a real soft point light; the boat/light and broken water reflection bob slowly by at most one art pixel. Slow fields now sample at 60 Hz; all remaining engine motion is seeded and closes at 12 seconds. `window.__scene` shares dimensions, crop scale, canopy bounds, visible river mask (excluding painted bank/boat pixels), celestial centre, seed and palette inks.
- `public/scene/particles.js`: fixed native Canvas2D overlay, DPR capped at 2, saved real rAF, float positions, exponential drag, smooth spatial wind/gusts, flutter/tumble, a split-tip path, depth alpha/size/speed, water landings/gliding/ripples, birds, additive fireflies, meteor and water sparkles. Particle records/paths/glow texture are allocated at startup; the callback creates no JS objects/arrays/gradients. Visibility and live reduced-motion changes stop scheduling and clear the overlay. Initial reduced motion and `paused=1` draw nothing.
- `public/scene/index.html`: approximately 60 fps engine pacing, saved native rAF, overlay start inside reveal, shared opacity transition, explicit canvas stacking and pointer transparency. Placeholder/fallback flow retained.

## Offline verification

```powershell
node --check public/scene/main.js
node --check public/scene/particles.js
node "$env:TEMP/hanamaru-phase11-html-check.cjs"
node C:/Users/vipul/.claude/skills/pixelcore/scripts/node-run.mjs public/scene/main.js --params "mood=night&w=390&h=844" --ticks 720 --state
node "$env:TEMP/hanamaru-phase11-matrix.mjs"
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" live 144
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" dusk 60
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" paused
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" reduced
git diff --check
```

All passed. HTML scripts were extracted to temporary `.mjs` files and individually syntax checked. The matrix adapts phase-9's temporary checker to 60 Hz and removes obsolete engine-petal assertions: dusk/night at H=240/300/360, ultrawide 700x300, near-square 360x300, and dusk/night phone 130x281. Every run compares all **20 present** albedo/aux/material arrays (one material buffer is null) and all captured FX/light commands at 0/12 seconds and six repeated out-of-order seeks. No fractional FX coordinates; all 80 sampled 150 ms intervals change; palette 222 each; six night/seven dusk submitted lights; no life warnings. The existing deliberately unlit SKY bake warning remains.

Overlay mocks simulate 32 seconds at 144 Hz night and 60 Hz dusk: 4,611/1,923 callbacks including resume/resize checks, zero invalid transforms, 22 river landings in each, native-rAF bypass, idempotent startup, hidden/reduced-motion suspension, and DPR/resize tests pass. Paused/reduced startup creates zero canvases and schedules zero frames. Mock callback means ~0.02–0.03 ms; these are **not browser Canvas2D/GPU timings**.

An additional `node "$env:TEMP/hanamaru-phase11-real-river.mjs" live 144` run uses the real imported engine geometry/bank buffers with the mocked drawing context: 4,611 frames, 20 visible-water landings, zero invalid transforms, and all lifecycle checks pass. The final geometry hook was also rechecked against the phone-night seam test and syntax/diff checks.

CPU albedo composites were inspected at 1x in both moods and phone framing; temporary files are `$env:TEMP/hanamaru-r5-phase11-final-{dusk,night}-300.png`. This caught and fixed detached noise islands and an off-bank boat placement. GPU lighting, actual overlay appearance, cadence, and final aesthetic acceptance await the main session's captures. No engine/src/worker edits, browser launches, commits, pushes or publishing.

## Round 2

Status: implementation and offline verification complete; final GPU/live visual acceptance remains with the main session. This round changes only `public/scene/main.js`, `public/scene/particles.js`, and this appended note. The pre-existing `index.html` changes were left untouched. No Chrome, commits, pushes, or publishing.

### Changes

- **Canopy structure:** retained the exact branch-grown foliage masks, seven moving boughs, and existing motion/composition. Removed finite derivatives of the multi-octave silhouette noise and their quantized per-pixel depth offsets, which were plausible sources of oblique normal/shadow terraces. Gaussian-blended, irregularly spaced broad clumps now provide smooth analytic normals at constant local depth. Three decisive base ramp groups describe lit crown, middle, and underside; jittered medium clumps add selected one-pixel lower crevices and sparse upper rims. Noise remains in the silhouette, not in the surface normals. No per-flower occlusion bake, random dark leaves, or twigs painted over closed foliage remain. Exposed twig fragments continue actual branch curves through gaps.
- **Blossoms:** separated 3-6 blossom sprays, each made of 2-3 art-pixel blobs in the lightest pink, with a near-white pixel on the lit side. Broad surfaces remain calm between sprays; sampling strongly favours lit crowns (0.90 acceptance versus 0.08 below), with nine-pixel minimum centre separation. The dusk canopy is more saturated; night uses a cooler, darker plum/lilac ramp with low blossom emission and illuminated upper/right rims. At 1440x900/H=300 the state reports 86 actual sprays (the old counter counted individual blossoms). Palette budget: 223/256 colours in each mood.
- **Petal stream:** 110 fixed records, depth counts still 26/50/34 but interleaved through the emission schedule. A six-second flight and staggered rest keep roughly 40 visible instead of dispersing the pool over the screen for 40 seconds. There are 28 emitters on the actual lower canopy envelope at 1440x900; initial live petals are prewarmed downwind from these same emitters. Nominal face sizes are approximately 5-9 CSS pixels at scale 3, with front petals reaching approximately 11. Far/middle/front face opacity is 0.30/0.50/0.90; a pale face and deeper pink reverse follow the tumble. Shared smooth gusts and sinusoidal flutter sweep the stream; river landings retain gliding petals and ripples. Birth fractions, midpoint force integration, and within-step water contact reduce refresh-rate drift. Added `visiblePetals` and `airborne` diagnostics.
- **Left bank:** reduced grass candidates from 184 to 71, narrowed and varied patch density to expose bare ground, replaced nine small animated tufts with five larger tufts, made flower accents rare, and grouped 19 candidate fallen blossoms into four patches instead of 34 distributed candidates. The bank, stones, shoreline, temple, boat, cottages, reflection architecture, and engine pacing remain intact.

### Verification and evidence

All commands below run from the repo root. Harnesses and CPU composites are temporary files, not repository changes.

```powershell
node --check public/scene/main.js
node --check public/scene/particles.js
node "$env:TEMP/hanamaru-phase11-matrix.mjs"
node "$env:TEMP/hanamaru-phase11-check.mjs" 'mood=dusk&w=1440&h=900'
node "$env:TEMP/hanamaru-phase11-check.mjs" 'mood=night&w=1440&h=900'
node "$env:TEMP/hanamaru-r2-stream.mjs" dusk 60
node "$env:TEMP/hanamaru-r2-stream.mjs" dusk 144
node "$env:TEMP/hanamaru-r2-stream.mjs" live 60
node "$env:TEMP/hanamaru-r2-stream.mjs" live 144
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" paused
node "$env:TEMP/hanamaru-phase11-overlay-check.mjs" reduced
node "$env:TEMP/hanamaru-r2-inspect.mjs" 'mood=dusk&w=1440&h=900' r2-after
node "$env:TEMP/hanamaru-r2-inspect.mjs" 'mood=night&w=1440&h=900' r2-after
git diff --check
```

- The ten existing matrix configurations plus the exact requested dusk/night 1440x900 cases pass: 20 albedo/aux/material arrays byte-identical at 0/12 seconds and six repeated out-of-order seeks; captured FX/light commands identical; zero fractional draw coordinates; all 720 ticks change; 80/80 sampled 150 ms intervals change; no life warnings. H=240/300/360, ultrawide, near-square, and phone framing included. Exact requested-view hashes: dusk `31409982`, night `9b11b96d`.
- All four real-geometry stream mocks run 64 seconds: 3,843 callbacks at 60 Hz or 9,219 at 144 Hz including lifecycle checks. Dusk stays **35-43 visible**, night **36-43**, mean approximately 38.5/38.9; 72 dusk / 74 night water landings per run. Same 110 petal records, 133 total dusk / 141 night records; zero frame-time `Array.from` calls or additional canvases/paths/gradients, zero non-finite transforms, native unpaced rAF, hidden/reduced-motion suspension, resume, and resize/DPR checks pass. Paused and reduced-motion startup create zero canvases and schedule zero callbacks.
- A 30-second trajectory comparison of every drawn petal between 60/144 Hz passes a one-CSS-pixel tolerance: maximum 0.773 px dusk / 0.951 px night. An initial stricter comparison exposed excessive frame-boundary drift; the birth/contact/midpoint corrections above fixed it. Overlay mock means are approximately 0.012-0.019 ms; these are CPU mocks, **not** real Canvas2D/GPU performance measurements.
- CPU albedo composites inspected at native 1x and 4x in both moods. The first revision exposed diagonal repeated value wedges; replacing nearest broad-clump selection with continuous Gaussian blending removed those wedges before final checks. Final images: `$env:TEMP/hanamaru-r5-r2-after-{dusk,night}-300.png`; zooms: `$env:TEMP/hanamaru-r2-canopy-{dusk,night}.png`. These show albedo, not final shader lighting or the native overlay.

### Main-session acceptance still needed

Repeat the existing strict GPU/page captures at **1440x900**, mood dusk/night, seed 61723, H=300. Inspect canopy at 1x and 4x in final/normal/light/albedo views, then capture `--live --page` after five seconds for the new petal stream. Check across-room lit/shade separation, medium clump crevices, readable blossoms and calm area coverage, night rim/emission, and the quieter left bank. Observe live flutter/gusts, face/back contrast, water contact, and actual Canvas2D timing at 60/144 Hz. No browser/GPU acceptance or exact perceived 60-percent calm-area coverage is claimed by the offline checks.

Fresh-process determinism also passes: `node "$env:TEMP/hanamaru-r2-determinism.mjs"` boots each requested mood twice at 1440x900 and reproduces hashes `31409982` / `9b11b96d` exactly. Final syntax, paused/reduced startup, and `git diff --check` pass; the latter prints only Git's existing LF-to-CRLF notice for `main.js`.
