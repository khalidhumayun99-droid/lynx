# Operations Hub canonical mapping cutover — 2026-11-27

## Status: staged; not released

- CHUCK PR #300: https://github.com/KaranBarua01/CHUCK/pull/300
- LYNX PR #133: https://github.com/khalidhumayun99-droid/lynx/pull/133
- GitHub Actions validation failed on both branches (no job logs/steps available); do not treat this as a passing build.
- All new tables below are additive and already exist in remote D1. Old tables are untouched.
- The running Workers have **not** been replaced by this change.
- Do **not** enable Ops Hub writes or broaden its role list as part of this migration.

## Existing ground truth

- Primary D1 `injcoedb`: `client_registry`, `user_registry`, `client_team_assignments`.
- Cleaner D1 `coecleanerdb`: `coe_workbooks`, `coe_workbook_identity_links`, `ops_client_verification_files`, `ops_sheet_tracking`.
- Ops Hub account membership is now an additive 42-client `ops_workspace_clients` table in `injcoedb`. The client IDs, roles, and live assignments themselves are not duplicated.
- Private `lynx-operations-api` should read the main D1 through its new `DIRECTORY_DB` binding; existing `DB` remains the Cleaner D1.
- Per-client due dates stay in Cleaner D1, keyed by canonical numeric ID in `ops_account_delivery_schedule`.
- Original `ops_account_mapping` is **retained** for rollback and historical audit, with no updates or deletes.

## Applied additive schema

1. `operations/schema/injcoedb-ops-workspace-clients-20261127.sql` -> **injcoedb**. Exactly 42 previously mapped clients by verified canonical ID. Do not put this migration in the Cleaner migration directory.
2. `operations/migrations/0003_canonical_account_delivery.sql` -> **coecleanerdb**.
3. `CHUCK/chuck-data-engine/migrations/coe-workbook-ownership-snapshot-20261127.sql` -> **coecleanerdb**.

Never apply a Cleaner migration to the primary D1 or vice versa. All scripts are additive/idempotent, and the 42-client seed uses `INSERT OR IGNORE`.

## Historical ownership and privacy

- `coe_workbooks.workbook_owner` is the original Cleaner requester; new `coe_workbook_assignment_snapshots` records a verified COE assignee at the **first Cleaner parse/verification event**, not necessarily the exact workbook creation time.
- A reassignment updates the **current** owner shown from `client_team_assignments`; it does not change the requester or the stored first-observed owner.
- Older workbook historical owners remain **unknown** if no immutable snapshot exists. Do not backfill using today's owner or a filename.
- An immutable `coe_workbook_identity_links.client_id` with resolution `MATCHED_ACCOUNT_KEY` is required before treating the workbook-to-client association as verified.
- For managers, older unverified sheets remain visible with display-only name hints; hints are explicitly marked and may **not** grant row access or become client IDs.
- Never resolve the legacy `Swiss` alias to `Swiss Technologies` automatically: both are distinct central client records.
- Verification uploads are shown to existing management as before. Non-manager access uses exact canonical account keys only; no inferred aliases.
- `OPS_ROLE_ACCESS_ENABLED` and the current LYNX role gate remain unchanged.

## Cutover gates (all must pass)

1. Full CI checks or equivalent verified reproducible build, including TypeScript/Vite, Worker build, unit and authorization tests.
2. Schema parity: 42 central Ops clients equal the 42 previous Ops clients, 1:1 IDs; 0 missing and 0 duplicated.
3. Ops accounts endpoint count remains 42 and contains no unexpected new accounts, test accounts, or retired accounts.
4. Completed Cleaner workbook endpoint count remains unchanged (282 at the Nov 27 read-only snapshot; counts can legitimately grow). Do not convert unknown historical ownership into current ownership.
5. Verification endpoint still returns all eight records to authorized managers (count can legitimately grow).
6. Original `coe_workbooks`, `coe_workbook_identity_links`, `ops_account_mapping`, `ops_sheet_tracking`, `ops_client_verification_files` counts and raw records must not be rewritten by the migration.
7. Unauthenticated requests return 401/403, LYNX role-ineligible requests return 403; PATCH remains blocked at the LYNX gateway (403).
8. Test real Cleaner completion after deploy: exactly one immutable first-observed COE assignment snapshot for a new workbook. Reassign client COE and verify historical snapshot and creator unchanged.
9. Current owner discrepancies (Bremer, CMDT), missing ATL assignments (MFG, Radii Manufacturing), and the Swiss naming conflict are visible for review; do not silently overwrite the canonical owner.
10. Check live GitHub main and production Wrangler asset/source parity before the LYNX deploy.

## Deployment order — only after gates 1–7 can be met

1. Capture Cloudflare current version/deployment IDs for `chuck-data-engine`, `lynx-operations-api`, and `lynx` for rollback.
2. Confirm both additive D1 migrations and the 42-client main-D1 scope are present.
3. Release the CHUCK Data Engine version with the verified transactional snapshot writer.
4. Deploy **private** `lynx-operations-api` with the additional `DIRECTORY_DB` binding.
5. Smoke-test the API through authenticated LYNX; ensure full counts, verification visibility, read-only policy and role permissions.
6. Deploy the LYNX frontend/gateway using repository-to-production source parity, then smoke-test OG UI.

## Rollback — no destructive D1 action

- If any API / visibility / permission test fails, revert the affected Worker to its prior Cloudflare version or commit in reverse order: `lynx`, `lynx-operations-api`, `chuck-data-engine`.
- Existing `ops_account_mapping` still contains the same 42 mappings for old code.
- Do **not** drop the new tables, bulk rewrite history or alter old workbook ownership.
- Keep Ops writes blocked until a separate authorization design is approved.

## Nov 27 verification notes

- 42 central Ops scope rows match the 42 legacy Ops accounts exactly.
- 58 total central clients; do not automatically expose the additional 16 in Ops Hub.
- 282 completed Cleaner workbooks observed on the read-only check; of these, 31 had verified links to an in-scope client, 220 had display-only in-scope filename hints, 19 lacked an in-scope hint, 9 could not be parsed with the legacy filename format, and 3 had verified client IDs outside the current Ops scope.
- Eight verification files; seven names matched an in-scope central client directly. Managers still see all eight.
- Read-only local ownership tests and SQLite immutability tests passed. These do not replace the unavailable GitHub CI checks.
