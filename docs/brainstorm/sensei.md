# Sensei workflow report

Planning only. No product code changes, commits, pushes or publication.

## Findings

- Today already remembers the last template and restores same-day new-test drafts. It does not persist edit drafts. Changing template clears entered marks immediately (`src/pages/Today.tsx:51–83`).
- Native scoring buttons support keyboard activation but only cycle values. Five perfect speaking answers require ten taps (`src/components/ScoreMarks.tsx:8–10`).
- History supports editing and confirmed permanent deletion, without recovery (`src/pages/History.tsx:10,39–42`; `worker/index.ts:198–200`).
- `scores.detail` contains positional numeric arrays without question identity. Today reconstructs positions from section totals when detail is missing; these positions cannot identify actual mistakes (`src/game/types.ts:4`; `src/pages/Today.tsx:16–20`).
- Missing scores mean absent; all-absent tests cannot save. Historical expected rosters are not modeled (`src/pages/History.tsx:30–33`; `worker/index.ts:120`).
- Editing can erase `tests.note`: Today omits it and the server substitutes empty text. Students also receive this field, so it cannot safely hold private observations (`src/pages/Today.tsx:93`; `worker/index.ts:89,123–127`).
- Templates already store JSON sections, but lack management endpoints. Improvement rewards compare raw totals, which becomes misleading across formats with different maxima (`worker/index.ts:65–67`; `src/game/analyze.ts:67–80`).

Effort: **S** localized change; **M** coordinated UI/API work; **L** persistent workflow with migration/recovery testing. Every idea retains PIN-only access, EN/JA, phone-first entry, keyboard accessibility, reduced motion, friendly improvement and private student data. Use `hanamaru-` storage keys; migrate existing `hmd-*` keys when touched (`src/api.ts:25–26`).

## 15 ideas

1. **Direct keyboard scoring** | Today accepts 0/1/2 on focused marks and arrow navigation within sections. Optional single-student focus mode provides Next student.
   | Why: fewer cycles and less scrolling.
   | Effort: S | Risk/gotcha: preserve native Tab/Space/Enter; never intercept notes, dates or Japanese IME input. | Needs schema change? No.

2. **Full marks, then exceptions** | Add section-level Fill full/Clear, with selected-student bulk actions and immediate Undo. Distinguish reviewed sections from untouched zeros in drafts.
   | Why: perfect speaking drops from ten taps to one action; assessed zero remains explicit.
   | Effort: M | Risk/gotcha: never prefill perfection automatically; show affected names/count. | Needs schema change? No for local review flags; yes for saved partial assessments.

3. **Repeat test setup** | History > Use this setup copies format and selected question labels, sets today’s date and starts unreviewed scores. Same questions retest retains item IDs.
   | Why: preparation becomes reusable beyond the existing last-template default.
   | Effort: S/M | Risk/gotcha: never copy scores or attendance; protect dirty drafts. | Needs schema change? No initially; labeled questions require idea 7.

4. **Undo and draft recovery** | Provide a bounded action stack covering marks, bulk edits, absence and template changes. Persist new/edit drafts across midnight with a dated recovery choice.
   | Why: mistakes and interrupted lessons stop causing reentry.
   | Effort: M | Risk/gotcha: guard destructive template switches; expire sensitive drafts, clear on sign-out and detect stale edits. | Needs schema change? No locally; revision column recommended for conflicts.

5. **Reliable saves and recoverable deletion** | Use request IDs for idempotent new-test retries; retain drafts until confirmed. Replace permanent deletion with trash/Restore.
   | Why: avoids duplicate submissions and recovers accidental deletion.
   | Effort: M | Risk/gotcha: test insertion currently precedes its score batch (`worker/index.ts:123–131`); make logical saves atomic and preserve archived students’ historical scores during edits. | Needs schema change? Yes: request ID, revision, `deleted_at`.

6. **Lesson notes that survive edits** | Surface the existing 200-character lesson/topic note in Today and History. Round-trip existing notes and preserve omitted values during updates.
   | Why: adds context and closes a current data-loss path.
   | Effort: S | Risk/gotcha: label student visibility explicitly; keep confidential observations elsewhere. | Needs schema change? No.

7. **Stable question identity** | Add a collapsed Questions panel with word/kanji, reading, skill and reusable item ID. Store immutable per-test mappings between section/index and item.
   | Why: makes numeric detail attributable without labeling separately for each student.
   | Effort: M | Risk/gotcha: legacy/synthetic detail remains unattributed. Require exact detail length and `sum(detail)=value`; current validation enforces neither (`worker/index.ts:114–117`). | Needs schema change? Yes: item bank and test-item mapping.

8. **Weak spots and review sets** | Sensei student detail lists item/skill accuracy, attempts and last practice. Suggest up to five review items where latest-five-observation accuracy is below 70%, with at least three attempts.
   | Why: turns recurring mistakes into the next lesson’s setup.
   | Effort: M | Risk/gotcha: accuracy=`sum(points)/sum(maxima)`; exclude absences and reconstructed detail. Show sample sizes; distinguish different readings/tasks. | Needs schema change? No beyond idea 7.

9. **Class pulse** | Private Insights shows assessed counts, median section percentages and questions missed by at least half the assessed students. Include exact counts and text-table drill-down.
   | Why: reveals shared teaching gaps without opening every board.
   | Effort: S/M | Risk/gotcha: small samples require visible denominators; exclude missing assessments and include improvement highlights. | Needs schema change? No for sections; item analysis needs idea 7.

