SUMMARY
Status: done — planning only; 15 concrete visual/UX ideas for sensei and students.
Files changed: docs/brainstorm/visual.md only; no application code or schema changes.
Verified: read SPEC and all named source areas; visually inspected docs/screenshot.jpg; checked report structure and working-tree scope.
Open questions: season defaults, privacy opt-in policy, and preference persistence across shared devices; recommendations below.

## Evidence and design rules

The supplied screenshot is a desktop dark student board: a large level numeral, sage XP bar, vermilion flower stamp, serif headings, thin rules and a sparse trend chart. Preserve that identity. It does not establish iPhone behavior or unseen states; mobile findings below come from CSS/code inspection, not a running-device test.

Relevant implementation: `src/styles.css:1` defines paper/ink/stamp tokens and both Japanese font families; dark mode already exists at line 17. `src/components/Stamp.tsx:4` already supplies seeded SVG turbulence/displacement and `fresh` stamping. `src/styles.css:108` supplies a 520ms thump; line 160 supplies reduced-motion overrides. `src/pages/Today.tsx:162` computes before/after result summaries; `src/pages/StudentBoard.tsx:53` has a first-test empty state. `src/components/TrendChart.tsx:8` uses equally spaced tests, not elapsed days. `src/game/analyze.ts:43` sets stamp thresholds at 50/70/90%; `src/game/levels.ts:17` defines the XP curve. These proposals preserve scoring rules.

Design-taste/frontend-design rules to respect: preserve the established washi/sumi/hanko identity; give each screen one primary job; use precise spacing, readable Japanese, restrained semantic color, familiar controls and purposeful motion. Sensei scoring is an Operate surface: task speed outranks ornament. Student progress deserves a single expressive reward moment, not decorative movement throughout. Keep Shippori Mincho for display/title accents and Zen Kaku Gothic New for labels, controls and data; never distress readable text. Avoid generic gradient dashboards, glass panels, repeated nested cards, decorative pill labels, oversized marketing typography, emoji icon systems and unrelated typefaces. Keep standard focus, form and navigation behavior. No copyrighted characters or loaded historical emblems.

Guidance consulted: `C:/Users/vipul/.agents/skills/impeccable/SKILL.md` and `reference/operate.md`. No separate design-taste/frontend-design rule file was found among the project files inspected. Impeccable context found existing visual authority but no PRODUCT.md/DESIGN.md; this scoped planning report uses the incumbent code and screenshot. The explicit one-file task takes precedence over creating context files or running a design interview. No UI edits, generated art, external research or sub-agents are required.

Effort: S = localized CSS/copy/component refinement; M = coordinated components/state; L = cross-screen feature with export/privacy/edge-case work. Estimates are relative, not delivery promises. All new browser keys must start `hanamaru-`; current `src/api.ts:28` and `index.html:10` use legacy `hmd-*` keys, so migrate preferences/drafts carefully rather than silently discarding them.

## 15 ideas

### 1. **A readable practice-book type system**
**What it is:** Refine Today/History/Students into a fixed rem type scale (1, 1.125, 1.375, 1.75rem); retain a larger student level numeral as the board's expressive focal point. Use tabular sans numerals for score totals and chart values, Mincho for level titles/headings.
Apply `:lang(ja)` with normal letter-spacing, sensible Japanese line breaks and 1.7 body leading; use `min-width: 0` and `overflow-wrap: anywhere` for long student names without breaking Japanese labels into awkward fragments.
**Why it helps:** The screenshot's elegant title treatment survives while sensei can scan numbers faster and bilingual text stays legible.
**Effort:** S. **Risk/gotcha:** Check actual font fallback and 200% text enlargement; do not add another font family or shrink copy to fit. **Needs schema change?** No.
**Targets:** `src/styles.css:31`, `:86`, `:114`; `src/pages/StudentBoard.tsx:65`.

