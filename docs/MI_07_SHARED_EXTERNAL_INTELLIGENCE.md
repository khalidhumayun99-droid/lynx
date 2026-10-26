# MI07 shared external intelligence — local source only

24 October 2026, Asia/Calcutta. NOT DEPLOYED. Existing private/write flags, credentials, bindings, databases and production remain unchanged.

External Intelligence retains the original offline editor and import/export. An analyst explicitly selects one local source, enters only permitted excerpt/observations and rights/lineage/date metadata, previews the exact outgoing JSON and acknowledges consent. Whole workspaces and local operator notes are not uploaded. Pending writes preserve their exact idempotency key/payload for an uncertain retry. Failed uploads preserve local work.

The shared library requires an explicit Load click. It shows bounded R2 coverage, five-record pages, current source rights/availability, immutable source history, independent review with reason, explicit revision editing and source-pinned no-client case creation. All source claims remain unverified. No page opening starts fetching, collection or processing. Shared search is explicitly unavailable until a separate D1 approval/implementation.

Private content is kept in component memory only. Loss/staleness/failure of authorized reads/writes clears all shared private projections; requests are aborted on replacement/navigation. Leaving the section, hiding the document or the five-minute cap clears shared caches while preserving policy-safe offline authoring. No source body, grant, token or receipt is persisted to browser storage or offline exports. A browser cannot receive a server revocation notification automatically; server checks occur on every request, and cached display has the stated upper bound.

New exact `/api/mi-shared/*` routes proxy only explicit Data Engine endpoints. They require a verified Access RS256 issuer/audience/time and a separate `MI_SHARED_POLICY_JSON` version `mi-07/v1` mapping opaque subjects to per-scope capabilities: read, case.write, case.review, source.submit, source.review, source.revoke. Company_internal and client_private:bremer are independent grants. Existing MI-03 reader/writer/reviewer roles are unchanged and imply none of these grants.

POST write-csrf takes `{scope,operation}` and returns a signed actor/origin-bound csrfToken with an existing secure host cookie. Mutations require same-origin, valid signed double-submit CSRF and an independent write credential. Browser actor/policy/reviewer overrides are rejected. Source approval requires a different server-verified actor; explicit revokers can withdraw rights without gaining unpublished body access. All gateway output is allowlisted and noncurrent source bodies are suppressed.

Flags `MI_SHARED_ENABLED` and `MI_SHARED_WRITE_ENABLED` remain absent/OFF. No production policy, publisher allowlist or secret was supplied/configured. The Data Engine runbook describes source limits, HMAC rotation/recovery and rights cutoff. Request bodies/responses are streamed with fixed byte limits; large library work may be capped and must be retried with a smaller authorized request.

Validation: actual two-Worker synthetic roundtrips, complete LYNX security/offline/Domain Engine tests, TypeScript/full Vite build, four existing Worker dry-runs and six local Chrome suites. The Step 7 browser suite intercepts every API and uses fictional data. Workflow definitions include the exact Step 7 scope guard and browser test; no GitHub Action was run. See delivery STEP7_REPORT.md for final counts and historical RED failures.

Before live use, owners must approve publishers/rights, nominate analyst/independent reviewer/revoker, review the explicit Access/scope policy and signing-key lifecycle, reconcile live product parity, review budget and explicitly authorize rollout/flag activation. A code build is not a live business acceptance test.