10. **Private slipping-score check-ins** | Flag when the latest three comparable attended tests average at least ten percentage points below the preceding three. Show observations, changing sections and a conversation prompt.
    | Why: focuses preparation on changes in learning rather than cumulative XP.
    | Effort: M | Risk/gotcha: require six observations; identical maxima do not imply equal difficulty. Never expose public labels or diagnoses. | Needs schema change? No for computation; yes for saved follow-up state.

11. **Explicit attendance** | Record Present/Absent/Not assessed against an expected roster, including all-absent lessons. Privately flag two consecutive expected sessions missed.
    | Why: separates absence, missed assessment and unfinished entry.
    | Effort: M | Risk/gotcha: legacy missing rows remain Unknown; distinguish canceled lessons, enrollment periods and multiple tests per session. | Needs schema change? Yes: attendance, expected roster/enrollment; session identity if needed.

12. **Versioned custom formats** | Settings > Test formats supports duplication, section ordering, EN/JA labels, item counts and points per item; calculate `max=items*perItem`. Used formats become immutable versions.
    | Why: supports grammar, writing and shorter oral checks.
    | Effort: M | Risk/gotcha: adapt the five-column marks layout (`src/styles.css:89`); define compatible-format reward comparisons before mixing maxima. | Needs schema change? Existing JSON supports basic creation; lineage/archive metadata requires additions.

13. **Private notes and follow-ups** | Students > Notes stores dated observations, optional next action/due date and completion. Provide a separate teacher-approved parent-report comment.
    | Why: replaces scattered reminders and preserves lesson context.
    | Effort: M | Risk/gotcha: enforce privacy server-side; never reuse shared `tests.note` or include private notes in default exports. | Needs schema change? Yes: `student_notes` with student/test links, text, dates and completion.

14. **CSV, PDF and term reports** | History > Reports selects student/date range/language, previews section scores, comparable progress, strengths, goals and approved comment. Export UTF-8 CSV or A4 browser print-to-PDF.
    | Why: replaces manual parent summaries and spreadsheet copying.
    | Effort: M | Risk/gotcha: omit peer names/PINs; show unknown attendance honestly; escape CSV formulas/quotes/newlines and verify Japanese page layout. Keep sharing manual. | Needs schema change? No for live reports; yes for named terms/frozen issued snapshots.

15. **Backup and preparation reminders** | Settings exports versioned JSON covering templates, archived roster, tests, detail, items, attendance and notes. Restore previews validation/counts. Offer in-app due lists and recurring calendar downloads.
    | Why: protects teaching records and reduces forgotten preparation.
    | Effort: L for restore; S for export/reminders | Risk/gotcha: board JSON is incomplete. Exclude credentials/secrets; preserve existing authentication and regenerate PINs where necessary. Explain private backup storage and rehearse restoration. Calendar alerts require teacher setup. | Needs schema change? Not for initial export/calendar; optional preference settings.

## Top 5 to build first

1. **Bulk scoring (2):** greatest daily tap reduction; include direct-key entry where cheap.
2. **Undo/recovery (4):** protects bulk operations and interrupted lessons.
3. **Class pulse (9), then comparable-score check-ins (10):** useful insight from existing totals without extra entry.
4. **Question identity (7), then weak spots (8):** prerequisite for credible word/kanji analytics; pilot optional labels on one format.
5. **Date-range CSV/print reports (14):** reduces parent/term administration immediately; add reliable attendance rates after idea 11.

Correctness prerequisites: preserve existing lesson notes when touching save; reliable retries/trash should accompany expanded save workflows. Ship structured backup export before implementing complex restore.

## Ideas rejected and why

- **Automatic voice scoring/continuous recording:** mixed names/languages and numeric corrections require confirmation; privacy and verification costs outweigh likely benefit for ten students. Reviewed device-keyboard dictation for notes is sufficient initially.
- **Copy previous marks/default everyone perfect:** invents evidence and corrupts analytics/XP. Copy setup only.
- **Infer missed questions from totals:** information is unavailable; reconstructed arrays cannot support item diagnosis.
- **Public struggling-student rankings/automatic parent warnings:** conflicts with privacy and friendly improvement. Keep check-ins private and communication teacher-reviewed.
- **Full school SIS, parent accounts or paid AI reports:** disproportionate to one teacher and contrary to PIN-only/free-tier simplicity.
- **Low XP as decline/missing rows as proven absence:** neither establishes the claimed condition.
- **CSV as full backup:** cannot faithfully restore all relationships and metadata.

## Verification and deviations

Analysis commands: `Get-Content` with numbered source output, `rg --files`, `git status --short`, and screenshot inspection through `view_image`. Follow-up checks confirmed the report directory/file exist; `git diff --name-only` returned no tracked modifications.

The existing report contained only the earlier blocked response. Replacing it with this full report using `Set-Content` and required escalation failed with `Rejected("approval request failed")`. No alternative write mechanism was attempted. Direct persistence remains undone; the full report is supplied here for caller persistence.

No runtime tests were run because this is planning-only. No external research, dependency installation or product changes were required.

## Open questions

Are labels prepared before class? Can multiple tests share one attendance session? Which formats/difficulties are comparable? Must issued term reports remain immutable? Is logical recovery with regenerated PINs sufficient, or is full deployment recovery required? These do not block initial entry, recovery or score-export improvements.