### 2. **Washi surfaces, sumi rules, a reserved hanko red**
**What it is:** Keep two paper surfaces and thin ink rules; add a static, locally authored tiny SVG fiber tile through a decorative `body::before` at roughly 2% opacity, with `pointer-events: none`. Use sparse uneven SVG strokes only for stamp borders and empty-state art.
Keep text/chart surfaces clean. Separate action red, reward red and error semantics through distinct tokens and labels rather than painting every heading red; preserve student identity colors for association.
**Why it helps:** Adds tactile warmth to both roles without wrapping the existing editorial layout in a dashboard card grid.
**Effort:** S. **Risk/gotcha:** A full-screen turbulence filter is expensive; use one static tile and disable it in forced-colors/print. Texture must not reduce contrast or create moiré. **Needs schema change?** No.
**Targets:** `src/styles.css:1`, `:27`, `:80`; existing seeded ink filter in `src/components/Stamp.tsx:4`.

### 3. **Four quiet seasonal margins**
**What it is:** Offer Neutral/Auto/Sakura/Summer/Autumn/Snow in a compact appearance disclosure: hand-authored SVG cherry petal, water ripple, maple leaf and snow crystal, limited to a header margin and reward illustration. Auto follows local calendar months: Mar–May, Jun–Aug, Sep–Nov, Dec–Feb, explicitly labeled as a Japan-oriented convention.
Use `[data-season]` custom properties for a decorative accent only; paper/ink/stamp and student identity retain their meanings. Store `hanamaru-season`; user choice overrides Auto and works with either light/dark theme.
**Why it helps:** Gives students a fresh visit experience while sensei scoring stays visually stable.
**Effort:** M. **Risk/gotcha:** No falling particles, automatic sound or rotating backgrounds; automatic season is not a claim about actual weather. **Needs schema change?** No; browser preference only.
**Targets:** `src/App.tsx:59`, `src/styles.css:1`.

### 4. **Ink-press feedback on each score tap**
**What it is:** On Today, retain native mark buttons and the existing 0→1→2 speaking cycle. Animate only the changed inner SVG: a 100–160ms scale/opacity press with `transform-origin: center`; optionally reveal a new circle using `pathLength="1"` and `stroke-dashoffset`.
Place persistent numeric 0/1/2 cues beside each shape and show the speaking-cycle instruction near its first row. Key feedback to that item's changed value; taps remain immediately actionable.
**Why it helps:** Sensei feels that a tap registered and can distinguish partial speaking credit without relying on color.
**Effort:** S. **Risk/gotcha:** Do not animate the button hit box, delay score updates, or announce every tap twice; reduced motion renders the final mark directly. **Needs schema change?** No.
**Targets:** `src/components/ScoreMarks.tsx:5`; `src/styles.css:89`; `src/pages/Today.tsx:156`.

### 5. **A convincing, once-per-result stamp landing**
**What it is:** Refine the current 1.9× thump into a roughly 220ms ink contact: scale 1.12→0.97→1 with the existing -6° resting angle, plus one faint static offset ink impression. Reuse the seeded `#ink` filter rather than regenerating random roughness per render.
Run only after a successful save/new result, never on every historical board visit; add a visible saved status and polite summary independent of the animation. A result below 50% receives an attendance/effort message, not a fabricated score stamp.
**Why it helps:** Makes “Save and stamp” satisfying while preserving accurate stamp thresholds and sensei speed.
**Effort:** S. **Risk/gotcha:** Limit effects to visible result stamps, not every shelf item; no filter animation or flashes. **Needs schema change?** No.
**Targets:** `src/components/Stamp.tsx:26`, `src/styles.css:108`, `src/pages/Today.tsx:179`.

