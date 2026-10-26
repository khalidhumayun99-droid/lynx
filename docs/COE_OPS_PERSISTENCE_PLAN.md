# COE OPS durable daily tracking — next phase

## Confirmed requirement
SIR records sheet movement every day; managers may only review it after a week or more. Browser localStorage is NOT adequate for production. Every daily action must be persisted server-side and remain accessible by date range.

## Implemented in this branch
- `src/features/karan/coe-ops/001_coe_ops_schema.sql`: **proposed** isolated D1 schema for `ops_workbooks` and append-only-style `ops_events`, keyed by workbook ID, with event date, server recording time and actor ID; indexes support date-range reports and per-workbook history.
- No D1 database created or migrated; no production binding, API or browser cloud-sync configured.
- No changes to existing `coecleanerdb`, domain engine or Cloudflare production.

## Deployment prerequisites (must be approved and tested)
1. Create an isolated `coe-ops` D1 database and set a dedicated Worker binding for it, in a gated test environment first. Do not run schema against `coecleanerdb`.
2. Protect the UI and exact operations API routes with real Cloudflare Access authentication, plus authorized SIR/manager roles; the app's current SIR selector is not authentication. Enforce authorization server-side.
3. Create a server-side, read-only cleaner source adapter (verified D1 schema, completed-only rows, reliable `workbook_id` and version handling). Upsert metadata only; never replace historical activity.
4. Implement idempotent server API writes for `sdr_share`, `client_sent`, `client_reply`, `focus_change`, strictly validate payload and workbook ownership, store trusted actor ID and server timestamp, deny cross-origin writes.
5. Implement read APIs for sheets, recent activity, pending client requests and date-range management reporting. All manager screens must use server data, never localStorage as the source of truth.
6. Preserve an append-only activity log: corrections are additional audit entries, not destructive edits. Ensure backup/export and time zone-aware reporting (Asia/Kolkata display with UTC timestamps).
7. Verify two-browser persistence, logout/unauthenticated denial, no duplicate delivery count, week-long reporting, and failure/retry behavior before migration into shared production.

## Daily reports
Store activity rows as they occur, not just a single current status. A manager should choose Today, Yesterday, Last 7 Days or Custom Range; KPI counts must derive from timestamped events and selected date, with pending requests computed from send/reply linkage. Excel should be generated on demand from server-backed records.

## Safety
The local pilot remains fictional or imported metadata plus browser-only test actions. Never promise that clicking its buttons has persisted anything to Cloudflare until the protected API and D1 binding have been deployed and verified.
