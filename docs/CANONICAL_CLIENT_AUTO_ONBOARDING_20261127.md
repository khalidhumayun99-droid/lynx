# Canonical Client Onboarding → Ops Hub, Campaigns and CHUCK
2026-11-27 — safe additive rollout

## Intent
Register a verified client once in `injcoedb.client_registry`, receive an immutable numeric `client_id`, and automatically make the **active** client eligible for Ops Hub and Campaign Launcher. Existing employee authorizations remain separate; no client is automatically assigned to a COE, ATL or PM.

## Current onboarding entrypoint
The central `account_team_mapping` table has existing insert/update triggers that automatically create or update a row in `client_registry`, set `operational_active` and maintain current `client_team_assignments`. A `verified_onboarding` registry insert or a later explicit activation also works. Cleaner and CHUCK already bind the same `injcoedb`, and should continue resolving by immutable numeric `client_id` rather than creating a shadow client identity.

## One existing Ops scope table, two additive triggers
`migrations/lynx-client-auto-enrollment-20261127.sql` adds **zero new SQL tables**. It installs:
- `trg_ops_auto_enroll_active_client_insert_20261127`: newly created, already-active central client.
- `trg_ops_auto_enroll_active_client_update_20261127`: existing pending/newly inserted client explicitly transitions to `operational_active=1`.

Both insert with `INSERT OR IGNORE` into the already-existing `ops_workspace_clients` using `enrollment_source=auto_client_registry_active_20261127`.
A previously active client that is merely updated from 1 to 1 is NOT enrolled retroactively. An inactive client cannot appear in active pickers, even if its previous enrollment entry remains for audit.

At policy activation, there were 58 active registry clients, 42 existing Ops-enrolled clients and 16 previously out-of-scope active clients. **Do not backfill the 16 automatically**. This policy is for new validated onboarding and explicit re-activation, not mass legacy scope expansion.

## Which systems update?
- **Campaign Launcher**: existing `/api/ops-campaigns/clients` checks the central registry, Ops eligibility and role/team mappings. New clients show immediately once enrolled **and a relevant assignment exists**. Sole verified Super Admin has full Ops-scope client picker.
- **Ops Hub Accounts**: the legacy `lynx-operations-api` still reads 42 original account mappings; **do not replace or rewrite them** in this release. The LYNX frontend uses the existing authenticated, scoped Campaigns client picker to append only **new** `auto_client_registry_active_20261127` accounts to the read-only Accounts display, including numeric ID and verified current COE/ATL. No filename-based inference, historical mapping edits or granting update permission.
- **CHUCK and Cleaner**: `chuck-automation` and `chuck-data-engine` already have D1 bindings to central `injcoedb`. They can resolve the canonical newly registered client ID. This release does **not** create a cleaned workbook, assign historic workbooks, grant CHUCK access, or change Cleaner code.
- **R2**: never create empty client folders on registration. When the first campaign is actually created, the existing private `lynx-campaign-archive` R2 binding saves its `clients/<client_id>/<campaign_id>/manifest.json` automatically.

## Access and policy
Client availability is NOT an authorization grant. Employee visibility still uses OTP, central current `client_team_assignments`, role gates and confirmed reporting lines. A client without an assigned team is available to the verified Super Admin for onboarding, but is not automatically shown to unrelated employee roles. No new user roles, service credentials or client access rights are created.

## Release and rollback
- Production LYNX source-of-truth and rollback: `docs/CLOUDFLARE_PRODUCTION_SOURCE_OF_TRUTH_2026-11-27.md`.
- Cloudflare Workers Builds must compile/test a **pinned GitHub SHA**, use only `wrangler versions upload`, compare the live Worker bindings, then promote the matching merged main build intentionally. Do not use GitHub Actions minutes or deploy stale `dist`.
- The D1 migration is additive and deliberately causes no immediate row changes. Test with SQLite/D1 mock first, verify remote trigger creation and registry/enrollment counts after.
- SQL rollback if future onboarding must stop: `DROP TRIGGER IF EXISTS trg_ops_auto_enroll_active_client_insert_20261127;` and `DROP TRIGGER IF EXISTS trg_ops_auto_enroll_active_client_update_20261127;` **after incident review**. Do not delete existing scope rows or manually roll back generated client IDs.
- LYNX Worker rollback is the previous recorded Worker version; a Worker rollback does not revert D1 triggers.
- This change is intentionally separate from draft canonical history migration PR #133 and CHUCK ownership PR #300.

## Verification
- Unit tests in `src/integrations/operations/client-onboarding.test.mjs` simulate direct active registration, pending→active, nested account-team trigger with `PRAGMA recursive_triggers=OFF`, duplicate idempotency and legacy non-backfill.
- UI tests in `src/features/operations/client-onboarding.test.mjs` assert legacy accounts are unchanged, and only authorized new-scope clients are appended with numeric IDs.
- First genuinely onboarded client should receive exactly one canonical ID, one auto-scope row, appear in the authorized Campaigns/Accounts views, and require a verified assignment for ordinary employees.
