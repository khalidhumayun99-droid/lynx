# SDR Chat / CQI — Humayun handoff and change ledger

**Status:** SDR REVIEW-PREVIEW UI DEVELOPMENT — 2026-10-14. GitHub successfully deployed the CQI_ECHO binding and operator-only readiness endpoint; read-only live Lynx → ECHO → VAULT/D1 connectivity was verified with `CONNECTED`. This new UI PR is **NOT DEPLOYED**. Its default mode creates only local review drafts, with real submission disabled.

**Product and code owner:** Humayun (`@khalidhumayun99-droid`)  
**CQI backend and integration counterpart:** Karan (`@KaranBarua01`)  
**Lynx repository:** `khalidhumayun99-droid/lynx`  
**Independent CQI Workers:** `chuck-conversation-engine` (ECHO), `chuck-client-intelligence` (VAULT), and existing D1 `cqi_knowledge_db`.

## 1. Change ledger — update for EVERY SDR Chat PR

The dedicated **SDR Chat - Validate and Handoff** GitHub Action blocks scoped code changes unless this file changes in the same pull request. Keep new dated entries at the top, not only a generic summary.

| Date / PR | Actual files changed | What changed | What was intentionally untouched | Test/rollback state |
| --- | --- | --- | --- | --- |
| 2026-10-14 / SDR local review-preview UI PR | `src/components/sdr-chat.tsx`, `src/integrations/cqi/chat.ts`, `src/integrations/cqi/chat.test.mjs`, this document | Add Client ID, editable review-preview card with client/question, Send for Review/Edit/Cancel; default local-only preview, no network call, Send disabled; typed future same-origin preview/submit client and deny-by-default tests | Existing SIR pages and Domain Engine routes/worker bindings, ECHO/VAULT production code, D1, Slack, local-only chat state | PR tests/build/dry-run; **no deploy**; auth and history deferred |
| 2026-10-14 / GitHub-only guarded diagnostic release PR | `.github/workflows/sdr-chat-deploy.yml`, `wrangler.jsonc`, this handoff | Run CQI security tests before release; supply only `CQI_DIAGNOSTICS_TOKEN` securely from encrypted GitHub Actions secret using an ephemeral 0600-permission `--secrets-file`; set Wrangler `keep_vars: true` to preserve dashboard-managed vars | SDR Chat React component, SIR UI, Domain Engine routes, ECHO/VAULT code and policies, D1, production | CI build and Wrangler dry run; **no Worker deployment**, secret is not provisioned automatically |
| 2026-10-14 / protected readiness PR | `src/worker.ts`, `src/integrations/cqi/diagnostics.ts`, `src/integrations/cqi/diagnostics.test.mjs`, `.github/workflows/sdr-chat-validate.yml`, and this document | Add **only** operator-token-protected `GET /api/cqi/diagnostics/ready`; use private `CQI_ECHO` Service Binding to ECHO `GET /ready`; mask all upstream details; test auth and existing routes | SDR Chat mock UI, SIR UI, Domain Engine target/routes, ECHO and VAULT code/data, all live Worker code | Separate PR; only local/CI checks, **NO Cloudflare deployment**; client question APIs remain inaccessible |
| 2026-10-14 / CQI_ECHO binding PR | `wrangler.jsonc` and this handoff | Add **only** `CQI_ECHO` → `chuck-conversation-engine` private Service Binding beside existing `DOMAIN_ENGINE`; leaves all API routing and React UI unchanged | SIR UI, SDR Chat frontend mock, `/api/*` routing, Domain Engine target, VAULT and D1, all production Workers | Code-only branch; build and Wrangler dry-run through SDR Chat workflow; **NO production deployment** |
| 2026-10-14 / draft SDR Chat workflow PR | `.github/workflows/sdr-chat-validate.yml`, `.github/workflows/sdr-chat-deploy.yml`, `.github/CODEOWNERS`, and this handoff document | Created SDR Chat-specific validation, scoped-change guard, required Humayun handoff, and a separately named full-Lynx **manual gated** release workflow | Existing SDR Chat code, SIR UI, Domain Engine routes, Cloudflare bindings, D1, ECHO/VAULT deployments, production Lynx Worker | Source branch only; production deploy **NOT RUN**; CI status tracked in draft PR |

**For each follow-up PR:** record behavior before/after, routes and request/response changes, added/removed permissions, any new Cloudflare secrets/bindings, tests, screenshots (redacted), Cloudflare deployment ID if deployed, and rollback commit. Assign shared Worker/config review to both owners.

## 2. CURRENT source behavior (verified from GitHub main, not inferred from screenshot)

