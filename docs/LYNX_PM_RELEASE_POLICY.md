# LYNX production release policy — OG, PM and COE Operations

## Authoritative code
The **GitHub `khalidhumayun99-droid/lynx` `main` branch** is the only approved
source for production. LYNX Worker `lynx`, Cloudflare account
`9516a6377e8b5eee2c559fff3f69dd5c`, and its `injcoedb` binding must
stay in sync with the release source. The PM features first restored in
LYNX v180 (2026-11-26) came from main, which also preserved Humayun's
independent COE Operations verification work.

Do not use a locally cached `dist/`, an old branch, or an unverified
`wrangler deploy` to release this Worker.

## Features that cannot silently disappear

- OG login and shared velvet/atmosphere shell, root and private preview.
- PM Meeting Workspace at `/PM` and its server-backed meeting APIs.
- `Response ID` frozen on the left, `Action` on the right; center columns scroll.
- ATL table column/filter, QFR source statuses, individual F1–F5 follow-up outcomes,
  client-invited and invite-accepted fields, and named audit actors.
- Verified roles: SDR is **denied** the entire `/PM` workspace. ATL/TL can read
  and update only Invite Accepted through its audited route. PM/APM retain
  meeting outcome and rescheduling privileges. These are **/PM** permissions,
  not a blanket revocation of other CHUCK/LYNX workflows.
- COE Operations cleaned-workbook and CHUCK client-verification views remain
  independent; do not revert the latest verification-tab work.

## How the guard works

`npm run build` runs the PM/OG/COE source contract and the existing test suites.
The dual OG build stamps a SHA-256 manifest of the input source tree and the
actual compiled production+preview asset tree in `dist/.lynx-build-integrity.json`.

`wrangler.jsonc` includes a lightweight custom `build.command` that refuses
`wrangler deploy` and `wrangler versions upload` if `dist` is absent, stale,
modified after build, or missing the OG release markers. Unlike running a
second `npm run build` in the Wrangler hook, this prevents accidental stale
uploads without doubling Cloudflare build minutes.

This is a fail-closed **accidental-regression guard**, not a replacement for
Cloudflare access control. Someone with Worker write permissions can still
bypass it by changing files/configuration or deploying through another path.

## Approved flow

1. Work in a topic branch. Keep COE Operations and PM changes in their own files.
2. Open a pull request to `main`. The read-only
   `LYNX PM + OG Release Integrity` GitHub Actions workflow tests the
   preserved source and permission contracts. A PR should not merge if it fails.
3. Merge only after review by the file's CODEOWNERS and a clean build.
4. Deploy **current `main` only** using
   `.github/workflows/deploy-lynx.yml` (manual confirmation), or a centrally
   controlled Cloudflare Git-connected build pointing at the same commit.
   Local owners can use `npm run deploy:lynx`, which first rebuilds and verifies.
5. Verify Cloudflare's 100% live Worker version, D1/service/OTP bindings,
   the PM route and the COE Operations route. Confirm that a standard SDR
   cannot read `/api/lynx-auth/pm/*`.
6. For emergency rollback, use Cloudflare **version rollback** to a known
   tested version and then reconcile `main`; do not quietly deploy a stale
   checkout over production.

## Remaining enforcement work requiring administrator access

At the time this policy was added, GitHub reported
`main.protected=false`. On this private repository, its ruleset API said:
"Upgrade to GitHub Pro or make this repository public to enable this feature."
The available GitHub integration cannot enforce branch protection.

**Repository owner:** upgrade/enable rulesets or branch protection, require
the `Verify PM, OG and COE Ops contracts` check and CODEOWNERS approval,
require PRs, block force-pushes, and restrict who can push to `main`.
Without these settings, a contributor can push a change that removes the
checks themselves.

**Cloudflare account owner:** use a dedicated CI/CD deploy token or service
account with the minimum Workers write scope; restrict/revoke direct
production Worker writes from human/local Wrangler credentials not needed
for release. Keep contributors able to build and preview without publishing
to `lynx`. Otherwise GitHub rules cannot prevent another direct upload.

Never paste Worker secrets/tokens into GitHub, code, issues or commit messages.
This policy and its automated checks do not edit production D1 data.
