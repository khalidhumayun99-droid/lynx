# CHUCK / LYNX Admin Control: Mapping Admin and QBO Records
Date: 2026-11-13
Release status: SPECIFICATION + SCHEMA VALIDATION, NOT PRODUCTION WRITE ACCESS.

## 1. Reuse the existing CHUCK Mapping Admin

CHUCK's Slack Mapping Admin already has a mature command grammar and D1 validation logic. The LYNX Admin Control must use the same backend contracts rather than implementing competing business rules.

| Area | Existing Slack actions to support visually |
| --- | --- |
| Read | mapping health, mapping conflicts, show account mapping, show member mapping, SDR/ATL/TL/COE/COE ATL/COE TL/APM/PM team |
| History | mapping history for account and member |
| Onboard | add SDR, ATL, TL, COE, COE ATL, COE TL, APM, PM |
| Status | remove role, activate/deactivate person, promote to role |
| Hierarchy | SDR to ATL, ATL to TL, COE to COE ATL, COE ATL to COE TL, APM to PM |
| Account | add account, activate/deactivate, update account mapping |
| Ownership | set COE, SDR, APM, PM for account; batch-change multiple owners in one confirmed transaction |
| Legacy | change selected account owners, ATL/TL, SDR email |

Implementation: expose a CHUCK-internal, service-to-service mapping action adapter with server-enforced user scope. Use existing organization/mapping validators, verified Slack IDs, cycle detection, optimistic versions, audit and atomic commits. The legacy Domain Engine admin API implements only four actions, not full parity. Do NOT expose an arbitrary mutation or SQL interface in LYNX.

Current state: PR #71 live read-only; separate preview PR #73 open, not deployed.

## 2. What changes with QBO Records

The production qbo_records table has 51 columns. The new schema-driven validation source is at src/integrations/admin-control/qbo-field-contract.ts and includes all 51 columns with type checks and advanced-field warnings.

Source writers verified in GitHub:
- Historical workbook/QFR: chuck-automation/src/data/qfr/sync/d1Sync.js and chuck-data-engine/src/data/qfr/sync/d1Sync.js both UPSERT by Response ID and update all non-ID fields.
- CHUCK Slack A-series: chuck-automation/src/features/qbo-intake/qboProductionWriter.js updates most fields when projecting intake and approvals into the official table.
- Analytics: chuck-data-engine/src/features/management/qboInsights.js and src/data/db/qbo/operationalReader.js read qbo_records and contribute to metrics.

A direct manual update will not persist through a subsequent QFR refresh or CHUCK projection. A raw physical DELETE may be reversed by the next ingestion and may orphan linked approvals/recordings.

## 3. QBO Records UI

Provide a distinct QBO Records tab inside /AdminControl:
- Search/paginate by exact Response ID, client, SDR, ATL, date, QBO type, status and source.
- Authorized drilldown for all 51 field values; mask sensitive contact/recording details in logs.
- Typed field editing, with current value, proposed value, source provenance and changed-field diff.
- Status, achievement date, rating and attribution changes flagged for derived-metric reconciliation.
- Validate source ownership and immutable references: ID is a foreign-reference key, refresh_run_id is source lineage, updated_at is a version. Changing one needs a specialized migration, not freeform editing.
- Submit a reason, see Before -> After, and perform a recent OTP step-up before applying.
- Archive (user-facing Delete) to immediately exclude the record from active QBO reports; Restore with audit and collision checks.
- Permanent purge only through separate two-person/retention-approved workflow with backup.

## 4. Proposed shared D1 governance tables

Use the EXISTING injcoedb; do not create another database or Worker:
- qbo_admin_field_overrides: Response ID, field name, JSON value, revision, actor, reason, timestamp, active. A manual correction has precedence over future upstream refreshes.
- qbo_admin_visibility: Response ID, archived/active state, actor, reason, time and restoration revision. Every downstream reader must exclude archived records.
- qbo_admin_action_audit: immutable event ID, actor, action, Response ID, before/after, source/version, reason and unique request ID.
- lynx_qbo_record_grants: independently revocable qbo.records.read, qbo.records.edit and qbo.records.delete. A generic SDR role or read-only lynx.admin grant must not silently grant destructive access.

Architecture decision: implement ONE effective-record layer or a verified post-ingestion reconciliation layer, used by QFR, CHUCK Slack ingestion, operations and every QBO analytics API. Do not mix raw source values with overridden values in different dashboards.

## 5. Security and correctness acceptance criteria

1. Exact authenticated OTP identity plus server-side grant; no browser-provided actor or raw SQL.
2. Read and preview do not modify D1; writes demand explicit confirmation, reason, step-up authentication and source/version guard.
3. Each write is atomically paired with its audit insert; a stale or invalid write must not produce a committed mutation or audit.
4. Concurrent admins, retry duplication, conflicting versions and all invalid field types fail safely.
5. A corrected QFR record retains the correction after two subsequent QFR refreshes.
6. A corrected CHUCK Slack A-series record retains its correction after two production projection retries, with no accidental approval state changes.
7. Archived historical and A-series records stay absent from QBO totals and drilldowns after re-import, with audit and restore paths.
8. Historical SDR/ATL attribution must not be retrospectively changed merely because current team hierarchy changes.
9. Live production flags remain OFF until all contract and integration tests pass.
10. Physical purge never removes evidence required by applicable retention rules.

## 6. Release order

Phase A: parity contract for existing Mapping Admin; review each Slack command action, source validation and write audit.
Phase B: QBO 51-field schema, read/list and signed preview, with separate viewing permission.
Phase C: atomic field-level edits and reconciliation across ingestion paths, with distinct write permission.
Phase D: archived/delete visibility across all analytics and both ingestion paths, plus restore.
Phase E: optional exceptional permanent purge following retention/legal approval.

None of this document or its new validation module implies that QBO edits/deletes are already live.
