# CHUCK Insights live integration activation — 11 November 2026

## Verified implementation state

The production code path already exists:
\`LYNX /Insights → /api/chuck-insights/* → CHUCK_DATA_ENGINE.fetch → CHUCK /v1/private/qbo-insights → CHUCK_DATA_DB (injcoedb)\`.

**No browser or LYNX D1 credentials. No write APIs.** The real-data access and the Admin/TL or ATL session are enforced on LYNX's server. CHUCK reads only the approved, bounded D1 fields and excludes call summaries from bulk snapshots.

Paired, draft branches:
- [CHUCK PR #76](https://github.com/KaranBarua01/CHUCK/pull/76): adds audited last QFR publication freshness and causes live forecasts to be suppressed when latest refresh is failed, stale, missing, or has impossible timestamps.
- [LYNX PR #55](https://github.com/khalidhumayun99-droid/lynx/pull/55): eliminates private record reuse across sessions, carries QFR freshness metadata, suppresses unverified month-end forecasts, and adds a read-only deployment-secret/binding preflight.

The tests and build are intended to pass on both repos **before either branch can be merged**.

## Actual production binding audit (read only)

The Cloudflare Worker configuration was inspected by the [readiness audit workflow](https://github.com/khalidhumayun99-droid/lynx/actions/runs/43064586024) without printing credential values.

**Present:** \`LYNX.CHUCK_DATA_ENGINE\` service binding, \`LYNX.CHUCK_INSIGHTS_LOGIN_RATE_LIMITER\` binding, and \`CHUCK.CHUCK_DATA_DB\` D1 binding.

**Missing from Worker secret bindings:**
1. \`lynx\`: \`CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON\`
2. \`lynx\`: \`CHUCK_INSIGHTS_SESSION_KEY\`
3. \`lynx\`: \`CHUCK_INSIGHTS_INTERNAL_TOKEN\`
4. \`chuck-data-engine\`: \`CHUCK_QBO_INSIGHTS_TOKEN\` — MUST equal the LYNX internal token.

Both plaintext feature flags currently OFF:
- \`lynx\`: \`CHUCK_INSIGHTS_ENABLED=false\`
- \`chuck-data-engine\`: \`CHUCK_QBO_INSIGHTS_ENABLED=false\`

**These missing secrets are the current activation blocker; do not enable the flags while missing.**

## Temporary hardcoded pilot workspace codes — fictional sample ONLY

At the owner's request, the four short codes are now hardcoded in **client-side** `src/features/sdr-insights/pilot-workspace.ts`. Because browser code is publicly inspectable, these codes are **not passwords that protect private records**.

While the private CHUCK service remains disabled, the `/Insights` login screen recognizes these codes and redirects to `?sample=1` with a demo-only role:
- Admin/TL: full fictional roster and sample metrics.
- Karan P, Karan H and Bedavyas: their specifically labeled fictional ATL cluster's SDR/record details, plus anonymous aggregate comparisons for other fictional clusters.
- `?sample=1` remains publicly available without a code, as it always was. The codes are a convenience interface to demonstrate role-based navigation.
- No CHUCK D1 query, private API session, Cloudflare Worker secret, or live employee/client data is enabled by pilot codes. Server-side `/api/chuck-insights/snapshot` and `/api/chuck-insights/record` remain protected and disabled until credentials, private service tokens and appropriate access verification exist.
- Even though the demo labels carry real ATL names, every SDR, client, call note and performance measure is fictional. **Do not infer real cluster membership or performance from the sample.**

This pilot-only mechanism must be retired or isolated before any future release that exposes real QBO records.

## Owner-controlled credential setup

**Pilot decision (2026-11-11):** The owner chose short workspace codes for convenience rather than strong passwords. The generator now accepts distinct codes of **8–256 characters**. The Admin and TL share one code; separate ATL codes map to **Karan P**, **Karan H**, and **Bedavyas**. Do not treat the separately hardcoded **public sample codes** as the private production credentials; production secrets must not be added to repositories or CI output. A shared Admin/TL code provides identical access and no individual accountability. Short or previously shared codes are a **visibility gate, not effective confidentiality protection**; do not treat them as sufficient protection for sensitive employee or client data. Preserve backend authorization, the rate limiter, secure cookies and audited per-ATL data scoping.

Do this in a secure local terminal, **not** GitHub Actions, chat, issues, React code, or public build logs:

1. Set \`CHUCK_INSIGHTS_MANAGEMENT_PASSWORD\` and \`CHUCK_INSIGHTS_ATL_PASSWORDS_JSON\` with a JSON map of verified ATL names to **unique** 8+ character workspace codes.
2. Run \`node scripts/generate-chuck-insights-config.mjs\` from the LYNX repository locally. It prints salted hash configuration and two random secrets. Treat its output as sensitive; don't commit it.
3. Set Cloudflare Worker secrets using secure dashboard controls or interactive Wrangler secret input:
   - \`lynx\` → \`CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON\`
   - \`lynx\` → \`CHUCK_INSIGHTS_SESSION_KEY\`
   - \`lynx\` → \`CHUCK_INSIGHTS_INTERNAL_TOKEN\`
   - \`chuck-data-engine\` → \`CHUCK_QBO_INSIGHTS_TOKEN\` (copy exactly the internal token)
4. Rerun [CHUCK Insights activation preflight](https://github.com/khalidhumayun99-droid/lynx/actions/workflows/chuck-insights-activation-preflight.yml) after setting the Worker secrets. It must report \`credentialsReady=true\`. It inspects binding presence only and cannot verify the underlying password values.
5. Confirm the CHUCK and LYNX PRs are reviewed, merged, and production deployed using their **existing** protected release workflows.
6. Only after smoke checks on an authorized staging/pilot environment, set both feature flags to \`true\` through an approved CHUCK and LYNX release (the checked-in Wrangler flags are default-off and would reset flags during a normal deploy).

Do not add fake ATL identities, make new password values public, or turn on a guest SDR data route.

## Final end-to-end smoke tests once secrets and flags exist

- Anonymous \`GET /api/chuck-insights/session\` returns 401 with no employee data. Public SDR Chat remains available.
- Admin/TL password establishes a signed, HttpOnly Secure SameSite=Strict cookie with full read-only administrative scope.
- An ATL password establishes a session for **only that canonical ATL**. Own cluster records and call-summary source drawer are accessible; other clusters' comparisons expose aggregate totals only. A foreign-cluster Response ID must return 404.
- Invalid credentials/rate-limit behavior: wrong password fails, flood triggers 429, cross-origin writes return 403.
- Verify real November qualified-QBO counts against CHUCK (approved Meeting + NDA + RFQ) and compare 7-day/10-day/custom windows; record and source read do not mutate D1.
- Verify one stale/failed QFR state suppresses forecast; fresh QFR state may enable a provisional working-day forecast, pending approved holiday/staffing calendar.
- Confirm historical booked-date fallback does **not** rewrite records or assign an old QBO to a different ATL from current mapping.
- Close an ATL session and verify subsequent anonymous attempts cannot get cached private SDR/client details.

**Status:** readiness code is staged in draft PRs; public site not activated, secrets missing, no production deployment from these branches and no D1 writes.
