SUMMARY: done — sensei-only audit log implemented; browser visual QA remains manual.
Changed: additive migration, shared snapshot/diff logic, Worker logging/API, Log page, Students link, EN/JA copy/styles, tests.
Verified: typecheck/lint; 75 Vitest tests; production build; local D1 migration and live Worker API checks.
Environment: test/build require --configLoader native here because node_modules is a junction outside this worktree.
Open: browser captures failed (protocol connection closed; escalation rejected); perform the 375px visual/keyboard checklist below.

## Implementation

- `migrations/0002_audit_log.sql`: additive UTC audit table and descending timestamp index. Existing tables are unchanged.
- `src/game/audit.ts`: explicit snapshot allowlists, stable ordering/no-op comparison, names alongside student IDs, full template/section metadata, all scores and answer details, absent students, readable changed-field diffs.
- `worker/audit.ts`: standalone logging failures are caught and console.error'd. Test mutations and their audit insert share one D1 batch. On batch failure, D1 rolls back the transaction and the mutations are retried without the insert. A genuine mutation error still propagates. Test creation now batches the test row, scores, and log together; MAX(id) resolves the newly inserted test inside that serialized transaction.
- `worker/index.ts`: logs all six requested actions as sensei. Reads a complete before snapshot before edits/deletes; unchanged edits return without a mutation or log row. Student snapshots never include PINs/hashes; PIN events have null before/after. `/api/log` follows the existing sensei guard and returns `{ entries, nextBefore }` with parsed `before`/`after`, descending IDs, limit capped at 200, exclusive `before` pagination. `/api/board` has no audit fields.
- `src/pages/Log.tsx`: sensei-only component and route, reached from Students without adding main navigation. Localized local time, action text plus rounded/dashed/double borders, red deletions, native details, before/after scores and answer details, full deleted scores, All/Edits/Deletes, retry/empty states, and older-page loading. Filters apply to loaded entries; older pages can be loaded while filtered.
- Snapshot JSON is limited to **256 KiB per before/after snapshot**, measured in UTF-8. Oversized snapshots become an explicit `{ omitted: true, reason: 'size_limit', bytes }` marker, and the UI explains unavailable details. These exceptional entries cannot reconstruct the test; normal snapshots retain all data. Scoring remains available.

