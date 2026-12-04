# LYNX Progressive Intelligence — Phase 2 campaign execution

## Contract
Ordinary task completion is validated in the existing authenticated campaign API. A status toggle alone cannot complete a deliverable. No schema, binding, Worker or external AI changes. The existing immutable audit/event table records completion receipts and reason.

| Task | Gate |
|---|---|
| PLAN-01 | Structured brief saved, real objective and hypothesis |
| PLAN-02 | Valid PLAN-01; products/capabilities, industry, geography, qualification and explicit exclusions; current assigned ATL confirms |
| LIST-01 | Valid PLAN-02; at least one same-client linked canonical Cleaner workbook with prepared rows; assigned COE confirms |
| LIST-02 | Valid LIST-01, reverified prospect evidence, current ATL confirmation |
| CONTENT-01 | Valid PLAN-01, submitted valid email content for current brief |
| CONTENT-02 | Valid PLAN-02, published valid calling playbook for current brief |
| PREP-01 | Valid prospect approval and current email/call completions; ATL readiness note |
| LAUNCH-01 | All seven preparation tasks validated, positive campaign QBO target, current content and reverified workbook; actual date and ATL attestation |
| REVIEW-01 | Actual launch confirmed, 14 days elapsed, owner performance assessment |
| REVIEW-02 | Review 01 validated, 21 days elapsed, owner rationale and RETAIN / REFINE / REPLACE / STOP decision |

Ordinary completion authority is stricter than ordinary progress editing: the campaign owner for OWNER tasks, or the recorded assignee and unique current verified ATL/COE assignment for their tasks. A conflicting assignment is denied. A Super Admin exception is available through the existing reason-audited admin editor, not the ordinary completion button. Admin status overrides do not create a validated receipt. Actual launch can be explicitly corrected by Super Admin with an audit reason.

Completion uses SHA-256 signatures of relevant verified brief fields, document revisions or evidence link versions; dependency receipt validation detects stale edits and reopened tasks. Task receipt is bound to the completed record version. Legacy completed tasks are retained with evidence-gap indicators; reopen with a reason to revalidate. An actual recorded launch is historical fact and is not undone by later targeting changes. Live legacy campaigns with no launch receipt need verified retrospective confirmation or audited administration before gated reviews. No migration or mass rewrite.

Launch confirmation records LIVE and the actual date, and recalculates only outstanding day-14/day-21 review deadlines from that date, with old/new dates in the immutable event. No automatic email, calls, outreach or SDR assignments. Reviews record IN_REVIEW and the explicit decision; STOP is a recorded decision, not an automatic archive. The existing admin planned/actual date correction does not silently move deadlines.

D1 compares root revision, all task and active workbook mapping revisions and current assignment inside the guarded atomic batch. External Cleaner verification is point-in-time, not a distributed transaction. The read-only readiness projection uses current mapping records; Cleaner is rechecked when completing prospect, readiness or launch steps. If unavailable, the write fails safely. Workbooks are verified by canonical client and positive prepared rows, not by inferred commercial quality.

The UI surfaces readiness, gaps, and shortcuts to existing brief/content/evidence editors. Human inputs are explicit confirmations and review assessments only when necessary.

## Release
Phase 1 PR #210 must be on main; validate Phase 2 exact branch and exact merged main; preserve bindings and rollback. Never make production test mutations.