### 6. **A level-up bookmark instead of confetti**
**What it is:** Add an inline narrow paper bookmark: “Level 4 · 修行 / In Training”, previous→new level, and earned XP; animate one short brush underline with SVG stroke reveal. Handle jumps of multiple levels and the level-12 cap explicitly using `levelFor`, not a hardcoded next-level label.
Today already computes `up`; student boards can compare with a validated `hanamaru-last-seen:<studentId>` snapshot. First visit establishes a baseline without a historical celebration; later increased levels reveal once, with a “Dismiss” button and no focus takeover.
**Why it helps:** Students see a meaningful milestone, and sensei can acknowledge it without blocking the next entry.
**Effort:** M. **Risk/gotcha:** Analysis is retroactive: edits/rule changes can alter XP; baseline must update downward too, and this is best-effort browser state, not a durable award ledger. **Needs schema change?** No for this scope; cross-device seen-state would need persisted state.
**Targets:** `src/pages/Today.tsx:169`, `:185`; `src/pages/StudentBoard.tsx:35`; `src/game/levels.ts:29`.

### 7. **Empty states drawn from the act of learning**
**What it is:** Make three original 96–144px SVG vignettes: an open squared practice notebook for Today with no students; a dated blank index slip for History; a brush resting beside an unmarked circle for the first student test. Use a few hand-authored paths, two ink weights and one tiny seasonal detail; decorative SVGs get `aria-hidden`.
Give sensei one action (“Add students” / “Enter today's test”), but students an honest next step (“Your sensei's first saved test will appear here”). Keep login PIN-first; a narrow brand sketch must not push the input below the keyboard.
**Why it helps:** Turns absence of data into an understandable next step without a mascot or invented progress.
**Effort:** M. **Risk/gotcha:** No guaranteed “first stamp”: scores below 50% receive no score stamp. Loading, empty, failed load and signed-out states need different copy. **Needs schema change?** No.
**Targets:** `src/pages/Today.tsx:105`; `src/pages/History.tsx:12`; `src/pages/StudentBoard.tsx:53`; `src/pages/Login.tsx:33`.

### 8. **A legible, truthful trend chart**
**What it is:** Keep straight SVG polylines, ringed personal bests and dashed comparison styling; add direct series labels, latest-value annotation, a recent-12-tests view and a disclosure containing the complete date/score table. Pointer/touch and keyboard selection share a visible detail panel; do not depend on SVG `<title>` alone.
Normalize each result as `100 * total / max`; section percentages use the template attached to that result's test, not the most recent class template. Label the x-axis “Tests in order”; preserve same-day test IDs and show gaps for missing sections rather than zero scores.
**Why it helps:** Corrects misleading comparisons across templates and makes progress readable on phones; the current 640px viewBox shrinks 11px labels to about 5–6px on a narrow screen.
**Effort:** M. **Risk/gotcha:** Avoid spline smoothing, truncated axes and hover-only controls. Use native HTML controls/table alongside the SVG rather than assuming focusable descendants of `role="img"` are exposed. **Needs schema change?** No; tests already reference templates.
**Targets:** `src/components/TrendChart.tsx:5`; `src/pages/StudentBoard.tsx:38`, `:44`, `:50`; `src/styles.css:126`.

### 9. **A class-day heatmap with humane gaps**
**What it is:** Add a collapsed “Practice calendar” on the student board and a private per-student version for sensei. Render month grids with actual date cells; use four sequential ink densities for attendance-day average score percentage, plus a legend and visible selected-day details.
For multiple tests, compute the mean of each test's percentage and list every result when selected. Separate no scheduled class (blank), class held but absent (outlined dash), and attended with zero score (light filled cell); data comes from class tests and the student's score rows.
**Why it helps:** Shows continuity over time without framing weekends or holidays as failures.
**Effort:** M. **Risk/gotcha:** Not a daily streak tracker. Parse YYYY-MM-DD as calendar dates, avoid UTC shifts, use month-local roving keyboard focus and a list alternative; don't cram a full year into iPhone width. **Needs schema change?** No; absence is inferred only on recorded class-test dates.
**Targets:** `src/game/analyze.ts:70`; `src/game/types.ts:7`; `worker/index.ts:89`.

