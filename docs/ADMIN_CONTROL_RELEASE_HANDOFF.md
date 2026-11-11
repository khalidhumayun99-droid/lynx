# CHUCK Admin Control — v1 production release gates (2026-11-11)

## Ownership
LYNX owns the password-only screen, salted password verification, rate limiting, signed HttpOnly sessions and server-derived operator identity. The existing Domain Engine Worker owns mapping CRUD and accesses injcoedb through its COE_DB binding; CHUCK Data Engine remains a reader.

The UI route is /AdminControl. It includes Accounts, SDRs, Assignments and Change History. The backend allows account creation, ATL account-owner changes, new SDRs, SDR-to-ATL assignments and audit reads. No physical deletes, raw SQL or QBO backfills.

## Operator IDs vs passwords
Operator labels (not passwords):
- ADMIN@CHUCK — global admin
- PRANIL@CHUCK — global admin
- KP@CHUCK — ATL editor for Slack U0B0T2WAKDF
- Bed@CHUCK — ATL editor for Slack U0B0APC1KRB
- KH@CHUCK — ATL editor for Slack U0B18E29108

Each operator must receive a unique, strong secret of at least 16 characters. Never use these predictable labels as literal passwords. A passcode is still authentication even without a username screen; the audit proves which credential was used, not necessarily the human who typed it. Named SSO or WebAuthn would give stronger personal attribution.

## Secret provision, offline only
Run the local offline script: node scripts/generate-admin-control-secrets.mjs

Set five environment variables locally, never in GitHub:
ADMIN_CHUCK_PASSWORD, PRANIL_CHUCK_PASSWORD, KP_CHUCK_PASSWORD, BED_CHUCK_PASSWORD, KH_CHUCK_PASSWORD.

The generator validates uniqueness and emits salted PBKDF2 hashes but no raw passwords. It also generates a unique session HMAC key and an internal Worker service token.

Cloudflare LYNX Worker secrets:
- LYNX_ADMIN_OPERATORS_JSON
- LYNX_ADMIN_SESSION_SECRET
- LYNX_ADMIN_INTERNAL_TOKEN

Cloudflare Domain Engine Worker secret:
- ADMIN_CONTROL_INTERNAL_TOKEN (must match the LYNX_ADMIN_INTERNAL_TOKEN value).

The Cloudflare rate limiter binding ADMIN_LOGIN_RATE_LIMITER is required on LYNX. The gateway fails closed if missing.

Worker Wrangler flags start OFF:
- LYNX: LYNX_ADMIN_CONTROL_ENABLED=false
- Domain Engine: ADMIN_CONTROL_ENABLED=false and ADMIN_CONTROL_WRITES_ENABLED=false.

Do not run the generator in CI or expose generated output in chat, Slack, public browser assets or repositories.

## Controlled production release sequence
1. Review and merge the Domain Engine private API PR and LYNX Admin Control UI PR. Both must pass complete CI and the existing source-parity checks.
2. Compare GitHub source with currently deployed production Worker code and all bindings. Do not blindly replace live Workers from partial snapshots.
3. Deploy Domain Engine and LYNX with feature flags OFF and verify existing routes remain unchanged.
4. Set credentials only as Cloudflare Worker secrets.
5. Enable the read-only Admin Control session and validate all five operator passwords separately; confirm other ATL data is inaccessible and anonymous API requests fail.
6. Enable writes only after a controlled authorized test using approved records. Confirm before/after audit, reason, actor ID and timestamps.
7. Back up affected mapping tables before broader changes; current assignments must never rewrite historical QBO ownership.

## D1 audit safety
The immutable admin_control_audit_log table was created in production by the controller, with UPDATE/DELETE blocking triggers. The 24 existing mapping_audit_log entries were preserved. Evidence: https://github.com/KaranBarua01/development-controller/actions/runs/43043639639

## Deliberate limitations
Manual new Slack IDs cannot be independently verified by the UI; operators should confirm the ID in Slack first. ATL editors may only edit records belonging to their own cluster. Global reassignment is reserved to admins. SAGI plaintext API credentials remain outside this feature.
