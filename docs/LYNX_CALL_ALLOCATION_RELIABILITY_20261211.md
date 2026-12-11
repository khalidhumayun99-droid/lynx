# LYNX call allocation reliability — 2026-12-11

## Diagnosis
Production v373 used the shared OTP limiter (10 requests/60 seconds) with a call-allocation session-specific key. Every editor action performed a POST followed by a GET, and performance was re-read when the plan version or drawer changed. Rate-limited recovery also performed another GET and could clear the displayed plan. Live configuration and source confirm this risk; matching historical production logs were not returned, so the incident count is unknown.

## Approved scope
- Local in-memory edits and preview totals, one explicit Save Changes action, returned confirmed scoped plan.
- A dedicated per-session limit of 30 operations per minute per read/write/performance category. OTP and all unrelated bindings unchanged; no limiter bypass; 429 Retry-After; no automatic write retry.
- Existing global optimistic version, atomic config/client batch, canonical live authorization and 30-day saved change history preserved. Deterministic actor/scope/body nonce in existing write_nonce confirms immediate identical replay without duplicated history. Later overlapping updates require review.
- Performance evidence is read separately, debounced and cached in-memory for 60 seconds by verified committed membership and date range. Explicit refresh. No inferred observed calls.
- Failed saves retain the in-memory draft. Version conflicts allow safe rebase only if all touched client/capacity fields are unchanged; otherwise the user reviews/exports/discards rather than overwriting. Unsaved changes do not persist across sessions or browser reload. Navigation warnings and confirmed discard protect ordinary navigation; server audit records committed batches, not every local click.
- No schema migration, new Worker, D1 data edit, or changes to CHUCK, QBOs, or campaign behavior. New dedicated rate-limit binding is the sole planned configuration addition.
- Undo applies to recent local edits and can stage reversal of the latest reversible saved batch; new client cluster assignment is not automatically reversed.

Release only after pinned branch and exact-main validation, binding comparison (existing 53 plus one deliberate limiter), preview smoke tests and explicit production approval. Preserve v373 rollback. Real authenticated production acceptance remains required.

## Rapid-edit regression correction

The initial validation exposed a missed increment/late numeric field rendering (500 shown instead of 525). Steppers now apply relative changes to the synchronous draft reference, not a rendered count; pristine numeric fields display the current draft directly and do not write stale values on blur. Text edits commit on blur or Enter and Escape cancels them. Save remains actionable when a field has not yet blurred; an empty patch is still a local no-op. Browser coverage retains the original 20 clicks and adds same-render bursts and a typed edit followed by an increment. No release gate is removed.
