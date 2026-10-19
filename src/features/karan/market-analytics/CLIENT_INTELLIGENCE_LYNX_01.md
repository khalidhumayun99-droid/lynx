# LYNX Client Intelligence — Bremer public-source pilot

**Status:** Source-only feature branch. Review PR CI before acceptance. No production deployment.
**Date:** 2026-10-19. **Route:** existing /MarketIntelligence (and /market-analytics alias).
**Purpose:** Demonstrate Jithin's client-specific use cases without replacing CHUCK's nationwide market-intelligence core.

## Boundaries and exact source provenance

- Added **Client intelligence** inside the existing Market Analytics tab strip. This is a native
  React presentation component, not an iframe, second app or new Cloudflare Worker.
- The code imports the exact CHUCK public-source client fit engine from
  KaranBarua01/CHUCK at source commit
  cfe0838c70f0c3b8eea94d2bf0da275dfca781b5.
  Git blob SHA1: clientIntelligence.js = 6e47d1a3d3e4b95d14f287e116069309fdecb8cd.
- Public example data pinned to exact CHUCK source snapshot:
  bremer-public-pilot.v1.json SHA1 = 34e8adf5d9560224acbd7f91da98ed0bea3d75c9.
- A local Node test checks the exact Git blob SHA-1 for both files on every Market Analytics
  PR validation. Do not hand-edit the matching rules or public snapshot in LYNX:
  update/test CHUCK first, then explicitly review/replace with new SHA pins.
- This is *public-only data*: Bremer's published capabilities and public announcements
  from GEA, Vermeer and Rehlko. The claims are company publisher statements, NOT
  evidence of Bremer-suitable procurements, buying intent or Qualified Business Opportunities.
- No InsideJobOS client onboarding private fields, past QBO detail, Circle notes,
  NDA-covered RFQs/POs, buyer contacts, or pricing are committed or uploaded.
- User should not be asked to paste restricted data into this demonstration.
- No search, AI call, publisher fetch, D1 write, internal API connection or paid operation is
  executed by the new client tab. External publisher links open only on explicit user clicks.
- Existing research UI and its nine pinned CHUCK 10R files are unchanged.
  Production source/bindings are untouched; no CI workflow deploys this feature.
- Missing campaign history is displayed as **no recommendation**.
  A company expansion is displayed as **research lead, not QBO**.
  Known incompatible materials and production processes veto campaign overlap.

## Visual walkthrough (feature branch, no production deploy)

1. Open the local LYNX site at /MarketIntelligence.
2. Switch to **Client intelligence**. The public Bremer profile should load without a 10N report.
3. Confirm *3* public company research leads and *0* QBOs.
4. Select GEA, Vermeer or Rehlko. Review the exact dated publisher citation,
   analyst hypothesis, unknown buyer requirements, technical-fit research questions,
   provisional GTM direction, unavailable campaign verdict and sourced SDR prompt.
5. Use First/Later/Watch priority filters. Selecting a card changes the right-hand dossier.
6. Switch back to Overview/Build research: original offline research controls and state remain.
7. Verify desktop and narrow mobile view; inspect local Chromium screenshot artifacts.
8. Do not click production Deploy without shared LYNX owner review, source parity
   and separately scoped authorization.

## Source-only tests

The Market Analytics PR workflow runs:
- offline workspace/input tests (unchanged)
- new client-intelligence.test.mjs (exact CHUCK source hashes, no-false-QBO,
  no-invented-campaign, technical mismatch veto, date/citation and UI safety checks)
- full TypeScript/Vite build
- local Chromium browser smoke with a Bremer tab interaction/screenshot and no
  unauthorized API or remote requests.

## Next steps after review

For Jithin's use cases, supply *authorized, non-confidential* campaign metadata
(names/industry/process only), validate real buyer need before assigning a QBO,
and introduce future authorized client-profile data through the separately reviewed
server-side LYNX gateway. That work is NOT included in this first integration PR.
