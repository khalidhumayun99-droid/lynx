# Direct Client Registry Cutover — retire `ops_workspace_clients`
**Date:** 2026-11-27 · **Source-of-truth:** GitHub main + Cloudflare Worker versions + `injcoedb`

**COMPLETED IN PRODUCTION 2026-11-27.** PR #138 merged as exact app source `386200705d8b19b666995080a5e0f8362931c5cc`; Cloudflare build `4d5701eb-50e0-464d-a8af-13f206d912b0` succeeded with 58 passing operations tests, and Worker #195 `52c8c477-aaf4-47f5-aaa3-a1d851ddf630` was deployed 100% in deployment `fbf4e815-c5e8-4ac3-9ba0-b36da3ac891b`. After activation, remote D1 `injcoedb` migration dropped only `ops_workspace_clients` and both auto-enrollment triggers. The 42-row restoration script was confirmed an exact snapshot against live table before drop; foreign keys remain clean. Existing 58 active clients, 47 active users, 115 current assignments and all coecleanerdb workbook/legacy records remain. **Do not rerun the migration or promote a docs-only Worker version.**

## Decision and compatibility boundaries
- The central `injcoedb.client_registry` is the **only client identity and operational-eligibility authority**. Client IDs remain the existing immutable integers. No additional SQL tables are created. `client_team_assignments`, `user_reporting_lines`, `user_registry` still determine employee scope and do NOT derive access from client names.
- The old `ops_workspace_clients` 42-row migration snapshot is removed **only after a new LYNX Worker is safely live**. The two `trg_ops_auto_enroll_active_client_*_20261127` triggers are removed with it.
- Audit on 2026-11-27: 58 active canonical registry records, 42 in the temporary table, 16 previously excluded. Of the 16, 12 have at least one active employee assignment and four do not; those four remain invisible to normal team scopes. The verified sole Super Admin may see them for onboarding. Do not silently grant employee rights or invent assignments.
- The 42-row original `coecleanerdb.ops_account_mapping` is a **different table** with delivery dates. It stays intact, as do Cleaner workbooks, 282 identity links, and verification records. This cutover does not rewrite that table, link any workbook by name, or create client/campaign folders in R2.
- The existing `campaign_records` remains the ONLY new Campaign Management table. No changes to typed record history, campaign IDs, notes, or R2 bucket.

## Runtime changes
- `/api/ops-campaigns/clients`: direct active `client_registry` + assigned user/team/reporting-line scoping. Does not reference the retired table. Read-only fields are numeric `client_id`, display name, active COE/ATL as attributable directory hints.
- `POST /api/ops-campaigns`: selected client must still be operationally active and employee must have authorized campaign-management relationship. Super Admin grant remains existing one verified owner only.
- Ops Hub `Accounts & due dates`: displays two clearly distinguished **read-only** views: `Central client directory` from the same scoped canonical API, and `Existing delivery schedule` from the unchanged Cleaner API. We intentionally do not guess which legacy account matches which numeric Client ID by string similarity.
- Future clients registered/activated in `client_registry` appear immediately (subject to assignment), without an Ops-specific INSERT or trigger. Ordinary COE/ATL staff never see unassigned or inactive clients.

## Exact execution order (mandatory)
1. Audit current live Cloudflare LYNX Worker/version, and confirm `injcoedb` has both existing auto-enroll triggers, the 42-row table, 58 active canonical clients; audit D1 references for unexpected dependencies.
2. Back up the exact historical 42 enrollment rows in private GitHub at `migrations/rollback-ops-workspace-clients-20261127.sql` (numeric IDs/provenance only; no client names or employee secrets). This file also recreates original table and triggers for emergency rollback.
3. Commit direct registry code, tests and the **not-yet-applied** drop migration to a feature branch. Cloudflare Workers Builds must pass tests, TypeScript, OG and frontend asset integrity at that exact SHA, uploading an **undeployed** Worker version.
4. Merge tested branch to main, then Cloudflare-build the **exact resulting main SHA**; compare all bindings to the live Worker, including private R2 and `injcoedb`. Never deploy old bundles.
5. Promote that new version via Cloudflare Deployments (100% only after verified build). While the old table still exists, examine worker version, D1 record counts and error responses for unexpected issues.
6. **After new code is serving** and passes preflight, run `migrations/lynx-retire-ops-workspace-clients-20261127.sql` against remote `injcoedb`: drop two triggers first, then drop the temporary table. Do not run it earlier; old Worker #192 queries that table.
7. Verify `SELECT ... FROM sqlite_master` yields no table/triggers; verify registry client and employee counts unchanged; verify Cleaner records unaffected; do not create synthetic clients/campaigns on production.
8. Record exact merged application SHA, Cloudflare build UUID, active/rollback Worker version/deployment IDs in `docs/CLOUDFLARE_PRODUCTION_SOURCE_OF_TRUTH_2026-11-27.md` via docs-only PR, leaving deployed code unchanged.

## Rollback requires both code and schema
Once the table is physically dropped, **deploying the older Worker #192 by itself is unsafe**, because it still queries `ops_workspace_clients`. To roll back:
1. Restore table and snapshot rows/triggers using `migrations/rollback-ops-workspace-clients-20261127.sql` against remote `injcoedb`. Check whether newer client registrations after snapshot need additional enrollment.
2. Only then activate old Cloudflare Worker version #192 via Versions & Deployments.
3. Document any data created after cutover before restoring old access scope. Never restore an entire D1 database over newer campaign/employee data merely to recreate this table.

The rollback script is cold standby; it is NOT run during successful cutover. Historical migrations remain in GitHub for provenance; they must NOT be re-applied to production.

## Remaining validation
- No fake client inserted into production. First genuine new registration and assigned employee session are required to demonstrate the entire onboarding flow end-to-end.
- The old Cleaner delivery table is intentionally separate until a source-backed numeric account bridge is designed; the user requested removal of only the redundant `ops_workspace_clients` table.
