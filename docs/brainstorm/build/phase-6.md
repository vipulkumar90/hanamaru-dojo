SUMMARY — status: done (offline art lab on v2); GPU visual QA remains with the main session.
Files: scene-lab/ main.js, plan.json, DECISIONS.md, index.html, offline-check.mjs, checks/offline-results.json, copied pixelcore engine. Verified: syntax, clean plan-check, 6/6 offline seam/cadence/aspect checks.
Setup (PowerShell): `Set-Location D:/Project/Claude/hanamaru-dojo/scene-lab; $S='C:/Users/vipul/.claude/skills/pixelcore'; $env:PX_PORT='8208'; node "$S/scripts/serve.mjs" --port 8208 --detach`
Capture dusk: `node "$S/scripts/shot.mjs" index.html --params "mood=dusk&w=960&h=540" --viewport 960x540 --out shots/dusk.png --view final,prelut,albedo,normal,light,occluder --scale 2 --t 0 --strict --page`
Capture night: `node "$S/scripts/shot.mjs" index.html --params "mood=night&w=960&h=540" --viewport 960x540 --out shots/night.png --view final,prelut,albedo,normal,light,occluder --scale 2 --t 0 --strict --page`

---

Built a standalone WebGL2 pixelcore loop; no application integration, worker, migration, API, commit, push or publication. Read the complete requested pixelcore skill and relevant surface/light/motion references and module headers. The supplied paintings are never loaded. The generated engine is included so this folder can be served independently.

`main.js` contains seven depth planes, three asymmetric mountain ranges with haze, rounded modeled sakura shelves, a bent/ridged trunk, faceted rocks, grass, an arched bridge and distant torii. Dusk uses a low warm key and rim; night uses a cool moon key, snowcap, stepped stars/Milky Way and six soft firefly lights. All world shading uses normals/materials and the engine. Sky is intentionally unlit in seven crisp bands. `?mood=night` selects the alternate key/palette/sky; default is dusk. Geometry is shared. `w` and `h` are viewport dimensions, producing `round(270*w/h)` internal width; absent parameters use the actual viewport. Integer device-pixel cover cropping and resize rebuilding avoid stretched art pixels.

Reflections use `reflect`, `bakeReflection` for each source plane and a live reflection kit. The sun/moon body is excluded from the baked mirror so its image reads as a broken light column rather than a second disc. Tree/grass and reflection rows use `createWarp`; clouds and plane mist use `createPart`. One seeded 12-second wind drives them. Petals flip width; fireflies land and cast actual local light. All custom motion is held at 5 Hz on a 720-tick clock. No shooting star, preserving the calm composition.

Offline verification from repository root:

```powershell
node --check scene-lab/main.js
node C:/Users/vipul/.claude/skills/pixelcore/scripts/refkit.mjs plan-check scene-lab/plan.json
node C:/Users/vipul/.claude/skills/pixelcore/scripts/node-run.mjs scene-lab/main.js --params "mood=dusk&w=960&h=540" --ticks 720 --state
node scene-lab/offline-check.mjs "mood=dusk&w=960&h=540"
node scene-lab/offline-check.mjs "mood=night&w=960&h=540"
node scene-lab/offline-check.mjs "mood=dusk&w=2520&h=1080"
node scene-lab/offline-check.mjs "mood=night&w=2520&h=1080"
node scene-lab/offline-check.mjs "mood=dusk&w=540&h=960"
node scene-lab/offline-check.mjs "mood=night&w=540&h=960"
```

Syntax passed; plan-check says `nothing missing, nothing contradictory`, with zero `PLAN:` warnings. All six variants pass. The audit compares actual albedo, depth/emission/normal and material/AO bytes of every layer, FX submissions, light records and trajectories at t=0 versus t=12, verifies backward seeks, verifies buffers move at t=3, and verifies complete buffers/FX/trajectories remain held within a 5 Hz step. These are CPU and submitted-command checks, not rendered-frame guarantees. Results and SHA256 hashes are saved in `scene-lab/checks/offline-results.json`.

| Viewport | Internal | Blossom clumps | Dusk reflected px | Night reflected px |
| --- | --- | ---: | ---: | ---: |
| 960x540 | 480x270 | 150 | 28,340 | 28,342 |
| 2520x1080 | 630x270 | 189 | 37,247 | 37,249 |
| 540x960 | 152x270 | 68 | 8,968 | 8,969 |

