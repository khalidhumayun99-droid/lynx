# CHUCK Management Insights — verified live D1 integration, 12 November 2026

## Verified current system

CHUCK's `CHUCK_DATA_DB` service owns the database table `qbo_records`. The private snapshot and source-record APIs already exist at `/v1/private/qbo-insights`. LYNX's server-side `CHUCK_DATA_ENGINE` binding is the **only** route into private QBO data from LYNX. Browsers must never query D1 or call CHUCK directly.

The existing public no-password QBO leaderboard at `/Insights` remains separate. The **private** management dashboard is `/Insights/management`, with its deeper `/Insights/sdrs`, `/Insights/clusters`, `/Insights/clients` and comparison views.

## Live ATL source verification

The read-only [12 November 2026 published aggregate audit](https://github.com/KaranBarua01/CHUCK/actions/runs/43196393108) confirmed:

| Recorded ATL label | Current active SDR roster count | November-to-date approved QBOs |
|---|---:|---:|
| Karan P | 8 | 32 |
| Karan H | 8 | 29 |
| **Bedavyas Goswami** | 7 | 15 |
| **Total** | **23** | **76** |

The public aggregate had **0 November QBOs without recorded ATL**, but **4 QBOs without verified SDR identity for display**. This is an observation, not a promise of permanent mapping completeness. Total `sdr_reporting_mapping` rows in the earlier database audit: 29.

**Mandatory rule:** QBO credit belongs to the ATL recorded on `qbo_records.atl` at achievement time. The current SDR-to-ATL table is ONLY the current roster. Older rows without historical ATL remain unattributed forever unless historical evidence is recovered. Never reassign using today's mapping.

**QBO rule:** approved Meetings + NDAs + RFQs; rejected or pending Meetings are not achieved QBOs. Achievement dates are booking dates; missing `achievement_date` can use verified `booked_date` fallback. No target, customer, attendance, staff mapping or month-end date should be fabricated.

## Server-scoped access

The owner selected four temporary workspace codes. They already exist in a **public JavaScript pilot file**, so they are a visibility convenience, **not secure or confidential passwords**. We are not publishing the same codes here again. The server uses salted PBKDF2 password hashes stored in a Cloudflare Worker secret, not plaintext credentials.

- Admin/TL code → same shared administrative scope over all QBO records.
- Karan P code → exactly `{role:'atl',atl:'Karan P'}`.
- Karan H code → exactly `{role:'atl',atl:'Karan H'}`.
- Bedavyas code → exactly `{role:'atl',atl:'Bedavyas Goswami'}` (official recorded label).
- An ATL can retrieve only own row-level details; other clusters' comparisons are aggregate totals. Blank historical ATL rows do not become own-cluster details.
- Signed, HttpOnly, Secure, SameSite=Strict server cookie, expiring after eight hours; login rate limiter and same-origin write validation.
- Detailed call summaries are **disabled by default** using `CHUCK_QBO_CALL_SUMMARIES_ENABLED=false` until a stronger authentication layer exists.
- The short codes do **not** constitute confidentiality protection. Real client and prospect names exposed by private dashboards would be accessible to any visitor who learns these codes from the public frontend. For private business intelligence, deploy Cloudflare Access or rotate to undisclosed credentials before treating this as confidential.

## Controlled activation and acceptance

1. Merge the CHUCK and LYNX readiness changes with CI green, leaving both private feature flags initially OFF.
2. Run the owner-controlled one-time provisioner `scripts/provision-chuck-insights-live.mjs` only with an authorized Cloudflare token and explicit confirmation; it validates the currently published ATL names, uploads four encrypted Worker bindings, and **never prints secret values**.
3. Verify presence of 3 secret bindings in LYNX and the matching internal token in CHUCK Data Engine, without reading secret values.
4. Change the CHUCK `CHUCK_QBO_INSIGHTS_ENABLED` flag to `true` in an independently reviewed release, deploy only `chuck-data-engine`, and verify no D1 writes.
5. Change LYNX `CHUCK_INSIGHTS_ENABLED` to `true`, preserve all  existing Worker resources and Admin Control OFF, then deploy through the guarded exact-main release with rollback baseline.
6. Live smoke: public unauthenticated /Insights remains available; anonymous private session returns 401; correct Admin and three ATL codes create signed sessions; ATL row detail and record ID cross-access fail closed; total MTD QBOs reconcile against public ledger; QFR stale forecasts are suppressed; public sample is still fictional; logout clears authorized view.
7. If any post-deploy check fails, roll back to the verified previous Worker version. **Never silently substitute fictional data** on a private backend outage.

## Already implemented in this readiness PR

- Eliminated session-independent private snapshot caching.
- Added stale/failure-aware QFR forecast readiness metadata and UI consumption.
- Corrected Bedavyas's canonical full ATL label in server provisioning.
- Corrected the Cloudflare release helper to enforce real binding and backend checks when live features are enabled.
- Added canonical 4-code/role signing tests, repeatable salted hash tests, and read-only mapping evidence.
- Private records still reside in CHUCK D1; no schema changes or write APIs.
