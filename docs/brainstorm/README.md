# Hanamaru Dojo: v2 brainstorm (planning only, 2026-12-17)

> **Superseded in part by [v2-revised.md](v2-revised.md)** (2 students, fixed format). Read that first; the sensei/student/visual reports below are the raw 15-idea pools, written for a bigger class.

Claude (synthesis, constraints) + ChatGPT/Codex strong workers (three parallel analyses of the real code).
No product code changed. Full reports: [sensei.md](sensei.md) · [student.md](student.md) · [visual.md](visual.md) (15 ideas each, effort/risk/schema notes, rejected ideas).

## Real bugs / gaps found in the existing app (fix before new features)
1. **Privacy leak:** `worker/index.ts` ~L88-98 sends every peer's name and totals to each student; "partner" is really "best of all peers", not 1:1. Filter server-side. Gate for all competition features.
2. **Editing a test erases its note** (`Today.tsx` omits `note`, server writes ''). Notes also reach students, so private notes need their own table.
3. **No undo:** deleting a test is permanent; edit drafts not persisted; changing template wipes marks.
4. **Dark-mode contrast:** white on `#ea5a45` is 3.47:1 (<4.5). Chart SVG labels shrink too small on phones.
5. **Trend chart denominator** uses the latest template's max for old tests (wrong if formats differ).
6. **Absent = missing rows:** no real attendance, so streak/absence logic can't be trusted.
7. No JA/EN toggle exists yet. (Storage keys use the `hmd-` prefix: unique per project, so fine.)

## Recommended build order (Claude's synthesis)
**Phase A: trust + safety (small, no new features):** peer-data filtering (bug 1), keep notes on edit (2), soft-delete/undo + draft recovery (3), contrast + chart legibility + truthful chart scale (4, 5).
**Phase B: sensei speed:** "full marks, then exceptions" bulk scoring + keyboard entry + iPhone scoring rail; repeat last test setup; class pulse (who is slipping, comparable-score check-ins, private).
**Phase C: student motivation (opt-in, friendly):** "my next small step" personal target; quiet celebration for every test; fair progress XP (improvement vs own baseline, versioned so old XP is not rewritten); class flower (cooperative goal); later: rotating partners, term league, sensei kudos.
**Phase D: beauty:** complete JA/EN toggle; stamp landing + level-up bookmark; empty states; calendar heatmap; seasonal margins (opt-in); private progress postcard.
**Phase E: data depth:** explicit attendance, stable question identity then weak-spot review sets, versioned custom templates, CSV/PDF term reports, backup export.

## Decisions needed from Cosmic
- Does the class welcome competition? (teens/adults) -> default: rank views OFF until sensei enables; improvement-based views ON.
- Keep old XP frozen (recommended) or recalculate everything when XP rules change?
- Real class size and ages? (tiny classes make leaderboards identifying)
- Is per-word/per-kanji tracking worth one extra step of setup for the sensei?
- Parent reports: CSV/print only, or PDF too?
- Seasons/sound: opt-in only, agreed?

## Rejected (consensus)
Voice auto-scoring; copying last marks or defaulting to perfect; guessing missed items from totals; public "struggling" lists or auto-warnings to parents; public named leaderboards; confetti-style celebration (use ink/stamp/bookmark language); copyrighted mascots.
