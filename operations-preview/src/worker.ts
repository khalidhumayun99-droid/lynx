/**
 * Dedicated preview host; NEVER deploys or mutates the existing 'lynx' Worker.
 * Only an explicitly configured office IP sees the preview frontend.
 * All Operations API calls reach a private service binding through the
 * existing fail-closed internal-secret gateway.
 */
import {
  handleOperationsRequest, isOperationsPath, operationsPilotAllowed,
  type OperationsPilotEnv,
} from '../../src/integrations/operations/private-gateway.ts'

interface PreviewEnv extends OperationsPilotEnv {
  ASSETS: Fetcher
}

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}

export default {
  async fetch(request: Request, env: PreviewEnv): Promise<Response> {
    // Applies to the HTML and static assets as well as API requests.
    if (!operationsPilotAllowed(request, env)) {
      // Temporary, non-sensitive preview diagnostics. Show only the requester's
      // own Cloudflare-observed IP and which access gate failed. Never disclose
      // the allowlist, shared secret, client records, or secret values.
      const observedIp = request.headers.get('CF-Connecting-IP')
      const hasAllowlist = Boolean(env.OPS_PILOT_ALLOWED_IPS?.trim())
      const denial = env.OPS_PILOT_ENABLED !== 'true'
        ? 'pilot-flag-not-true'
        : !observedIp
          ? 'connecting-ip-missing'
          : !hasAllowlist
            ? 'allowlist-empty'
            : 'ip-not-in-allowlist'
      return new Response('Operations preview is unavailable on this network.', {
        status: 403,
        headers: {
          ...headers,
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Ops-Preview-Denial': denial,
          'X-Ops-Preview-Your-IP': observedIp ?? 'unavailable',
        },
      })
    }

    const url = new URL(request.url)
    if (isOperationsPath(url.pathname)) {
      return handleOperationsRequest(request, env)
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers })
    }

    if (url.pathname === '/') {
      return Response.redirect(new URL('/operations', url), 302)
    }

    if (url.pathname === '/operations' || url.pathname === '/operations/') {
      const home = await env.ASSETS.fetch(
        new Request(new URL('/', request.url), { method: request.method }),
      )
      return new Response(home.body, {
        status: home.status,
        headers: { ...Object.fromEntries(home.headers), ...headers },
      })
    }

    // The isolated Vite bundle only needs hashed JS/CSS assets.
    if (url.pathname.startsWith('/assets/')) {
      return env.ASSETS.fetch(request)
    }

    // No other LYNX routes, backend bindings, or application modules are exposed.
    return new Response('Not found', { status: 404, headers })
  },
}
