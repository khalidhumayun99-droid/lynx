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
