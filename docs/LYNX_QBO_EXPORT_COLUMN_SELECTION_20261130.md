# LYNX QBO export — revised TL-only direct-link contract (2026-11-30)

Status: draft implementation foundation on an isolated branch. No production release, enabled endpoint, or application navigation change. This revision supersedes the November 30 handoff wherever it previously grants SDR/ATL export access or calls for a visible navigation entry.

## Entry and permissions

- Canonical user URL: https://lynx.injindiaops.workers.dev/exports (lowercase plural).
- Direct URL only. Do not add a dashboard tile, button, menu item, workspace shortcut, sidebar link, or role-home destination in LYNX. Do not change existing navigation.
- Only an active, verified **SDR Team Lead** may open the export workspace, preview, or download. Neither SDR nor SDR ATL, COE TL, COE ATL, PM/APM, management, or an administrator without the same active SDR TL identity may export. Do not make an admin/owner bypass.
- Use the existing Slack OTP session, plus exact active SDR/TL agreement in org_people and user_registry. The new authorizeQboExportActor helper is feature-flagged off by default and returns no actor on ambiguity, missing/expired/revoked sessions, or verification failures. This is an actor gate only: the data query must independently derive the TL's authorized subordinate scope on the server. Do not trust browser-supplied employee identifiers.
- A direct protected route is to be registered only when the real preview/download backend is integrated; never publish a working-looking page backed by fake data. Reuse SlackOtpGate with allowedRoles=['tl'] and no super-admin bypass. UI gating does not replace server authorization.

## Minimal direct-link workspace

The previously requested column selection remains available only inside the directly opened /exports page. Keep it compact: filters, authorized record count, column checkboxes and a simple Download CSV text link. No new button/shortcut on the rest of LYNX. If a direct download URL is later added it must perform the same server checks on every request. Keep column selection separate from row authorization.

- Standard preset remains configurable. Search and group selection may be kept inside the private page; Response ID is mandatory.
- All available columns means approved business fields, not all DB fields. Prospect email/phone, recordings, raw JSON, internal employee/member IDs and secrets stay excluded pending separate approval.
- The eventual POST /api/exports/qbo request continues to accept validated columns and bounded filters, not employee identity or raw SQL. Use static SQL, scoped parameters, approved sanitized DTOs and buildSelectedQboCsv. Deny forbidden or unknown keys. Preview/download use the same row policy.

## Older and incomplete QBOs

Retain all authorized Meetings, NDAs, and RFQs, even if legacy fields are blank, activity is absent, or historical SDR/ATL/TL names are not fully recoverable. Do not add INNER JOINs or mandatory non-null detail predicates that discard those records. Do not create replacement records or alter source data.

Use **2026-07-01** as a provisional legacy-quality boundary based on the recorded achievement date. This is an assumption from "almost before July" in the revised request, not a hard export cutoff. The same missing-value rules apply after July. If the achievement date is missing or invalid, report that fact; do not invent a date or automatically assume legacy. A row can still be subject to the requested date filter, using its explicitly selected date basis; do not silently override filters.

- Add default-selected Legacy Data Quality to the existing column registry. qboLegacyDataQuality labels only already-authorized records: Legacy incomplete for a valid pre-July achievement date with missing expected evidence, Incomplete for later gaps, and a date-unrecorded label if the date is unknown. No flagged gaps is not a historical verification guarantee.
- Preserve source and current attribution separately. Use Unresolved for missing names or uncertain outcome, Unrecorded for absent approval, and Unknown for missing attendance. Never infer rejection/no-show from a blank. Mark nonmeeting attendance N/A; expected absence of meeting activity for NDA/RFQ is not itself a data-quality failure.
- Keep archived records excluded and preserve one row per Response ID. Use LEFT JOIN from qbo_records to qbo_activity.
- A legacy exception relaxes completeness, never security. Include an incomplete record only when its ownership/team scope can be independently established under the approved TL policy. Unresolved ownership without sufficient scope evidence stays excluded; a missing name by itself is not grounds for exclusion when authorization is proven. Do not label a current email candidate as historically recorded. Do not count or reveal rows outside the TL's verified scope.
- No new D1 table, migration, worker or R2 bucket. No main merge or Cloudflare deployment before validation and release approval.

## Draft implementation files

- src/features/exports/qbo-export-columns.ts — allowlisted columns and safe CSV projection.
- src/features/exports/qbo-export-column-selector.tsx — reusable selector; no application-level navigation is added.
- src/features/exports/qbo-export-policy.ts — canonical direct path, TL-only UI role contract and legacy-quality helper.
- src/integrations/exports/qbo-export-access.ts — server-side feature-flagged actor gate using existing OTP and active directory.
- src/integrations/exports/qbo-export-columns.test.mjs and qbo-export-policy.test.mjs — column and legacy fixtures.

## Remaining release gates

Integrate the direct route and full scoped D1 query, validate the exact reporting and historical evidence views, sanitize free-text fields, and run source reconciliation, role/expired-session/tampered-request tests and regression tests. Verify the 2026-06-30/2026-07-01 boundary does not exclude valid rows; verify same records are returned across column presets and incomplete-but-authorized records remain included. Verify unrelated/inactive users, ambiguous identity, cross-team attempts and unknown ownership are denied. Check direct URL and confirm there is no navigation item. Run the existing Cloudflare exact-SHA build/release process before requesting explicit promotion. The helpers alone do not establish that any live export is enabled.
