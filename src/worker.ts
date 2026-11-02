import { checkCqiConnection } from './integrations/cqi/diagnostics.ts'
import { handleSdrCqiRequest, type CqiSdrBridgeEnv } from './integrations/cqi/server-bridge.ts'
import { handlePublicCqiRequest } from './integrations/cqi/public-read.ts'
import { handleMarketIntelligenceRequest } from './integrations/market-intelligence/private-gateway.ts'
import type { MarketIntelligenceEnv } from './integrations/market-intelligence/authorization.ts'
import { handleOperationsRequest, isOperationsPath, type OperationsPilotEnv } from './integrations/operations/private-gateway.ts'

interface Env extends CqiSdrBridgeEnv, MarketIntelligenceEnv, OperationsPilotEnv {
  ASSETS: Fetcher
  DOMAIN_ENGINE: Fetcher
  CQI_DIAGNOSTICS_TOKEN?: string
}

// Keep this list explicit: new backend Workers can be connected independently.
const DOMAIN_ENGINE_ROUTES = new Set([
  '/api/domain-intel',
  '/api/domain-intel/batch',
  '/api/domain-intel/fields',
  '/api/domain-intel/export',
  '/api/verification-queue',
  '/api/health',
])

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)

    if (DOMAIN_ENGINE_ROUTES.has(pathname)) {
      return env.DOMAIN_ENGINE.fetch(request)
    }

    // Restricted no-login pilot. Private Worker service binding, never public forwarding.
    if (isOperationsPath(pathname)) return handleOperationsRequest(request, env)

    // MI-03: exact private Bremer read API. JWT, actor and client scope verified
    // inside the server gateway; never forward arbitrary API paths or writes.
    if (pathname.startsWith('/api/mi-private/')) {
      return handleMarketIntelligenceRequest(request, env)
    }

    // Operator-only, read-only ECHO readiness check. All other CQI routes remain disabled.
    if (pathname === '/api/cqi/diagnostics/ready') {
      return checkCqiConnection(request, env)
    }

    // No-login, read-only, PUBLIC-approved knowledge only. Strictly
    // separate from Access-gated /preview and /submit, which remain OFF.
    if (pathname === '/api/cqi/public/status' ||
        pathname === '/api/cqi/public/answer') {
      return handlePublicCqiRequest(request, env)
    }

    // CQI-07: exact API routes only; pilot OFF and Access JWT verification
    // are enforced inside this server-only handler, never in browser code.
    if (pathname === '/api/cqi/preview' || pathname === '/api/cqi/submit') {
      return handleSdrCqiRequest(request, env)
    }

    // Do not forward other APIs to Domain Engine.
    if (pathname.startsWith('/api/')) {
      return Response.json(
        { ok: false, error: 'API endpoint not configured.' },
        { status: 404 },
      )
    }

    return env.ASSETS.fetch(request)
  },
}
