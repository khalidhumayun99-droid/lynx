# Domain Engine — UI & Feature Handoff

> Functional reference for management, engineering, and operations.

## Purpose
Domain Engine is an internal prospecting intelligence application intended to become the central control point for checking, classifying, deduplicating, suppressing, and storing domains generated during daily prospecting.

**Architecture direction:** `React UI -> Cloudflare Worker API -> Domain Engine logic -> Cloudflare D1`

## Primary workflow
`Prospect domains -> Paste -> Normalize / validate -> Run Domain Check -> Check internal sources -> Classify -> Review / approve -> Add to campaign/history`

## Navigation dock
- **Dock arrow** — Bottom-center control. Expands the navigation upward and collapses it again.
- **New Run** — Starts a fresh domain-checking session.
- **History** — Intended to show previous runs and allow audit/reopen.
- **Clients** — Intended to provide client-level account/domain intelligence.
- **Campaigns** — Intended to provide campaign-specific domain intelligence.
- **Suppression** — Intended to manage DNP / blocked domains centrally.
- **QBO** — Intended to review/reconcile QuickBooks customer matches.
- **Analytics** — Intended to report prospecting performance and quality metrics.

## New Run
### Client selector
Sets the client context for the run.

### Campaign selector
Sets the prospecting campaign under the selected client.

### Domain input
Accepts pasted domains, URLs, and email addresses separated by newlines, spaces, or commas. UI currently communicates a maximum of 5,000 entries.

### Parsing metrics
- **Pasted** — Raw entries detected.
- **Valid** — Usable domains ready to check.
- **Dupes** — Duplicate domains within the pasted batch.
- **Invalid** — Entries that cannot be parsed into valid domains.
- **Normalized** — Entries that required cleanup.

### Buttons and shortcuts
- **Normalize** — Replaces the input with the cleaned domain list.
- **Clear** — Clears the current input and input-related errors.
- **Run Domain Check** — Primary action; starts classification for the valid domain set. The button displays the valid-domain count.
- **Ctrl/Cmd + Enter** — Keyboard shortcut for Run Domain Check.
- **Checking domains…** — Loading state while a run is pending.

## Run Context panel
- **Client** — Current client.
- **Campaign** — Current campaign.
- **Product** — Product/category associated with the campaign.
- **Dedupe scope** — Currently represented as `Global, all clients`.

## Checked Against panel
- **Client account history** — Intended to detect previously seen accounts/domains.
- **Suppression (DNP)** — Intended to detect blocked/suppressed domains.
- **QBO customers** — Intended to detect existing customer matches.
- **Industry enrichment** — Intended to support industry/product/process/material/commodity classification.
- **Health/sync indicator** — Intended to show real source health and freshness after backend integration. Current values are mock UI data.

## Recent Runs
Shows run ID, campaign, date/time, total domains, new domains, and new-domain percentage. Future behavior should allow opening the historical run.

## Results KPIs
- **Total Checked** — Total processed domains.
- **New** — Domains not found in relevant existing/suppression/customer sources.
- **Existing** — Domains already known in Domain Engine history/account data.
- **DNP** — Suppressed domains.
- **QBO** — Customer-record matches requiring review.

Each KPI card is also a results filter.

## Results toolbar
- **Status tabs** — All / New / Existing / DNP / QBO.
- **Search** — Searches domain, previous client, industry, and product.
- **Industry filter** — Filters to an industry present in the current results.
- **Visible result counter** — Shows filtered count vs total.
- **Export** — Exports the currently visible/filtered rows to CSV.
- **Add all new** — Bulk action intended to add all eligible NEW domains to the selected campaign.

## Results table
- **Domain** — Normalized domain; opens the website.
- **Status** — NEW / EXISTING / DNP / QBO.
- **Previous Client** — Where the domain was seen before.
- **Last Touched** — Most recent historical touch date.
- **Notes** — Supporting account/prospect history context.
- **Industry** — Mapped industry or Unclassified.
- **Product** — Mapped product/product group.

## Row actions
- **Add to campaign** — NEW only; future backend version persists the association.
- **Suppressed** — DNP rows; Add is intentionally unavailable.
- **Review QBO** — Opens/should open customer context for review.
- **Open account** — Opens/should open known-account history.

## Empty states
- **Ready for your first run** — Shown before results exist.
- **No matching domains** — Shown when filters/search produce zero visible results.

## Visual status system
The application uses a neutral graphite/stone visual system. Color is reserved for operational meaning:
- **Green** — New
- **Slate** — Existing
- **Red** — DNP
- **Amber** — QBO

## Current stack
- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- shadcn/ui
- Lucide icons
- React Router
- Geist / Geist Mono
- Hosting target: Cloudflare Workers
- Database target: Cloudflare D1

## Working in the frontend now
Navigation/dock behavior, client/campaign selection, parsing, validation, normalization, within-input duplicate detection, invalid-input detection, keyboard shortcut, KPI filtering, results search, industry filtering, CSV export, add-state UI, status filtering, responsive UI, domain links, and empty states.

## Requires backend/database integration
Real master-domain lookup, cross-client dedupe, DNP lookup, QBO matching, run history, persistence, campaign writes, real client/campaign data, source health, sync timestamps, recent runs, account records, industry/product mapping, analytics, authentication, and user attribution.

## North-star end state
Domain Engine should answer:

> **What do we already know about this company, can we prospect it, for which client/campaign does it make sense, and what should happen to it next?**

Long term, it should become the prospecting intelligence layer between prospect generation and downstream enrichment/outreach, with reusable intelligence across clients, campaigns, industries, products, materials, manufacturing processes, and commodity mapping.

## Demo / handoff guidance
- Clearly distinguish frontend behavior from backend-dependent behavior.
- Do not present mock source counts, recent runs, source health, or classifications as production data before Worker/D1 integration.
- Preserve explainability in the backend phase: users should understand why a domain received its status and what action is available next.
