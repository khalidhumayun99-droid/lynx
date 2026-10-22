# MI-03 — CHUCK x LYNX private intelligence gateway

Status: **source-only implementation**. The branch, PR checks and contract are not a production release. No Cloudflare Worker is deployed by these steps.

## Purpose and traffic flow

Only server side:

Cloudflare Access (protected LYNX hostname/API paths) -> LYNX Worker `/api/mi-private/*` -> cryptographically verified Access JWT -> per-actor Bremer allowlist -> scoped server-only read token -> `CHUCK_DATA_ENGINE` service binding -> CHUCK private Bremer read routes.

No browser-visible credentials, arbitrary URL proxy, Slack collection, graph generation, strategic job creation, or writes. The existing Domain Engine, CQI, SDR and Market Analytics routes are unchanged. `GET`, unknown endpoints and mutations do not forward data.

## Existing private CHUCK routes

| LYNX POST | Server-only CHUCK route | Allowed request fields |
| --- | --- | --- |
| `/api/mi-private/meetings` | `/v1/lynx/bremer/meetings` | `offset` (multiples of 25, 0..500) |
| `/api/mi-private/meeting` | `/v1/lynx/bremer/meeting` | `meetingId`, `page` (0..99) |
| `/api/mi-private/connected` | `/v1/lynx/bremer/connected` | none |
| `/api/mi-private/assessments` | `/v1/lynx/bremer/assessments` | none |
| `/api/mi-private/assessment` | `/v1/lynx/bremer/assessment` | `assessmentId` |

All responses send `Cache-Control: private, no-store`, `nosniff`, `Referrer-Policy: no-referrer` and a sanitized, bounded JSON body. No CORS allow-origin. Missing/bad identity returns generic 403. Disabled routing returns 404. Missing private service or token returns a generic 503. Upstream errors never pass through.

## Required owner configuration — do NOT enter values into chat or GitHub code

1. **Reconcile production/source bindings before any deployment.** Confirm the deployed LYNX Worker is sourced from this repository and belongs to the same Cloudflare account as `chuck-data-engine`. A Cloudflare service binding requires compatible account placement and an existing deployed destination Worker. The new source binding is `CHUCK_DATA_ENGINE` -> `chuck-data-engine`. No new Worker is created.
2. Configure **Cloudflare Access** for the actual LYNX hostname and `/api/mi-private/*` paths, granting only approved people. This is a separate application policy and must not be inferred from existing CQI permissions. User must be allowed by BOTH Cloudflare Access and MI-03 server policy.
3. LYNX runtime vars (non-secret): `MI_ACCESS_TEAM_DOMAIN` (`https://<team>.cloudflareaccess.com`), `MI_ACCESS_AUD` (the **Access application audience**), `MI_ACCESS_POLICY_JSON` (exact versioned allowlist described below). The existing CQI Access issuer/audience remain separate and unchanged.
4. Generate server-side `U_<32 hex>` actor IDs locally by computing the SHA-256 of the lowercase authorized email and taking its first 32 lowercase hex digits. Do not commit emails. Example policy (fictional identifiers only):

    `{ "version":"mi-03/v1", "actors": { "U_11111111111111111111111111111111": { "roles":["reader"], "clientIds":["bremer"] } } }`

   Use GitHub/Cloudflare secret configuration or private runtime variable controls; treat the actor roster as sensitive.
5. Set **identical**, independent `CHUCK_LYNX_READ_TOKEN` values (minimum 32 random characters) as Worker *secrets* on LYNX and `chuck-data-engine`. Do not reuse `CHUCK_INTEL_ADMIN_TOKEN`, `CHUCK_INTEL_BRIDGE_TOKEN` or CQI credentials. Set `CHUCK_LYNX_READ_ENABLED=true` in **Data Engine** and `MI_PRIVATE_ENABLED=true` in **LYNX** only after security tests, source parity and Access are approved.
6. Keep `CHUCK_INTEL_ENABLED=false`, `CHUCK_CB_EVIDENCE_ENABLED=false`, `CHUCK_INTEL_PROCESS_ENABLED=false`, and `CHUCK_STRATEGY_PILOT_ENABLED=false` on the existing Workers. Previously published valid strategy is readable independently of manual strategy processing. New processing must stay disabled.
7. The reserved **write** capability uses a distinct `CHUCK_LYNX_WRITE_TOKEN` plus independent role, origin, CSRF and feature flags (`MI_WORKSPACE_WRITE_ENABLED`). No MI-03 mutation route exists; provisioning the write token alone cannot write. Wait for the reviewed, case/source/event-scoped Step 6 mutation design before authorizing any write token or setting the flag.

### Independent approvals required

The LYNX repository is owned by a different GitHub account. Review and merge the LYNX PR through its authorized owner. Do **not** deploy LYNX just because a PR merges; first perform a Cloudflare live/source binding reconciliation and an Access policy review. CHUCK Data Engine's published-read change likewise requires its own separately approved production release. No existing Domain Engine resources or databases are modified.

## Security and test boundaries

- Signed RS256 Cloudflare Access JWT is verified with pinned configured issuer, audience, expiry/not-before, and the configured team's JWKS; the `Cf-Access-Authenticated-User-Email` header, browser picker, body `actor`, `roles`, `clientId` or cookie alone never authorizes access.
- The server's exact versioned allowlist must include the cryptographically derived user ID and the `bremer` client. Valid JWT without allowlist is denied. Viewer identities do not get writes.
- Each request maps to one allowlisted source read. No generic passthrough, admin/bridge tokens, R2 path, URL selectors, or hidden mutations.
- Reads do not perform automatic source imports. Server caps browser request at 2048 characters and private upstream response at 512000 characters. Source pagination and richer evidence review are a separate Step 5 task; these limits must never be represented as "all evidence loaded".
- Data Engine still verifies D1/R2 source hashes, source versions, immutable runs, connected graphs and rulebook consistency. A disabled **processing pilot** must not suppress a valid current published report, but changed/revoked evidence must still fail closed.
- Same-origin checks block cross-site browser requests. No write route exists. The future write helper additionally checks same-origin Origin, `Sec-Fetch-Site`, CSRF double-submit cookie and a separate writer secret; it is not authorization to mutate anything by itself.
- Test with fictional-only signed JWTs and mocked service binding. Run `node --experimental-strip-types --test src/integrations/market-intelligence/*.test.mjs`, existing CQI, offline workspace, full `npm run build` and Wrangler dry-run. Production test after owner release is manual and must verify denied JWTs, missing scopes, and a real archived Bremer read without printing original meeting contents.

## Non-goals

No UI redesign (Step 4), no extended source pagination (Step 5), no writer API, D1 tables, migration, queues, new storage, live deployments, model/LLM calls or guaranteed Cloudflare cost. The $5 target remains a monitored budget, not a promise.