- `src/App.tsx`: clicking SDR enters the `SdrChat` component; clicking SIR enters the existing domain/prospecting workspace. This is **client-side role selection**, not proof of an authenticated SDR identity.
- `src/components/sdr-chat.tsx`: **production** still has the placeholder response and in-memory message state. **This proposed UI PR** replaces the placeholder with a local review draft; messages, client selection and preview state remain in React memory and disappear on reset/reload. No persistent chat data.
- New chat clears that state. The displayed Search conversations box does **not** search stored sessions. The paperclip button does **not** upload files. Quick prompts call the same mock response.
- `src/worker.ts`: existing `/api/domain-intel`, `/api/verification-queue`, `/api/health` continue forwarding to `DOMAIN_ENGINE`. The merged PR #6 added just a secret-guarded, read-only `/api/cqi/diagnostics/ready`. All `/api/cqi/ask`, `/preview`, `/submit`, etc. continue returning 404.
- `wrangler.jsonc`: `DOMAIN_ENGINE` continues to point at `chuck-domain-engine`. The merged `CQI_ECHO` binding points at `chuck-conversation-engine`; the diagnostic route is in merged GitHub code but live Cloudflare deployment is still unverified.
- `docs/PARALLEL_DEVELOPMENT.md` warns that the **live Cloudflare Lynx Worker may contain newer verification/R2 code than GitHub main**. The Cloudflare screenshot available on 2026-10-14 confirms the `DOMAIN_ENGINE` binding but does **not** verify source parity.

## 3. DECIDED user-facing behavior (not yet implemented in Lynx)

The user wants two channels for normal SDR questions: **existing CHUCK Slack DM** and **Lynx SDR Chat**. The Slack review channel is **only** for unanswered-question handoff, Viktor's client response and ATL's two approvals; it is not for SDR chat.

Lynx SDR Chat experience:
1. SDR asks a question in the normal chat composer.
2. An authenticated Lynx Worker forwards the query privately to ECHO, which consults VAULT and approved D1 knowledge.
3. If an **approved** answer exists, display it immediately, with client context and source/provenance where available.
4. If not found, **do not automatically create/send an unknown question**. Display an editable preview with **client name**, **question text**, and **Send for Review / Edit / Cancel** actions.
5. Preview reports an already-open duplicate/Question ID if the request is already awaiting review. Sending another copy must not start a second Slack root thread.
6. On **Send for Review**, call a dedicated idempotent confirmation API. VAULT assigns/reuses the question ID and queues a single private Slack review root. The original SDR sees `Awaiting ATL question approval` and later status updates.
7. In the review thread: `@CHUCK Question Approved` from ATL authorizes Viktor's manual client email; `@CHUCK Answer: ...` from Viktor creates only an unapproved draft; `@CHUCK Answer Approved` from ATL publishes reusable knowledge. There are **no automatic deadlines**.
8. No unverified answer is shown as fact, and every browser request is authorized for the requested client.

**User decision for the current milestone:** Authentication and saved chat history are **deferred**. Because Lynx has no verified user identity, do not enable any real client-knowledge API to unauthenticated browsers; limit the integration to disabled/controlled or synthetic test paths until a separately approved access control exists.

**Backend prerequisite:** current ECHO `POST /v1/conversation/ask` automatically captures unknown questions. Never use it as a read-only preview. Introduce and separately test ECHO/VAULT read-only preview plus explicit handoff confirmation APIs **before** switching Lynx to actual chat.

## 4. The future SDR Chat integration boundary

```text
Browser <---same-origin HTTPS---> lynx Worker
                  |
                  +-- existing /api/domain-intel, /api/verification-queue, /api/health
                  |     ---> DOMAIN_ENGINE Service Binding (UNCHANGED)
                  |
                  +-- NEW /api/cqi/* [only for authenticated SDR chat]
                        ---> CQI_ECHO Service Binding to chuck-conversation-engine
                                ---> VAULT Service Binding ---> cqi_knowledge_db D1
```

- Add CQI-only frontend API code under `src/integrations/cqi/` (and `src/lib/cqi-*.ts` for types/helpers). Limit view edits to `src/components/sdr-chat.tsx`.
- The `CQI_ECHO` binding does not authorize real client queries. The merged diagnostic only permits **operator-authenticated** connectivity checks; chat/preview/submit routes continue returning 404. Do not add an unauthenticated pass-through.
- Only the Lynx Worker holds the server-side auth material needed to call ECHO. **NEVER embed `CQI_INGRESS_TOKEN`, `CQI_SERVICE_TOKEN`, `CQI_ATL_APPROVER_TOKEN`, or reviewer relay credentials in Vite, React, URLs, Local Storage, browser bundles or logs.**
- Access enforcement must check the real logged-in user (Cloudflare Access or an approved identity integration), not the untrusted SDR/SIR toggle or actor IDs submitted by a browser.
- Do not connect Lynx directly to D1, VAULT admin/review endpoints, Slack tokens or Domain Engine client data.
- Keep the existing `DOMAIN_ENGINE` binding and explicit routes. Any edits to `src/worker.ts` or `wrangler.jsonc` require Humayun **and** Karan review.
- Existing ECHO `CQI_ACCESS_POLICY_JSON={}` denies live SDR access; any controlled rollout needs a reviewed access-policy change.
- Conversation history/search is not persisted today. Durable user-scoped history needs separate design and privacy/retention review; do not present UI placeholders as existing persistence.

