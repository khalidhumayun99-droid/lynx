import { checkCqiConnection } from './integrations/cqi/diagnostics.ts'

interface Env {
  ASSETS: Fetcher
  DOMAIN_ENGINE: Fetcher
  CQI_ECHO?: Fetcher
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
