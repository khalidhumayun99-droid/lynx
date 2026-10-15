# Market Analytics — UI build handoff

## Mission

Build the **Market Analytics** page inside LYNX as the presentation layer for Karan's CHUCK Phase 2 Market Intelligence system.

Do not redesign LYNX. The new page must feel like it was always part of the existing product.

## Stable integration points already created

- Navigation label: **Market Analytics**
- Browser route: `/market-analytics`
- Route component: `src/features/karan/market-analytics/page.tsx`
- Dedicated build surface: `src/features/karan/market-analytics/workspace.tsx`
- Feature root DOM id: `market-analytics-root`
- Feature marker: `data-lynx-feature="market-analytics"`
- Backend integration namespace reserved for this work: `/api/chuck/*`
- Server-side connector folder: `src/integrations/chuck-phase2/`

The UI-building chat should primarily work inside:

`src/features/karan/market-analytics/`

Create subfolders such as:

```
market-analytics/
  page.tsx
  workspace.tsx
  components/
  hooks/
  lib/
  types.ts
```

Do **not** move Domain Engine code into this folder.

---

## Files the UI-building chat should NOT change

Unless Karan explicitly asks for an integration-level change, do not modify:

- `src/components/app-layout.tsx`
- `src/App.tsx`
- `src/worker.ts`
- `wrangler.jsonc`
- existing Domain Engine pages/components
- existing Prospecting, Clients, Campaigns, Suppression, QBO or Analytics pages
- global theme tokens in `src/styles/globals.css`

The navigation and route are already wired. Build inside the provided block.

---

## Existing LYNX visual language

The screenshot and current source establish a restrained, compact B2B operations interface.

### Typography

- Font: Geist Variable
- Mono: Geist Mono Variable
- Main page/body copy: mostly 12–13 px
- Section titles: compact, semibold
- Avoid oversized marketing-style headings

### Surfaces

Light theme:
- page background: `#f7f7f5`
- cards: white
- primary text: `#1c1917`
- primary dark action: `#292524`
- border: `#e7e5e4`
- muted text: `#78716c`

Dark mode is already tokenized. Use Tailwind theme classes rather than hard-coded new colors.

Preferred classes:
- `bg-background`
- `bg-card`
- `text-foreground`
- `text-muted-foreground`
- `border-border`
- `bg-muted`
- `bg-primary`
- `text-primary-foreground`

### Geometry

- thin 1 px borders
- radius generally `rounded-md` or `rounded-lg`
- compact spacing
- cards should look functional, not decorative
- avoid excessive shadows
- no gradients
- no glassmorphism inside the page
- no giant sidebar
- do not replace the existing floating bottom dock

### Interaction style

LYNX is an internal operations product:
- information-dense
- fast scanning
- clear status
- tables and evidence over decorative visuals
- subtle hover states
- obvious empty/loading/error states

---

## Recommended Market Analytics page structure

The page should remain a **single LYNX route** rather than a second application.

### A. Page overview / context row

Immediately beneath the existing LYNX PageHeader.

Suggested controls:
- Market
- Region
- Lookback window
- Signal-type filter
- optional research/job selector

Keep controls compact and aligned horizontally on desktop.

Do not expose internal API credentials.

### B. KPI strip

Use 4–5 compact cards. Examples:

- Research status
- Evidence items
- Sources represented
- Signals identified
- Last updated

Important: render only real values returned by the backend. Until a metric exists, use an explicit empty state such as `—` or `Not available`; do not invent sample production numbers.

### C. Market Signal Landscape

Primary analysis area.

CHUCK Phase 2 currently defines these signal families:

- demand
- capacity
- supply
- cost
- policy
- technology
- risk
- confidence_context

Display them as compact rows/cards with:
- signal type
- evidence count
- direction/status when real analysis supports it
- confidence/certainty when available
- last evidence timestamp

Do not infer bullish/bearish labels in the frontend.

### D. Evidence / Source panel

Evidence is central to Phase 2.

For each evidence item, design for:
- summary
- certainty
- claim type
- publisher
- canonical source URL
- published timestamp
- captured timestamp

The UI should make it obvious that conclusions are evidence-backed.

### E. Research job/status area

A compact job/status section can expose:
- market
- region
- question
- state
- created/updated timestamps
- research plan
- audit history

Do not build an unrestricted Create Research button yet.

CHUCK Phase 2 Part 1 is intentionally bounded/frozen and ordinary job creation is disabled. The existing POST job route only supports a guarded synthetic acceptance window.

### F. System readiness

Small operational status card:
- API health
- DB schema readiness
- acceptance mode/status if authorized
- connector state

This should be secondary, not the dominant page.

---

## Current CHUCK Phase 2 API reality

Source of truth remains:

