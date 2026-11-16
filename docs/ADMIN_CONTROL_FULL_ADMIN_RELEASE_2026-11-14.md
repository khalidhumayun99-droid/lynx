# LYNX /AdminControl — Full-Access Administrator Release Handoff
Date: 2026-11-14
Status: **STAGED SOURCE CODE ONLY. NOT LIVE. NO PRIVILEGES GRANTED.**

## Two approved Super Admins — separate from operational roles

Application-level `SUPER_ADMIN` is authorized for **two and only two**
individually verified Slack identities:

- `U0AVDCE4CNB` — Karan, existing CHUCK owner administrator.
- `U0BGWJ4LFBM` — Humayun, newly authorized second administrator.

These privileges never overwrite employee role, management hierarchy or QBO
historical attribution. CHUCK checks both IDs against a compiled allowlist and
explicit `CHUCK_SUPERADMIN_USER_IDS` environment configuration. A third ID
cannot be elevated by widening the environment list. CHUCK still re-verifies
an active `org_people` identity, independent `lynx.admin` and full grant.

LYNX verifies the exact Slack identity and independent `lynx.admin` grant,
active identity and active organizational record. The new migration
`migrations/lynx-superadmin-second-grant-006.sql` drops the historical
singleton/owner-only triggers and installs a restrictive two-person rule.
It conditionally grants Humayun access **only if** the exact existing OTP
identity is active, verified, belongs to active `org_people`, and has
`lynx.admin`; otherwise no grant is inserted. Revoked grants are never
silently reinstated.

Migrations execute sequentially: `lynx-admin-full-004.sql`, owner bootstrap
`lynx-superadmin-owner-bootstrap-005.sql`, then two-operator expansion
`lynx-superadmin-second-grant-006.sql`. A system already running 004 and
005 needs only 006. Verify exactly two active, eligible identities after 006;
if one is missing, fail deployment acceptance and complete authorized OTP
onboarding separately rather than inventing an identity.

**Cloudflare execution:** Development Controller's currently inspected Worker
is still read-only, and no authenticated Cloudflare deployment or D1 migration
endpoint is available to this ChatGPT session. Do NOT use GitHub Actions to
activate this release; execute Cloudflare Workers Builds using the organization's
existing secured integration, after security/release approval. Do not enable
`LYNX_ADMIN_FULL_WRITES_ENABLED`, `LYNX_QBO_ADMIN_WRITES_ENABLED`, or
CHUCK writer flags until migration, backup, source parity and human pilot pass.

No Super Admin creation/delegation UI exists. External Cloudflare/GitHub/Slack
workspace privileges are not conferred by this app permission.

## Operator goal

An explicitly authorized full administrator can correct *individual business fields* while preserving historical evidence, data ownership and an attributable audit trail.

| Module | Full-admin permitted changes | Unchangeable identifiers / safeguards |
| --- | --- | --- |
| Organization | Change name, email, status, any valid role among SDR/ATL/TL/COE/COE_ATL/COE_TL/APM/PM, and reporting manager. Transfers can cross team families (TL to ATL; COE to PM). | Immutable Slack ID. Existing active subordinates or owned accounts must be reassigned before role changes/deactivation; role-manager pairing and cycle validation enforced. |
| Client accounts | Create accounts; assign/unassign individual COE, SDR, APM, PM owners; edit SAGI workspace label and active status. | Valid active owner of exact role; APM-to-PM reporting consistency; original account name currently immutable; no raw SQL. |
| SDR compatibility | Existing SDR projection follows active employee's name, email, ATL and TL, and does not silently leave a deactivated SDR active. | Historical meeting ownership remains unchanged. |
| QBO records | Pending QBO PR #77: inspect all 51 fields, correct 48 business fields, archive/restore with separate audit grant and OTP. | Response ID, source refresh ID and version are system-managed. QBO global write flag stays OFF until QFR and CHUCK projection plus reporting reconciliation pass. |
| Audit | Each approved write logs operator, reason, before/after, affected fields, version and request ID. | No mutable or unlogged audit deletion UI. |

### Explicit current limitations
- New employee onboarding is not yet exposed in the LYNX granular editor; CHUCK Slack Mapping Admin has separate verified onboarding.
- Account rename requires an identity/migration workflow and is not a freeform edit.
- Permanent QBO physical purge is not implemented in the UI: use audited archive/restore. Exception must follow retention/legal review, backup and two-person authorization.
- External services (Slack workspace admin, GitHub owner, Cloudflare account, Microsoft/SharePoint permissions) are **not** granted by LYNX full administrator.
- No "edit raw database" endpoint or ability to overwrite technical IDs, timestamps, source lineage or audit events.

## Linked code dependencies

