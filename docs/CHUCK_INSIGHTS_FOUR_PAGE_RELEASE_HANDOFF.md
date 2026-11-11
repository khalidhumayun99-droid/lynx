# CHUCK Insights — Four Pages / Private D1 Release Handoff (2026-11-11)

## What is implemented in the isolated LYNX SDR Insights branch

**Four navigation areas**:
1. Executive Overview (achieved QBOs, meeting approvals, weekly trend, SDR contributions).
2. Compare & Forecast (TL/ATL/SDR/client comparisons, custom windows, previous-period changes, daily/weekly/monthly pace, linear month-end scenarios).
3. Client Intelligence (clients ranked by eligible QBO contribution, share and change, Client 360, authorized record drawer).
4. People & Clusters (SDR directory/profile, ATL clusters, meeting register in internal subnavigation).

The UI is on LYNX branch **feat/atl-cluster-intelligence** and isolated preview at:
https://lynx-sdr-insights-preview.injindiaops.workers.dev/Insights

**Preview is strictly FICTIONAL.** Its Worker has **no CHUCK service bindings, D1, or real employee data**. Preview deployment CI checks this property and verifies public APIs fail closed. It does not establish real-data authorization, production readiness, or historical mapping completeness.

## CHUCK owns the data and all QBO eligibility

