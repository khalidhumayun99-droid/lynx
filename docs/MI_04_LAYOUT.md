# MI-04 — Permanent Market Intelligence navigation and source-only workspace

Status: React source implementation in LYNX; the shared production Worker and Cloudflare Access **have not** been deployed or activated as part of this step. Step 3 source only is not a substitute for real production identity authorization.

## The five main areas

| View | Shareable URL | Source state in Step 4 |
| --- | --- | --- |
| Overview | `/MarketIntelligence` | Descriptive workspace/navigation only. No fabricated metrics. |
| Internal Intelligence | `/MarketIntelligence/internal` | Access-controlled shell. No browser loading of private records. |
| External Intelligence | `/MarketIntelligence/external` | Existing offline authoring, import/export and Bremer public-source demo; no automatic upload. |
| What It Means to Us | `/MarketIntelligence/implications` | Explanation-only placeholder for evidence-linked verified assessments. No fabricated recommendations. |
| Evidence & Review | `/MarketIntelligence/evidence` | Explanation-only placeholder; no approval/mutation controls or invented review counts. |

## Compatibility and data retention

- `/market-analytics` remains the original direct link to the complete, unchanged CHUCK offline Market Analytics workspace; no legacy import/export or browser UI is removed.
- `/MarketIntelligence` is the canonical hub. All five views have direct URL routes and a permanent five-link navigation bar. The bottom LYNX navigation includes a dedicated Market Intelligence entry without removing Market Analytics, SDR Chat or Domain Engine.
- React keeps `MarketAnalyticsWorkspace` **mounted after the first visit to External Intelligence**, even while navigating other intelligence sections. This retains unsaved research in memory without enabling background uploads, persistent private storage or client-side authorization.
- The public-source Bremer pilot stays within existing `MarketAnalyticsWorkspace` (External Intelligence). Market-wide external authoring remains possible without a Bremer filter.
- Internal workspace sections never preload or cache private payloads. The shell intentionally does not use the STEP 3 protected endpoint until STEP 5 and approved Cloudflare Access configuration.
- A typed and route-restricted `lib/private-api.ts` is provided for later authorized reads. Its default behavior is `disabled` with **zero network calls**; it distinguishes `disabled`, `unauthorized`, `loading`, `empty`, `current`, `stale`, and `error` and never stores credentials or response contents.
- Unknown metrics display as not loaded or not connected, not zero. The current shell does not claim any real company/account metrics or approval state.
- The original application-level SIR workspace selector is **presentation only**, not authentication. Private CHUCK permissions are still enforced server-side by Step 3 and the owner must separately activate them.

## Scope and future work

- Step 5 will bind the existing authenticated read routes to meeting and assessment explorer components with truthful pagination and source links. Step 6 will add case event review and human-attributed decisions. Step 7 will add the approved shared external source library. Step 8 will cross-compare evidence and fit.
- No new Worker, R2 bucket, D1 database/table or paid LLM is added. No Cloudflare deployment, public secrets, automatic ingestion, background collection or mutations occur in MI-04.
- Existing live/source parity and production-owner review required before any LYNX deployment. The LYNX Worker deploy replaces the complete shared SIR/SDR Worker and cannot be treated as an isolated Market Intelligence rollout.

## Verification

1. Run dependency-free Node tests for `lib/intelligence-navigation.test.mjs` and `lib/private-api.test.mjs`.
2. Run existing `npm run build`, CQI/SDR shared-shell tests and the pre-existing Market Analytics offline/browser suite.
3. Run `tests/intelligence-hub-smoke.mjs` against the **local** Vite preview and Playwright Chromium (no production requests). It checks five links and deep links, keyboard activation, an unsaved fictional local research draft surviving navigation, legacy alias, mobile overflow and no private network calls. Fictional-only screenshots are saved as CI artifacts.
4. Run `wrangler deploy --dry-run` only; **do not deploy**.