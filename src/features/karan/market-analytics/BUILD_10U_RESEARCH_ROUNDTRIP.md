# BUILD_10U — Native LYNX offline research round-trip and review safety

**Date:** 2026-10-15
**Parent work:** Market Analytics PR #11 (native read-only 10N display), PR #13 (native BUILD_10T research entry).
**Branch:** `karan/lynx-market-intelligence-guided-offline`
**Product:** Existing SIR → Market Analytics → Market Intelligence. No separate website.
**Status:** Source-only, offline, pending owner visual review. Not deployed.

## Workflow available to an operator

1. Open LYNX Market Analytics in a **safe nonproduction build**.
2. Open **Build research** and choose a market, region, research question, selected angles, UTC snapshot and lookback; or choose **Resume saved 10K / 10M research**.
3. Create or resume a browser-memory-only research case.
4. Add operator-supplied or FICTIONAL source notes with original-family metadata, claimed dates, source roles and qualitative / reported / missing / suppressed measurement rules. Observations and original labels remain UNVERIFIED.
5. Review the recomputed overview, evidence, research queue, human activity and blockers in the native LYNX tabs.
6. Choose a task, enter a deferred/not-located/manual-inspection/conflict activity with the original source citation-pointer constraints. Selecting a previously reviewed task now restores the prior date, outcome, notes, limitations, next action and editable citation pointers instead of starting blank.
7. Explicitly **Download original 10K evidence** or **Download original 10M JSON** to save a reloadable input.
8. Reload or move to another browser and import one of those files to resume the source-of-truth evidence and task-linked activity locally. A result-only 10N report is **display-only**; it cannot be imported as editable 10K/10M input.

This is not a persistent cloud account, saved chat history, automatic publisher search or live market-intelligence collection.

## Security and data rules

- Import accepts only canonical filenames matching `*.operator-evidence-quality.json` (maximum **64 KiB**) or `*.operator-human-review.json` (maximum **256 KiB**). The file suffix must match the strict original input version, not arbitrary JSON.
- Original inputs are **validated through the accepted CHUCK BUILD_10K–10N core**. Imports fail closed on false approvals, invalid dates, old/mismatched task IDs, unsupported URLs and schema violations. The existing LYNX 10N display validator is an additional independent presentation gate.
- Validation completes before the previous local working case can be replaced; invalid imports preserve the prior case. When the operator chooses to import over an active case, the UI warns that the current unsaved data will be replaced.
- A user editing or removing source notes with already logged human reviews must explicitly confirm discarding those task-linked reviews. No stale review is silently attached to changed evidence.
- The current case context is locked while active; discard/replace explicitly to change market, region, signals, dates or lookback. A newly selected human task defaults to the original case as-of date rather than today's date.
- Only an explicit click prepares a browser Blob download; URL memory is revoked after the download is initiated. There is no `localStorage`, `sessionStorage`, network fetch, upload, model call, D1 call or external navigation from the new workflow.
- **Nine copied CHUCK source files** are pinned to accepted 10R commit `22c470ead272eff15cc72833fb60524f20fd299a`. Node security tests verify each exact upstream Git blob SHA-1. Updating those source modules requires separately reviewed parity changes and new tests, not manual edits to trust rules.
- Human-reported document checks and reported opposing statements are not independently verified facts. Market direction stays `NOT_ESTABLISHED`, publisher rights and source byte authenticity remain open, and collection/analyst/production writes stay disabled.
- The existing Cloudflare ~$5/month budget is a target, not a billing ceiling; this source-only change does not request additional resources.

## Source-only automated acceptance

`.github/workflows/market-analytics-validate.yml` runs:

- Existing BUILD_10S report/fictional sample negative tests.
- Existing BUILD_10T native entry and human-review tests.
- New BUILD_10U original 10K/10M export-import, historical-date, citation edit, forged approval, unsafe filename, size and version-rejection checks.
- SHA-1 blob parity for the nine accepted CHUCK 10R JavaScript modules.
- Full TypeScript and Vite build.

No workflow deploy step. Passing tests are engineering acceptance **only**, not real-browser usability, publisher authentication, independent research verification or Cloudflare source parity.

## Required nonproduction visual walkthrough before merge or deploy

- [ ] Desktop and narrow mobile viewport: open SIR → Market Analytics; five research view tabs and Build research remain usable alongside existing bottom dock.
- [ ] Start a fictional case, enter one fictional context note, and confirm visible **UNVERIFIED** status in all panels.
- [ ] Prepare task queue, log a deferred outcome and reopen the same task; confirm fields are retained.
- [ ] Export original 10K and 10M; reload, import each separately, and check research identity and task-linked activity.
- [ ] Select a malformed, oversized or forged file; previous case and current display must remain unchanged.
- [ ] Change source notes after a logged activity; cancel the warning and confirm nothing is lost.
- [ ] Verify that the existing SDR Chat client preview, SIR/Domain Engine routes and production Worker code were not changed.
- [ ] Record sanitized screenshots and a human reviewer decision.

**Still blocked:** LYNX production source/config parity and owner review; original publisher permissions and source authenticity; actual collection and real independent evidence; Part 3 synthesis. Do not merge into `main` or trigger a full-Worker deploy without separate owner review and explicit production authorization. Phase 2 Part 2 remains an estimated ~65%, Part 3 0%; this UX build alone does not increase real-source readiness.
