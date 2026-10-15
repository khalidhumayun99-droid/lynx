import { checkCqiConnection } from './integrations/cqi/diagnostics.ts'
import { handleSdrCqiRequest, type CqiSdrBridgeEnv } from './integrations/cqi/server-bridge.ts'
import { handleSdrCqiSession } from './integrations/cqi/access-session.ts'

interface Env extends CqiSdrBridgeEnv {
  ASSETS: Fetcher
  DOMAIN_ENGINE: Fetcher
  CQI_DIAGNOSTICS_TOKEN?: string
}

// Keep this list explicit: new backend Workers can be connected independently.
const DOMAIN_ENGINE_ROUTES = new Set([
  '/api/domain-intel',
  '/api/verification-queue',
  '/api/health',
])

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)

    if (DOMAIN_ENGINE_ROUTES.has(pathname)) {
      return env.DOMAIN_ENGINE.fetch(request)
    }

    // Operator-only, read-only ECHO readiness check. All other CQI routes remain disabled.
    if (pathname === '/api/cqi/diagnostics/ready') {
      return checkCqiConnection(request, env)
    }

    // Optional browser Access login; same application audience as the two
    // private question APIs. Feature OFF returns 404 as before.
    if (pathname === '/api/cqi/session') {
      return handleSdrCqiSession(request, env)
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