## 5. GitHub Actions created in this preparation PR

### A. SDR Chat - Validate and Handoff

File: `.github/workflows/sdr-chat-validate.yml`

- Triggered for affected **pull requests**; manual testing also available once registered by GitHub Actions.
- PR guard permits only `src/components/sdr-chat.tsx`, `src/integrations/cqi/**`, `src/lib/cqi-*.ts(x)`, `src/worker.ts`, `wrangler.jsonc`, this handoff, CODEOWNERS, and SDR Chat workflows. Other UI/SIR/Domain Engine changes are rejected and should be split into their own PR.
- Requires a changed `docs/SDR_CHAT_HANDOFF.md` for every scoped code/config change.
- Runs `npm ci`, full `npm run build`, and Cloudflare Wrangler `--dry-run`. Does not upload to Cloudflare.
- `CODEOWNERS` requests both developers for shared Worker/config and SDR Chat changes; GitHub branch protection is needed to **enforce** reviewer approval.

### B. SDR Chat - Deploy Lynx (Full Worker, Guarded)

File: `.github/workflows/sdr-chat-deploy.yml`

- **Manual release only**, from reviewed `main`, with checkboxes attesting to Humayun's review, confirmed live Cloudflare↔GitHub parity, full Worker replacement, and the exact release phrase `DEPLOY-SDR-CHAT-FULL-LYNX`.
- Uses the same `deploy-lynx-production` concurrency group as the existing Deploy LYNX workflow.
- Builds and dry-runs, then uses Wrangler to deploy **the entire Lynx Worker and assets**. This is an atomic Cloudflare deployment: the workflow name does not make deployment component-specific.
- Requests GitHub Environment `lynx-production`; **configure Environment protection/reviewer requirements** in GitHub Settings before authorizing a release. Without such protection, the checkbox is only an assertion.
- Do **not** run while live source parity remains unverified. Confirm R2, D1, Service Bindings, env vars/secrets and Domain Engine routes in the live Cloudflare editor first.

For genuinely independent *partial* deployment of SDR UI without rebuilding all Lynx assets, Humayun would need to separate the SDR frontend into its own deployable application/Worker or route. That would be a separate architecture decision; it is **not** being introduced here.

## 5C. Operator-only connection diagnostic (this PR)

- **Endpoint:** `GET /api/cqi/diagnostics/ready` on Lynx. No other CQI browser endpoint is introduced.
- **Authentication:** requires an **optional**, high-entropy Cloudflare **Worker Secret** `CQI_DIAGNOSTICS_TOKEN` with at least 32 characters. It is **not** an SDR login; it is for deployment operators only. Do not reuse any ECHO, VAULT or Slack credential. Do not set it in GitHub files or the browser.
- **Absent or invalid token:** always `404` and **zero ECHO calls**. When no secret exists, the probe stays disabled.
- **Correct token:** checks only private ECHO `GET https://echo.internal/ready` using the `CQI_ECHO` Service Binding, which itself performs a read-only VAULT readiness check. Returns `200 {"ok":true,"status":"CONNECTED"}` or `503 {"ok":false,"status":"UNAVAILABLE"}` without identifying clients, answering questions or exposing downstream details.
- **No client mutation:** no chat question, unknown-question capture, Slack review, D1 write or Durable Object memory write from this probe. No API permission to submit knowledge.
- **Existing route isolation:** Domain Engine `/api/domain-intel`, `/api/verification-queue`, `/api/health` unchanged. React SDR chat remains its existing mock.
- **Tests:** Node 22 native type-strip unit tests verify missing/wrong token, successful `/ready`, unavailable/malformed upstream, the disabled `/api/cqi/ask`/`preview`/`submit`, and SIR asset/Domain Engine passthrough. CI additionally performs the entire UI build and Wrangler dry-run.
- **Do not enable a public client-knowledge endpoint:** Lynx lacks a verified user identity and client entitlements. Login and saved history remain deferred, as decided by the user. This diagnostic is not a substitute.
- **Deploy caution:** Full Lynx Worker and assets deploy together. Before a manual production release, confirm Cloudflare/GitHub source parity, stored Worker secrets/bindings retention, operator access, and Humayun review. No deployment from this PR.

## 5D. GitHub-only secret and full-Worker release preparation (this PR)

The operator wants **all code editing and production deployments through GitHub Actions**, not direct Cloudflare dashboard code changes or secret deployments.

