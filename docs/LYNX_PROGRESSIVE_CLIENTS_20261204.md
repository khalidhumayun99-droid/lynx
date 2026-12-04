# LYNX Progressive Intelligence — client workspace pilot

Design reference: approved offline `lynx-progressive-intelligence.html` prototype (2026-12-04). Native UI implements the layout and interaction model, not the prototype's simulated storage, records, or permissions.

## Implemented in PR #210
- Desktop native Story navigation occupies the existing OG header, with labelled destinations; tablet/mobile retain the existing bottom dock. Login and legacy shell routes unchanged.
- For the existing PM, SDR, ATL and TL Account Intelligence scopes, `/story/clients` is the canonical landing route. Old `/story/account-intelligence` URLs redirect with their query. Existing client and campaign deep links retain their canonical identity and server-side gates.
- PM portfolio opens the compact snapshot, explicit operational and configuration attention signals, and customizable client register. Full performance and independent performance-table scope remain accessible through Portfolio performance. Period and scope controls are progressively disclosed. Counts use the existing DTO and calculation definitions; truncated meeting scope and unassessed targets remain labelled.
- Contextual collapsible rail on PM client and native client-campaign pages. Client directory only uses returned authorized clients; layout preference scoped to employee/role/browser. Client overview summarizes rather than repeats performance charts. Performance retains QBO evidence and trend; Operations retains meetings, assignments and timeline; Intelligence retains verified workbook source.
- Native Story campaign creator starts with client, name, planned launch date and direction/objective. Structured brief is optional at creation; the existing API stores the direction on the root and creates the same ten tasks. Existing structured-brief publication guard remains. Optional full brief uses original strict validation. The remaining classification and strategy are not fabricated. Full Brief sections progressively disclose targeting and targets. Default native campaign section is execution, with open tasks ordered by due date; technical storage details collapse.
- Existing campaign editor, notes, content revision history, evidence attribution and authorized Admin controls retained.

## Scope and limitations
This pilot does not implement the prototype's simulated deliverable validation as a production backend gate. Objective/hypothesis, ICP, research evidence, content readiness, approval and launch dependencies require a separate server-side contract and migration-free compatibility plan for historical tasks; no existing completions are rewritten. The actual task status API is unchanged. No new Worker, binding, database, migration, permission or business record. PM client pilot first; other roles retain their existing role-scoped client analytics while receiving canonical navigation. Client directory is only populated from existing authorized returned scope, not a new global client lookup. No cross-device preference sync.

## Release
Do not activate a feature-branch version. Follow the Cloudflare-first release policy: validate exact branch and authenticated browser flow, merge, build exact main, compare all existing bindings/runtime, retain rollback, promote only the exact successful main build. No production test mutations.
