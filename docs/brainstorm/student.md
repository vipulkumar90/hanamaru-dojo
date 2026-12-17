SUMMARY
status: done; planning only: 15 student motivation and friendly competition ideas.
files changed: docs/brainstorm/student.md only.
verified: inspected SPEC and named source/screens; checked idea count, required fields, XP examples and diff scope.
open questions: sensei preference for competition; teaching schedule; rollout policy for existing XP.
---

# Student motivation + friendly competition

## What the implementation actually does

- `src/game/analyze.ts:86–95`: XP is raw total + 5 per perfect section + 10 for a personal best + up to 10 for beating the previous total + 3 for beating the partner + a streak bonus capped at 6. Absolute totals, rather than percentages, determine improvement and personal bests. A full 20-point test can earn 35 XP before streak/rivalry; a stable 6-point result earns 6. The score gap becomes a progression gap.
- `src/game/analyze.ts:67–70` resets attendance on every test without a student's rows. It cannot distinguish illness, joining later, a different group's test or an expected absence. `:103–115` already awards climb/comeback achievements: new ideas should improve those mechanics rather than add duplicate badges.
- `src/game/analyze.ts:139–148` compares each student with the maximum other total on that test. `src/pages/StudentBoard.tsx:12–24, 92–113` reconstructs this maximum and shows lifetime XP, wins/ties/losses and an XP deficit. With three or more learners the dotted “Partner” can be a different person every test; it is not a stable one-to-one pairing.
- `worker/index.ts:87–98` returns all other active students' names, colors, IDs, lifetime XP/levels and per-test totals to each student. A hidden leaderboard in React alone would not protect these data. `src/game/types.ts:6–9` assumes this peer payload. Student mutations currently fall behind the sensei-only gate at `worker/index.ts:168`.
- `src/game/levels.ts:1–17` already supplies 12 Japanese titles, including dan ranks, and thresholds `round(40*(level-1)^1.5)`. `src/pages/Today.tsx:163–197` already has a post-save celebration. The screenshot's quiet paper/ink, red flower stamp and score chart are a good foundation; reuse the tokens/fonts and reduced-motion treatment in `src/styles.css:1–18, 156–158`.

Effort: S = local display/derived-rule change; M = focused API + persistence feature; L = scheduling/scoring feature with multiple new states. These are relative estimates, not delivery promises. Every proposal below is a design hypothesis to test with this class, not a claim of measured learning improvement.

## 15 ideas

### 1. **My next small step / 次の一歩**
**What it is:** Put one student-chosen goal above Score trend: “Kanji: 2/5 → 3/5 over my next three comparable tests.” Offer attainable targets from the last three results, plus “keep 4/5 twice” for learners near the ceiling.
Allow revise/pause without a failure mark; show the student's reason, such as “Read a café menu.”

**Why it helps:** Choice supports autonomy; a specific next action makes progress understandable even when someone else scores higher. Targets are personal, not a proxy for class rank.
**Effort:** M. **Risk/gotcha:** Do not infer that score growth proves effort or use unchecked practice claims as competitive currency. No extra required Today input; goal selection stays on StudentBoard.
**Needs schema change?** Yes: `student_goals(id, student_id, template_id, section_key, target_value, horizon_tests, reason_code, status, starts_after_test_id)`. Add a narrowly scoped authenticated self-service endpoint before the sensei-only gate; students can change only their own goals. Keep goal completion cosmetic initially.

### 2. **Fair progress XP / 成長ポイント**
**What it is:** Replace score-dominated stacking in `analyze.ts:86–95` with `XP = A + S + max(G,M) + R`: a participation floor, normalized score credit and an equal-budget route for growth or mastery.
Explain each component in the existing Today bonus list; keep partner outcomes out of XP entirely.

**Why it helps:** A weaker learner always advances; a stronger learner can progress through maintained mastery. Growth and high attainment share a reward budget, while winning adds no compounding advantage.
**Effort:** M. **Risk/gotcha:** Changing `analyze()` changes history in both browser and Worker; preserve existing levels under an explicit version rollout. Scores measure performance, so call the floor participation credit rather than “effort.”
**Needs schema change?** Yes for safe rollout: persist `xp_rule_versions(id, effective_date)` and nullable `tests.xp_rule_version`, with old tests explicitly interpreted as v1. The arithmetic alone needs no table. Full formula, examples and anti-farming rules follow the ideas.

