# LYNX production source-of-truth & Cloudflare-first release policy
**As-of:** 2026-11-27 (Asia/Kolkata) · **Owner responsibility:** LYNX production maintainers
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

## Live Cloudflare production snapshot — BEFORE Campaign Launcher release
| Worker | Active version | Deployment ID | Source / observation |
| --- | --- | --- | --- |
| `lynx` | `a63af053-79cf-41a0-b143-f673ad05ee3a` (#184) | `6b1728e3-02d9-4657-9aa9-89ff4f70fdd4` | Main GitHub SHA `2fd5670aefff2f67e48e3b55faf86bce9eb2def3`, release 2026-11-26 |
| `lynx-operations-api` | `d4511902-50f8-48fe-9cad-3f26a5dcdf61` | `b7ba555a-9707-43e1-aff5-b928350d9c82` | Existing private Cleaner API, unchanged |
| `chuck-data-engine` | `45a4dbde-d681-4087-9dc5-42945a0ea30b` | `3d2a8a19-741c-4e25-8108-98c059222d7e` | Earlier deploy, newer uploaded versions are NOT necessarily active |
**Always refresh these IDs immediately before each release.** This snapshot is historical, not a lock on current production.

## Campaign Launcher implementation state
- PR #134: https://github.com/khalidhumayun99-droid/lynx/pull/134
- Git branch: `ops-campaign-launcher-foundation-20261127`. Draft pending Cloudflare validation; **do not merge blindly**.
- One new `injcoedb` table: `campaign_records` with CAMPAIGN/TASK/NOTE/EVENT/METRIC/MEMBER/DOCUMENT typed rows, JSON payloads, immutable event triggers, and numeric central client IDs. Schema **already applied additively**, initially zero campaign records.
- Preexisting 42 `ops_workspace_clients` are the approved initial client scope; the central `client_registry` contains 58. Never silently expose all 58 clients to Ops.
- Campaign ID: `<client_id>-<Monday-start IST week-of-month>-<month>-<year>`, with `-02` etc for concurrent same-client weekly campaigns. Clients and employees come from canonical `injcoedb` records.
- Private R2 bucket `lynx-campaign-archive` exists in APAC, public `r2.dev` disabled, no object-deletion lifecycle rule. Binding `CAMPAIGN_ARCHIVE_BUCKET` is in PR #134's `wrangler.jsonc`. First manifest is written to `clients/<client_id>/<campaign_id>/manifest.json`; virtual folders do NOT need pre-creation.
- Only the Campaign Launcher branch binds and references that bucket until the release is promoted. **Do not add another bucket, new client directory, or additional campaign SQL tables** without revisiting the user's explicit one-table architecture requirement.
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
- [ ] Latest GitHub main commit is the full intended release including Campaign Launcher and previous production features.
- [ ] Cloudflare build of the EXACT main SHA succeeded; static assets/OG integrity verified.
- [ ] Client-scoped OTP authorization tests passed; unauthorized/expired sessions fail closed.
- [ ] Existing D1 records untouched, no synthetic campaign inserted into production during tests.
- [ ] R2 bucket remains private; first campaign manifest and retry handled.
- [ ] Release / rollback Cloudflare version IDs recorded.
- [ ] Real PM/OG/Ops/COE regression and API smoke tests passed.
- [ ] All manual workflows that can deploy the entire LYNX Worker were reviewed for rollback risk.

## Emergency restoration
If a production release breaks a workspace, revert the `lynx` Worker **deployment** to the prior recorded version through Cloudflare Versions & Deployments. Preserve all D1 and R2 data; do NOT delete tables, undo migrations, or replace client mappings. Reconcile GitHub source and branch before the next production upload. Update this ledger with the incident and verified restored version.
