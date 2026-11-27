# Developer/agent release constraints — LYNX
Before making ANY Ops Hub, Campaign Launcher, Cloudflare binding, Worker deploy, or git main change, read:
1. `docs/CLOUDFLARE_PRODUCTION_SOURCE_OF_TRUTH_2026-11-27.md`
2. `docs/LYNX_CAMPAIGN_LAUNCHER_ONE_TABLE_2026-11-27.md`
3. `docs/LYNX_PM_RELEASE_POLICY.md`
4. `scripts/lynx-release-integrity.mjs` and `wrangler.jsonc`

## Cloudflare-first, no rollback-by-merge
- Source code changes MUST be committed to GitHub. Never make unreconciled Cloudflare-only source modifications.
- A GitHub `main` push is NOT permission to deploy. Cloudflare Workers Builds runs full tests and **versions upload** (undelivered) for LYNX. GitHub Actions capacity is exhausted; use the Cloudflare build API with a pinned SHA instead.
- Never use `wrangler deploy` for a stale `main`/branch or a previously built `dist`. Require exact main SHA, full OG/PM/SAGI/Operations tests, deployment/version comparison, and explicit promotion of the reviewed Cloudflare Worker version.
- The `lynx` Worker bundles ALL frontends/routes; do not deploy only a component's outdated fork.
- Previous versions and D1/R2 contents are separate. Rollback code via Cloudflare Versions & Deployments; **never delete or rewrite data as rollback**.
- GitHub CODEOWNERS currently advises reviewers, but enforcement is not guaranteed: private-repo rulesets may be unavailable and the connected App cannot enforce branch protection.

## Campaign Launcher frozen architecture
- Exactly one new D1 table `injcoedb.campaign_records` with typed rows; NO additional campaign SQL tables without the user's review.
- Canonical active `client_registry.client_id` is the ONLY client eligibility source, with employee IDs from `user_registry` and current authorization from `client_team_assignments` / verified `user_reporting_lines`. The old `ops_workspace_clients` table is retired; do not reintroduce it.
- Campaign ID `clientId-WW-MM-YYYY` with suffix `-02` etc for second campaign in same IST week. Week is Monday-start calendar week-of-month, which can be 01–06.
- Private existing R2 bucket `lynx-campaign-archive`, binding `CAMPAIGN_ARCHIVE_BUCKET`, prefix `clients/<client_id>/<campaign_id>/`. No public bucket domains, no manual folder provisioning.
- Keep existing Cleaner unchanged. Planned post-clean campaign workbook linking is deferred. Do not infer verified client assignment from filename.
- Keep archived audit events immutable. A completed task may be reopened with reason but historical completion remains recorded. Never allow an employee's role alone to grant unrestricted access to unrelated client campaigns.
- Do not merge/deliver unrelated draft Ops mapping PR #133 or CHUCK historical owner PR #300 as part of Campaign Launcher PR #134 without separately reviewing and validating their rollback risks.

## Required workflow
Review live Cloudflare version + bindings → review exact GitHub source SHA → run Cloudflare build at pinned SHA → validate typecheck/tests/route parity/R2 privacy → merge tested source to main → rebuild exact main SHA → stage version → compare live version → promote only when safe → smoke-test → record SHA, version, rollback in GitHub.

## Direct client registry cutover — no separate Ops eligibility table
- Read `docs/CLIENT_REGISTRY_DIRECT_CUTOVER_20261127.md` before modifying clients, Campaign Launcher, Cleaner or Ops Hub. The 42-row `ops_workspace_clients` and the two auto-enroll triggers are retired. Do not recreate them or re-run earlier migrations outside an explicit emergency rollback.
- `client_registry` is the sole source of immutable numeric client IDs and operational-active status. All **active** clients are eligible; employee reads/writes still require verified assignments, revocable OTP and reporting scope. Super Admin remains one verified owner only.
- Keep original `coecleanerdb.ops_account_mapping` (42 old delivery records) and all Cleaner workbooks/verification/identity links intact. Ops Hub displays a separate central directory alongside legacy delivery dates: do not infer numeric identity from client names or filenames.
- Registering a client does not create a campaign, cleaned workbook, staff assignment, R2 file or public bucket. Campaign creation makes its private R2 manifest at `clients/<client_id>/<campaign_id>/manifest.json`.
- **Rollback after physical D1 table removal must restore the snapshot table and triggers from `migrations/rollback-ops-workspace-clients-20261127.sql` BEFORE promoting old Worker #192.** Rolling back Worker code alone would break clients API.