1. Generate a unique random token of **32 to 256 characters** using a secure password generator (for example, `openssl rand -hex 32` produces a 64-character hex token). Do **not** paste it into a PR, GitHub issue, chat or logs. Keep a private copy in a password manager for the read-only diagnostic test.
2. In `khalidhumayun99-droid/lynx` GitHub repository, go to **Settings > Secrets and variables > Actions > New repository secret**, name it **`CQI_DIAGNOSTICS_TOKEN`**, and paste the generated value. This is an **Actions secret**, not a plaintext repository variable and not an SDR user login. Verify `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` already exist as secrets without revealing their values.
3. Ensure **Settings > Environments > `lynx-production`** has suitable approver rules and limits for production releases. The workflow references this environment, but its mere existence is not an enforced approval policy.
4. Humayun reviews this PR, including `wrangler.jsonc` (`keep_vars: true`) and the full release workflow. Run the SDR Chat CI and complete the live Cloudflare/GitHub source parity review before merging/deploying.
5. Only after approval and reconciliation, manually dispatch **Actions > SDR Chat - Deploy Lynx (Full Worker, Guarded)** from `main`. Confirm all three release checkboxes truthfully and type the exact release phrase displayed by the workflow. The workflow checks GitHub secrets, reruns security tests, builds the whole Lynx bundle, does a Wrangler dry-run, and deploys using a temporary JSON `--secrets-file`. The file is removed by a shell trap. The workflow does **not** echo the secret value.
6. The Cloudflare docs state that secrets not included in the `--secrets-file` are preserved, while `keep_vars: true` prevents Wrangler from deleting dashboard-managed variables. Still inspect the resulting binding/secret names and Domain Engine service after release.
7. Use a trusted terminal or REST client to send **`GET https://<YOUR_LYNX_HOST>/api/cqi/diagnostics/ready`** with HTTP header **`X-CQI-Diagnostics-Token: <YOUR_PRIVATE_TOKEN>`**. Do **not** put the token into query parameters. `200 {"ok":true,"status":"CONNECTED"}` means Lynx→ECHO→VAULT/D1 readiness works. `503 UNAVAILABLE` means investigate upstream/readiness. A `404` with the token means the secret is missing, disabled, wrong or the diagnostic code was not deployed. An unauthenticated request should always return `404`.
8. Confirm SIR UI loads and existing `/api/domain-intel`, `/api/verification-queue` and `/api/health` behavior remains intact. Roll back the **entire** Lynx Worker to the prior verified deployed version if regressions appear. Record Cloudflare deployment ID and a redacted test summary here.

**Strict boundaries:** No `/api/cqi/ask`, `/preview` or `/submit` is enabled in this release. ECHO's existing `CQI_ACCESS_POLICY_JSON={}` stays deny-all. User authentication and persistent chat history remain deferred. The operator diagnostic secret must **never** be reused as general browser chat authentication.

**Rationale:** Deploying one React component is still impossible with the current single Lynx Worker architecture; even a workflow named SDR Chat deploys the entire Worker and assets.

## 5E. SDR Chat review-preview UI milestone (this PR)

- **SDR Chat scope only:** Updates `src/components/sdr-chat.tsx` and adds scoped client code/tests under `src/integrations/cqi/`. No change to `src/worker.ts`, `wrangler.jsonc`, any SIR view or Domain Engine routing.
- Adds **Client ID** input (for example `DPI`). On submitting a question, the default, unauthenticated UI creates an **explicitly labeled LOCAL DRAFT** containing client ID and question. `Edit` restores the question and client ID to the composer. `Cancel` discards the draft and confirms nothing was sent.
- The `Send for Review` button is **visibly disabled by default**, never pretends to submit. **No client question is sent to ECHO, VAULT, Slack or D1** in default mode.
- The TypeScript adapter `src/integrations/cqi/chat.ts` defines the future `/api/cqi/preview` and `/api/cqi/submit` same-origin contract (including opaque confirmation token) and requires complete approval metadata before displaying an answer. It includes no actor assertions, API secrets or browser-held service tokens.
- A future `VITE_CQI_SDR_ENABLED=true` UI build switch would enable browser **attempts** to call those routes, but is **NOT a security boundary**. `src/worker.ts` still returns 404 on both, and real access must remain blocked until the caller can be authenticated and authorized server-side. Do not set that flag in production now.
- Browser-only drafts and messages are not saved. The left sidebar now accurately says history is not saved; the paperclip remains disabled. No fake AI or unverified client answer is presented.
- New tests confirm payloads contain only client ID and question, unapproved/incomplete responses are rejected, no token produces no submit, and 404/missing access fails closed. Existing diagnostic route security tests and complete Lynx UI build must still pass.
- Linked CQI backend PRs: VAULT #2 (preview without writes, confirmed submit) and ECHO #1 (HMAC-bound confirmation token). Neither is deployed. ATL-first Slack review PRs remain separate and unmerged.
- **Full Worker deployment caveat:** Once this UI PR is reviewed and merged, GitHub Actions still deploys the entire `lynx` Worker. No deployment in this development PR. Humayun should verify SIR, Domain Engine and SDR states before any future deployment.

## 6. Humayun review and acceptance checklist

