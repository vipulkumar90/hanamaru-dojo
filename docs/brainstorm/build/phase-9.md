SUMMARY: Motion rewrite complete in public/scene/main.js; browser review belongs to the main session.
108 seeded petals in three bands; shared 30 Hz clock, seven moving crowns, water, sky and mist motion.
Offline: both moods pass 12 s byte/command closure, held-frame and integer-coordinate checks at H=240/300/360.
Palette: 222 colors each; night submits 11 lights. Browser pixels, appearance and GPU timing remain unverified.

## Motion rewrite

- Motion is a closed function of the held 30 Hz time, including shared gusts, separately lagged crown clumps and trunk/grass bends. Float trajectories snap only when painted. No runtime RNG; particle records, styles and light records are reused.
- 24 far / 48 mid / 36 near petals; 100–104 airborne at the tested landscape sizes, plus 4–5 on the river. Sixteen trajectories land, emit an expanding 1 px ripple and drift downstream. Four near paths cross the celestial disc. Depth occlusion intentionally hides some far petals.
- 96 water shimmer rows plus the broken light column, four cloud wisps, three mist bands, staggered blossom/star/dust catches, three dusk birds and ten night fireflies with real soft lights. The shooting star runs once at 7.8–8.5 s (ticks 468–510).
- Default H is clamp(round(viewport CSS height / 3), 240, 360); W follows aspect. Existing `w/h` parameters remain viewport-framing overrides: `1600/900` produces 533×300; `1920/1080` produces 640×360. Moon, torii/bridge, grass, crown marks and trunk widths follow Scale or frame fractions.

Verification (no Chrome):

```powershell
node C:/Users/vipul/.claude/skills/pixelcore/scripts/node-run.mjs public/scene/main.js --params "mood=dusk&w=960&h=540" --ticks 720 --state
node "$env:TEMP/hanamaru-motion-check.mjs" "mood=night&w=1920&h=1080"
```

`scene-lab/offline-check.mjs` was absent. The equivalent is in the system temp directory, outside the repository. It compares all 21 albedo/aux/material arrays, trajectories and captured draw commands at 0/12 s; checks all 360 odd-tick holds, all 80 sampled 150 ms intervals, integer draw coordinates and repeated out-of-order seeks. Both moods passed at 427×240, 533×300, 640×360, 700×300, 360×360 and 169×300. Every sampled interval changed draw commands. At 427×240 dusk and 640×360 night, all 108 recorded petal positions advanced at every 150 ms sample; this is not a GPU pixel-difference measurement. The existing bake warning about the deliberately unlit SKY layer remains; life plane warnings are empty.

Main-session captures (set `$SceneUrl` to the running scene URL; no forced fallback). With seed 61723 at 533×300, ticks 14/36 show landings, 24/46 the expanding rings, and 96 the shared gust. Use the 150 ms samples to judge the actual rendered cadence; ticks 0/720 must match:

```powershell
$Pixelcore = 'C:/Users/vipul/.claude/skills/pixelcore'
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --params "mood=dusk&w=1600&h=900&seed=61723" --at start=0 --at t150=9 --at land=14 --at t300=18 --at ring=24 --at t450=27 --at land2=36 --at gust=96 --at close=720 --strict --out scene-lab/motion-dusk-300.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --params "mood=night&w=1600&h=900&seed=61723" --at start=0 --at land=14 --at ring=24 --at gust=96 --at beforeMeteor=466 --at meteor=480 --at afterMeteor=510 --at close=720 --strict --out scene-lab/motion-night-300.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --params "mood=dusk&w=1920&h=1080&seed=61723" --at start=0 --at gust=96 --at close=720 --strict --out scene-lab/motion-dusk-360.png
node "$Pixelcore/scripts/shot.mjs" "$SceneUrl" --params "mood=night&w=1920&h=1080&seed=61723" --at start=0 --at gust=96 --at meteor=480 --at close=720 --strict --out scene-lab/motion-night-360.png
```

Browser capture, final aesthetic judgment and GPU allocation/frame-time profiling are intentionally left to the main session. No changes were made here to index.html, engine, src or worker; index.html is concurrently modified by the main session.

## Round 5

Bank material pass in `public/scene/main.js`: three-step meadow clumps, winding stepping stones, mossy lit rocks, mood-specific flowers, fallen blossoms, shoreline rim/contact bands and lighter right-bank dressing. Phase-offset shared wind moves bottom-pinned tufts/reeds and a few ground petals by at most 1 px. Sizes follow Scale/fractions; no new colours (222 per mood).

Offline: syntax/diff checks plus `$env:TEMP/hanamaru-motion-check.mjs` and `hanamaru-r5-bank-check.mjs` pass dusk/night at H=240/300/360: all 21 arrays/commands close at 12 s, 360 held frames, integer coordinates, repeatable seeks and zero life warnings. Protected layers/airborne trajectories match pre-pass hashes at 0/1.6/7.9/12 s (1440x900). CPU albedo composites reviewed in both moods; GPU appearance/value hierarchy remains for the main session. No commits/publishing.
