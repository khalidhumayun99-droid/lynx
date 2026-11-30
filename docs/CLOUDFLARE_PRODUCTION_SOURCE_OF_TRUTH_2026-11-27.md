# LYNX production source-of-truth & Cloudflare-first release policy
**As-of:** 2026-11-30 (Asia/Kolkata) · **Owner responsibility:** LYNX production maintainers
**WARNING:** The `lynx` Worker is a shared production binary: OG, PM Meeting Workspace, Insights, SAGI, Cleaner/Operations, admin gateways and Campaigns. There is NO safe isolated frontend deployment. An older `main` or stale local `dist` can revert features across ALL workspaces.

## Non-negotiable release contract

1. **GitHub is the source-code record; Cloudflare versions are the runtime release artifacts.** Do NOT manually edit a Cloudflare Worker and leave the corresponding source change uncommitted. When such an emergency edit occurs, record its Worker version, source and config immediately in GitHub before any later deployment.
2. **GitHub Actions minutes are currently exhausted.** Use the existing **Cloudflare Workers Builds** connection to compile/test a **specific Git SHA**. This is independent of GitHub Actions.
3. The Cloudflare `lynx` build pipeline (script tag `d917223202f5486b9ac6356cbee04ed2`) uses the pinned build command and deploy command `npx wrangler versions upload --config wrangler.jsonc`. This **uploads a version ONLY**. It does NOT deploy/activate the version.
4. **Never use `wrangler deploy`, dashboard "Deploy" of an older version, GitHub manual "Deploy LYNX" from stale source or an unreviewed CI workflow as a shortcut.** Complete the full release protocol below.
5. **Never promote a feature-branch build directly to production while GitHub `main` still lacks that source.** Merge the exact verified candidate to `main`; rebuild the resulting main SHA with Cloudflare Builds; promote only that exact Cloudflare version.
6. Verify that Cloudflare's active `lynx` deployment and the planned commit include **all** prior PM, OG, SIR, admin, SAGI and Ops routes, static assets and bindings. The frontend and Worker must come from the **same commit** and pass the existing `scripts/lynx-release-integrity.mjs --verify` check.
7. Back up active Cloudflare **deployment and version IDs** immediately before promotion; retain rollback access. Cloudflare Worker rollback does **not** roll back D1 schema or R2 objects.
8. Deploy with Cloudflare **Versions & Deployments** only after successful build, explicit release approval, and smoke tests. Post-deploy check authenticated PM, OG, Ops, Cleaner, role-denied and Campaign endpoints. If any regression occurs, promote the previous captured version.
9. Never copy production secrets to GitHub. Cloudflare bindings and `keep_vars` must be inspected and preserved explicitly. Never switch on public R2 access.
10. Treat GitHub CODEOWNERS as **advisory** unless branch protection is actually enforced. Current private-repository ruleset API returned a plan-limit error, and GitHub App cannot inspect branch protection. Do not claim technical merge protection exists.

## CURRENT production release — Super Admin QBO Records PR #143, 2026-11-30