- [ ] Compare LIVE `lynx` Worker source, config, asset behavior and bindings with GitHub before any deployment. Preserve any newer R2/D1/Domain Engine logic.
- [ ] Review every shared runtime change: `src/worker.ts`, `wrangler.jsonc`, auth and service bindings.
- [ ] Confirm the SIR workspace renders and existing domain/verification API requests continue to function exactly as before.
- [ ] Confirm SDR Chat has real identity validation (not just role choice) and server-only ECHO credentials.
- [ ] Confirm approved-answer path, unknown read-only preview, explicit confirm, duplicate/open-review handling, errors/retries and review status.
- [ ] Confirm zero D1 writes/Slack notifications from preview/cancel, and no unapproved content leaks.
- [ ] Verify accessibility, small screens, new chat, history/retention behavior and no secret values in network payloads.
- [ ] Set up `lynx-production` GitHub protected Environment with reviewer approvals if using SDR Chat release workflow.
- [ ] Complete test report in this ledger; merge PR only after review and synchronize Cloudflare before any full-Worker deployment.

## 7. Current task state

**Done:** Private CQI_ECHO binding, protected readiness diagnostic, GitHub Actions deployment and live Lynx→ECHO→VAULT/D1 readiness confirmed. Proposed UI preview/edit/cancel with no live client access, tests and Humayun handoff prepared as this PR.  
**Not done:** Verified SDR identity, real client-scoped proxy routes, ATL-first Slack final release, chat history, live approved-answer query or live Send for Review. **User authentication and persistent chat history remain explicitly deferred.**

**Release status: HOLD on this UI PR.** It has not been deployed, and its default local-only mode sends no question outside the browser. Full Lynx Worker deployment requires review and authorization.


---

## CQI-07 IGNITION — Cloudflare Access protected approved-answer gateway (source-only)

**Checkpoint 2026-10-15:** Scoped GitHub PR source changes only. **No deployment and no existing production routes or settings enabled.**

### Advance owner/Humayun notice — existing behavior changed only as necessary

