# MI-05 — Private, evidence-linked CHUCK intelligence reader

Status: **source-only** implementation in LYNX. The LYNX website does not have this functionality in production until a separately approved full-Worker deployment and Cloudflare Access configuration. This PR never enables data collection, strategy processing or workspace mutations.

## User journey

1. Open `/MarketIntelligence/internal` and explicitly choose **Load archived Bremer meetings**. Unauthenticated and unconfigured states are not bypassed by selecting SIR in the UI.
2. Select one archived meeting (up to 25 meeting records/page). Read the original Circleback summary messages (10/page), together with the D1/R2 source version, meeting type, original Slack link and current processing/coverage status.
3. Long source messages show a 16,000-character **preview**. Explicit **Read full archived note** retrieves lossless 8,000-character chunks via the protected gateway; every chunk is pinned to the meeting, its source hash and version, and the exact archived source-unit ID. A stale or unauthorized request cannot finish an old note.
4. Under observations/cases/actions/entities, explicitly load 15 facts at a time, with exact totals and independent source-linked excerpts. A not-processed source is not a verified zero business case. A business case is not a qualified opportunity.
5. Open `/MarketIntelligence/implications` to explicitly load metadata for the current connected graph and 20 published strategic assessments/page. Each rule-based assessment exposes a human-review-only priority, warnings, dependencies, rulebook version, and **read-only** supporting evidence locators. Follow a locator to the exact authorized meeting. A strategic source hyperlink carries the original source hash and version and blocks older citation evidence if the archived meeting has subsequently changed. The graph metadata endpoint does **not** expose all nodes and edges.
6. `/MarketIntelligence/evidence` provides the same read-only meeting and strategic evidence explorers for human inspection. Writing approvals, decisions, actions, outcome events and human identities is Step 6, not Step 5.

## Strict authorization and data lineage

Browser -> fixed same-origin `POST /api/mi-private/*` -> MI-03 verified signed Cloudflare Access JWT -> explicit per-actor Bremer policy -> dedicated `CHUCK_LYNX_READ_TOKEN` in the **server Worker only** -> `CHUCK_DATA_ENGINE` service binding -> CHUCK D1/R2 authorized source validation. Unrecognized routes, body keys, arbitrary URLs, admin scopes, cross-origin requests and write requests are refused.

New read-only routes:
- `/api/mi-private/evidence-page` => `/v1/lynx/bremer/evidence-page`: `meetingId,sourceHash,sourceVersion,unitId,cursor` (8,000-character boundaries).
- `/api/mi-private/intelligence-page` => `/v1/lynx/bremer/intelligence-page`: `meetingId,sourceHash,sourceVersion,kind,offset` (15-item boundaries).
- Existing `/assessments` additionally accepts `offset` (20-item boundaries).

Server evidence offsets and fingerprints are authoritative; browser-side projection checks are **defense in depth**, not authentication or independent revalidation of original source hashes. Slack/Circleback links are HTTPS allowlisted. Client components never read administrative secrets or store private source content in localStorage, sessionStorage, downloaded browser JSON, analytics or indexedDB.

**Bounded response limits:** meeting list offsets 0..500; source note cursor <=1,000,000; extracted item offsets 0..15,000; strategy page offsets 0..500; evidence preview 16,000 characters; per-source chunk 8,000 characters; Gateway response <=512,000 chars. These are explicit bounded-reader limits, not claims of universally complete evidence. If a collection has more pages than the allowed UI offset, a reviewer must not treat the loaded slice as the whole corpus.

## What this does not assert

- Extracted demands, “fit” or follow-up status are **not** automatically verified.
- A “review priority” is **not** deal probability, win rate, quotation, customer agreement, or human authorization.
- Original Circleback notes are summaries, **not verbatim transcripts**.
- No global company search, LLM calls, public external-source crawling or cross-client access.
- No signed approvals or sales events are fabricated.

## Release dependencies / rollback

1. Verify LYNX production source and bindings against GitHub and confirm Cloudflare account co-location with CHUCK. LYNX is one full Worker serving SDR/SIR, so deployment requires shared-Worker owner approval and regression review.
2. Configure the Cloudflare Access MI app issuer/audience and authorized person allowlist, the separate secret `CHUCK_LYNX_READ_TOKEN` on both Worker services, and the new `CHUCK_DATA_ENGINE` binding as documented in `docs/MI_03_SECURE_GATEWAY.md`.
3. Enable **only** `CHUCK_LYNX_READ_ENABLED=true` on the Data Engine and `MI_PRIVATE_ENABLED=true` on LYNX after authorization. Keep all automatic ingestion and MI workspace write flags OFF, and leave manual strategic processing OFF.
4. Run an owner-approved live acceptance pass with previously authorized Bremer records (including a no-show and negative-fit meeting), verify citations, paginate a long note where available, confirm users without Bremer access see no private content, then record approvals for Step 6.
5. Rollback by setting `MI_PRIVATE_ENABLED=false` and `CHUCK_LYNX_READ_ENABLED=false`; the read service is inert. No D1/R2 migration, data reprocessing or source deletion is required.

## Verification

- CHUCK CI runs 10 MI-05 source paging tests with in-memory D1/R2 fixtures and Wrangler dry-run. No production customer source.
- LYNX Shared Shell validates signed JWT/private read gateway, full build, existing CQI/SDR/Domain Engine and Wrangler dry-run.
- Market Analytics CI runs original local-only 10V browser suite and separate MI-05 Chromium synthetic-private-response acceptance. All screenshots contain fictional facts.
- **No production deployment is included in these jobs.**