### 3. **A learning rhythm, with breathing room / 学びのリズム**
**What it is:** Replace the punitive consecutive-test framing with “three of your last four scheduled opportunities.” An excused absence pauses the window; one unexcused miss can fit without wiping progress.
Display “3 learning visits” and an optional +2 rhythm bonus, never a red broken-chain graphic or a daily login task.

**Why it helps:** Builds a repeatable classroom habit around real attendance rather than screen opening. Protects learners whose illness or timetable makes a perfect streak unrealistic.
**Effort:** M. **Risk/gotcha:** Missing score rows are ambiguous. Existing historical tests must not be guessed to be expected attendance; enable the new rule prospectively. Cap credit at one scheduled opportunity per student per teaching date.
**Needs schema change?** Yes: `test_participation(test_id, student_id, state)` with `expected/present/excused/not_expected`, unique per pair. Today defaults enrolled learners to expected/present; “Absent” stays one tap, with optional “Excused” afterward. A canceled class creates no opportunity.

### 4. **Choose a quest / 今日のクエスト**
**What it is:** StudentBoard offers three optional quests: “Raise one section above your previous best,” “Keep your chosen section at 70% twice,” or “Explain one mistake to sensei.” Select one for the next two comparable tests.
The first two resolve from scores; the explanation quest uses an optional sensei check after saving.

**Why it helps:** Multiple routes support competence and autonomy without asking students to defeat classmates. Advanced learners have maintenance/teaching quests when numeric improvement is scarce.
**Effort:** M. **Risk/gotcha:** No paid skips, random loot or lost XP when a quest expires. A private explanation check must not become a mandatory tap for every score entry; rewards are seals, not league points.
**Needs schema change?** Yes: `quest_assignments(id, student_id, quest_key, template_id, starts_after_test_id, expires_after_attempts, completed_test_id, confirmed_at)`. Use server-validated completion and fixed EN/JA quest keys.

### 5. **Grow the class flower / みんなの花丸**
**What it is:** A shared flower fills when learners complete a scored class opportunity; each learner supplies at most one petal per opportunity regardless of score. Example: eight petals across the next four class meetings unlock a collective celebratory stamp.
Sensei selects an attainable target from expected attendance; students see only “6 of 8 petals,” not a contribution list.

**Why it helps:** Relatedness and shared success let a 4/20 learner contribute exactly as much as a 20/20 learner. Surplus petals become decoration after the target, avoiding pressure on the final absentee.
**Effort:** M. **Risk/gotcha:** In a class of two, even aggregates can identify someone. Make sharing optional, suppress per-person/date breakdowns and let sensei show only the completed flower for very small cohorts. A missed goal quietly carries forward.
**Needs schema change?** Yes: `class_goals(id, start_date, end_date, target, template_id, visibility)`; progress derives from distinct present learner/opportunity pairs. Count each pair once, not every save. Worker sends only the allowed aggregate.

### 6. **Balanced team festival / チーム祭り**
**What it is:** For classes of four or more, sensei optionally creates two balanced teams for four opportunities. Each member earns 0–2 festival petals: one for participation, one for reaching a personal growth-or-mastery target agreed before play.
Team score is mean petals per expected, non-excused member-opportunity, not a sum favoring the bigger team; show team totals without individual attribution.

**Why it helps:** A beginner meeting a suitable personal target contributes as much as an advanced learner. A short event and reshuffle reduce permanent “strong” and “weak” teams.
**Effort:** L. **Risk/gotcha:** Small rosters make individual contributions inferable. Excused/not-expected slots leave the denominator; no eligible slots means no result. Default to the cooperative flower for two or three learners; allow ties and no negative points.
**Needs schema change?** Yes: `team_events`, `team_memberships`, and `event_targets(event_id, student_id, template_id, baseline, target, mastery_floor)`. Worker derives private contributions and returns only allowed team aggregates. Sensei can preview balancing, never public “ability tiers.”

### 7. **Rotating practice partners / 練習ペア**
**What it is:** Replace the maximum-peer pseudo-partner with an optional fixed pair for two opportunities; choose “practice together” or “friendly comparison.” Use a deterministic round-robin schedule that sensei can adjust before publication.
For odd class sizes use a trio in cooperative mode, or rotate a bye; no automated win for a learner without a partner result.