**LIVE:** Cloudflare `lynx` Worker version `16997c88-da78-4803-87fa-2b87edbaa3d1` serves **100%** of production, deployment `8bb029a5-68bd-42e6-b2ad-63480492f643`. Source is merged GitHub main commit `c7e8cd5c992db2037619573eda9b3b9b0b03166f`, reviewed [PR #143](https://github.com/khalidhumayun99-droid/lynx/pull/143); exact-main Cloudflare build `3e6fd0d2-bf25-4ce5-b99e-bd3debbfcd90` passed. All 51 prior bindings preserved; only `LYNX_QBO_ADMIN_WRITES_ENABLED` changed `false → true`, while `LYNX_SDRTL_QBO_WRITES_ENABLED` remains `false`.

The known 15 CHUCK workflow-storage columns are recognized alongside the 51 editable administrator fields, without exposing those 15 fields for freeform editing. QBO archive takes a full source-row snapshot; restore uses an allowlist to preserve workflow metadata and support older archived records. The sole verified owner Super Admin has independently revocable QBO read/edit/delete grants; zero other employee QBO write grants. Only fresh Slack OTP, signed before/after intent, explicit confirmation and immutable audit permit a mutation. **No business QBO edit/archive/restore was executed as a smoke test.** Post-release D1 remains 2,148 QBO records, 1,716 activity records, 8 archived records, 1 active field override, 8 action audits, 13 QBO guard triggers, zero foreign-key violations.

**Prior production rollback:** `cb54ad3a-7893-40b1-8d6f-fbfa1685dd17`, deployment `30f6b61e-dc43-4e32-baff-f66cab1bc358`. Revoke owner `qbo.records.edit/delete` independently if disabling writes; Worker rollback alone does not revert grants. See `docs/LYNX_QBO_SUPERADMIN_ACTIVATION_2026-11-30.md` for verification and rollback details. Authenticated owner browser check remains pending.

## HISTORICAL production release — Direct Client Registry and Ops-scope retirement PR #138, 2026-11-27

**LIVE:** LYNX Worker version **#195** `52c8c477-aaf4-47f5-aaa3-a1d851ddf630`, 100% Cloudflare traffic, deployment `fbf4e815-c5e8-4ac3-9ba0-b36da3ac891b` (confirmed after D1 migration via Cloudflare Deployments API).

- **Deployed source:** exact merged GitHub `main` code commit `386200705d8b19b666995080a5e0f8362931c5cc` from [PR #138](https://github.com/khalidhumayun99-droid/lynx/pull/138). Do not mistake a later docs-only main commit for running application code.
- **Cloudflare Workers Build:** `4d5701eb-50e0-464d-a8af-13f206d912b0`, `build_outcome=success` for the exact merged SHA; all 58 Operations/PM/client-scope tests passed along with TypeScript, existing OG/Championship/SAGI tests, static asset integrity and Wrangler dry-run. Worker version uploaded and deliberately promoted through Versions & Deployments, not GitHub Actions.
- **Bindings:** old #192 vs new #195 comparison: **51 preserved, zero removed, zero retargeted, zero added**, including private `lynx-campaign-archive` R2 and central `injcoedb` D1.
- **Database migration applied AFTER deploying #195**: ran `migrations/lynx-retire-ops-workspace-clients-20261127.sql` on remote `injcoedb`. Dropped only `ops_workspace_clients` and the two `trg_ops_auto_enroll_active_client_*_20261127` triggers. D1 `sqlite_master` now reports 0 such tables / triggers; `PRAGMA foreign_key_check` returned 0 violations. No client identities or assignments rewritten.
- **Post-release records:** 58 active `client_registry` clients, 47 active user identities, 115 current team assignments, 0 campaign records. Original separate `coecleanerdb` retains 286 workbooks, 282 immutable identity links, 42 legacy delivery mappings and 8 verification files. Private R2 `r2.dev` remains disabled.
- **Risk / access:** 16 previously excluded active clients are now eligible in Campaigns/Ops directory, but their employee visibility still follows verified assignments and reporting lines; four currently have no active assignment and remain visible only to the verified sole Super Admin for onboarding. This is an expansion of eligible *client scope*, not new employee authorization.
- **ROLLBACK DEPENDENCY:** Older Worker **#192** `0d75f543-2009-4973-bd62-5c1665bdc7b7` (prior deployment `a7408874-d6d1-4ead-9cdd-95bf6d336933`) **cannot function against the newly retired table**. Before activating it, first execute the exact 42-row `migrations/rollback-ops-workspace-clients-20261127.sql` against remote `injcoedb` to restore table and both triggers; check for newly created clients since the snapshot. Only then promote #192. Rollback of Worker code alone is unsafe and violates the release protocol.
- **Future developers:** Direct active `client_registry` is the sole eligibility authority. Never reintroduce the shadow table unless explicitly performing incident rollback. Never infer a Client ID by matching Cleaner workbook filenames or display names.
- **Outstanding:** an authenticated employee browser check and first genuine post-cutover onboarding/campaign creation; no test client or campaign was inserted in production to claim this has passed. Do not claim real-user smoke tests were completed.

See `docs/CLIENT_REGISTRY_DIRECT_CUTOVER_20261127.md` for migration, permissions, and safe rollback. Later documentation-only commits do not need Worker promotion.

## HISTORICAL production release — Central Client Auto-Onboarding PR #136, 2026-11-27

**FORMERLY ACTIVE:** Cloudflare LYNX Worker **#192**, version `0d75f543-2009-4973-bd62-5c1665bdc7b7`, serving **100%** traffic through deployment `a7408874-d6d1-4ead-9cdd-95bf6d336933` (verified by Cloudflare Deployments API).

- **Authoritative deployed application source:** merged GitHub `main` commit `05cefe47a0b9b768ab2cf2f6ca21a35533208d69` from [PR #136](https://github.com/khalidhumayun99-droid/lynx/pull/136). This includes all Campaign Launcher source from #134/#135 plus the automatic onboarding triggers, tests, and read-only Ops Hub account bridge.
- **Exact merged-main Cloudflare Workers Build:** `e4dd2d69-b553-4181-a884-a9e48064dffa`, `build_outcome=success`. All 54 Ops/PM tests passed, including six newly added onboarding/display tests, plus the existing Championship, SAGI, OG, TypeScript, static frontend/preview integrity and Worker checks.
- **Rollback:** previous LYNX production **#188** `8a066aa8-6670-450a-86ea-e45dd7043ab8`, previous deployment `7632996e-3e1d-4a44-93bb-804ae5642059`. To restore code, redeploy that **version** through Cloudflare Deployments, not by pushing older GitHub main. D1 triggers remain after Worker rollback and require separate assessment.
- **Bindings preserved:** #188 and #192 each have exactly **51 identical Worker bindings**, zero removed, added or retargeted; private `CAMPAIGN_ARCHIVE_BUCKET` and central `injcoedb` unchanged.
- **Additive live D1 change:** only two new `client_registry` triggers, `trg_ops_auto_enroll_active_client_insert_20261127` and `trg_ops_auto_enroll_active_client_update_20261127`. Both enroll newly active central clients into the **existing** `ops_workspace_clients`; zero new tables. Installed prior to deploying #192. Historical 16 unscoped clients intentionally NOT backfilled.
- **Post-deploy data readback:** 58 active client identities; 42 Ops client scope entries; zero campaign records; Cleaner 286 workbooks, 282 verified identity links, 42 legacy account mappings and 8 verification uploads unchanged. No fake onboarding client or workbook created to test production.
- **Meaning of 'available everywhere':** canonical identity propagates to Campaign Launcher and to the new read-only Ops account list (subject to verified employee assignment). CHUCK Automation/Data Engine already bind `injcoedb` and can resolve the same client identity. No automatic employee authorization, campaign, cleaned file or R2 folder is created by registration.
- **Operational verification still pending:** first actual verified new client registration, assigned user's picker/Accounts visibility and an authenticated PM/OG/COEOps browser smoke test. No claim of those browser checks having been performed.
- A later **documentation-only** GitHub main merge does not change deployed Worker code. New Cloudflare builds continue to **versions upload only**; do not automatically promote a larger version number.
- Detailed implementation, migration/rollback: `docs/CANONICAL_CLIENT_AUTO_ONBOARDING_20261127.md`. Distinct separate, unmerged historical mapping PRs remain outside this release.

## HISTORICAL verified production release — Campaign Launcher PR #134, 2026-11-27

**Former production:** LYNX Worker #188 `8a066aa8-6670-450a-86ea-e45dd7043ab8` previously served **100%** of production traffic, via Cloudflare deployment `7632996e-3e1d-4a44-93bb-804ae5642059` (confirmed by the Cloudflare Deployments API).

- **Production source code:** merged GitHub `main` commit `e980f38753e68a16f0d515d10852ff5ded497689` from PR #134. This commit includes Campaign Launcher, its R2 binding, and release-safety workflow updates.
- **Exact-main verified Cloudflare build:** `a1fe660a-227b-43cf-8634-9c58775f4733`, `status=stopped`, `build_outcome=success`. Full existing Championship, SAGI, OG, PM, Operations tests, TypeScript, dual frontend asset integrity and Worker dry-run/versions upload succeeded.
- **Rollback target:** immediately previous LYNX Worker #184 `a63af053-79cf-41a0-b143-f673ad05ee3a`, previous deployment `6b1728e3-02d9-4657-9aa9-89ff4f70fdd4`. **Rollback via Cloudflare Deployments, NEVER by pushing older GitHub main or deleting data.**
- **Preserved bindings:** exact diff of Worker #184 vs #188 retained all **48 existing** bindings with **zero removed or retargeted**; added only private `CAMPAIGN_ARCHIVE_BUCKET` → `lynx-campaign-archive`, `LYNX_CAMPAIGNS_ENABLED`, and `LYNX_CAMPAIGNS_WRITES_ENABLED`.
- **Post-deployment remote D1 read check:** `coecleanerdb` 286 Cleaner workbooks, 282 immutable identity links, 42 legacy mappings, 8 verification uploads; `injcoedb` 42 approved Ops clients, 58 registered active clients, **0 campaign records** awaiting the first real campaign. No synthetic campaign or destructive D1 action performed.
- **R2 privacy check:** `lynx-campaign-archive` exists, public `r2.dev` disabled, no objects prior to first real campaign. The first authorized creation should write `clients/<client_id>/<campaign_id>/manifest.json`.
- **Not yet proven:** authenticated employee browser smoke test for campaign create/reopen, R2 manifest actually created from that first real campaign, and post-release PM/OG/COEOps user navigation. The available web preview tool cannot open private Workers hostnames. Do not say these tests passed. If users report a regression, immediately promote the recorded rollback version and reconcile source.
- **GitHub protection:** `.github/workflows/deploy-lynx.yml` now uploads **undeployed** versions instead of calling `wrangler deploy`; one-time `release-coeops-once.yml` is retired; `AGENTS.md` and `.github/CODEOWNERS` record review/release obligations. Cloudflare auto builds on main also use `versions upload`, not production promotion. Legacy intentionally manual deployment workflows still exist: explicit actor triggering them could overwrite a Worker. Branch protection could not be technically enabled through current private-repo permissions/plan.
- A later **documentation-only** commit updating this release ledger does not change the deployed application source; never mistake that documentation commit for a newly validated production code build.

## Live Cloudflare production snapshot — BEFORE Campaign Launcher release
| Worker | Active version | Deployment ID | Source / observation |
| --- | --- | --- | --- |
| `lynx` | `a63af053-79cf-41a0-b143-f673ad05ee3a` (#184) | `6b1728e3-02d9-4657-9aa9-89ff4f70fdd4` | Main GitHub SHA `2fd5670aefff2f67e48e3b55faf86bce9eb2def3`, release 2026-11-26 |
| `lynx-operations-api` | `d4511902-50f8-48fe-9cad-3f26a5dcdf61` | `b7ba555a-9707-43e1-aff5-b928350d9c82` | Existing private Cleaner API, unchanged |
| `chuck-data-engine` | `45a4dbde-d681-4087-9dc5-42945a0ea30b` | `3d2a8a19-741c-4e25-8108-98c059222d7e` | Earlier deploy, newer uploaded versions are NOT necessarily active |
**Always refresh these IDs immediately before each release.** This snapshot is historical, not a lock on current production.

## Campaign Launcher implementation state
- PR #134: https://github.com/khalidhumayun99-droid/lynx/pull/134
- Git branch `ops-campaign-launcher-foundation-20261127` was merged as PR #134 at main source SHA `e980f38753e68a16f0d515d10852ff5ded497689`; Cloudflare built and deployed that exact code source, version #188.
- One new `injcoedb` table: `campaign_records` with CAMPAIGN/TASK/NOTE/EVENT/METRIC/MEMBER/DOCUMENT typed rows, JSON payloads, immutable event triggers, and numeric central client IDs. Schema **already applied additively**, initially zero campaign records.
- Preexisting 42 `ops_workspace_clients` are the approved initial client scope; the central `client_registry` contains 58. Never silently expose all 58 clients to Ops.
- Campaign ID: `<client_id>-<Monday-start IST week-of-month>-<month>-<year>`, with `-02` etc for concurrent same-client weekly campaigns. Clients and employees come from canonical `injcoedb` records.
- Private R2 bucket `lynx-campaign-archive` exists in APAC, public `r2.dev` disabled, no object-deletion lifecycle rule. Binding `CAMPAIGN_ARCHIVE_BUCKET` is in PR #134's `wrangler.jsonc`. First manifest is written to `clients/<client_id>/<campaign_id>/manifest.json`; virtual folders do NOT need pre-creation.
- Live LYNX Worker #188 binds that bucket to `CAMPAIGN_ARCHIVE_BUCKET`. **Do not add another bucket, new client directory, or additional campaign SQL tables** without revisiting the user's explicit one-table architecture requirement.
- Old Cleaner mappings, workbooks, verification records and production PM/OG/SAGI systems are not modified by this Campaign Launcher release.
- Separate Ops canonical client mapping PR #133 is NOT merged; CHUCK immutable workbook snapshot PR #300 is NOT merged. Their releases require their own safety audits and must not be conflated with Campaign Launcher.

## Cloudflare Builds without GitHub Actions
Cloudflare Dashboard → Workers & Pages → `lynx` → Builds, or API `POST /accounts/{account_id}/builds/workers/d917223202f5486b9ac6356cbee04ed2/builds` with `{"commit_hash":"<40-char-reviewed-SHA>"}`.
- Cloudflare checks include separate Championship, SAGI, OG, Operations, PM, Vite, TypeScript and Wrangler dry-run validations.
- Read build logs at `GET /accounts/{account_id}/builds/builds/{build_uuid}/logs`.
- If failure occurs, fix code/test in GitHub branch first, then build that exact new SHA; DO NOT deploy the failed or stale version.
- After **approved merge to main**, confirm merge SHA and build the merged main SHA anew; never assume the PR's earlier build equals the resulting merge commit.
- Confirm a new **Cloudflare Worker version ID** is uploaded and its binding list includes `CAMPAIGN_ARCHIVE_BUCKET`, correct D1 and other existing bindings; compare against the live deployment version. Do not promote solely because a GitHub PR says "mergeable."
- Record promoted version ID, source SHA, validation/build UUID and rollback version in this document before and after the deployment.

## Verification checklist before a production release
- [x] Merged GitHub code commit `e980f38753e68a16f0d515d10852ff5ded497689` includes the Campaign Launcher and previous production features (future docs-only main commits are not deployed code).
- [x] Cloudflare built exact merged main SHA `e980f387...`; tests, TypeScript, and asset integrity succeeded.
- [ ] Client-scoped OTP authorization tests passed; unauthorized/expired sessions fail closed.
- [x] Existing D1 records untouched; read-only post-deploy counts verified, zero campaign rows, no synthetic campaign.
- [ ] R2 bucket remains private (verified); first real campaign manifest and retry remain untested.
- [x] Release #188, deployment ID and rollback #184 recorded above.
- [ ] Real PM/OG/Ops/COE regression and API smoke tests passed.
- [x] Audited remaining manual production workflows: old issue-comment/admin one-shots and SDR full release can still deploy if deliberately triggered; DO NOT use them for Campaigns.

## Emergency restoration
If a production release breaks a workspace, revert the `lynx` Worker **deployment** to the prior recorded version through Cloudflare Versions & Deployments. Preserve all D1 and R2 data; do NOT delete tables, undo migrations, or replace client mappings. Reconcile GitHub source and branch before the next production upload. Update this ledger with the incident and verified restored version.