| File | Change | Previously working behavior preserved |
| --- | --- | --- |
| \`src/worker.ts\` | Add only \`/api/cqi/preview\` and \`/api/cqi/submit\` dispatch into isolated handler, default OFF | \`DOMAIN_ENGINE\` routes, \`/api/cqi/diagnostics/ready\`, all non-CQI API 404s, SIR/SDR assets |
| \`src/integrations/cqi/access-verify.ts\` | New, native-WebCrypto Cloudflare Access RS256 JWT verification with pinned team-domain JWKS | No existing code changed |
| \`src/integrations/cqi/server-bridge.ts\` | New server-only ECHO Service Binding adapter; builds server-derived actor, validates status, filters output | No new public Worker, DB binding, third-party secrets or direct VAULT access |
| \`src/integrations/cqi/access-bridge.test.mjs\` | New synthetic signed JWT, authorization, regression and mock ECHO tests | No real JWT, client question, Slack, Cloudflare API, database or deployment calls |
| This handoff | Add source/identity/config instructions and rollback requirements | Prior operational and Humayun handoff sections retained |

No edits to \`wrangler.jsonc\`, \`package.json\`, \`src/components/sdr-chat.tsx\`, existing chat parser or deploy workflows. Nothing on \`main\` or Cloudflare changes merely by opening this PR. **Humayun and Karan review of the shared Worker is required before merging/deploying.**

### Why we validate a JWT inside LYNX

Cloudflare Workers with Static Assets use an internal routing Worker and do **not** propagate \`ctx.access\` to the user Worker. Therefore the CQI handler requires a signed \`Cf-Access-Jwt-Assertion\` and explicitly verifies RSA-SHA256 (RS256) signature, correct Access team issuer, application audience, token issuance/expiry, and a verified email claim using a pinned HTTPS team JWKS. Untrusted browser \`actor\`, \`CF-Access-Authenticated-User-Email\`, \`client_id\` authorization claims and JWT-supplied key URLs are never accepted.

Official Cloudflare references:
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/ (see *ctx.access limitations*)
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

**Cloudflare Access must ALSO protect the exact production hostname/path for \`/api/cqi/preview\` and \`/api/cqi/submit\`**, with an allow policy restricted to named internal SDRs. Never turn on Access for the entire Lynx Worker just to enable CQI: that would change existing public SIR/Domain Engine access. A sibling URL, alternate hostname or preview URL that reaches the Worker must still fail without a correctly signed **matching app-AUD** token.

### New Worker-only configuration (all absent / OFF until approval)

| Setting | Purpose | Release ownership |
| --- | --- | --- |
| \`CQI_SDR_ENABLED\` | Explicit enable switch: only literal \`true\` opens new routes. Defaults 404 otherwise | Owner-approved GitHub release, not Vite |
| \`CQI_ACCESS_TEAM_DOMAIN\` | Validated \`https://<team>.cloudflareaccess.com\` JWKS issuer (no trailing slash) | Cloudflare Access owner |
| \`CQI_ACCESS_AUD\` | Application AUD tag; never infer from browser or user header | Cloudflare Access owner |
| \`CQI_INGRESS_TOKEN\` | Server-only token matching ECHO's existing inbound secret; at least 32 characters | GitHub-protected secret deployment |
| \`CQI_ECHO\` | Existing private ECHO Service Binding | Already in Wrangler; preserve |
| \`VITE_CQI_SDR_ENABLED\` | Existing browser **UX switch**, built only after protected backend works; NOT authorization | Separate, reviewed frontend deployment release |
| ECHO \`CQI_ACCESS_POLICY_JSON\` | Explicit actor->client visibility allowlist, deny all others | Separate ECHO protected configuration approval |
| ECHO \`CQI_PREVIEW_SIGNING_KEY\` | Server-only random >=32 char HMAC key for unknown previews and confirmed handoff | Separate protected secret configuration |

**Do not place any authentication/API/ingress token in \`VITE_*\` variables, React code, GitHub commits, response bodies or screenshots.** Do not use \`CQI_DIAGNOSTICS_TOKEN\` as the ECHO ingress credential.

### Actor mapping and tenant isolation

The validated Access email is lowercased before SHA-256, and only its deterministic 32-character hexadecimal prefix is used to derive:

- ECHO actor \`team_id = T_LYNX\`
- ECHO actor \`user_id = U_<first 32 hex digits>\`
- ECHO actor \`channel_id = C_SDR_CHAT\`
- ECHO actor \`thread_ts = thread_<first 32 hex digits>\`

ECHO's \`CQI_ACCESS_POLICY_JSON\` must grant only actual pilot users. For each approved email, calculate SHA-256 of its lowercase form *offline* and configure \`"T_LYNX:U_<first 32 hex digits>":{"clients":["DPI"],"visibilities":["PUBLIC","INTERNAL"]}\` for specifically permitted users. Do **not** grant \`INTERNAL\` to users without internal clearance. New clients later receive explicit per-user client scopes without changing this generic LYNX bridge. Empty policy \`{}\` still denies all queries even when Access sign-in works.

The hash is a stable internal pseudonym and **not** a secret or proof of identity by itself. The signed Access JWT and ECHO server policy remain required for each request. Both preview and submit derive the same stable actor from the verified JWT; no history is persisted by this integration.

### Rollout tests / hold

1. GitHub CI: JWT correct signature/issuer/AUD/expiry, forged email or token, no ingress without Access, wrong Origin, ECHO response field filtering, missing config, disabled default and existing SIR/Domain Engine/diagnostics regression.
2. Have both owners review exact changes and compare currently deployed full LYNX Worker config and shared bindings. The existing deploy workflow requires explicit acknowledgments; do not claim GitHub source parity solely from CI.
3. Configure a **path-scoped Cloudflare Access application** and deny-by-default named SDR policy; record its team domain, app AUD, hostname/path and verified session identity via a protected handoff (no real tokens in chat).
4. Configure source-only ECHO/LYNX secrets and pilot allowlist by separately authorized GitHub workflows. Never turn on \`CQI_SDR_ENABLED\` or \`VITE_CQI_SDR_ENABLED\` until downstream ECHO/VAULT readiness and first ATL-approved DPI answer have been verified.
5. Before first live use, use protected preview requests to confirm: known answer = \`ANSWERED\` with exact approved text/provenance; unknown = \`PREVIEW_REQUIRED\` and **no write**; authorized confirmation = \`HANDOFF\` with \`SAVED_AWAITING_REVIEW_ROUTING\` while Slack review remains disabled. Do not claim this is a delivered Slack ticket.
6. Do not enable the pending VAULT PR #1 / CHUCK PR #25 or migration \`0003\` from this release.
7. Rollback: turn off \`CQI_SDR_ENABLED\`, then revert this narrowly scoped Worker PR/release if necessary. Keep Access policy restrictive and leave old SIR routes intact.

**Important limit:** This is a secure *retrieval gateway*, not a crawler, AI-generated answer engine or finished automated client-onboarding pipeline. First approved DPI facts must still be source-verified and explicitly approved. The future line-card/website source adapters and Insidejob OS integration are separate CQI-08 and CQI-09 milestones.


---

## CQI-07 revised owner decision — **NO LOGIN**, PUBLIC-only pilot and ephemeral 15-minute SDR chat

**2026-10-15 owner decision:** Do not create or configure login, Cloudflare Access, OTP, SSO or persistent chat storage now. PC/browser sessions may keep chat *UI state* separate, but are **not** a security or client-authorization boundary. This supersedes the earlier Cloudflare Access deployment instructions for the current milestone. The original Access-verified LYNX gateway merged from PR #9 remains default-OFF and untouched for possible later use. Session/login UI PR #10 was closed **unmerged**.

### Advance change notice (scoped additive-first source-only)

| File | Proposed change | Existing feature preserved |
| --- | --- | --- |
| \`src/worker.ts\` | Dispatch only \`GET /api/cqi/public/status\` and \`POST /api/cqi/public/answer\` to a separately flagged handler | SIR assets, Domain Engine, operator diagnostics, legacy Access-based \`/preview\` and \`/submit\` |
| \`src/components/sdr-chat.tsx\` | Ask live approved PUBLIC-only knowledge when the new read-only status is ACTIVE; render unknown safely. Clear in-memory React chat every 15 min and on page hide. | Existing visual workspace and local draft fallback; no new storage or login UI |
| \`src/integrations/cqi/public-read.ts\` | **New** isolated no-login Worker handler with a fixed nonprivileged ECHO actor, tenant allowlist and output filter | Never calls \`/submit\`, \`/ask\`, D1 or Slack; old private bridge unmodified |
| \`src/integrations/cqi/public-chat.ts\`, \`ephemeral-chat.ts\` | **New** browser read adapter and no-storage 15-minute timer | No browser tokens/cookies, no cross-tab history |
| \`src/integrations/cqi/public-read.test.mjs\`, \`public-chat.test.mjs\` | **New** security, contract, regression and timer tests | Synthetic only, no production access |
| This handoff | Superseding no-login instructions and manual deployment gates | Prior records retained for reference |

**No files outside the isolated SDR code/handoff scope, no existing ECHO/VAULT/CHUCK runtime edits, no Wrangler config changes, no D1 writes, no migrations, no Slack posts, and no Worker deployment from a source PR.** Humayun/owner review remains necessary before the shared full Worker is released. Rollback: turn off \`CQI_PUBLIC_READ_ENABLED\` and revert this isolated feature PR if needed.

### Anonymous public-answer contract

The publicly accessible \`https://lynx.injindiaops.workers.dev\` will never be treated as a logged-in user. Instead:

1. The Worker uses \`CQI_PUBLIC_READ_ENABLED='true'\` **only after separate, reviewed deployment authorization**. Default unset/OFF yields 404 on new public routes.
2. \`CQI_PUBLIC_CLIENTS_JSON='["DPI"]'\` lists publicly allowed client IDs, deliberately server-controlled rather than browser-controlled. Future public clients may be added by reviewed configuration after source-backed fact approval; no tenant may become publicly accessible merely because someone typed its ID.
3. \`CQI_INGRESS_TOKEN\` is a **server-side-only secret** shared between LYNX Worker and ECHO; \`CQI_ECHO\` existing private Service Binding is reused. No \`VITE_*\` secret, browser JWT, login cookie or browser-supplied actor is used.
4. LYNX sends \`POST /v1/conversation/preview\` only, with a fixed nonprivileged ECHO actor: \`T_LYNX_PUBLIC:U_PUBLIC_READ\`. ECHO **MUST** independently enforce \`CQI_ACCESS_POLICY_JSON\` with this key limited to \`clients:["DPI"]\` and \`visibilities:["PUBLIC"]\` — and retain any other existing policies in the same JSON. This is a backend service allowlist, **not an identity or login**. If ECHO policy is absent or wrong, deny.
5. VAULT's approved-only \`/v1/knowledge/preview\` checks \`status='APPROVED'\`, nonexpired version and visibility; LYNX repeats the check for exact \`sensitivity='PUBLIC'\`, approval version, verification time, expiry and result/client/request identity.
6. Unapproved, unknown, expired, or INTERNAL-only facts yield **the same** \`NO_APPROVED_ANSWER\` message where ECHO reports a non-answer. An upstream problem yields generic \`UNAVAILABLE\`; it never sends a draft or INTERNAL text. Browser sees only approved public answer text, approval version and verification timestamp. Private source locator strings, fact identifiers, confirmation tokens and D1 IDs are removed.
7. Public route never exposes the HMAC review confirmation token, \`/submit\`, ticket-creation or Slack paths. The original Access-secured \`/api/cqi/preview\` and \`/submit\` stay OFF through \`CQI_SDR_ENABLED\` and are **not repurposed for anonymous traffic**. Unknown question text is displayed only locally; no automatic ticket.
8. Responses are no-store, no-referrer and noindex. POST bodies only; no question in query strings, URLs or deliberately added application logs. **Cloudflare/network observability may still retain request metadata**; the no-history promise applies to *application chat history*, not necessarily all infrastructure logs.

### Browser-tab session lifetime — fixed 15 minutes

- Every mounted SDR chat has a **15-minute expiry**, regardless of whether the user is active. The UI clears conversation messages, typed input and pending previews without server persistence; it stays on the SDR workspace (soft refresh) rather than reloading SIR or changing the user's selected workspace.
- \`New chat\` wipes prior messages immediately and renews the 15-minute clock. Leaving the SDR workspace unmounts its state. Closing the tab drops React memory. A \`pagehide\` handler clears state when navigating away, and a visibility check handles browsers that throttle background timers.
- An \`epoch\` guard discards late asynchronous answers after a reset so expired chat content cannot reappear. The browser adapter sends no cookies or session ID. **No localStorage, sessionStorage, IndexedDB, Durable Object writes or conversation database.**
- Different browser tabs/PCs do not share conversation React state. This is **not** authentication or a way to protect INTERNAL data. Browser restoration, extensions, browser caches or host/network logs are outside what an in-page timer can guarantee; do not market this as secure erasure of every copy.

### Release checklist — NOT automatically authorized

- Review the source PR and fully rerun old SIR/Domain Engine tests, public tenant/internal-data rejection, strict approved-answer response checks, no-ticket routing, fixed 15-minute refresh, browser-private cache controls.
- Verify actual live D1 \`DPI\` status counts through the merged manual **read-only** GitHub inventory. The 20 selected DPI FAQ seed answers are currently **NOT_REVIEWED**, not automatically public or live.
- ATL explicitly verifies which facts are suitable for **unrestricted public release**. No presentation-only/confidential line card facts may be published merely because they were uploaded. D1 write/import/approval is a separately authorized, reviewed GitHub operation.
- Before enabling a public endpoint, configure **Cloudflare rate limiting and abuse controls** for \`/api/cqi/public/answer\` and check the allowed query volume; otherwise a public actor could impose load on ECHO/VAULT even without access to private answers. No new rate-limiting service is installed in this source PR.
- Confirm ECHO and VAULT actually deployed compatible versions; configure narrow ECHO public actor allowlist and existing shared ingress secret by their guarded GitHub workflows. Never widen INTERNAL scopes for \`T_LYNX_PUBLIC:U_PUBLIC_READ\`.
- The owner must explicitly authorize a guarded full-LYNX-Worker deployment and then feature activation only after config, access review, rate limits, test facts and rollback are ready. CHUCK's existing Data Engine and Slack review stay untouched.
- First live acceptance: approved PUBLIC DPI question returns exact verified text; an INTERNAL or unapproved question returns no answer; \`/submit\` remains inaccessible; multiple tabs do not share chat; chat clears at 15 minutes; SIR/Domain Engine unchanged.

**CQI-08 ONRAMP** (line card + website ingestion) and **CQI-09 OS-LINK** (Insidejob OS API) remain separate future onboarding/source-adapter tracks. New source material is always unapproved until an ATL explicitly authorizes the public claim.


### CQI-07 additional required change — Worker-native rate-limit binding (HEADS-UP issued)

While hardening the new public endpoint, the owner was informed that a **narrow additional config change** is required in the existing shared \`wrangler.jsonc\` file. This **supersedes the earlier "no Wrangler config changes" scope statement**, not the other preservation rules.

Added only:
\`\`\`json
"ratelimits": [
  {
    "name": "CQI_PUBLIC_RATE_LIMITER",
    "namespace_id": "2026101507",
    "simple": { "limit": 30, "period": 60 }
  }
]
\`\`\`

- The owner/Humayun must verify the new integer namespace ID is available in this Cloudflare account before release; if already shared with another Worker, choose and document a distinct ID in a reviewed GitHub PR.
- This binding is read **only** in \`POST /api/cqi/public/answer\`. SIR, Domain Engine, assets, diagnostics, and the Access-gated review paths never consume this quota. A disabled public flag, missing binding or mismatched input prevents any downstream question.
- Requests are limited to approximately **30 PUBLIC answers per minute per approved client per Cloudflare location**. The limiter is intentionally shared across anonymous users of a given client, not keyed on spoofable browser session IDs. Cloudflare rate limits are eventually consistent, so do **not** treat them as a perfect global quota or accurate request accounting.
- If the binding is absent, the public feature refuses to enable. If the limiter errors, no request is forwarded to ECHO; on excess return HTTP 429. **No ECHO/VAULT write or rate-limit credential is introduced.**
- No changes to existing \`services\`, \`assets\`, \`account_id\`, \`main\`, \`name\`, \`keep_vars\` or Worker route semantics.
- New tests cover binding fail-closed, anonymous rate abuse, exact tenant key and no ECHO calls after 429; confirm full Worker build and Wrangler dry-run.
- Rollback: set \`CQI_PUBLIC_READ_ENABLED=false\`, review the full Worker version to revert the rate-limit binding if appropriate, and preserve existing service bindings.

Official Cloudflare API guidance: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ .

## MI-03 shared Worker change — October 22, 2026 (NO DEPLOY)

The LYNX Worker adds a separate disabled-by-default `/api/mi-private/*` read-only dispatch before the generic API 404. The server-only MI-03 gateway imports the **existing** CQI JWT signature validator but uses **different** `MI_ACCESS_TEAM_DOMAIN` / `MI_ACCESS_AUD`, a versioned scoped actor allowlist, and a distinct CHUCK read secret. `CQI_SDR_ENABLED`, `CQI_PUBLIC_READ_ENABLED`, existing CQI routes, CQI ECHO binding, public rate limits, Domain Engine forwarding, and static assets have **not been changed** by MI-03. The Wrangler source adds a new disabled `CHUCK_DATA_ENGINE` service binding and two default-off MI settings; it does not deploy. See `docs/MI_03_SECURE_GATEWAY.md`. Production/source parity and Access owner review are required separately; do not run `deploy` as part of this PR.

## MI-06 local integration checkpoint — 2026-10-23

Step 6 registers only exact `/api/mi-private/` case/read/write routes in the shared Worker. Domain Engine and CQI/SDR routes, assets, credentials, service bindings and production flags are unchanged. Local regression, build, browser and dry-run evidence is recorded in `MI_06_CASES_AND_FEEDBACK.md`. Full-Worker source parity, both maintainers' review and explicit release approval remain required before any production change. No deployment was performed.
