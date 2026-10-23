# MI-06: cases and human feedback — deployed with writes disabled

2026-10-23. After local verification, the user explicitly authorized Cloudflare deployment. LYNX version `2aa555aa-405e-429c-a192-7dc5c43183b7` and CHUCK Data Engine version `9cc185fe-d22d-4557-a2f4-e96f32e6b388` are active at 100%. No GitHub Action, push, merge, production database operation, secret/binding change, ingestion enablement or workspace flag enablement occurred. Private workspace access and writes remain disabled.

## Implemented workflow

An authorized writer creates an intelligence case from a research question or a current `asm_…` assessment pinned to its exact strategic report hash. This creates an investigation with unknown demand/fit/accessibility, pending review and unverified status. It manufactures no source observations or qualification evidence.

Human events use the existing MI-02 v1 vocabulary:

| Record | Codes | Authority |
| --- | --- | --- |
| Decision | advance, disqualify, defer, close, reopen | writer |
| Action already taken | contacted, research_requested, followup_scheduled, quotation_sent | writer |
| Reported outcome | reply_received, no_response, requirements_confirmed, qualified, order_placed, lost | writer |
| Case review | in_review, approved, rejected | reviewer |

Decisions update lifecycle; contact marks an investigating case contacted. Outcomes and reviews do not automatically advance lifecycle or validate demand/fit. A new non-review event resets current review to pending while preserving past reviews. Every reported outcome remains `unverified`, including `order_placed` after an approved human review. There is no verification mutation, outreach sender, ordering operation or ingestion trigger.

## API and authorization

Private reads: existing MI-03/MI-05 routes plus POST `/api/mi-private/{cases,case,case-events}`. New reads require the signed Access JWT, explicit `mi-03/v1` actor policy, client scope and independent read-only secret. Writer policy requires a separate reader grant to use existing private reads; reviewer already has read permission.

Writes: GET `/api/mi-private/write-csrf` and exact POST `/api/mi-private/{case-create,event-record,review-record}`. Both independent write gates must be enabled by a later authorized release; defaults remain disabled. A reviewer cannot create cases/events, and a writer cannot review without a reviewer grant. Identity and one selected role are derived on the LYNX server and sent only across the existing service binding with the write credential. Browser actor, role, scope, approval and verification claims are rejected.

CSRF requires HTTPS, exact Origin, same-origin Fetch Metadata when supplied, and a secure `__Host-mi-csrf` cookie matching the request header. The token is HMAC-signed with the existing server write secret, bound to subject and origin, and expires after 600 seconds on the server. It is not a second credential. JWTs, cookies, email and secrets never cross to CHUCK or return in receipts. Public responses use allowlisted projections and private/no-store headers; CORS is not enabled.

CHUCK exact `/v1/lynx/bremer/workspace/…` routes precede existing read-only routes. Write and read credentials must differ. Collection, admin, CQI and Domain Engine paths retain their existing boundaries.

## Storage and audit

Only existing `CHUCK_CB_ARCHIVE` is used, under `workspace/v1/bremer/`. No new Worker, bucket, database, table, LLM dependency or production binding is introduced. Circleback sources, graphs, assessments, rulebooks and existing assessment review ledgers are not rewritten.

Immutable revisions and events are prepared before a conditional head publish. The head alone defines acceptance. Revision/hash, event identity, linked case, scope, actor and manifest references are checked on reads. Each mutation names `expectedRevision`; conditional R2 ETag updates prevent competing revisions from both committing. Same-actor/same-key/same-payload retries recover the original receipt, including after lost finalization. Changed payloads with reused keys fail. Browser retries preserve occurrence time and exact payload.

The pilot has 50 case slots, 50 events per case and 5,100 globally reserved command preparations. The capacity record uses CAS, so concurrency cannot bypass the bounds. Missing/stale/invalid cases are rejected before receipt allocation. Abandoned preparations and reservations remain unpublished and consume reserved budget; reconciliation needs separate explicit authorization. No automatic cleanup modifies audit history.

Linked assessments and original source versions are revalidated on creation, before publication, and on case/directory/history reads. Stale directory entries omit question, lifecycle, revision and source pins. Known stale/unauthorized UI responses invalidate sibling requests and clear directory/detail/history together. Case switching aborts old reads; navigation during submission launches no later private reads. Reads and writes remain explicit; no private preload or browser persistence is added.

## Local verification and release gates

The delivery report and logs in the sibling MI06 directory record CHUCK regression/syntax/import suites, real workspace/strategy contracts, all LYNX security/offline/Domain Engine tests, TypeScript/Vite, four existing Worker Wrangler dry-runs, five browser suites, two-real-Worker roundtrips and actual local workerd/R2 conditional writes. The independent review's storage-growth and UI-revocation findings have fixes and regression tests.

Validation workflow definitions include Step 6 tests and an exact development-branch scope gate. They were inspected locally; **no Actions were run**. Deployment workflows and Wrangler configurations are unchanged.

Remaining gates before enabling private workspace use:

1. Human source/security review, business vocabulary/lifecycle review, and nomination of writer/reviewer principals.
2. Owner acceptance for private workflows. Live binding/flag metadata was reconciled; existing route and binding-use markers were checked in memory before release. Public page/health checks and desktop/mobile Chromium passed; the served JavaScript exactly matches the tested build. No private production acceptance test was run.
3. Owner-controlled Access/JWKS/policy and distinct read/write credential setup, followed by separately approved flags and live acceptance. No secrets or flags were configured here.
4. Production usage review against the existing $5 account budget. This work adds no cloud resources or paid APIs; future account billing was not measured.
5. The initial audit findings were resolved before deployment: xlsx now uses the official 0.20.3 vendor tarball, and ip-address is 10.7.4. Both lockfiles were synchronized. Production npm audit reports zero vulnerabilities; all 120 LYNX tests, TypeScript/production build and five local browser suites passed again with the patched dependencies.

Cloudflare deployment was explicitly authorized and completed. GitHub push and merge remain unauthorized. Previous active versions are recorded in the deployment report for a separately authorized rollback; no rollback was needed. Existing live flags and all resource bindings were preserved. No private writes were enabled.