CHUCK repo, draft PR #71: https://github.com/KaranBarua01/CHUCK/pull/71
- New \`chuck-data-engine/src/features/management/qboInsights.js\`, default-off POST-only private endpoint \`/v1/private/qbo-insights\`.
- Uses existing CHUCK \`CHUCK_DATA_DB\` binding; LYNX does not query D1.
- SELECT-only, bound dates/IDs, hard max 15,000 source rows / two-year max selection.
- **Eligible QBO = Meeting with Approved=Yes + NDA + RFQ**. Meeting Approved=No is rejected, blank is pending. Approval categories remain visible but are not credited as achieved production.
- Date fallback for imported history: use valid \`achievement_date\` if available, otherwise valid \`booked_date\` at READ TIME. No production data mutation.
- Historical attribution: only record-level \`atl\` is used. Never assign old QBOs to a current ATL using current directory or account mapping.
- ATL-scoped role returns only own cluster's QBO records/person directory and aggregate-only date-bucketed QBO totals for other clusters. Source evidence by Response ID is denied outside own cluster. Admin/TL (shared login per requested policy) sees organization-wide details.
- Call summaries are excluded from bulk snapshots and fetched only via a separately authorized \`record\` request.
- Feature flag \`CHUCK_QBO_INSIGHTS_ENABLED\` defaults \`false\`; mandatory server secret \`CHUCK_QBO_INSIGHTS_TOKEN\` at least 32 characters.

Important: for historical records with missing ATL, we cannot claim full historical ATL rankings. The production audit found 1,182 rows missing ATL and 1,182 rows missing achievement date; the overlap was not established. All 1,182 missing achievement dates had a booked date, but their legacy meaning/format still requires spot verification.

## LYNX authentication and private gateway

Files:
- \`src/integrations/chuck-insights/gateway.ts\` — exact API paths only.
- \`src/integrations/chuck-insights/gateway.test.mjs\` — secure-session and scope tests.
- \`src/features/sdr-insights/data.ts\` — preview demo vs authorized live CHUCK snapshot.
- \`src/features/sdr-insights/login.tsx\` — password entry, no credential bundled.
- \`src/features/sdr-insights/compare-model.ts\` — eligible QBO time-range and cross-ATL anonymous metrics.
- \`scripts/generate-chuck-insights-config.mjs\` — LOCAL offline credential generator.

LYNX private API routes:
- \`POST /api/chuck-insights/login\`
- \`GET /api/chuck-insights/session\`
- \`POST /api/chuck-insights/logout\`
- \`POST /api/chuck-insights/snapshot\`
- \`POST /api/chuck-insights/record\`

All client-submitted identities/scopes are discarded. The only session claims are server-signed with HMAC-SHA256, HttpOnly Secure SameSite=Strict, max eight hours. Login hashes use salted PBKDF2-SHA256 with 140,000 iterations. Management and TL share one configured password as requested, and each ATL has a unique configured password mapped to one canonical cluster name. Cross-cluster comparisons show metrics but never employee/client details for foreign clusters. Password-based shared logins do NOT provide individual-level auditing, unlike unique accounts.

No-login SDR Chat remains accessible and separate. Public/no-login users must not receive private SDR performance, client names, records or call summaries. No public employee analytics API is enabled.

## Release gates — do NOT activate until complete

**Required secrets (never commit or send through ChatGPT or GitHub comments):**
- LYNX Worker secret \`CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON\` (version v1, PBKDF2 management and ATL hashes).
- LYNX Worker secret \`CHUCK_INSIGHTS_SESSION_KEY\` (random 32+ byte equivalent).
- LYNX Worker secret \`CHUCK_INSIGHTS_INTERNAL_TOKEN\` (unique 32+ characters).
- CHUCK Data Engine Worker secret \`CHUCK_QBO_INSIGHTS_TOKEN\`, **same value as LYNX CHUCK_INSIGHTS_INTERNAL_TOKEN**.
- Cloudflare ratelimit binding \`CHUCK_INSIGHTS_LOGIN_RATE_LIMITER\` provisioned as configured in LYNX wrangler; gateway fails closed if absent.
- Use CHUCK / LYNX flags \`CHUCK_QBO_INSIGHTS_ENABLED=true\` and \`CHUCK_INSIGHTS_ENABLED=true\` only after successful authorization and private service-binding smoke tests.

**Generate config locally:** set environment variables \`CHUCK_INSIGHTS_MANAGEMENT_PASSWORD\` and \`CHUCK_INSIGHTS_ATL_PASSWORDS_JSON\` (JSON object mapping each ATL name to a different strong password of at least 16 characters), then run:
\`node scripts/generate-chuck-insights-config.mjs\`.
The script prints **only hashes and generated secrets**. Treat its output as sensitive configuration, not application source. Use a NEW password, never the sample password shared in conversation. Do not run generator in GitHub Actions logs.

**Verify before production**:
1. CHUCK PR #71 reviewed and merged via existing controlled CHUCK release process. Do not deploy CHUCK via LYNX.
2. Verify production table schema and approved meeting/QBO semantics against the new SELECT endpoints. Check row limits, blank/malformed history and refresh timestamps.
3. Configure all four above secrets only in appropriate Cloudflare Worker secret stores, and provision rate limiter.
4. Finish effective-dated ATL–SDR and ATL–Account mappings for official historical rankings; until then present unmapped separately.
5. Verify management full read, ATL own details, ATL other-cluster aggregate-only, and anonymous denial, using known approved test accounts.
6. Confirm working-day calendar/holiday rules, target register, and QFR freshness before official target gap and high-confidence projections.
7. Obtain code owner approval for LYNX shared-shell integration and pass production CI. The isolated preview CI is not the production merge gate.

**Deployment status:** CHUCK and LYNX real-data integration are code-complete for initial read-only functionality on feature branches only. Both production flags remain OFF; real CHUCK data has NOT been exposed in the public preview, and there have been no production Worker or D1 changes in this build.

## Known limitations after initial release

- Date-bucket comparisons are deterministic, not statistically validated demand forecasts.
- Without a verified holiday/staffing calendar, Monday–Friday is only an approximation.
- Historical ATL attribution and account ownership are not authoritative until mappings complete.
- Low-volume daily cluster aggregates can reveal presence/timing of activity; apply minimum cell-size/threshold rules if confidentiality requires.
- Existing schema fields do not establish outbound call volume, true conversion, revenue or verified SDR targets.
- Production screenshots and full employee authorization smoke tests are outstanding; do not treat preview tests as live-data verification.
