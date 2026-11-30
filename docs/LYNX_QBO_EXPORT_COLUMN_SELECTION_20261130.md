# LYNX QBO export — selectable column addendum (2026-11-30)

Status: draft implementation foundation; not a production release. The column selector and CSV projection are implemented as reusable components, but no route or API is exposed by this commit. The November 30 technical handoff remains the source of truth for all other requirements.

## User experience

The /Export workspace must include a Choose export columns section after row filters and before Preview/Export. Every authorized SDR, ATL and TL can select individual business fields, search labels, select/clear a category, choose the standard preset, select every available field, or clear optional fields. The selection counter updates immediately. Response ID remains required for traceability. The default preset is a proposed product decision: core identity, attribution, customer/QBO, dates, approval, attendance, and quality fields. Users may deselect other fields. Output uses registry order; drag-and-drop reordering is out of scope for v1.

Column selection is independent of row filters. Selecting all never widens the actor's permitted employee scope. Select all means all **available** fields, not all database columns. No employee IDs, raw JSON, contact emails/phones, recordings or secrets are available. Contact fields and recording links need a separate approved policy. Notes and stage history need field-specific sanitation before DTO construction; the CSV projector's redaction is defense in depth, not a proof that all free text is safe.

## Implementation contract

- Shared registry and resolver: src/features/exports/qbo-export-columns.ts
- Controlled component: src/features/exports/qbo-export-column-selector.tsx
- Test: src/integrations/exports/qbo-export-columns.test.mjs
- The future authenticated /Export page passes selected columns to the selector and submits them as columns in the proposed POST /api/exports/qbo JSON. Missing columns defaults to standard preset. An explicit [] requests only Response ID. Keys are public DTO names, not database column expressions.
- Validate columns again in the server before query execution. Unknown, duplicate and restricted fields return HTTP 400. Use static SQL, server-scoped parameters, approved and sanitized DTOs, and buildSelectedQboCsv(rows, columns). Never accept row data or actor IDs from the request. The server resolves the actor and authorizes records independently of the selected columns. CSV includes precisely the resolved ordered headers.
- Preview and download use the same scoped filter and normalization implementation. Preview returns authorized counts, unresolved attribution counts, and selected column labels only; no raw rows or unauthorized aggregates.
- Source query must start from qbo_records LEFT JOIN qbo_activity ON response_id=id, include all QBO types, exclude active archives, enforce date bounds, paginate deterministically, and reject duplicate IDs. Use both approval sources and distinct outcome/attendance classifications. Never reinterpret missing data as negative. Historical/current employee labels must stay distinct.
- Before linking the new page, verify exact D1 view schema and approved current-email-candidate visibility rules. The current candidate is not verified historical ownership. Unresolved and conflicting ownership must fail closed; manager scope must use verified active reporting relationships. No route or API is enabled by this change.
- No new D1 table, R2 bucket or worker. Feature flag OFF by default for the eventual integrated API. No production changes, deployment, or main merge.

## API example (proposed contract, not live)

POST /api/exports/qbo
```json
{
  "start": "2026-11-01",
  "end": "2026-11-30",
  "dateBasis": "achievement_date",
  "qboTypes": ["Meeting", "NDA", "RFQ"],
  "approvals": [],
  "outcomes": [],
  "format": "csv",
  "columns": ["response_id", "sdr_name", "qbo_type", "account", "company", "achievement_date", "master_approval", "meeting_outcome"]
}
```
Empty approval/outcome arrays denote no filter in this proposed contract; full parser to be defined and verified with backend integration.

## Acceptance gates

Run node --experimental-strip-types --test src/integrations/exports/qbo-export-columns.test.mjs. Integrate into the repository's existing build/test pipeline before release. In addition to the original handoff's tests, verify no arbitrary/PII column can be requested manually, required ID is retained, both presets work, custom headers exactly match the selection, no formula injection, zero rows produce header-only CSV, and identical row IDs are returned for different column selections with the same authorized filters. Test the UI for search, group toggles, keyboard navigation, disabled mandatory checkbox, and the selected field count. Test CSV and preview using actual authorized OTP sessions for all roles. The original handoff's full authorization, attribution, source reconciliation, regression, and exact-SHA Cloudflare release gates remain mandatory.