### 10. **A section balance radar, with bars as the default**
**What it is:** Offer “Section balance” below the trend, initially as three labeled horizontal bars; an optional “Radar” view uses an SVG polygon with 25/50/75/100% rings and vertex labels outside its bounds. For each section key, average normalized percentages over the last five attended tests in the same template; show the sample count.
Use `x=cx+r*p*cos(theta)`, `y=cy+r*p*sin(theta)` for vertices and a low-opacity fill; compare the preceding five only when sufficient comparable results exist. Exclude missing sections and zero maxima, with “No score yet” rather than zero.
**Why it helps:** Makes the 5/5/10 section weights comparable and suggests a practice focus without displaying a class ranking.
**Effort:** M. **Risk/gotcha:** Radar area exaggerates differences, so bars/table remain the accessible default; hide radar for fewer than three sections or crowded/custom templates. **Needs schema change?** No.
**Targets:** `src/pages/StudentBoard.tsx:74`; `src/game/types.ts:1`; `migrations/0001_init.sql:33`.

### 11. **A collected stamp ledger and friendly progress row**
**What it is:** Show the latest six stamp entries with a “Show all tests” disclosure; pair every stamp with its date, score and textual meaning. Replace the below-threshold “No stamp yet” dashed void with a neutral “Test completed” notebook mark, explicitly distinct from the earned score stamps.
Present personal improvement (“+2 points from your previous comparable test”) before optional peer comparisons; replace deficit/loss-dominant prose with neutral result details. Keep achievement descriptions readable when locked: mute only the seal, not the whole row at 45% opacity.
**Why it helps:** Reduces an increasingly long board and celebrates participation/improvement without awarding unearned marks or shaming students.
**Effort:** M. **Risk/gotcha:** Current “Partner” is actually the maximum other-student score per test, possibly a different person each time; do not call it a 1:1 rival or infer a named match. Default to personal progress; any peer display needs accurate copy and sensei-approved privacy controls enforced in the Worker response, not just CSS. **Needs schema change?** No for personal-first UI and removing peer exposure by default; explicit class opt-in can use the existing settings table without DDL, but needs API/policy work.
**Targets:** `src/pages/StudentBoard.tsx:83`, `:93`, `:103`, `:119`; `src/styles.css:135`; `src/game/analyze.ts:145`; `worker/index.ts:90`.

### 12. **Dark mode as tested ink-on-charcoal**
**What it is:** Keep the existing charcoal theme and add explicit Light/Dark/System choices with selected state, accessible labels and CSS-token palettes for text, chart lines, outlines and paper layers. Initialize theme before paint and synchronize browser `theme-color` with the chosen surface.
Split `--stamp` for decorative ink from `--action-bg`/`--action-fg`: white on current dark red `#ea5a45` is only about 3.47:1, below 4.5:1 for normal button text. Use a darker action red or verified dark foreground; test actual rendered student tint colors too.
**Why it helps:** Improves night reading and makes the appearance control understandable; this refines dark mode already present, rather than proposing it as new.
**Effort:** S. **Risk/gotcha:** System preference changes must apply only in System mode. Migrate `hmd-theme` to `hanamaru-theme` in both bootstrap and React; retain a neutral fallback when storage is unavailable. **Needs schema change?** No.
**Targets:** `src/styles.css:17`, `:60`, `:163`; `src/App.tsx:14`; `index.html:7`.

