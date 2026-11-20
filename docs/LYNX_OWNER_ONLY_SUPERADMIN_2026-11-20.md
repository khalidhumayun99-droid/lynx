# LYNX owner-only Super Admin hardening — 2026-11-20

## Sole owner
Only verified Slack member `U0AVDCE4CNB` is eligible for `SUPER_ADMIN`.
Operational roles remain independent. The obsolete two-person allowlist was
present in the LYNX OTP gateway and editor; both now use a single immutable
owner policy. Existing D1 owner-only triggers and CHUCK's compiled singleton
allowlist provide independent fail-closed controls.

## Permissions and release gates
- Ordinary `lynx.admin`: read and signed-preview only, no apply.
- Verified owner: signed, authenticated OTP (fresh within 10 minutes), active
  base grant, independent live Super Admin full grant, immutable audit,
  server-side compare-and-swap, write flags and server-provisioned secret.
- LYNX never trusts a client-supplied actor, permission, request ID or raw SQL.
- QBO edit/archive/restore requires its own *disabled* feature gate and is NOT
  part of this rollout. Physical deletion is not available.
- Provision both sides' bridge tokens via Cloudflare encrypted Worker secrets,
  never in source control or browser settings.
- Owner-only access bootstrap must be conditional on previously verified OTP,
  active `org_people` and existing base `lynx.admin`; no fabricated identity.
- CHUCK bridge preview can be enabled independently, but all mutation flags
  stay off until an authenticated owner-led pilot and audit/rollback review.

## Verification
Cloudflare build exercises OTP/session, Super Admin allowlist, admin-history
security, TypeScript and Vite. No role change, grant or D1 mutation is implied
by shipping the source code alone.