Palette budgets are 201 dusk / 203 night, including reflection/light/fog mixtures. Runtime mover warnings are empty. The bake warns that sky z=.99 is unlit/unfogged: intentional. A temporary CPU albedo-only composite was used to inspect silhouettes; it cannot prove lighting quality.

Main-session captures after the two opening commands above:

```powershell
# Inspect both moods at the difficult aspect ratios; --page includes integer-cover presentation.
node "$S/scripts/shot.mjs" index.html --params "mood=dusk&w=2520&h=1080" --viewport 2520x1080 --out shots/dusk-wide.png --view final,light --scale 2 --t 3 --strict --page
node "$S/scripts/shot.mjs" index.html --params "mood=night&w=2520&h=1080" --viewport 2520x1080 --out shots/night-wide.png --view final,light --scale 2 --t 3 --strict --page
node "$S/scripts/shot.mjs" index.html --params "mood=dusk&w=540&h=960" --viewport 540x960 --out shots/dusk-portrait.png --view final,light --scale 3 --t 3 --strict --page
node "$S/scripts/shot.mjs" index.html --params "mood=night&w=540&h=960" --viewport 540x960 --out shots/night-portrait.png --view final,light --scale 3 --t 3 --strict --page
node "$S/scripts/shot.mjs" index.html --params "mood=dusk&w=960&h=540" --out shots/dusk-t12.png --t 12 --strict
node "$S/scripts/shot.mjs" index.html --params "mood=night&w=960&h=540" --out shots/night-t12.png --t 12 --strict
node "$S/scripts/record.mjs" "index.html?mood=dusk&w=960&h=540" --out shots/dusk-check.mp4 --seconds 12 --fps 25 --check
node "$S/scripts/record.mjs" "index.html?mood=night&w=960&h=540" --out shots/night-check.mp4 --seconds 12 --fps 25 --check
```

The caller explicitly prohibited running Chrome/selftest/capture/round/record in this sandbox, overriding the skill's required timed look/handover workflow. No GPU capture, GL error audit, rendered seam check, aesthetic acceptance or round handover is claimed. `plan.json` is validated composition metadata; `main.js` refines its proxies with exact masks/forms and uses its regions for inspection. Runtime material counts stay within the engine's 32-row limit, as exercised by the offline bakes. A full rendered visual review should focus first on tree form/readability, water palette continuity, shadow softness and portrait crop. Send capture faults back for targeted revisions.

## Round 2

Reworked `scene-lab/main.js` against the supplied GPU screenshots and gallery material/light references. Sky now has 25 bokashi steps with narrow ordered seams, sun-centered warmth and lit cloud undersides; night has 288 pale blue/white stars at 480 px, small crosses, diagonal stardust, quieter cream maria and computed moon bloom. Mountains use organic multi-octave profiles and relief instead of triangular faces, clustered forest crowns, layered mist and a larger irregular snowcap. Tree uses curved, tapering bark coordinates, vertical fissures, flared gripping roots and seven pink crown masses with subordinate blossoms. Larger rocks and 27 px grass frame the foreground.

The orange bank wedges were uncovered gaps exposing the amber sky: all shore below the horizon now uses the complement of the actual curved river mask. The reflection path uses 76 seeded short strokes with every endpoint clipped to water. Bridge ends have stone abutments/contact shadows; torii stands beside it on a far-shore landing. Established composition anchors and the 12 s / 5 Hz clock are retained.

Verified syntax, clean `plan-check`, and 6/6 offline seam/seek/cadence/aspect variants (both moods at 480x270, 630x270, 152x270); 222 palette entries each, zero mover warnings. Results: `scene-lab/checks/round-2-results.json`. `checks/preview-albedo.mjs` and `r2-*-albedo.png` inspect CPU masks/material colours only. No Chrome/GPU final or rendered seam verification performed; final aesthetic acceptance remains with main-session hardware capture.

```powershell
Set-Location D:/Project/Claude/hanamaru-dojo/scene-lab
$S='C:/Users/vipul/.claude/skills/pixelcore'
node "$S/scripts/shot.mjs" index.html --gpu vulkan --params "mood=dusk&w=480&h=270" --viewport 480x270 --out shots/dusk.png --view final --scale 3 --t 0 --strict
node "$S/scripts/shot.mjs" index.html --gpu vulkan --params "mood=night&w=480&h=270" --viewport 480x270 --out shots/night.png --view final --scale 3 --t 0 --strict
```
