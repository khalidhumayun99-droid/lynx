# Market Analytics — CHUCK Market Intelligence page (BUILD_10S UI checkpoint)

**Date:** 2026-10-15  
**Repository:** `khalidhumayun99-droid/lynx` (LYNX website React/Vite code)  
**CHUCK engine:** `KaranBarua01/CHUCK` → `phase2/market-intelligence-collection` (last accepted offline engine BUILD_10R)  
**Scope:** Source-only LYNX Market Analytics feature. Not a deployed website, not real-time market intelligence, and not a new paid service.

## The user decision

The existing LYNX SIR bottom dock contains **Market Analytics**. Market Intelligence belongs **inside that section**, not as another SDR/SIR identity, a new top-level nav entry, an iframe to a different website, or a stand-alone pasted CHUCK HTML app.

The already-wired native route is `/market-analytics`. This milestone fills its formerly empty page with the LYNX-style Market Intelligence research layout. The route, floating dock and shared shell remain unchanged.

## What is included

Owned code under `src/features/karan/market-analytics/`:

- `page.tsx` renders existing LYNX `PageHeader` and mounts the workspace in the reserved `market-analytics-root` area.
- `workspace.tsx` renders CHUCK market intelligence header, a compact five-KPI strip, status/readiness warnings, source-only browser-memory controls, and five native tabs: Overview, Evidence, Research queue, Human activity and Blockers.
- `components/panels.tsx` provides compact tables and task-detail views styled with existing theme tokens (Geist fonts, neutral borders/cards). Desktop and mobile navigation retain the normal dock.
- `lib/offline-workspace.ts` accepts **only a manually selected BUILD_10N** `*.operator-workspace-report.json` file, maximum 512 KiB; checks exact blocked offline mode, all network/market/approval flags false, zero service calls, task/priority/activity accounting and unverified source/citation flags. Displays inert text, never opens source URLs. This is display hygiene only, not cryptographic source authentication.
- `lib/fictional-preview.ts` creates a validated **FICTIONAL UI EXAMPLE** with four illustrative tasks. Its numbers are explicitly fictional and must never be displayed as live analytics.
- `lib/offline-workspace.test.mjs` includes native Node tests for forged market approvals, task count mismatches, forged citations, hostile filenames and local-file size ceilings.

A new, read-only `market-analytics-validate.yml` PR workflow restricts changes to the owned feature, exercises offline report contract tests, and runs a complete `npm run build` TypeScript/Vite build without deploying. It is deliberately separate from manual `Deploy LYNX` and from the CHUCK Worker deploy workflows.

## How to test the source preview

1. Review the Market Analytics feature pull request (build and tests must pass).
2. The UI remains at `/market-analytics` inside the SIR workspace, behind the existing **Market Analytics** bottom-dock item.
3. When a safe, separately approved LYNX deployment occurs, open LYNX, choose **SIR**, and select **Market Analytics**.
4. Choose **Fictional sample** to inspect the layout; the source labels, issue codes and operator activity are fabricated for the UI demonstration.
5. Choose **Import offline report** to inspect a previously generated original 10N `*.operator-workspace-report.json`. The browser reads it into memory, checks the accepted blocked report contract, and displays source notes, signals, the queue, manual-activity notes and unresolved blockers.
6. Clearing the report or reloading the browser loses the local view. The page does **not** store file contents in browser storage or upload them to a server.

### What is intentionally NOT wired yet

- This feature does **not** include the CHUCK 10K/10M research engine inside LYNX. BUILD_10Q/10R's existing standalone browser pilot remains the functional *offline source entry/review tool*. This milestone establishes the correct native Market Analytics presentation surface **first**.
- No fetch to `/api/chuck/*`, service binding, `MI_API_TOKEN`, publisher URL, D1 database, model or external search is executed.
- No unrestricted research/job creation, live market signals, confidence scores, bullish/bearish advice, company identification or economic conclusion.
- No external original-document verification, approved source independence or publisher rights claim.

## Required production caution

LYNX `main` may be older than the currently deployed `lynx.injindiaops.workers.dev` Cloudflare Worker source, including Domain Engine production-only verification/R2 logic. A full Worker deployment would replace the entire live Worker, **not only the Market Analytics route**. This source-only UI change **MUST NOT** trigger `Deploy LYNX`, merge into `main` without code-owner review, or claim live deployment. First confirm the live Worker is synchronized with the GitHub source and gain separately explicit production/deployment authorization.

The intended future backend boundary remains **server-side** `/api/chuck/*` → service binding → `chph2-mi-api`, with operator credentials never exposed to browser JavaScript. CHUCK producer APIs and publishing controls must be implemented/reviewed in CHUCK first.

## Acceptance

Engineering acceptance requires passing the pull-request-scoped Node safety tests plus TypeScript/Vite build, verifying the diff changed only owned feature files and the new test workflow, and human review of the native desktop/mobile layout. An actual visual browser run against the hosted site is **not** established by CI. The source-only design does not remove BUILD_10J's outstanding Census 2023 original-byte, automated-access/robots, rights and historical-NAICS comparability gates.

**Next safe step after source-only PR acceptance:** get the owners to review the new page design and decide whether to integrate the existing 10K/10M local forms directly into the native Market Analytics React surface (reusing original validated contracts, not a second, looser research engine). Do not change production or claim Phase 2 Part 2 70% merely because a page now renders. Part 2 engineering estimate remains approximately 65% pending operator usability and source-readiness.

## CI-validated feature checkpoint — 2026-10-15

- **Source-only initial feature SHA:** `4daffc9d0822d6b7081820636a718aed05e05e75`.
- **Draft PR for code-owner review:** [Market Analytics / CHUCK Market Intelligence #11](https://github.com/khalidhumayun99-droid/lynx/pull/11).
- **Passing test workflow:** [38741055765](https://github.com/khalidhumayun99-droid/lynx/actions/runs/38741055765), **SUCCESS**. The scoped diff guard, original offline BUILD_10N safety tests, TypeScript compilation and Vite production build all passed. Nothing was uploaded or deployed to Cloudflare.
- No screenshots from a live Chrome/Edge visual acceptance session exist in this milestone. CI success establishes source-level integration only.
- **Do not deploy** before reviewing the newer production Worker source and obtaining explicit permission. Review/merge is separate from production synchronization and deployment.