### 13. **An iPhone scoring rail and compact board header**
**What it is:** On small screens put Today date/template fields in a wrapping grid; make Save a sticky paper rail above the sensei bottom navigation with safe-area padding and reserved content space. Preserve all five score buttons per row with at least 44px targets; keep controls usable while saving, with the save action disabled and labeled “Saving…”.
For students, place level summary and a smaller last stamp side by side when space permits, then stack at narrow widths; wrap header tools and names. Use `minmax(0, 1fr)`, `min-width: 0`, `scroll-padding-bottom` and explicit bottom offsets for the scoring rail.
**Why it helps:** Sensei can save without reaching the end of ten students, while students reach their actual progress chart sooner.
**Effort:** M. **Risk/gotcha:** Existing navigation already handles safe-area insets; do not double-count them or overlap rail/nav. Validate 320/375/390/430px, landscape, 200% text and iOS keyboard focus. Do not add a full-screen scoring carousel that hides classmates. **Needs schema change?** No.
**Targets:** `src/styles.css:45`, `:77`, `:89`, `:97`, `:112`, `:139`; `src/pages/Today.tsx:149`; `src/App.tsx:48`.

### 14. **JA/EN that reads as a complete product**
**What it is:** Add a compact 日本語 / English control available on login and in the shell; keep route, draft, focus and chart selection when switching. Use typed translation keys with interpolation/plural handling; translate navigation, labels, achievements, stamp descriptions, chart summaries, errors and saved-result bonuses, not only headings.
Set document `lang`; format dates through `Intl.DateTimeFormat` with local calendar-date construction and `hanamaru-locale` preference. Map standard section keys to translated labels while preserving unknown custom labels; replace English bonus-string rendering with stable message IDs/arguments.
**Why it helps:** Sensei and students can choose their reading language while Japanese level titles remain meaningful content in either mode.
**Effort:** L. **Risk/gotcha:** UI is currently largely English: this is an i18n implementation, not polish on an existing toggle. API errors need stable codes or a complete mapping; raw English Worker strings would otherwise leak through. Test long EN labels and JA font fallback. **Needs schema change?** No for built-in sections; arbitrary bilingual custom template labels would require a separate data-design decision.
**Targets:** `src/App.tsx:54`; `src/api.ts:14`, `:30`; `src/game/analyze.ts:83`; `src/pages/Login.tsx:36`; `src/components/Stamp.tsx:20`.

### 15. **A private progress postcard, with optional quiet sound**
**What it is:** Add “Create progress card” to the student's own board: a previewed 1080×1350 PNG containing a chosen earned stamp, level title, comparable personal-improvement line and original seasonal margin art. Render an allowlisted model through Canvas 2D after `document.fonts.ready`; use `toBlob`, file sharing when supported and a download fallback.
Separately offer “Sound: off” in preferences. Only after explicit opt-in, synthesize a short soft ink-contact noise with Web Audio on successful saving/new award; a nearby preview button tests it. Keep score taps silent by default and expose an independent mute control.
**Why it helps:** Students can keep a beautiful personal milestone; sound can reinforce the stamp moment for those who want it without disturbing class.
**Effort:** L (card), S (sound). **Risk/gotcha:** Card defaults omit real names, PINs, student IDs, partner scores, exact class dates and URLs containing identifiers; preview before invoking native share, no upload/public page. Keep this action separate from existing “Share PIN”. Test JA glyph loading, line wrapping and sharing cancellation. Audio must never signal success before server confirmation or autoplay on login; reduced motion and audio preference are independent, and visual/status feedback always remains. **Needs schema change?** No; local image generation and `hanamaru-sound` preference only, scoped/reset on shared-device sign-out.
**Targets:** `src/pages/StudentBoard.tsx:61`; `src/pages/Students.tsx:35`; `src/pages/Today.tsx:91`; `src/App.tsx:59`.

## Top 5 to build first

1. **#13 iPhone scoring rail:** Directly improves the sensei's most frequent task; first validate spacing with ten students, long names and the on-screen keyboard.
2. **#12 dark-mode contrast:** Fixes a concrete accessibility weakness already present in the screenshot's theme; token changes are localized and benefit every screen.
3. **#14 complete JA/EN:** Required by the brief and currently missing; begin the message-key/bonus-ID contract early so subsequent polish does not multiply literal strings.
4. **#8 truthful trend chart:** Gives students readable feedback and fixes the latest-template denominator assumption before adding more visualizations.
5. **#5 stamp landing:** A small, distinctive improvement to an existing working feature; reinforces successful saves without adding workflow steps.

