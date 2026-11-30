# LYNX Admin Control — owner-only QBO activation (2026-11-30)

## LIVE verified production release
- **Application source:** GitHub merged main commit `c7e8cd5c992db2037619573eda9b3b9b0b03166f` from [PR #143](https://github.com/khalidhumayun99-droid/lynx/pull/143).
- **Build:** exact-main Cloudflare Workers Build `3e6fd0d2-bf25-4ce5-b99e-bd3debbfcd90`, stopped with `build_outcome=success`, full OG/PM/COE/SDRTL/QBO tests, TypeScript build, release asset integrity and Wrangler dry-run.
- **Live Worker:** `lynx` version `16997c88-da78-4803-87fa-2b87edbaa3d1` receiving **100%** of traffic, Cloudflare deployment `8bb029a5-68bd-42e6-b2ad-63480492f643`. All 51 bindings preserved; only `LYNX_QBO_ADMIN_WRITES_ENABLED` changed from `false` to `true`. `LYNX_SDRTL_QBO_WRITES_ENABLED` remains `false`.
- **Permissions:** exactly one verified Super Admin (hard-coded owner) holds active `qbo.records.read`, `qbo.records.edit` and `qbo.records.delete`. Two new grants were created on the owner identity with explicit release reason. Ordinary Admin/ATL/SDR TL/SDR received **zero** new QBO grants.
- **Post-release D1:** `qbo_records` 2,148 unchanged, `qbo_activity` 1,716 unchanged, 8 active archived snapshots, 1 active field override, 8 existing action audits, 13 required QBO guard triggers. `PRAGMA foreign_key_check` returned zero violations. No business QBO row was edited, archived or restored to smoke-test the feature.
- **Prior production rollback:** Worker version `cb54ad3a-7893-40b1-8d6f-fbfa1685dd17`, deployment `30f6b61e-dc43-4e32-baff-f66cab1bc358`. Worker rollback does not revoke two separate QBO grants: revoke the edit/delete grants independently if disabling this feature, leaving read intact. Never undo the 66-column D1 schema or delete source data.
- **Still requires actual logged-in-owner check:** new Slack OTP (within 10 minutes) and open `/AdminControl` → QBO records. Confirm search/details load, capabilities show Edit and Archive, and a signed preview shows before/after with no mutation. Browser test has not been performed by this release agent.


## Issue and evidence
Live `injcoedb.qbo_records` contains 66 columns. The original administrator schema guard expected exactly the first 51, so it rejected 15 new CHUCK workflow/source columns and returned `QBO schema changed; administrator access paused`.
Production `LYNX_QBO_ADMIN_WRITES_ENABLED=false` separately disabled mutations. As inspected: 1 verified, active full Super Admin; only the `qbo.records.read` QBO grant is active; 12 override triggers and the archived-reimport guard are present. Eight archived QBO snapshots already exist; archive/restore must not discard their stored workflow fields. Do not create another QBO table or Worker.

## Approved design
- Preserve the 51 already reviewed admin-editable fields in `QBO_ADMIN_COLUMNS`; the 15 workflow columns are **source-managed storage fields only**.
- Accept precisely these known workflow extensions in schema validation. Any unrecognized future column, missing base column or schema error still blocks QBO reads and writes until reviewed.
- Archive records from their **complete current D1 row**, not an editor-only projection. Restore only columns listed in `QBO_RECORD_STORAGE_COLUMNS` and present in the archived JSON. Older snapshots can omit newer optional workflow fields; D1 defaults apply. No browser-provided SQL or identifiers.
- Existing `grantedFullAdmin()` checks the hard-coded *single* verified owner identity, current CHUCK organization membership, an independently active full grant and `lynx.admin`. The independent `grantedQboWrite()` additionally requires explicit nonrevoked `qbo.records.edit` or `qbo.records.delete` grants.
- Any mutation also needs a fresh Slack OTP (ten minutes), signed session-bound preview ticket, reason, explicit action confirmation, optimistic `updated_at` check, guarded D1 batch and immutable action audit. Archiving is reversible; permanent purge is not enabled.
- Do not enable `LYNX_SDRTL_QBO_WRITES_ENABLED`. Ordinary SDR TL, ATL and general Admin role do not inherit QBO write rights.
- Keep `qbo_activity`, CHUCK/QFR writers, source history and unrelated OG/COE/PM/Insights workspaces unchanged.

## Safe rollout gates
1. Build the reviewed feature branch using Cloudflare Workers Builds at its exact commit SHA; do not deploy a feature-branch version.
2. Verify focused schema, edit, archive and restore tests, full LYNX build, OG/PM/SDRTL/COE/Operations checks and binding parity.
3. Merge tested PR to GitHub main; rebuild the **exact merged main** SHA; compare deployment bindings, assets and source against the most recent production version.
4. Promote only the validated main Worker version via Cloudflare Versions & Deployments (never a stale `wrangler deploy`).
5. Activate the two independent `lynx_qbo_record_grants` only for the existing owner, after checking active verified OTP, owner full grant and existing read grant; log reason/grantor/time. Never grant a different account or add an administrative role.
6. Verify live flag and guards, protected API without session (401), denied ordinary users (403), owner search/capabilities after fresh OTP, a preview without applying a business mutation, archive/restore contract tests and post-deploy asset/route parity. Authenticated browser checks require a real owner session.
7. Recheck QBO row counts, existing archived records, overridden fields, QBO activity, foreign-key integrity and Worker binding parity.

## Rollback
If owner-only QBO functionality regresses, first revoke `qbo.records.edit` and `qbo.records.delete` grants (do not revoke the owner's existing `qbo.records.read`); disable the QBO write flag or redeploy the prior known-good Worker version under the release protocol. Rebuilding or downgrading the Worker does **not** automatically undo D1 grant changes. Preserve all QBO archives, source records and audit history. A rollback by re-merging outdated source is prohibited.

## Limitations
The system validates edit intent and preserves 66 known storage fields; it does not automatically reconcile every downstream CHUCK/Insights derived status after a manual advanced-field correction. Those remain explicit preview warnings. Never claim successful browser interaction or actual archive/restore in production without authenticated tests and review. The export workspace is an independent future feature; it is not enabled by this change.
