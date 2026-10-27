# COE OPS — automatic company-email access

## Result for employees

Open `https://lynx.injindiaops.workers.dev/COEOps`, authenticate using an `@insidejobsales.com` company account if Cloudflare Access asks, and the sheet table loads automatically. Employees must **never** enter a Worker URL or API key. Opening another tab or refreshing reuses the Cloudflare Access login session, subject to session expiry.

## Architecture and authorization

Browser -> same-origin LYNX `/api/coe-ops/*` -> verify signed Cloudflare Access JWT (issuer, audience, expiry) -> verify that the **signed JWT's email** ends with exactly `@insidejobsales.com` -> LYNX server-side `COE_OPS_API_KEY` plus private **`COE_OPS_API` service binding** -> existing `coe-ops-api` Worker -> existing `coecleanerdb.coe_ops_sheets` table.

The LYNX Worker calls `coe-ops-api` through `env.COE_OPS_API.fetch(...)` inside Cloudflare. It must not fetch the other Worker's public `workers.dev` address.

The LYNX SIR/SDR workspace selector is **not authentication**. The gateway denies missing/invalid Access JWTs even if the page HTML is publicly reachable. Do not disable or bypass these checks. Domain authorization gives access to all *verified* email identities at the company domain, not to an arbitrary entered string.

## Cloudflare administrator setup (one time, no employee keys)

1. In **Cloudflare Zero Trust > Access controls > Applications**, create a **Self-hosted** Access application for COE OPS only, not for the entire LYNX Worker. Configure **both** the COE OPS page URL and the API route (under the **same application/AUD**, using multiple public destinations if supported):
   - `lynx.injindiaops.workers.dev/COEOps`
   - `lynx.injindiaops.workers.dev/api/coe-ops/*`
   - For testing a preview alias, also cover `coeops-stage-lynx.injindiaops.workers.dev/COEOps` and `coeops-stage-lynx.injindiaops.workers.dev/api/coe-ops/*` under that same application.
   - Note: `/api/coe-ops/*` does not automatically include `/api/coe-ops`. The Worker deliberately has no useful handler on that parent URL.
   - Do not accidentally apply Access to all LYNX paths or the separate `coe-ops-api` Worker, which could disrupt existing services. Verify path coverage.
2. Add an **Allow** policy with **Include > Emails ending in > `@insidejobsales.com`**. Everyone else remains denied. Configure your company identity provider or one-time email PIN; choose an appropriate session duration. Do not add an `Everyone` bypass or permissive policy.
3. Open the Access application's settings and copy its **Application Audience (AUD) tag**; also note your team domain `https://YOUR-TEAM.cloudflareaccess.com`. The Access app protects the browser route and provides a signed `Cf-Access-Jwt-Assertion` header for verification by the Worker.
4. In **Workers & Pages > lynx > Settings > Variables and Secrets**, configure these three **server-only** secrets in the LYNX Worker, ensuring they are available to a newly uploaded version:
   - `COE_OPS_ACCESS_TEAM_DOMAIN`: exact team URL such as `https://YOUR-TEAM.cloudflareaccess.com` (**not** your email domain)
   - `COE_OPS_ACCESS_AUD`: the app's exact AUD tag (**not** the team domain)
   - `COE_OPS_API_KEY`: the current Bearer key already used by the separate `coe-ops-api` Worker
   No `COE_OPS_ALLOWED_EMAILS` list is needed. The verified company-domain check is in the gateway source. Never commit secret values, put them in `VITE_*`, or ask teammates to type them.
5. Verify that `lynx` has a Service Binding named `COE_OPS_API` pointing to `coe-ops-api`, as declared in the repository `wrangler.jsonc`. The Cloudflare deployment binding summary must show it.
6. Rotate the original shared key if it appeared in screenshots or messages and update **both Workers' secrets** in a controlled sequence. If the key changes in only one Worker, the dashboard will temporarily fail to connect.

Cloudflare documentation:
- Access email-domain policy: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/common-policies/
- Worker Access path protection: https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- Signed JWT validation: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

## Rollout checks before any production update

- Open a **newly staged version** under the protected preview path using an authorized employee account; the ACRO sheet loads with no key prompt.
- Refresh and open another tab; sheets load without entering a credential.
- Sign in with an address **outside** `@insidejobsales.com`, or try anonymously: the API returns 403 / Access denial; no sheets are disclosed.
- Confirm a legitimate same-origin update succeeds and survives refresh; a cross-site mutation fails.
- Confirm a Worker without these settings fails **closed** (403 or 503), rather than fetching any data.
- Smoke-test Domain Engine, SDR Chat, Market Intelligence, and the live `coe-ops-api`.
- The existing database schema and records must remain unchanged.

A signed-in user may occasionally see their company's normal Cloudflare Access login/SSO prompt after session expiry. They will **never** need a technical API key.

## Existing pilot

The currently deployed UI may still ask for a key until the new keyless version is staged with proper Access configuration, tested and promoted. This document does **not** claim the new code is already live.
