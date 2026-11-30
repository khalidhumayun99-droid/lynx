# LYNX Admin Control — owner-only QBO activation (2026-11-30)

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