## Automated verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --configLoader native
npm.cmd run build -- --configLoader native
git diff --check
```

Results: typecheck and lint pass; 9 test files / 75 tests pass; production Worker/client build passes; whitespace check passes. Pure tests cover single-score changes, no-op equivalence, delete shape, PIN exclusion, absent/missing students, answer-only changes, and UTF-8 limits. Worker tests cover batch composition, audit failure retry, mutation error propagation, standalone failures, authentication/authorization, parsed snapshots, and cursor validation. UI tests cover changed-only diffs, absent-student suppression on edits, deletion details, pagination/filtering, EN/JA, student non-fetch, oversized entries, retry and empty states.

The unmodified `npm test` and `npm run build` commands hit EPERM writing bundled configuration to `node_modules/.vite-temp`: node_modules is a junction to the sibling checkout. Escalation was rejected. Native config loading avoids those external writes with equivalent project configuration. On an ordinary writable dependency install, use the requested sequence:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Wrangler's default user-profile log location was also unwritable; use a workspace log directory:

```powershell
$env:WRANGLER_LOG_PATH = "$PWD/.wrangler/logs"
```

## Local migration and server

```powershell
npx.cmd wrangler d1 migrations apply hanamaru --local
npx.cmd vite --port 8810
```

Both migrations applied successfully to the local DB. For this junction-constrained sandbox, the server was started with an ignored `.wrangler/audit-dev.mjs` helper (native config loader and workspace cache):

```javascript
import { createServer } from 'vite'
const server = await createServer({
  configLoader: 'native', cacheDir: '.wrangler/vite-cache',
  server: { port: 8810, strictPort: true },
})
await server.listen()
server.printUrls()
```

Run that helper with `node .wrangler/audit-dev.mjs` if the regular Vite command fails on the cache junction. No package/config changes or new dependencies are needed.

## Manual API recipe (PowerShell + curl)

Use only the local server. All fixtures are disposable local data. This verification initialized the new local database with the fixture sensei PIN `867530991`; it did not change `.dev.vars` or any remote database. If your local database already has another sensei PIN, substitute it. For a fresh DB, obtain SETUP_CODE from your own `.dev.vars` notes and call setup once.

```powershell
$base = 'http://localhost:8810'
$pin = '867530991' # disposable local fixture only
curl.exe -sS "$base/api/session"
# If needSetup=true:
# $code = Read-Host 'Local SETUP_CODE from .dev.vars'
# @{pin=$pin; code=$code} | ConvertTo-Json -Compress | curl.exe -sS -c .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/setup"
@{pin=$pin} | ConvertTo-Json -Compress | curl.exe -sS -c .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/login"
$student = '{"name":"Audit manual fixture"}' | curl.exe -sS -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/students" | ConvertFrom-Json
$sid = [string]$student.id
$body = @{ date='2026-12-14'; templateId=1; note='Audit QA'; scores=@{} }
$body.scores[$sid] = @{ kanji=@{ value=3; detail=@(1,1,1,0,0) }; vocab=@{ value=4 }; speaking=@{ value=7 } }
$created = $body | ConvertTo-Json -Depth 10 -Compress | curl.exe -sS -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/tests" | ConvertFrom-Json
$tid = $created.id
curl.exe -sS -b .wrangler/audit.cookies "$base/api/log?limit=200"
# Identical save: newest log ID must remain unchanged.
$body | ConvertTo-Json -Depth 10 -Compress | curl.exe -sS -X PUT -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/tests/$tid"
$body.scores[$sid].kanji.value = 4
$body | ConvertTo-Json -Depth 10 -Compress | curl.exe -sS -X PUT -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/tests/$tid"
curl.exe -sS -X DELETE -b .wrangler/audit.cookies -H 'Content-Type: application/json' "$base/api/tests/$tid"
$page = curl.exe -sS -b .wrangler/audit.cookies "$base/api/log?limit=2" | ConvertFrom-Json
$page | ConvertTo-Json -Depth 20
curl.exe -sS -b .wrangler/audit.cookies "$base/api/log?limit=2&before=$($page.nextBefore)"
$reset = '{}' | curl.exe -sS -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/students/$sid/pin" | ConvertFrom-Json
# Check sensei.pin_change; restore the fixture PIN afterwards.
@{current=$pin; next='867530992'} | ConvertTo-Json -Compress | curl.exe -sS -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/pin"
@{current='867530992'; next=$pin} | ConvertTo-Json -Compress | curl.exe -sS -b .wrangler/audit.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/pin"
@{pin=$reset.pin} | ConvertTo-Json -Compress | curl.exe -sS -c .wrangler/audit-student.cookies -H 'Content-Type: application/json' --data-binary '@-' "$base/api/login"
curl.exe -i -b .wrangler/audit-student.cookies "$base/api/log" # 403
curl.exe -i "$base/api/log" # 401
curl.exe -sS -b .wrangler/audit-student.cookies "$base/api/board" # no log data
```

Evidence from live API assertions: all six actions observed; created entity ID matched the test; snapshots retained student names; identical PUT produced no log; edit preserved Kanji 3 → 4; deletion preserved all three sections and details; pagination used exclusive IDs; invalid cursors returned 400; PIN values/hashes absent; anonymous 401/student 403; student board excluded log data.

A temporary local BEFORE INSERT trigger raised an SQLite ABORT on audit_log. Student add and test create/edit/delete still returned 200; board assertions confirmed saved/updated/deleted scores, no duplicate tests, and no phantom log rows. Worker console errors were emitted. The trigger was dropped after verification. Only disposable local students and audit records remain.

## Browser checklist still to perform

Screenshot capture failed with a browser protocol connection closure; escalation was rejected. Browser rendering and actual keyboard operation are not claimed as verified.

1. Sign in as sensei; open Students → Change log. Verify no new main-nav item. Open `/log` as student: it redirects to the student board and sends no log request.
2. At 375px and desktop widths, check no horizontal overflow, readable long names/notes, action chips, and local timestamps (UTC noon should be 21:00 in Japan).
3. Tab through filter buttons and details summaries. Open/close each disclosure using keyboard; check focus visibility. Edits should show only changed fields; deletes should show the full removed test and absent students.
4. Switch EN/JA, dark/light themes, and reduced-motion preference. Check polite Japanese, red deletions plus double borders/text, and no log animation under reduced motion.
5. Exercise All/Edits/Deletes, Load older, an empty log, and a failed fetch/retry.

No dependencies added; `public/scene/**` untouched; no commits, pushes, deployments, or remote Wrangler operations.
