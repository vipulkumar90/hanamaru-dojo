SUMMARY
Status: partial — v1 scoring restored on v2; rendered viewport verification blocked.
Files changed: Today.tsx, styles.css, phase2.test.ts, this report.
Verified: typecheck, lint, 48 tests, build, diff check, layout scan.
Open questions: none; desktop fit and phone rendering still need browser confirmation.
---

- `src/pages/Today.tsx:136`: restored main’s student-first articles: coloured serif names, large running totals, three labelled scoring rows with section totals, and bottom “Absent today” checkboxes. Removed the grouped sections and duplicate sticky summary. Kept disabled absent marks, student-specific accessible labels, JA/EN strings, drafts, template mark retention, note-on-edit, and save/result behavior.
- `src/styles.css:87`: restored v1’s full-width scoring grid, equal columns at 800px, stacked students below, original spacing, hairlines, and large fluid round marks. Marks have a 44px minimum. `src/styles.css:108` keeps desktop Save in normal flow with a compact note alongside it; line 218 pins Save above phone navigation with the existing safe-area offset. Stamp landing and reduced motion remain at lines 125 and 233.
- `src/pages/Today.tsx:167`: retained “Tap a circle…” because main includes it.
- `src/pages/phase2.test.ts:114`: replaced grouped-layout assertions with student/section/item keyboard order, bottom absence controls, independent running totals, and absence/draft/save regressions. Existing phase-1 note/template tests remain passing.

Verification: `npm run typecheck && npm run lint && npm test && npm run build` exited 0; 48/48 tests passed. Build produced both bundles despite a nonfatal Wrangler log-path EPERM. `git diff --check` passed; Impeccable layout scan returned `[]`.

Remaining verification: 1440×900 and 375×667 screenshots failed before loading with browser connection error 10054. Automatic approval review rejected the escalated screenshot retry: “approval request failed.” Desktop no-scroll fit remains unmeasured. No other deviations; no worker, migrations, API, dependency, commit, push, or publication changes.