Apply #1's type legibility and #11's locked-text contrast while touching these surfaces. After the first five, prioritize #7 empty states and #6 level bookmarks, then #9 calendar. Keep optional radar, seasonal variants, export and sound behind proven core usability. Peer-data policy in #11 is a prerequisite for shipping any expanded comparison or sharing surface.

## Ideas rejected and why

- Public named podiums, bottom-score labels, “catch up or lose” banners: conflict with privacy and friendly rivalry; private personal progress takes priority.
- A presumed single named partner: current server/client logic compares against all peers' best totals. A true 1:1 feature needs an explicit pairing/privacy design outside this visual brief.
- Floating sakura, falling snow, bouncing mascots, copyrighted anime references: distract from scoring, create motion/performance costs and violate original-art intent. Use static original margin motifs.
- Full-screen level-up modals, fireworks and unskippable reward sequences: interrupt sensei; the inline bookmark preserves task flow.
- Replacing the two existing Japanese font families, brush-font labels or blanket distressed text: destroys readability and the incumbent visual identity.
- Red/green heatmaps, daily streak penalties or absent-as-zero charts: misrepresent class schedules and punish nonattendance rather than explain recorded results.
- Radar as the main score chart, smoothed lines or decorative gradients: make quantitative comparisons harder; labeled bars/straight lines retain evidence.
- Server-generated public share images, charting-library adoption and hosted AI-generated illustrations: unnecessary services, payload or disclosure for a small free-tier application; local SVG/Canvas is sufficient.
- Sound or vibration enabled automatically: disruptive in class and unreliable across mobile browsers; optional sound stays muted until chosen, with no required haptics.

## Verification, deviations and open questions

Evidence gathering: read `.agents/work/brainstorm/SPEC.md`, `README.md`, all five `src/pages/*.tsx`, `src/styles.css`, `src/game/analyze.ts`, `src/game/levels.ts`, relevant components, `src/api.ts`, `src/App.tsx`, `index.html`, `worker/index.ts` board/auth sections and `migrations/0001_init.sql`. Visually inspected `docs/screenshot.jpg` with `view_image`; source searches used `rg -n` for theme, layout, peer and result behavior. No live app, implementation tests, screenshot regeneration or accessibility audit was performed: this is a planning deliverable.

Report checks passed: PowerShell regex counts returned 15 numbered ideas and 15 each of why/effort/risk/schema fields; `rg -n '^SUMMARY|^## |^### '` confirmed the summary, priority and rejection sections. Reviewed coverage of every requested topic. `git status --short --untracked-files=all -- docs/brainstorm/visual.md src worker migrations index.html` showed only this new report; `git diff --stat` was empty for tracked files. A PowerShell sRGB relative-luminance calculation confirmed white on `#ea5a45` at 3.47:1. Git emitted an unreadable global-ignore warning, but returned status successfully. No commits, pushes or publication.

Spec/code discrepancies are explicit rather than silently treated as existing features: English-first UI has no locale toggle; browser keys use `hmd-`; “Partner” is a best-of-peers comparison; dark mode, stamp roughness/animation and basic empty states already exist. No production code was changed. The supplied screenshot is the visual baseline, not proof of every responsive state.

Open choices for implementation: recommend Neutral appearance by default with opt-in Auto seasons; default peer display off until sensei approves a clear policy, enforced in API output; keep device appearance preferences local but scope/reset student-specific milestone/audio state on sign-out. Determine whether cross-device preferences or a durable award-seen ledger are actually needed before adding persistence. No open choice blocks this brainstorm.
