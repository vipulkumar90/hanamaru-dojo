# Hanamaru Dojo v2: revised plan for 2 students, fixed test format (2026-12-17)

Supersedes the build order in README.md. New facts from Cosmic: test format fixed (Kanji 5, Vocab 5, Speaking 10); exactly 2 students, long term. Planning only, no code changed.

## What 2 students changes
- "Class" analytics, leaderboards, teams, rotating partners and leagues have no meaning with n=2. The pair IS the competition: one fixed rival, head-to-head, shared goals.
- The existing "partner = best of other peers" logic becomes exactly 1:1, so the peer-data leak shrinks to a tidy-up (send only the partner's per-test totals, never other fields).
- Raw-score wins always favour the stronger student: the weaker one can never win, which kills motivation. Competition must be on IMPROVEMENT, with raw scores shown but not rewarded.
- Fixed format removes template management, versioning and the chart-denominator bug (still keep max from the test's own template; trivial).
- Sensei entry is only 2 students x 3 sections: speed features matter far less; reliability (undo, notes) matters more.

## Removed from the plan (and why)
Teams / team festival, rotating partners, term league / seasons, anonymous or named leaderboards, "competition is a choice" aliases and consent flows, class pulse and slipping-student alerts across a class, versioned custom templates and template endpoints, repeat-test setup (Today already remembers the template), bulk "full marks then exceptions" scoring and focus-mode (3 sections x 2 students is a few taps; keep only direct keys 0/1/2 if cheap), expected-attendance rosters (the existing absent toggle is enough), heatmap calendar (too few tests: use a timeline), section radar (3 axes: use paired bars), seasonal themes, sound, CSV/PDF term-report suite, voice scoring.

## Kept, modified
1. **Sensei Compare page (NEW, her request).** See below.
2. **Partner XP fix:** remove the "outscore partner" XP bonus (always same winner). Replace with "Closed the gap / improved more than partner this test" so either student can win. Keep win/tie/loss record as a friendly stat only. Freeze old XP (version the rules) unless Cosmic prefers recalculation.
3. **Improvement-first motivation (student board):** "next small step" personal target (one per student, e.g. beat own last Speaking), quiet celebration after every test (also for low scores: "you showed up, +N"), ghost line for own personal best on the chart.
4. **Pair goal ("Grow the flower together"):** one shared bloom that grows from both students' progress; cooperative, so the weaker student contributes equally. Tiny, replaces teams/league.
5. **Sensei kudos:** one short specific note per test shown to the student (also fixes the note-erased bug: keep note on edit; separate private-notes field for sensei only, new column, not sent to students).
6. **Safety:** undo / soft-delete for tests, persist edit drafts, template switch must not wipe marks, keep notes on edit.
7. **Beauty / a11y:** dark-mode contrast fix (3.47:1 -> >=4.5:1), chart label legibility on phones, iPhone-friendly scoring layout, complete JA/EN toggle, stamp-landing animation (reduced-motion safe), level-up bookmark instead of confetti, better empty states.
8. **Backup:** one-tap JSON/CSV export of all scores (2 students = tiny; cheap insurance).

## Sensei Compare page: the visual helper
New nav item "Compare / 比較" (sensei only), phone-first. Reuse `TrendChart` (already takes several series) and the per-student colours.
1. **Two-line chart** of total score over tests, tabs Total / Kanji / Vocabulary / Speaking (same tabs as StudentBoard). Distinct line style + marker shape per student (not colour alone). Optional toggle "% of max" so Speaking (10) and Kanji (5) compare fairly.
2. **Head-to-head strip:** one row per test: two bars side by side, gap number, small arrow for who improved more vs their previous test.
3. **Gap-over-time mini line:** is the difference shrinking or growing (friendly framing: "getting closer").
4. **Strengths bars:** average % per section for each student, paired bars: instantly shows who needs help where.
5. **Trend badges:** per student, last-3-tests direction (up / flat / down) and latest vs personal best; one auto sentence ("Ren +3 on Speaking over the last 3 tests; Aiko dipped on Vocabulary"). Private to sensei; wording neutral, never shaming.
6. Also: tiny sparklines on the Students list rows, linking to Compare.
Needs a bug fix first: `TrendChart` positions x using the longest series; if a student missed a test their point's index is -1. Build x-axis from the union of test ids.
No schema change needed; all data is already in the board payload.

## Revised build order
A. Safety + correctness: keep notes on edit, soft-delete/undo, draft persistence, contrast, chart x-axis union fix, tidy peer payload.
B. Sensei Compare page + Students sparklines (her explicit ask; ship early for feedback).
C. Improvement-based rivalry: XP rule change (versioned), gap/improvement stats, next small step, quiet celebration, kudos note.
D. Beauty: JA/EN toggle, mobile scoring layout, stamp landing, bookmark, empty states.
E. Later/optional: pair flower goal, backup export.

## Decisions (Cosmic, 2026-12-17)
1. Old XP frozen: new rules apply only to tests saved after the change. Store an `xp_rules` version on each test (or a cutover date) so analyze.ts picks the rule set per test.
2. Words differ every test (always 5 kanji, 5 vocab, 5 speaking): per-word weak spots DROPPED. Section-level trends already cover it. Only revisit if the sensei wants to type words each test.
3. Both students are adults: friendly full rivalry is fine, no need to soften wording. Keep the win/tie/loss record visible and a mild head-to-head. Still keep the improvement bonus so the weaker scorer can win something; drop "kid" framing (celebration tone: plain and respectful, no cutesy).
4. Compare page: sensei only. Students keep their own board with the partner line they already have.
5. Parent sharing not required: DROP the progress-card image and any print/PDF report.

## Final scope
A Safety: keep notes on edit, soft-delete/undo, persist edit drafts, template switch keeps marks, contrast fix, chart x-axis union fix, tidy peer payload.
B Sensei Compare page + Students sparklines.
C Improvement-based rivalry with versioned XP (old tests frozen), next small step, quiet celebration, sensei note per test.
D Beauty: JA/EN toggle, mobile scoring layout, stamp landing, level-up bookmark, empty states.
E Later, optional: pair flower goal, backup export.
Removed since last revision: weak spots, progress card, print/PDF.
