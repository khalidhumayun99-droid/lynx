# COE OPS — no employee API key

## Goal

A teammate visits `/COEOps`, signs in with their company email through Cloudflare Access when necessary, and the sheet table loads automatically. Staff never sees, types, or stores a COE OPS API key.

## Server architecture

Browser -> LYNX same-origin `/api/coe-ops/*` -> verified Cloudflare Access JWT and employee email allowlist -> LYNX server-side `COE_OPS_API_KEY` -> existing `coe-ops-api` Worker -> existing D1 `coecleanerdb.coe_ops_sheets`.

The LYNX SIR/SDR picker is navigation, not authentication. Do not remove Access validation to make the interface appear to work.

## Required administrator configuration (one time)

1. Create a Cloudflare Access application covering the LYNX COE OPS routes (at minimum `/COEOps` and `/api/coe-ops/*`), configured to require eligible employees' email identity; verify its matching hostname/path coverage including static asset access. The backend remains deny-by-default even if a public page route accidentally remains visible.
2. Obtain the Cloudflare Access team domain (`https://<team>.cloudflareaccess.com`) and the exact application AUD tag from the Zero Trust dashboard.
3. In the **lynx** Worker's environment, configure the server secrets `COE_OPS_ACCESS_TEAM_DOMAIN`, `COE_OPS_ACCESS_AUD`, `COE_OPS_ALLOWED_EMAILS` (comma-separated verified employee email addresses) and `COE_OPS_API_KEY` (same key used by the existing `coe-ops-api` Worker). Treat all four as server-side config. Never use `VITE_` and never commit key values.
4. Because `wrangler.jsonc` declares `keep_vars: true`, confirm these secrets are retained during versions upload/promotion and in the preview environment. Do not promote until configured and tested.
5. Keep the existing separate `coe-ops-api` endpoint protected by its own Bearer-token check; restrict its public exposure where possible. Rotate any key previously shown in screenshots after updating both Workers.

## Checks before promotion

- Authorized employee can access the page and read the existing ACRO sheet with no input field.
- Page reload and a new browser tab load automatically after Access session is established.
- Unauthorized employee and anonymous callers get 403 or an Access login/denial, never sheet contents.
- POST/PUT from another origin fails, and legitimate same-origin writes still use conflict version checks.
- Confirm existing Domain Engine, MI, and SDR Chat routes still work.
- No live D1 schema migration is required.

## Operational notes

The end user may occasionally need to sign in to their **employee identity**, depending on Cloudflare Access session policy. They never need to supply a technical API key. The COE OPS API key is stored in the Worker server environment rather than localStorage or sessionStorage. A server-side key shared between Workers is still an interim integration credential; move to Cloudflare service-to-service authentication later if needed.