**Why it helps:** Broadens belonging and prevents one high scorer from becoming everyone's permanent opponent. Shared targets encourage a useful conversation rather than chasing lifetime deficits.
**Effort:** M. **Risk/gotcha:** Comparison requires agreement from both learners plus sensei permission. Publish only mutually authorized fields. Freeze assignments for past tests; absence pauses that pair's match. Remove or relabel current misleading head-to-head history rather than invent old pairings.
**Needs schema change?** Yes: `pairing_rounds(id, start_test_id, end_test_id, mode)` and `pairing_members(round_id, group_key, student_id)`, plus visibility preferences from idea 13. Select assigned peers in Worker instead of `partnerMap()`.

### 8. **A fresh term league / 学期リーグ**
**What it is:** A six-opportunity optional league uses each learner's best three eligible event scores; the season resets, while lifetime XP, stamps and titles remain. An event earns 1 participation point plus 1 personal growth-or-mastery point, so each event is capped at two.
Celebrate shared results and completed personal targets; no relegation, last-place label or cumulative lifetime advantage.

**Why it helps:** Short seasons create reachable fresh starts. Best-three scoring gives three flexible misses and stops the student with the most tests from automatically winning.
**Effort:** L. **Risk/gotcha:** Freeze targets/baselines before play and allow only one event per scheduled opportunity. Fewer than three results shows private “getting started,” not a low rank. Late joiners may pursue personal rewards immediately and enter the next full league; no fabricated catch-up points.
**Needs schema change?** Yes: `seasons(id, starts_on, ends_on, opportunity_limit, scoring_version)`, `season_enrollments`, `season_targets`, and `season_opportunities`. These scoring constants are separate from lifetime XP and ordinary weekly challenges.

### 9. **Personal progress showcase / 自分の成長**
**What it is:** On StudentBoard, default to a private “your last three versus your starting three” percentage-point comparison within the same template. An optional class showcase celebrates everyone who reaches a +5pp milestone or sustains at least 90%, with ties and no ordered bottom rows.
If a ranked view is explicitly wanted, rank capped target-attainment units (0–2 per event) from ideas 6/8, not raw total, lifetime XP or percentage-relative growth.

**Why it helps:** Personal improvement is visible without “100% improvement” exaggeration from a tiny starting score. The maintenance route gives near-ceiling learners an equally valued achievement.
**Effort:** S for the private comparison; M for shared showcases. **Risk/gotcha:** Require three baseline and three later comparable results before making trend claims; show “building a baseline” otherwise. Difficulty changes can invalidate comparisons even within one template; sensei can restart a cohort baseline. Never label zero growth as laziness.
**Needs schema change?** No for private derived comparison. Yes for public season-baseline snapshots and consent, reusing `season_targets` and visibility preferences. Percentage normalization alone does not equate test difficulty.

### 10. **A personal seal collection / わたしの印**
**What it is:** Extend the existing achievement shelf with original flower seals for “three learning visits,” “held a section target twice,” “returned to practice” and “helped explain a word.” Let students equip one optional bilingual title.
Keep existing dan progression, and distinguish score stamps (50/70/90%) from participation/growth seals: a low score need not leave an empty celebration space.

**Why it helps:** Multiple visible identities recognize consistency, growth and kindness; awards remain obtainable without topping the class. Choosing a title gives ownership without conferring a competitive bonus.
**Effort:** M. **Risk/gotcha:** Avoid an overwhelming locked catalogue and “expert in Japanese” claims inferred from app level. Belts/dan are a playful dojo metaphor, not language certification. No licensed characters; reuse original SVG stamp vocabulary.
**Needs schema change?** No for score-derived seals added to `ACHIEVEMENTS`; yes for `student_preferences.equipped_title_key` and confirmed social seals via idea 12. Ensure API-derived and client-derived achievements agree.

### 11. **One weekly invitation / 今週のチャレンジ**
**What it is:** Sensei chooses an optional EN/JA challenge such as “use one new word in a sentence” in a compact Students-screen panel, then optionally confirms it from the post-save Today result. Its window can span the next class rather than expiring on Sunday.
StudentBoard shows a single card; no streak penalty for skipping and no extra score section.

