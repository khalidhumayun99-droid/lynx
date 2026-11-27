# LYNX Ops Hub — Campaign Launcher Foundation (2026-11-27)

## STATUS
Implemented on topic branch `ops-campaign-launcher-foundation-20261127`, draft PR #134. **Not merged or deployed.** One additive table was applied to the existing **injcoedb** D1 database; no Cleaner tables or rows were changed. Existing PM, OG, SAGI, Cleaner, verification and Operations pilot runtime remain on previous Workers.

GitHub Actions jobs on this PR failed before useful execution (about 1–2 seconds each), as on earlier branches/main. No passing TypeScript build, workflow integration checks or production smoke test is claimed.

## Campaign ID / week convention
- Every active central client already has a permanent numerical `client_registry.client_id`.
- Campaign ID: `<clientId>-<weekOfMonth>-<month>-<year>` using **Asia/Kolkata at the instant of creation**, with the week based on Monday-start calendar weeks (week 1 is the week containing the first of the month, possibly one day). The week can be **01 through 06**.
- Example: Friday, Nov 27 2026 => `2006-05-11-2026` for central Client 2006.
- If a second distinct campaign is created for the same client/week, use `2006-05-11-2026-02`; subsequent collisions use `-03`, etc (up to `-99`). This is necessary for uniqueness.
- The server chooses the ID and its suffix in an atomic D1 batch, NOT the browser, and selects valid clients exclusively from the 42-client existing `ops_workspace_clients` scope. The client ID may **not** be entered manually.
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
**Verified 2026-11-27:** The user created the private R2 bucket `lynx-campaign-archive` (APAC, Standard). Cloudflare API confirmed public `r2.dev` access disabled, empty object list, and no object-deletion lifecycle policy. The development branch now has the following binding in root `wrangler.jsonc` `r2_buckets` (this is NOT a live Worker deployment):
```json
"r2_buckets": [{"binding": "CAMPAIGN_ARCHIVE_BUCKET", "bucket_name": "lynx-campaign-archive"}]
```
- **Once the branch is deployed and verified**, campaign creation writes a JSON manifest at:
  `clients/<clientId>/<campaignId>/manifest.json`
- The first object automatically creates the visible client/campaign key prefixes in the R2 console. Empty folders are not physically created. **Do not manually Add folder.**
- Until the R2-bound Worker is deployed, the live application has no campaign storage binding; the development API's `storage_status` distinguishes INITIALIZED, PENDING_RETRY and NOT_CONFIGURED. No fake success is reported.
- A POST endpoint `/api/ops-campaigns/<campaignId>/storage` allows authorized managers to create/retry the manifest after a bucket becomes available. **Current UI has not yet added the retry button.**
- Do not use `chuck-coe-client-verification` or temporary COE folders with 30-day expiry rules for long-lived campaign evidence.
- User files, bulk uploads and exports are **not implemented yet**. Do not expose the bucket publicly.

## Current access restrictions
- Uses active, revocable LYNX employee OTP identity; server resolves numeric user ID via `user_registry`.
- Existing `/COEOps` role gate unchanged (COE_ATL, COE_TL, ATL, TL).
- Direct `/Campaigns` accepts COE/APM/PM and those operational manager roles. COE sees only campaigns where they own an assigned task. PM/APM access uses client assignments, owned campaigns and assigned tasks. Manager roles may see the existing 42 Ops clients. This is enforced server-side, not merely in React.
- Creation restricted to relevant managers; COE cannot create campaigns. PM/APM require active client assignment.
- Same-origin HTTPS POST/PATCH and content-type/size bounds prevent cross-site writes.
- The owner-only Super Admin model and all existing operational roles/grants remain untouched.

## Required release gates
1. CI/TypeScript and OG/PM/COE contracts actually run and pass. Resolve the GitHub Actions infrastructure failure first.
2. Verify read permissions with real OTP identities for COE, ATL, PM/APM, unauthorized SDR and management viewer; verify task assignment scope and owner-only edits.
3. Run unit tests: ID time boundary, week 6, suffix collisions, per-client R2 paths, reopen reason and deadline templates.
4. Test real D1 migration on a fresh D1 database and create a test campaign in a disposable environment (do not seed fake campaigns into production).
5. Resolve separate Ops mapping PR #133 and branch conflicts before merging to main.
6. After the user creates a private R2 bucket, add explicit binding and test first-campaign manifest and retry; verify private access.
7. Merge to current main only after review. Deploy current main using the approved LYNX integrity-checked release workflow. Record prior Workers version IDs for immediate rollback. Never use a stale dist bundle.
8. Smoke-test new Campaigns route, existing PM, OG, Cleaner, verification tabs and current Ops role gate. Leave old data unchanged.

## Remaining work after foundation
- Authorized owner reassignment workflow; task assignment changes; review/approval gates and audit detail.
- Editable campaign brief/hypothesis with version history.
- Metrics input/verification, task dependencies, campaign status transition and dashboards.
- Evidence upload/download to private R2 and structured JSON snapshots.
- Cleaned workbook linkage after cleaning (explicitly deferred).
