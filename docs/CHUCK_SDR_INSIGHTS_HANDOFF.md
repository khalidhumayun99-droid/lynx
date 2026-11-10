# CHUCK SDR Insights — Read-only Pilot Handoff

**Deployment**: https://lynx-sdr-insights-preview.injindiaops.workers.dev/  
**Repository**: khalidhumayun99-droid/lynx  
**Feature branch**: feat/atl-cluster-intelligence (draft PR #51)  
**Worker**: lynx-sdr-insights-preview (isolated from production lynx, CHUCK, COE Operations)

## User navigation

LYNX WHO AM I? → SDR (expand) → **Insights** or **SDR Chat**.

Insights has independent read-only navigation:
- Executive overview (\`/Insights\`)
- SDR directory (\`/Insights/sdrs\`)
- Click an SDR → detail (\`/Insights/sdr/:sdrId\`)
- ATL clusters (\`/Insights/clusters\`)
- Meetings (\`/Insights/meetings\`)

The COE Operations Hub is **not** a navigation destination for this feature.
Existing SDR Chat remains unchanged on production LYNX. A safe unavailable stub is shown in this isolated fictional-data preview.

## Current deliverable

- Executive QBO metrics, weekly trend, approvals, meetings, meeting-outcome rates.
- Searchable SDR performance directory and cluster comparisons.
- Individual SDR profile with QBO, meeting, approval, rejection and unrecorded counts, future scheduled meetings, review filters, client mix, source-level drilldowns.
- Source record drawer with prospect, account, response ID, **Call Summary**, parts/process/material/volume, source dates and raw decisions.
- Fixed period chooser (October / November 2026), clearly labeled as fictional preview. Target KPIs show "not configured"; no invented goals.
- No persistence or modification controls, no private QBO API, no database bindings or service credentials in preview Worker.
- The source field \`call_summary\` is a summary, **not** a verbatim transcript. A distinct rejection reason or an approver name was **not identified** in the canonical sync schema.

## Verified CHUCK canonical source columns

Source file: \`KaranBarua01/CHUCK/chuck-automation/src/data/qfr/sync/d1Sync.js\`

\`qbo_records\` includes:
- \`id\` (Response ID), \`email\`, \`atl\`, \`team_lead\`, \`account\`, \`qbo\`, \`record_type\`
- \`achievement_date\`, \`booked_date\`, \`actual_date\`, \`meeting_time\`
- \`approved\`, \`is_approved\`, \`verdict\`, \`event\`, \`is_show\`, \`is_no_show\`, \`is_cancelled\`, \`is_rescheduled\`
- \`call_summary\`, \`call_recording\`, \`sdr_rating\`, \`tl_rating\`, \`material\`, \`volume\`, \`commodity_offered\`, \`specific_part\`, \`urgency\`
- \`refresh_run_id\`, \`updated_at\`.

**Important source semantics**
1. \`achievement_date\` determines QBO production; \`actual_date\` determines when a meeting is scheduled.
2. \`is_approved\` is created only for Meeting records in the sync code; SDR approval rates must exclude NDA/RFQ rows.
3. \`No\` in \`approved\` is displayed as a rejected approval decision in the demo; confirm the operational definition before enabling a real rejection leaderboard.
4. \`Cancelled\`, \`Rescheduled\`, \`No Show\` and \`Unresolved\` are separate. The earlier CHUCK audit flagged a Cancelled→No Show learned alias and rescheduled lifecycle ambiguity; resolve before presenting real quality rankings.
5. Rates require visible denominator/sample sizes; absent or unmapped SDR emails are excluded from named rankings and counted separately.
6. No approved per-person or per-cluster target source was verified; show null instead of a target or projection.

## Live-data integration required, not yet done

1. Define and verify CHUCK/LYNX staff mapping (\`email\`→stable SDR ID, current/historical ATL and TL assignment).
2. Decide and configure who is permitted to see **SDR-specific conversation summaries**, including per-user/per-ATL/management scopes.
3. Implement authenticated, server-side **GET-only** LYNX → CHUCK read endpoint using signed Cloudflare Access JWT + strict role policy + independent service token. No public worker connection to QFR D1.
4. Verify source freshness and Response ID dedupe against latest successful \`qfr_refresh_runs\` publication, and reconcile counts with CHUCK's deterministic Slack queries.
5. Confirm \`approved\` business meaning, whether rejection reasons live outside QBO, and whether separate transcript access is authorized.
6. Connect approved, versioned monthly targets and working calendar if desired. Do not derive targets from historical activity.
7. After real-data staging and privacy review, merge the isolated dashboard code. Production LYNX is **not** deployed from this feature branch.

## Tests and deployment

\`.github/workflows/deploy-insights-preview.yml\` builds with \`VITE_ATL_SYNTHETIC_PREVIEW=true\` and fails closed if the Worker has private bindings. It runs Node QBO normalization/attribution tests and preview-Worker route/mutation tests, TypeScript/Vite build, a fictional-data marker check, then Cloudflare deployment of **lynx-sdr-insights-preview** only. It probes both pages and denied private APIs / write requests after release.

The existing LYNX shared-shell PR checks use different ownership allowlists and have outstanding failures. Keep PR #51 draft and do not merge without resolving them.


## 2026-11-10: Comparison, pace, forecast and client intelligence

New isolated preview routes (all fictional examples):
- \`/Insights/compare\`: compare TL teams, ATL clusters, SDRs, clients and the organization with paired QBO counts, type breakdowns, meeting approval/show-rate context and source-window pace. Supports rolling last 7/10/30 calendar days, current month to date, and custom dates.
- \`/Insights/pace\`: daily/weekly/monthly bucketed pace, filtered to the chosen dimension; visible business-day denominators; straightforward month-end QBO and meeting projections.
- \`/Insights/clients\`: top client contributors, QBO share, preceding-period change and search.
- \`/Insights/client/:clientName\`: client contribution and pace history, SDR and historical ATL breakdown, original Response ID drilldown and call-summary evidence.

All comparisons use the **same inclusive achievement_date** boundaries and deduplicate by Response ID. Previous-window comparisons use the same number of calendar days without overlap. Month-to-date offers matched prior-month working days. Default workdays are Monday–Friday until a verified holiday/staffing calendar is integrated; no fictional per-SDR targets or headcount-normalized benchmarks are invented.

Pure deterministic implementation: \`src/features/sdr-insights/compare-model.ts\`. Behavioral tests: \`src/features/sdr-insights/compare-model.test.mjs\`. Preview is deployed by \`.github/workflows/deploy-insights-preview.yml\`, with built-in denial of all business APIs and all writes.

### Correct D1 ownership: CHUCK, not LYNX

The database is **injcoedb** (D1 ID \`c1de84d1-1068-44e5-a59a-39a22cba4a84\`), already bound to both CHUCK Workers as \`CHUCK_DATA_DB\`. The canonical CHUCK Data Engine reader is \`chuck-data-engine/src/data/db/qbo/operationalReader.js\`.

**Do not access D1 from LYNX GitHub Actions, the LYNX public Worker, browser code or a separate D1 token.** An earlier LYNX-hosted direct D1 audit attempt received HTTP 403 and was removed from this branch. The previously suggested LYNX repository secret \`CLOUDFLARE_D1_READ_TOKEN\` is **not required and should not be created for this purpose**.

CHUCK draft PR [#71](https://github.com/KaranBarua01/CHUCK/pull/71) implements a **default-off, token-gated SELECT-only aggregate/schema audit through CHUCK Data Engine's existing \`CHUCK_DATA_DB\` binding**. Its private service-binding path is \`/v1/private/qbo/audit\`. The CHUCK CI test suite passed; **the new endpoint is not deployed or enabled**. The existing CHUCK Cloudflare diagnostics workflow can query D1 usage metadata, but it is not a replacement for table-level verification.

Architecture: authenticated LYNX session → verified authorization scopes on the server → private \`CHUCK_DATA_ENGINE\` service binding → CHUCK-owned, role-scoped QBO read adapter → \`CHUCK_DATA_DB\`. No D1 credentials or raw records belong in the browser or synthetic preview.

### Live-data release gates

1. Confirm \`qbo_records\` schema, current-run freshness, October/November QBO counts and mapping-table columns through authorized live audit.
2. Verify whether any missing ATL/TL values can be assigned with effective-dated mappings. Do not change historical ownership based solely on current mapping.
3. Authenticate users with verified Cloudflare Access JWT and implement **server-side** management/TL/ATL/SDR client and employee scopes. Merely hiding a React navigation option does not protect data.
4. Implement a **CHUCK-owned, SELECT-only** and role-scoped analytics adapter behind private service bindings, with bound parameters, bounded result sets and server-side Access authorization enforced before queries. The current CHUCK PR is audit-only, not the finished real-data dashboard API.
5. Confirm QFR last-successful-refresh semantics and prevent stale datasets from generating forecasts.
6. Validate organizational working days, holidays, employee active capacity, target ownership, and approval/rejection business meanings before official rankings or goal percentages.
7. Do not merge/deploy feature branch to production until legacy LYNX shared-shell checks and owner reviews are resolved.

No real employee, client, call summary, or QBO record has been published to the preview.