**Why it helps:** Adds novelty tied to language use and a clear learning purpose. Everyone works toward a shared theme at an appropriate level rather than grinding repeated tests.
**Effort:** M. **Risk/gotcha:** Derive boundaries in Asia/Tokyo, display dates and let sensei extend for a holiday. No push notifications or automated scheduling dependency; evaluate eligibility when the board is requested. Challenge rewards remain cosmetic.
**Needs schema change?** Yes: `challenges(id, challenge_key, opens_on, closes_on, confirmation_mode)` and `challenge_completions(challenge_id, student_id, test_id, confirmed_at)`, unique per student/challenge. Fixed bilingual prompts avoid a translation workflow for free text.

### 12. **Specific sensei kudos / 先生のひとこと**
**What it is:** After Save and stamp, an optional “Notice something good” chip opens one-tap categories: “tried again / もう一度挑戦,” “helped a partner / 仲間をサポート,” “asked a useful question / よい質問.” It adds a dated private card to that learner's board.
Default to no numeric XP and no class popularity count; sensei may undo a mistaken award in History.

**Why it helps:** Concrete informational feedback can recognize learning behaviors that scores miss. It tells students what was useful without making teacher approval the league's deciding currency.
**Effort:** M. **Risk/gotcha:** Categories can still feel unevenly distributed. Show a sensei-only “who has not received feedback recently?” reminder without a required quota or auto-award; never require kudos before the next test entry.
**Needs schema change?** Yes: `kudos(id, student_id, test_id, category_key, awarded_at, revoked_at)`, sensei-write only. Prefer fixed bilingual categories; omit sensitive free text from the first version.

### 13. **Competition is a choice / 比べ方を選ぶ**
**What it is:** Add sensei competition settings and a student preference: “my progress only,” “paired practice” or “season showcase.” Default to private progress; sharing requires both sensei permission and student opt-in, revocable anytime.
Use seasonal aliases for class views; real names appear to classmates only under explicit sensei permission and the learner's sharing choice. Keep all views behind the existing PIN session.

**Why it helps:** Autonomy includes declining comparison. A learner who dislikes leagues still receives the same XP, goals and celebrations; no reward for opting in.
**Effort:** M. **Risk/gotcha:** In two-to-ten-person classes aliases are pseudonyms, not guaranteed anonymity; scores, colors and chronology can identify people. Redact at `worker/index.ts:87–98`, including IDs/colors/exact totals when unnecessary. Private mode must remove the peer payload, not just hide a component. Revocation removes future responses and clears local shared caches; it cannot retract already viewed information.
**Needs schema change?** Yes: `student_preferences(student_id, competition_mode, share_alias, share_name, consent_version, updated_at)`; class defaults may use existing `settings` without new DDL. Amend the `Board` union to represent explicit allowed aggregates. Self-service writes must authorize the session student, with sensei overrides restricted to class permissions.

### 14. **A quiet celebration with one next step / 小さなお祝い**
**What it is:** Extend Today Result and the next student board visit with one prioritized message: “You returned,” “Kanji grew by one,” “You held your target,” or “New level.” Show a small original stamp, a short XP explanation and one optional next action.
For a low-score first result: “First practice recorded / 最初の練習を記録,” rather than only the existing “Keep going” or an empty stamp circle.

**Why it helps:** Every learner receives truthful acknowledgment. One focal event prevents award overload; mentioning a concrete behavior/result gives more direction than generic praise.
**Effort:** S. **Risk/gotcha:** Do not call every result a personal best or imply an improved score when none exists. Use polite live announcements, keyboard-dismissable controls, adequate text contrast and a static reduced-motion version; avoid autoplay sound or mandatory overlays.
**Needs schema change?** No for derived result messages and session-only replay prevention. If needed use `hanamaru-celebration-seen-<studentId>` locally, reset on sign-out/shared-device changes; a local flag is convenience only, never an authoritative achievement record.

### 15. **Welcome back / おかえり**
**What it is:** After two missed expected opportunities, replace the streak-loss message with a private welcome and an optional two-visit re-entry goal: “Record one practice, then choose your next step.” Retain all earned XP/titles; do not demand recovery of missed work.
Also soften the existing score-drop comeback badge: recognize returning independently of the current “drop then gain 3” condition in `analyze.ts:107–110`.

