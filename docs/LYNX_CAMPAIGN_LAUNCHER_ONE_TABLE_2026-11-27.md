# LYNX Ops Hub — Campaign Launcher Foundation (2026-11-27)

## STATUS
**MERGED AND DEPLOYED 2026-11-27:** PR #134, source SHA `e980f38753e68a16f0d515d10852ff5ded497689`; Cloudflare LYNX Worker #188 `8a066aa8-6670-450a-86ea-e45dd7043ab8`, deployment `7632996e-3e1d-4a44-93bb-804ae5642059`, verified Cloudflare build `a1fe660a-227b-43cf-8634-9c58775f4733`. The one-table additive migration exists in `injcoedb`; Cleaner tables and records are untouched. Authenticated employee smoke tests remain pending. See `docs/CLOUDFLARE_PRODUCTION_SOURCE_OF_TRUTH_2026-11-27.md`.

GitHub Actions jobs exhausted their minutes. Cloudflare Workers Builds successfully ran TypeScript, existing PM/OG/COE/Championship/SAGI tests, dual-frontend asset integrity and Worker dry-run, then uploaded the exact GitHub main code before manual Cloudflare promotion. **Real authenticated production user tests remain outstanding.**

## Campaign ID / week convention
- Every active central client already has a permanent numerical `client_registry.client_id`.
- Campaign ID: `<clientId>-<weekOfMonth>-<month>-<year>` using **Asia/Kolkata at the instant of creation**, with the week based on Monday-start calendar weeks (week 1 is the week containing the first of the month, possibly one day). The week can be **01 through 06**.
- Example: Friday, Nov 27 2026 => `2006-05-11-2026` for central Client 2006.
- If a second distinct campaign is created for the same client/week, use `2006-05-11-2026-02`; subsequent collisions use `-03`, etc (up to `-99`). This is necessary for uniqueness.
- The server chooses the ID and its suffix in an atomic D1 batch, NOT the browser, and selects active clients from the canonical `client_registry`; verified employee roles and current assignments still restrict access. The old 42-client `ops_workspace_clients` migration table was retired in the direct registry cutover. The Client ID may **not** be entered manually.
- HTTP retry with the same `requestId` returns the original campaign ID and does not create duplicate campaigns. A different `requestId` is a new campaign with the next suffix.

## One new database table
`migrations/lynx-campaign-records-20261127.sql` creates **campaign_records** only; indexes and triggers are not separate tables. One record per campaign, with additional rows for tasks, notes, events, and future metrics, documents and members:
```
record_id (PK)
campaign_id (self-FK)
client_id (FK client_registry)
record_type (CAMPAIGN | TASK | NOTE | EVENT | METRIC | MEMBER | DOCUMENT)
title, owner_user_id, status, due_date, payload_json
record_version, created_by_user_id, updated_by_user_id, timestamps
```
- Every Campaign root has `record_id=campaign_id`; child records use globally unique IDs with `:TASK:`, `:EVENT:` or `:NOTE:` separators.
- Every child is checked against the same client as the parent campaign.
- Audit EVENT records are immutable, and no campaign record may be hard deleted.
- Task status updates use optimistic record versions; an append-only EVENT is recorded in the **same D1 transaction**. Reopening a completed task requires a reason. Additional notes may be appended without reopening.
- The one-table design makes complex cross-record validation more application-dependent than normalized tables. If this becomes a reporting bottleneck, it can be decomposed later while keeping campaign IDs stable.

## Campaign creation and tasks
- New LYNX direct employee workspace at `/Campaigns`, plus a `Campaign launcher` tab in existing `/COEOps`.
- The main table is compact: Campaign/ID, Owner, Launch Date, Progress, Status, Open.
- Creating a campaign captures central client ID, campaign name, launch date, objective, initial hypothesis, industry, geography. The creator becomes the initial campaign owner.
- In one transaction, the server creates one root + 10 predefined tasks across six stages + campaign creation EVENT. Dates are initial suggestions generated from launch date using calendar-day offsets; no AI, no inferred workbook matches.
- Task table: Task Name, Responsible Person, Due Date, Status, Open. Each task opens detailed status, notes and activity.
- The task role-to-person mapping is taken from **current, unique** COE/ATL assignments. If ambiguous/missing, the task is left without an individual owner for explicit assignment later; no owner is guessed.
- Campaign status remains DRAFT until a separate launch/approval workflow is implemented. This foundation does not launch campaigns or publish to external OS/Instantly services.
- Existing Cleaned Sheet links are not changed; manual post-clean campaign linking is scheduled for a later phase.

