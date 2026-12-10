#!/usr/bin/env bash
# Cloudflare builds validate the exact Git commit before any version upload.
# Preserve the existing production build checks for both branch and main builds.
set -euo pipefail
npm ci
npm run test:championship
npm run test:championship:performance
npm run test:championship:clients
npm run test:championship:ops
npm run test:championship:race
node --experimental-strip-types --test src/integrations/sagi/gateway.test.mjs
npm run build
npm run verify:release-assets
npx wrangler deploy --dry-run --config wrangler.jsonc