**Why it helps:** Reduces the cost of restarting. Return and score recovery are different achievements, so a returning learner can succeed even when confidence and marks are still rebuilding.
**Effort:** M. **Risk/gotcha:** No extra comeback XP, intentional-drop bonus or absence-count notification visible to peers. A low score is not itself evidence of disengagement. Base the trigger on expected opportunities from idea 3; before those data exist offer a neutral welcome without inferring an absence reason.
**Needs schema change?** Reuse `test_participation` and `student_goals`; no additional tables. A score-only recovery seal can remain derived. No email, student account or reminder infrastructure.

## Concrete XP proposal against `src/game/analyze.ts`

For a fully scored, present learner on a comparable template:

```text
p = clamp(total / templateMax, 0, 1)
A = 10                             // participation, including a genuine 0 score
S = round(10 * p)                   // bounded normalized attainment
h = highest prior p for this learner in the same comparable template cohort
G = h exists ? min(10, floor(100 * max(0, p - h) + 1e-9)) : 0
M = p >= 0.90 ? 10 : p >= 0.70 ? 6 : 0
R = eligible learning rhythm ? 2 : 0   // idea 3; omit until participation data exist
XP = A + S + max(G, M) + R         // 10–32; never subtract XP
```

`G` counts percentage points, not relative-percent change. A five-percentage-point improvement earns 5; gains above ten points cap at 10. Use a monotone personal high-water mark instead of just `prev.total` so a deliberate dip cannot earn the same growth reward repeatedly. Do not reset `h` with every season: season baselines affect event points, not lifetime XP. A non-comparable syllabus/test-difficulty change needs a teacher-designated new comparison cohort; template identity alone cannot establish equal difficulty. First attempts get participation/attainment/mastery, without a fabricated improvement bonus. If `templateMax <= 0` or required section rows are missing, flag incomplete data and award no XP until corrected; do not use the current `max = total` fallback to declare mastery.

Replace the per-perfect-section and personal-best XP bonuses with the bounded growth/mastery route; retain their existing cosmetic achievements. Remove the beat-partner XP bonus. Replace the escalating 2/4/6 streak component with optional flat `R`; no reward for logins, kudos, opting into competition, quest selection or league placement. Cap XP eligibility at one designated scored opportunity per learner per teaching date, selected by sensei before the class; retakes remain feedback-only. Otherwise an equal participation floor would make repeatedly creating tests an XP farm. This designation requires an `xp_eligible` test flag with server enforcement for v2, in addition to the version fields in idea 2. A score of zero and absence remain distinct.

Examples without the optional rhythm bonus, all on the default 20-point template:

| Scenario | Current XP before rivalry/streak | Proposed XP | Meaning |
| --- | ---: | ---: | --- |
| Stable 6/20, no perfect sections | 6 | 13 | Participation advances a struggling learner |
| New high 10/20 after prior high 8/20, no perfect sections | 24: 10 + 10 PB + 4 growth | 25: 10 + 5 + 10 | A meaningful improvement approaches maintained mastery |
| Stable 18/20, two perfect 5-point sections | 28: 18 + 10 sections | 29: 10 + 9 + 10 | Strong sustained learning still earns recognition |
| Stable 20/20, three perfect sections | 35: 20 + 15 sections | 30: 10 + 10 + 10 | Mastery is rewarded without repeatedly stacking section bonuses |
| 14 → 8 → 14, no perfect sections, earlier high 14 | 24 on the final test: 14 + 10 growth | 23: 10 + 7 + 6 | Recovery is acknowledged without re-earning old growth |

This closes reward gaps; it does not promise identical XP for different attainment or make app XP a language proficiency measure. Before adopting, replay actual de-identified classroom histories locally to inspect time-to-next-level under `xpForLevel()` and discuss with sensei. Do not retune thresholds and scoring simultaneously: first preserve thresholds, compare distributions, then make a separate informed choice. Avoid “one strong test closes the gap” copy: lifetime gaps can be large even under fairer rules.

### Rollout and integrity

Historical v1 tests keep v1 XP and achievements; v2 applies only from the announced effective test/date. Sum versioned per-test XP before calling `levelFor()`; seed v2 high-water marks from valid comparable v1 history to prevent re-earning old progress. Keep a stable versioned formula implementation used by Worker and UI; `Today.Result` before/after comparisons must use the same versions. Do not globally replace `analyze()` and silently recalculate old totals.

Edits/deletions in History currently recalculate derived results. Continue to recompute affected later results and show that impact to sensei; do not claim these are permanent earned balances. A later immutable ledger would be a separate scope. For leagues, snapshot baseline/targets/rules at enrollment, show provisional results until sensei closes the season and require explicit correction/reopening after closure. Score correction must not replay a celebration as a newly granted reward.

