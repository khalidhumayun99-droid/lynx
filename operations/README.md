# LYNX Operations Hub

Operations Hub is a shared SIR / ATL dashboard inside LYNX, with a private standalone Worker (`lynx-operations-api`) reading the existing Cloudflare D1 database `coecleanerdb`.

## Scope completed in the feature branch

- LYNX UI at `/operations`, linked from the workspace selector and bottom navigation.
- Read-only automatic display of `coe_workbooks` rows where `stage='COMPLETED' AND status='COMPLETED'`. `total_rows` is displayed as "Total number of leads".
- The 42 approved client/SIR/ATL mappings. Equimin corrected to KARAN HUDED; Swiss is an alias of Swiss Technologies.
- Manual SDR status (SHARED / NOT_SHARED) and client verification (NOT_SENT / AWAITING_REPLY / APPROVED / CHANGES_REQUESTED).
- Account-level next delivery date; sheet-level client follow-up date, campaign focus, priority notes, manager notes, sharing and verification dates.
- Full history view, 30-second refresh, filters, account schedules, action summaries and CSV export.
- No Teams/OS sharing-method fields, and no calling-SDR identities.

## Live D1 state

The user successfully applied migration `0001_create_ops_tables.sql` and `0002_seed_accounts.sql` to remote `coecleanerdb` and verified **42 mapped accounts**, **zero manually recorded tracking rows**, and **173 pre-existing CHUCK workbook records** as of the verification. **Do not rerun these migrations.**

## Temporary open review on the existing LYNX page

For the urgent manager review, the production `lynx` Wrangler configuration includes
`OPS_TEMP_OPEN_MODE=true`, explicitly bypassing the pilot IP and enable
flags **only on the production LYNX Worker**. This is a temporary user-requested
access mode, not employee authentication. Anyone who knows the public
`/COEOps` URL can view and edit client operations metadata until the
flag is disabled. The API remains limited to the exact Operations endpoints
and still uses a private Worker service binding and an internal shared secret
between Workers; the database is not directly exposed.

**Remove `OPS_TEMP_OPEN_MODE` before broader use.** Then use Zero Trust
with employee access as previously planned. Existing D1 tables must not
be recreated or reseeded. This branch never changes CHUCK Workers.

## No-login pilot architecture and security

Until Zero Trust is added, individual SIR/ATL identity is *not* verified, and everyone allowed into the pilot can read and edit all pilot records.

The public LYNX gateway fails closed by default. It forwards only exact `/api/operations` endpoints to the **private** Worker using a Cloudflare service binding. It requires:
- `OPS_PILOT_ENABLED=true` in LYNX Worker environment (absent by default).
- `OPS_PILOT_ALLOWED_IPS` configured with approved office/VPN public IPs (comma-separated exact IPs).
- `OPS_PILOT_SHARED_SECRET` configured as the same securely generated secret on the LYNX and Operations Workers.

The standalone backend has `workers_dev=false` and no public routes. During the pilot `OPS_PILOT_MODE=true` requires the matching internal secret. All edit operations require same-origin requests and optimistic version checks; missing manual statuses stay NULL ("Unrecorded"), not automatically NOT_SHARED or NOT_SENT.

**Do not remove the IP guard or expose the backend publicly to avoid onboarding.** Client names and tracking records are company data. The pilot is intentionally not reachable until these controls are provided.

Cloudflare Access authorization remains in `operations/src/auth.ts` for a later, separately reviewed activation. When enabling Zero Trust later, turn off the pilot mode, bind verified employee emails, and require the signed Access JWT.

## Deployment

See [RELEASE.md](RELEASE.md). Release the private backend first, then configure the pilot network and internal secret, then verify live LYNX/GitHub production-source parity before the protected LYNX deployment. Do not deploy the LYNX Worker automatically as part of this feature.

## Validation

- `npm run build`
- `python3 -m unittest discover -s operations/tests -p '*_test.py' -v`
- `node --experimental-strip-types --test src/integrations/operations/*.test.mjs src/features/operations/*.test.mjs operations/tests/*.test.mjs`
- `npx --yes wrangler@latest deploy --config operations/wrangler.jsonc --dry-run`
- GitHub `Operations Hub - Offline Validation` runs an isolated browser roundtrip with fictional records and uploads a screenshot artifact.

For more than 2,000 source workbooks the initial API reports `scan_truncated`, and cursor pagination should be introduced before larger rollouts.