1. LYNX QBO signed edit/archive/restore engine: draft [PR #77](https://github.com/khalidhumayun99-droid/lynx/pull/77), then:
2. LYNX granular full-administrator editor + OTP service gateway: draft [PR #78](https://github.com/khalidhumayun99-droid/lynx/pull/78).
3. CHUCK Automation authoritative private role/account mapping adapter: draft [PR #159](https://github.com/KaranBarua01/CHUCK/pull/159).

CHUCK Automation is the canonical owner for organization mappings. LYNX must never write organization mappings with a competing validator. The internal binding is the already-existing `CHUCK_OTP_DELIVERY` -> `chuck-automation`, using `/internal/lynx-admin/{status,preview,apply}`.

## Non-negotiable production switches (default OFF)

LYNX Worker:
- `LYNX_ADMIN_FULL_WRITES_ENABLED=false` in `wrangler.jsonc`.
- `LYNX_QBO_ADMIN_WRITES_ENABLED=false`; QBO source-guard migration and reporting reconcilers are separate prerequisites.
- `LYNX_ADMIN_BRIDGE_TOKEN` is a server secret, not a browser setting. Configure only alongside the matching CHUCK secret.

CHUCK Automation Worker:
- `CHUCK_LYNX_ADMIN_BRIDGE_ENABLED=false` in `wrangler.jsonc`.
- `CHUCK_LYNX_ADMIN_WRITES_ENABLED=false` in `wrangler.jsonc`.
- Matching `LYNX_ADMIN_BRIDGE_TOKEN` secret in Worker environment, distinct from OTP dispatch secret and Slack user passwords.

D1 migrations in existing `injcoedb`:
- `lynx-admin-full-004.sql` creates `lynx_admin_full_grants` (LYNX repo).
- `chuck-automation/migrations/lynx-superadmin-mapping-001.sql` creates `lynx_admin_mapping_action_audit` and `lynx_admin_mapping_write_guard`.
- Existing OTP and basic `lynx.admin` grant migrations must be present and valid.
- Do not assume QBO admin migration is installed; QBO writes must remain OFF until separately validated.

**Grant provision:** Only an organizationally approved, active, verified employee may receive a row in `lynx_admin_full_grants` from a trusted administrative mechanism. Also requires a live `lynx.admin` grant. Never grant full administration based on their operational team role, Slack command, email text or browser request. Do not self-provision.

## Safe deployment sequence

1. Complete CI in **all** linked branches; resolve failures and perform code owner security review, particularly branch-to-main CI coverage and shared-shell allowlist checks.
2. Inventory existing `org_people`, `account_team_mapping`, `sdr_reporting_mapping`, OTP and QBO schema. Export encrypted backups of critical D1 tables and document restore rehearsal.
3. In a staging clone, apply full-admin and CHUCK mapping migrations. Test matrix: TL->ATL, COE->PM, normal manager changes, account owner changes, individual email edit, deactivation/reactivation, invalid Slack ID, missing manager, manager cycles, active-subordinate ownership conflicts, concurrent version races, replayed request IDs and rollback after audit failure.
4. Exercise QBO editor separately on a clone with QFR and CHUCK Slack A-series UPSERT retries. Verify no stale analytic counts and no orphaned associated QBO evidence after archive/restore.
5. Deploy CHUCK Automation with both flags **OFF**, and test private internal endpoint remains unavailable without token and employee grant. Deploy LYNX with full writes OFF and verify old SDR/Insights/Operations/QBO views unaffected.
6. Grant only one explicitly authorized pilot identity via a controlled mechanism after permission ownership review. Verify its CHUCK OTP login, separate `lynx.admin` and `lynx_admin_full_grants` access, and that other admins still see read-only controls.
7. With backup and rollback available, enable CHUCK bridge READ/PREVIEW first and LYNX preview. Validate real full-admin screenshot and that no edit is possible.
8. Enable CHUCK write flag and LYNX full-admin write flag only after pilot approval; execute one reversible non-critical field update, inspect dual audit tables and snapshot/report consistency; test revocation and expiry immediately.
9. Explicitly separately approve QBO edit/delete activation only after source-trigger install and downstream QBO reports agree. Never enable physical purge automatically.
10. Record release evidence and the exact rollback owner. Rollback: turn both write flags OFF, revoke grants, restore backups only after comparing audits; do not silently overwrite intervening legitimate CHUCK changes.

## Runtime transaction invariants

- Browser supplies **no** employee identity, operator ID, change request ID or raw SQL to CHUCK.
- CHUCK verifies the internal token plus the active OTP employee, separate live full-admin grant and original Slack ID again.
- Each proposal is signed with a three-minute expiry and bound to the current OTP session. Apply demands a fresh login within ten minutes, `APPLY` confirmation, a reason and unchanged version.
- D1 transaction: version-guarded UPDATE/INSERT + `CHECK(guard=1)` immutable full admin audit + mapping history + SDR compatibility projections, all in one batch.
- Deactivation revokes matching LYNX OTP sessions and administrative grants in the same batch. A self-deactivated admin receives a cleared cookie, not continued access.
- UI must not show `canApply=true` until both LYNX and CHUCK writer flags, schema and live grants are ready.

**Do not represent this as deployed or fully complete until the above acceptance evidence exists.**
