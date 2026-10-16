import { checkCqiConnection } from './integrations/cqi/diagnostics.ts'
import { handleSdrCqiRequest, type CqiSdrBridgeEnv } from './integrations/cqi/server-bridge.ts'
import { handlePublicCqiRequest } from './integrations/cqi/public-read.ts'
import { handleDomainEngineRoute } from './integrations/domain-engine/protected-route.ts'

interface Env extends CqiSdrBridgeEnv {
  ASSETS: Fetcher
  DOMAIN_ENGINE: Fetcher
  CQI_DIAGNOSTICS_TOKEN?: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)

    const domainEngineResponse = await handleDomainEngineRoute(request, env)
    if (domainEngineResponse) return domainEngineResponse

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
