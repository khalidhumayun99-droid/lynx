# LYNX Operations Hub — release runbook (no-login pilot)

This feature is **source-complete**, but cannot read or edit customer workbooks on the live LYNX site until deliberately configured and deployed. Follow the sequence below. No user login or shared key entry is needed.

## 0. Review and prerequisites

- All PR #43 checks pass and the feature has been reviewed and merged to LYNX main.
- GitHub/main vs live `lynx` Worker source parity is verified. The existing `Deploy LYNX` workflow explicitly requires production-source confirmation; do not bypass it.
- The D1 tables are already created; do **not** apply the migrations again.
- Obtain the office/VPN **public egress IP** (or explicit small allowlist). Dynamic ISP addresses will need updating; this is not a substitute for future Zero Trust.
- Generate a new high-entropy shared secret in a password manager. Do not send it in chat or commit it to GitHub.

## 1. Deploy the separate private Worker

Use GitHub Actions **Deploy LYNX Operations API (private)** with `source_ref=main` and `confirm_private_backend=true`, or from the checked-out project:

`npx wrangler deploy --config operations\\wrangler.jsonc`

This deploys `lynx-operations-api` only, with `workers_dev=false`, no public URL and D1 bound as `DB`. No LYNX UI or CHUCK deploy occurs.

## 2. Configure internal communication (no employee login)

Set **the same** `OPS_PILOT_SHARED_SECRET` on both the Operations Worker and the existing LYNX Worker using Cloudflare Dashboard > Worker > Settings > Variables and Secrets > Add secret. Ensure at least 32 random characters; never use an employee-facing API key field.

On the existing LYNX Worker, also set plaintext environment variables:
- `OPS_PILOT_ALLOWED_IPS` = exact trusted public IPs, separated with commas.
- `OPS_PILOT_ENABLED` = `true` **only after** the trusted IPs and shared secret exist.

LYNX has `keep_vars=true`, and these two pilot variables are deliberately omitted from source configuration so dashboard-managed values survive subsequent deploys. Missing or disabled settings fail closed.

**Do not set `OPS_PILOT_ENABLED=true` before the new LYNX gateway and service binding have been deployed.**

## 3. Deploy the LYNX UI and gateway — deliberate action only

After source-parity review and backend deployment, run the existing GitHub Actions **Deploy LYNX** workflow with `source_ref=main` and `confirm_production_sync=true`.

This deploys the **entire** existing `lynx` Worker, not just one page. It must not replace newer Cloudflare-only edits. The new service binding `OPERATIONS_API` points to `lynx-operations-api` privately.

Then enable the network-restricted pilot variables from step 2 if not already set. Do not enable unrestricted access.

## 4. Smoke checks

From an allowlisted office/VPN public IP, browse `https://lynx.injindiaops.workers.dev/operations`:
- Completed workbooks appear without manual import, with `total_rows` as total leads.
- An unrecorded status remains "Unrecorded". Manually mark one mapped sheet Shared, one client verification Awaiting reply and set a client due date; refresh and confirm persistence.
- Other completed CHUCK workbooks and unchanged `coe_workbooks` are preserved.
- From an unallowlisted connection, `/api/operations/sheets` returns 403 and does not disclose client data.
- The backend Worker must have no public workers.dev route.

Expected source counts at initial verification: 42 account mappings, 173 workbook records, and 0 tracking rows. Live workbook count will naturally increase as CHUCK processes new sheets.

## 5. Deferred user permissions

Once the pilot is accepted, add verified employee emails to the mapping, configure Cloudflare Access team/audience, disable pilot access and enable the existing signed JWT validation. Do not infer identity from the SIR/ATL dropdowns or navigation selector.