## R2: User creates a bucket; folders are automatic virtual prefixes
**Verified 2026-11-27:** The user created the private R2 bucket `lynx-campaign-archive` (APAC, Standard). Cloudflare API confirmed public `r2.dev` access disabled, empty object list, and no object-deletion lifecycle policy. The deployed LYNX Worker #188 has the following binding in root `wrangler.jsonc` `r2_buckets`:
```json
"r2_buckets": [{"binding": "CAMPAIGN_ARCHIVE_BUCKET", "bucket_name": "lynx-campaign-archive"}]
```
- After the first authorized campaign creation, the deployed Worker is designed to write a JSON manifest at:
  `clients/<clientId>/<campaignId>/manifest.json`
- The first object automatically creates the visible client/campaign key prefixes in the R2 console. Empty folders are not physically created. **Do not manually Add folder.**
- The private R2 binding is deployed. API `storage_status` distinguishes INITIALIZED, PENDING_RETRY and NOT_CONFIGURED. Actual manifest creation awaits the first authenticated campaign; no fake success is reported.
- A POST endpoint `/api/ops-campaigns/<campaignId>/storage` allows authorized managers to create/retry the manifest after a bucket becomes available. **Current UI has not yet added the retry button.**
- Do not use `chuck-coe-client-verification` or temporary COE folders with 30-day expiry rules for long-lived campaign evidence.
- User files, bulk uploads and exports are **not implemented yet**. Do not expose the bucket publicly.

## Current access restrictions
- Uses active, revocable LYNX employee OTP identity; server resolves numeric user ID via `user_registry`.
- Existing `/COEOps` role gate unchanged (COE_ATL, COE_TL, ATL, TL).
- Direct `/Campaigns` accepts COE/APM/PM and those operational manager roles. COE sees only campaigns where they own an assigned task. PM/APM access uses client assignments, owned campaigns and assigned tasks. Manager access is **scoped to eligible clients** through current central assignments and reporting lines, within the existing 42 Ops clients. This is enforced server-side, not merely in React.
- Creation restricted to relevant managers; COE cannot create campaigns. PM/APM require active client assignment.
- Same-origin HTTPS POST/PATCH and content-type/size bounds prevent cross-site writes.
- The owner-only Super Admin model and all existing operational roles/grants remain untouched. The existing verified owner-only full-admin grant permits the sole Super Admin access to Campaigns without extending management-viewer rights.

## Required release gates
1. **Complete via Cloudflare:** CI-equivalent TypeScript, OG/PM/COE and existing release contracts passed without GitHub Actions.
2. Verify read permissions with real OTP identities for COE, ATL, PM/APM, unauthorized SDR and management viewer; verify task assignment scope and owner-only edits.
3. Run unit tests: ID time boundary, week 6, suffix collisions, per-client R2 paths, reopen reason and deadline templates.
4. Test real D1 migration on a fresh D1 database and create a test campaign in a disposable environment (do not seed fake campaigns into production).
5. **Isolated:** Ops mapping PR #133 and CHUCK historical owner PR #300 remain separate and unmerged. Neither was needed or included for this independent Campaign Launcher release; review them separately before any later deployment.
6. **Bucket and binding complete, private**; first authorized campaign manifest and retry still require authenticated live testing.
7. **Complete:** PR #134 merged, Cloudflare rebuilt exact merged main source SHA, and Worker #188 deployed after confirming all 48 existing bindings preserved. Prior Worker #184 and deployment ID recorded for rollback. Never use a stale dist bundle.
8. **Pending:** real authenticated browser smoke test for Campaigns, PM, OG, Cleaner, verification and scope gates. Remote read-only D1 checks confirm old data counts unchanged and 0 campaigns before user creation.

## Remaining work after foundation
- Authorized owner reassignment workflow; task assignment changes; review/approval gates and audit detail.
- Editable campaign brief/hypothesis with version history.
- Metrics input/verification, task dependencies, campaign status transition and dashboards.
- Evidence upload/download to private R2 and structured JSON snapshots.
- Cleaned workbook linkage after cleaning (explicitly deferred).
