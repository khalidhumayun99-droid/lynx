# CHUCK Dashboard — QBO & ATL Performance Read Contract (V1 proposal)

**Status:** Interface + Operations Hub read-only gateway committed in PR #51. This document specifies the **next** QBO read integration; the QBO endpoint, authenticated actor policy, verified SDR joins, and target feed are **not implemented or deployed** by this PR.

## Decision

CHUCK dashboard pages are **read-only** in V1: users can navigate, filter, search, drill into authorized evidence, and export authorized reports. Dashboard users cannot add, edit, delete, upload, approve, apply, post, change mappings or configure targets. The dashboard API must deny mutations regardless of what the frontend displays.

The existing Slack workflows, the scheduled QFR synchronization and data-engine background tasks are **not part of the dashboard permission model**. They continue unchanged.

This requirement is separate from **confidentiality**. Before exposing QBO, employee identities and ratings, authenticate employees with signed Cloudflare Access JWT verification, then authorize the scope *server-side*. The present Operations pilot can be visited without employee login when OPS_TEMP_OPEN_MODE=true, so **do not forward CHUCK private QBO data to that pilot**.

## Current data sources (confirmed from code; production data not audited here)

- CHUCK D1: `qbo_records` (Response-ID record identity; `record_type`, `qbo`, `achievement_date`, `actual_date`, `booked_date`, `account`, `email`, `atl`, `team_lead`, `sdr_rating`, `tl_rating`, `verdict`, `event`, `refresh_run_id`).
- CHUCK D1: `qfr_refresh_runs` (successful canonical snapshot and freshness).
- CHUCK D1: `account_team_mapping`, `sdr_reporting_mapping`, org directory (need verified joins to stable people IDs; live mapping audit found missing/conflicting assignments).
- LYNX Operations: account and cleaned workbook data (not QBO activity).
- **No verified target source was located.** Do not assume a monthly target is stored in QFR.

## Proposed read path (no new public Worker)

`Browser -> LYNX /api/chuck/atl-performance (GET only) -> server JWT+explicit read scope -> CHUCK_DATA_ENGINE service binding with independent read-only credential -> parameterized D1 aggregate -> LYNX -> browser`.

No raw SQL, tool execution, configurable filter expressions, D1 bindings or service tokens in the browser. Only fixed allowlisted filters: month (`YYYY-MM`), stable ATL ID, optionally SDR ID, QBO type and approved date basis. Return aggregates and bounded record IDs, not raw prospect PII.

**Never** accept browser-provided role/ATL/employee identity as authorization. Tokens must never be written to logs. Cache per verified actor/scope only, or use private no-store. Feature-flag the endpoint OFF until tested.

## Required KPI definitions and caveats

1. **Recorded QBOs**: deduplicate by Response ID and classify Meeting / NDA / RFQ. Count against `achievement_date` when measuring achievement. Use the **latest successful QFR refresh run**; QFR-to-D1 upsert retains historical rows, so older `refresh_run_id` values must not silently inflate the current snapshot.
2. **Meetings scheduled**: use `actual_date`; do not substitute achievement/booked date. Label the basis on every metric.
3. **Outcome & show rates**: separate `Show`, `No Show`, `Cancelled`, `Rescheduled`, `Unknown`. Fix the active `Cancelled -> No Show` alias and meeting occurrence lifecycle before publishing outcome rankings. The current `verdict` and `event` fields should be audited against canonical outcomes.
4. **SDR rankings**: join QFR respondent `email` to a **verified stable SDR identity**; report unknown/missing mappings explicitly, rather than inventing a person. Show raw QBO counts and attendance-quality metrics as separate dimensions. Declare a minimum sample for rate rankings.
5. **ATL cluster ownership**: use historical `atl` on QBO records for historical attribution; keep 'current cluster' separate using effective-dated org mappings. Never silently reassign old QBO results after staff transfers.
6. **Targets**: require approved `period`, `owner_id`, `metric`, `target`, `source`, `effective_at`, `version`, `approved_by`. Missing targets => `null` and 'Not configured'; zero is a valid, intentional value only if explicitly approved. Target maintenance must occur outside the dashboard.
7. **Pace**: for a uniform calendar model, `pace=actual/elapsedDays`, `projected=pace*totalDays`, `remaining=max(0,target-actual)`, `neededPerDay=remaining/daysLeft`. Prefer configured company working days once a verified holiday/working calendar exists. Clearly label the forecasting assumption. Never display a target-based projection when target is absent.
8. **Evidence & freshness**: expose source refresh time, complete/suspect flags, unmapped count, and drill-down by Response ID, gated by auth; no source-backed claim without evidence.
9. **Fairness**: present count leaderboards separately from rates and quality; avoid a single opaque performance score. Include samples and avoid strong labels for small samples.

## Proposed read response

```json
{
  "ok": true,
  "source": "CHUCK_D1_QFR",
  "sourceRunId": "<latest successful QFR run>",
  "asOf": "<ISO timestamp>",
  "dateBasis": "achievement_date",
  "period": "YYYY-MM",
  "atls": [
    {
      "ownerId": "<stable authorized ID>",
      "name": "<verified display name>",
      "qbo": { "meeting": 0, "nda": 0, "rfq": 0, "total": 0 },
      "sdrs": [],
      "target": null,
      "pace": { "status": "no_verified_target" },
      "unknownMappings": 0
    }
  ],
  "quality": {
    "meetingOutcomeClassification": "withheld_pending_reconciliation",
    "unmappedRecords": 0,
    "freshness": "current"
  }
}
```

Placeholder zeroes above are **schema examples, not real results**.

## Acceptance / release gates

- All dashboard POST/PATCH/PUT/DELETE attempts return 405/403 without reaching a D1 writer, including with forged UI state.
- All private QBO endpoints reject requests without verified signed Access JWT and explicit read grant.
- Aggregate month totals reconcile against deterministic CHUCK Slack outputs **using the same date basis, snapshot, and scope**.
- Multiple records for one Response ID count once; stale refresh runs do not inflate counts.
- Invalid or missing SDR/ATL mapping does not silently affect named employee rankings.
- No target produces 'Not configured', not zero or a fabricated projection.
- Cancelled and rescheduled lifecycle defects are fixed before quality rankings.
- No worker/database changes outside an approved read-only service route; all existing integrations and Slack workers remain operational.
- End-to-end staging and production Cloudflare checks must pass before enabling the feature.
