# LYNX Operations Hub — isolated dashboard preview

This is a separate Cloudflare Worker: **`lynx-operations-preview`**. It uses the existing LYNX Operations UI source but creates its **own** standalone frontend bundle and publishes it independently. **It never deploys the existing `lynx` Worker or modifies CHUCK.**

## Architecture

`lynx-operations-preview` serves a standalone frontend (built from `src/features/operations/page.tsx`) and forwards only `/api/operations/*` through a private Cloudflare service binding to the already deployed `lynx-operations-api`. The preview has no D1 connection of its own. The private backend remains the only Worker accessing `coe_workbooks`, `ops_account_mapping` and `ops_sheet_tracking`.

The frontend, CSS and API are **blocked unless** the preview Worker has `OPS_PILOT_ENABLED=true`, an allowlist of actual office public IP addresses, and the correct shared secret. Static HTML and JS are protected too; there is no open dashboard or fallback unprotected route. The preview does not serve Domain Engine, Market Intelligence, SDR Chat or CHUCK APIs.

## Preview-only deployment

The GitHub Actions workflow **Deploy Operations Hub Preview (isolated)** automatically runs after this folder and its deployment workflow are first merged into `main`, or can be invoked manually. It explicitly deploys only the `operations-preview/wrangler.jsonc` target, `lynx-operations-preview`. The existing `Deploy LYNX` workflow is **not** called.

The new Worker is intentionally **disabled** until you set these production settings in **Cloudflare → Workers & Pages → lynx-operations-preview → Settings → Variables and Secrets**:

| Key | Type | Value |
| --- | --- | --- |
| `OPS_PILOT_SHARED_SECRET` | **Secret** | Exactly the same secret currently on `lynx-operations-api`. Don't post it in chat or GitHub. |
| `OPS_PILOT_ALLOWED_IPS` | Variable | Trusted office/VPN public IPv4 addresses, comma-separated. Do not use 0.0.0.0/0. |
| `OPS_PILOT_ENABLED` | Variable | `true` only after both settings above are configured. |

Because `keep_vars=true` is set and the source has no `vars`, these dashboard settings survive future preview deployments.

After enabling, open the Worker URL displayed in the successful GitHub/Cloudflare deployment (normally `https://lynx-operations-preview.<account-subdomain>.workers.dev/operations`). IP mismatch returns 403. No employee login is used yet; **all approved-network users can view and edit the Operations pilot**, so this is for controlled review only.

## Testing

CI validates isolation, no-public-API behavior, a Worker dry run, and an actual Chromium dashboard roundtrip with fictional sample records. Real workbook records are not read in tests. Local commands:

```sh
npm ci
npm run typecheck
node --experimental-strip-types --test operations-preview/tests/worker.test.mjs
npx vite build --config operations-preview/vite.config.ts
npx wrangler deploy --config operations-preview/wrangler.jsonc --dry-run
```

Do **not** run `npx wrangler deploy` with the repository's default config for this preview. That default config targets the production `lynx` Worker.

## Rollout and future cleanup

When the Operations Hub is approved, separately plan a careful LYNX Worker release. No change to the original LYNX Worker is required to use this preview. Turn the preview off by setting `OPS_PILOT_ENABLED=false` or removing its approved IPs. Individual authentication and permissions will be added later through Cloudflare Access.