Use existing authenticated board fetches for derived calculations; compute class/team/season aggregates on the Worker and send only permitted values. Batch small D1 writes and add indexes on learner/date/event lookup keys; no real-time sockets, scheduled jobs or per-keystroke writes are needed for these ideas. Keep Today scoring circles and Save and stamp uninterrupted; put setup in Students and optional recognition after saving. All persisted browser keys start `hanamaru-`; local storage is never a consent or reward authority. EN/JA labels, readable numeric explanations, non-color-only progress, keyboard targets and reduced-motion variants are acceptance requirements throughout.

## Top 5 to build first

1. **Competition is a choice (13):** fix the actual Worker peer exposure and misleading maximum-peer framing before introducing shared views. Private progress remains useful for everyone; no additional competition feature should ship before this gate.
2. **Quiet celebration (14):** small immediate benefit to low scorers using existing Result/StudentBoard components. Truthful participation acknowledgment works before any new XP system and adds no score-entry burden.
3. **My next small step (1):** a personal, learning-linked target gives every learner a reason to return. Build one target type and private progress before expanding into quests, avoiding a large reward catalogue.
4. **Fair progress XP (2):** largest fairness improvement, but first verify replay scenarios and version migration. Include opportunity designation and high-water tracking; ship a complete understandable rule rather than extra ad hoc bonuses.
5. **Grow the class flower (5):** the simplest shared success mode after permission controls. Everyone contributes equally; it works before team balancing, season scheduling or rank calculations. Keep privacy defaults restrictive for tiny classes.

Next dependency: expected-participation records (3) unlock fair rhythm, re-entry and opportunity-based seasons. Add that foundation before team events or leagues; do not pretend current missing-score rows contain attendance intent.

## Ideas rejected and why

- **Public real-name lifetime leaderboard by default:** conflicts with privacy and entrenches both ability and join-date advantages. Consent must apply in the API, not only the screen.
- **Maximum classmate score labeled “your partner”:** creates an invisible moving opponent and makes the lower scorer lose repeatedly. Use explicit mutually agreed pairings or remove head-to-head framing.
- **Relative-percent growth ranking or unlimited previous-test improvement XP:** magnifies tiny baselines and rewards intentional dips. Prefer percentage points, historical high-water marks and bounded personal targets.
- **Zero-sum points, loss penalties, demotion and red last-place labels:** make someone else's success a personal setback and can reduce willingness to attempt difficult material.
- **Daily login streaks, purchased freezes, paid catch-up or boosted XP for returning:** reward access/grinding rather than learning; bonus-for-absence creates an avoidable incentive. Use scheduled rhythm and nonnumeric welcomes.
- **Winner-only flowers or a compulsory class average-score target:** weaker learners can feel responsible for withholding everyone's reward. Count equally valued participation or private personal-target contributions instead.
- **Random rewards, loot boxes, copyrighted mascots and mandatory celebration sound:** add distraction/licensing or accessibility issues without a clear instructional purpose. Use original deterministic seals and quiet optional motion.
- **Full team/season system in the first release:** a class of two gains little from the scheduling/consent complexity. Start with private goals and cooperative progress; ask the actual class whether comparison is welcome.

## Verification and remaining decisions

Planning only: inspected `README.md`, `src/game/analyze.ts`, `src/game/levels.ts`, all five `src/pages/*.tsx`, `src/game/types.ts`, `src/styles.css`, relevant `worker/index.ts` board/save/auth routes, `migrations/0001_init.sql`, and `docs/screenshot.jpg`. Source references above identify the relevant current behavior. Verified 15 ideas, each with what/why/effort/risk/schema fields, five build priorities and explicit rejected ideas; checked the XP example arithmetic and report-only diff scope. No app code, migrations, commits, deployments or live data changed; runtime tests are not applicable to a planning document.

Open questions for implementation: Is competition welcomed by the learners, especially teens? Which opportunities are expected for each learner? Do materially different-difficulty tests share one template? Does sensei want strictly preserved historical XP (recommended here) or an explicitly communicated recalculation? Who selects/approves aliases and sharing for minors? Can sensei accept one optional setup decision per term while keeping daily scoring unchanged? These do not block this brainstorm.