`KaranBarua01/CHUCK -> phase2-market-intelligence/`

Current API Worker:

`chph2-mi-api`

Current public endpoint:
- `GET /health`

Current authenticated capabilities include:
- `GET /v1/system/db-status`
- `GET /v1/system/acceptance-status`
- `GET /v1/research/jobs/:id`
- `GET /v1/research/jobs/:id/evidence`
- `GET /v1/research/jobs/:id/audit`
- `POST /v1/research/jobs/:id/cancel`
- guarded `POST /v1/research/jobs`

There is currently **no general list-all-jobs endpoint** in the frozen Part 1 API.

If the UI needs additional data, do not fake it and do not query the Phase 2 D1 database directly from the browser. Add the required read endpoint in the CHUCK repository first.

---

## How LYNX should consume CHUCK

The browser should call:

```
/api/chuck/...
```

The intended server path is:

```
Market Analytics UI
        |
        v
LYNX /api/chuck/*
        |
        v
Cloudflare Service Binding
        |
        v
chph2-mi-api
        |
        v
MI_DB
```

Do not put `MI_API_TOKEN` in React, browser storage, Vite public variables, or network-visible query parameters.

Authentication to CHUCK must remain server-side.

The connector skeleton already exists at:

`src/integrations/chuck-phase2/server.ts`

It is intentionally dormant until the current production LYNX Worker source is synchronized with GitHub.

---

## Build contract for the next chat

Use this instruction verbatim if useful:

> You are building only the Market Analytics feature inside the existing LYNX React/Vite application. The route and bottom-dock button already exist. Work inside `src/features/karan/market-analytics/`, primarily `workspace.tsx` and new child components. Preserve the existing LYNX Geist typography, compact spacing, white/neutral cards, thin borders, theme tokens, PageHeader and floating bottom dock. Do not redesign or modify Domain Engine. Do not touch `src/worker.ts`, `wrangler.jsonc`, `src/App.tsx`, or `src/components/app-layout.tsx` unless explicitly instructed. Use real CHUCK Phase 2 data only through the reserved `/api/chuck/*` connector; never expose `MI_API_TOKEN` to the browser and never query D1 directly from React. Current Phase 2 is a frozen Part 1 foundation, so do not fabricate live market signals or enable unrestricted research creation. Build loading, empty, error and disconnected states first, then evidence-backed analytics components that can accept real API data later.

---

## Acceptance criteria for the page

A Market Analytics build is acceptable when:

1. It visually belongs to the current LYNX product.
2. Existing Domain Engine routes remain untouched.
3. The bottom dock still works.
4. `/market-analytics` renders independently.
5. No secrets reach the browser.
6. No fake production analytics are shown as real.
7. Empty/disconnected states look intentional.
8. Evidence provenance is visible when evidence exists.
9. New backend requirements are implemented in CHUCK, not embedded into the LYNX frontend.
10. Karan can continue Phase 2 development in CHUCK without Humayun needing to modify that backend.

---

## BUILD_10S implementation checkpoint (source-only; 2026-10-15)

The current LYNX `main` routed `/market-analytics` to a blank component even though the SIR bottom dock already displayed **Market Analytics**. The native presentation page is implemented within the Karan-owned feature folder in **draft PR #11**:

- [Source-only LYNX PR #11](https://github.com/khalidhumayun99-droid/lynx/pull/11)
- [Initial code feature SHA](https://github.com/khalidhumayun99-droid/lynx/commit/4daffc9d0822d6b7081820636a718aed05e05e75)
- [Passing CI 38741055765](https://github.com/khalidhumayun99-droid/lynx/actions/runs/38741055765) — **SUCCESS**, full TypeScript/Vite build plus negative offline-report import tests, without deployment.

The new React view reuses the shared `PageHeader`, existing dock, theme tokens and `market-analytics-root`. It has Overview, Evidence, Research queue, Human activity and Blockers, a strictly labeled FICTIONAL illustration, and inert browser-local original BUILD_10N report viewing. Files are rejected if they claim publisher-byte authentication, source approvals, a market verdict, model calls or production writes. The underlying source/market truth still belongs to CHUCK.

**Source-only code CI is not human visual approval and is not a production deployment.** The live LYNX Worker may be newer than GitHub `src/worker.ts` and could be overwritten by a full deployment. Do not merge/deploy until the LYNX/Domain Engine owner reviews the diff, confirms production source parity, and obtains separate deployment authorization. No CHUCK data collection, API connection, new Cloudflare spend, actual market conclusion or Phase 2 completion-percentage increase is implied.

Next safe step: review the draft UI PR and preview it in a non-production development environment; then decide whether to integrate original 10K/10M forms inside this native LYNX page after design feedback. Preserve all current restrictions.
