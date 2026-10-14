# SDR Chat / CQI — Humayun handoff and change ledger

**Status:** BINDING PREPARATION ONLY — 2026-10-14. The CQI_ECHO Service Binding is proposed in GitHub only; no API endpoint, browser connection, authentication, or live client access is enabled. **Not deployed.**

**Product and code owner:** Humayun (`@khalidhumayun99-droid`)  
**CQI backend and integration counterpart:** Karan (`@KaranBarua01`)  
**Lynx repository:** `khalidhumayun99-droid/lynx`  
**Independent CQI Workers:** `chuck-conversation-engine` (ECHO), `chuck-client-intelligence` (VAULT), and existing D1 `cqi_knowledge_db`.

## 1. Change ledger — update for EVERY SDR Chat PR

The dedicated **SDR Chat - Validate and Handoff** GitHub Action blocks scoped code changes unless this file changes in the same pull request. Keep new dated entries at the top, not only a generic summary.

| Date / PR | Actual files changed | What changed | What was intentionally untouched | Test/rollback state |
| --- | --- | --- | --- | --- |
| 2026-10-14 / CQI_ECHO binding PR | `wrangler.jsonc` and this handoff | Add **only** `CQI_ECHO` → `chuck-conversation-engine` private Service Binding beside existing `DOMAIN_ENGINE`; leaves all API routing and React UI unchanged | SIR UI, SDR Chat frontend mock, `/api/*` routing, Domain Engine target, VAULT and D1, all production Workers | Code-only branch; build and Wrangler dry-run through SDR Chat workflow; **NO production deployment** |
| 2026-10-14 / draft SDR Chat workflow PR | `.github/workflows/sdr-chat-validate.yml`, `.github/workflows/sdr-chat-deploy.yml`, `.github/CODEOWNERS`, and this handoff document | Created SDR Chat-specific validation, scoped-change guard, required Humayun handoff, and a separately named full-Lynx **manual gated** release workflow | Existing SDR Chat code, SIR UI, Domain Engine routes, Cloudflare bindings, D1, ECHO/VAULT deployments, production Lynx Worker | Source branch only; production deploy **NOT RUN**; CI status tracked in draft PR |

**For each follow-up PR:** record behavior before/after, routes and request/response changes, added/removed permissions, any new Cloudflare secrets/bindings, tests, screenshots (redacted), Cloudflare deployment ID if deployed, and rollback commit. Assign shared Worker/config review to both owners.

## 2. CURRENT source behavior (verified from GitHub main, not inferred from screenshot)

- `src/App.tsx`: clicking SDR enters the `SdrChat` component; clicking SIR enters the existing domain/prospecting workspace. This is **client-side role selection**, not proof of an authenticated SDR identity.
- `src/components/sdr-chat.tsx`: messages are stored in `useState` **only while the page/component remains mounted**; sending any message appends the user's text and a hard-coded assistant reply: *The SDR chat interface is live. The assistant backend will be connected next.*
- New chat clears that state. The displayed Search conversations box does **not** search stored sessions. The paperclip button does **not** upload files. Quick prompts call the same mock response.
- `src/worker.ts`: `/api/domain-intel`, `/api/verification-queue`, `/api/health` forward to `DOMAIN_ENGINE`; other `/api/*` return 404. No `/api/cqi/*` routing currently exists.
- `wrangler.jsonc`: `DOMAIN_ENGINE` continues to point at `chuck-domain-engine`. The **proposed** `CQI_ECHO` binding points at `chuck-conversation-engine`; it has **not** been deployed or consumed by the existing Worker code.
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
- Declaring the `CQI_ECHO` binding alone **does not authorize ECHO requests**, establish a user identity, or create a chat API route. The existing `src/worker.ts` continues to return 404 for `/api/cqi/*`. Do not add an unauthenticated pass-through.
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

**Done:** SDR Chat workflows, CODEOWNERS, running handoff; `CQI_ECHO` Service Binding declared in GitHub on an isolated branch (pending review).  
**Not done:** React SDR Chat integration, ECHO preview/confirm API, any `/api/cqi/*` route, service-auth secret wiring, deployed binding, live tests or deployment. **User authentication and persistent chat history are explicitly deferred.**

**Release status: HOLD.** This PR changes only deployment configuration in GitHub; no production secrets, routes, tables, or Workers were changed. Even after merging, a GitHub Actions deployment still releases the entire Lynx Worker. Confirm Humayun's approval and source parity before a deployment.
