/**
 * COE OPS: same-origin LYNX -> COE OPS Worker gateway.
 * No employee-facing API key. All requests require independently verified
 * Cloudflare Access JWT from an employee @insidejobsales.com identity.
 */
import { verifyAccessActor } from '../cqi/access-verify.ts'

export type CoeOpsEnv = {
  COE_OPS_API_KEY?: string
  COE_OPS_ACCESS_TEAM_DOMAIN?: string
  COE_OPS_ACCESS_AUD?: string
  COE_OPS_API?: Fetcher
}

const PREFIX = '/api/coe-ops'
const UPSTREAM = 'https://coe-ops-api.internal'
const REPLY_HEADERS = {
  'Cache-Control': 'no-store, private',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
function denied(status = 403) {
  return Response.json({ error: 'COE OPS employee access required.' }, { status, headers: REPLY_HEADERS })
}
function error(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: REPLY_HEADERS })
}
const EMPLOYEE_DOMAIN = '@insidejobsales.com'

/**
 * The JWT's email can only be used AFTER verifyAccessActor has validated its
 * signature, issuer, audience and expiry against the pinned Access application.
 * Bind the decoded email back to that verified actor's SHA-256 identity.
 * Do not accept a browser-supplied email header or unverified token claims.
 */
async function authorizedCompanyEmployee(request: Request, verifiedUserId: string): Promise<boolean> {
  try {
    const token = request.headers.get('Cf-Access-Jwt-Assertion') || ''
    const parts = token.split('.')
    if (parts.length !== 3 || !parts[1] || parts[1].length > 6000 ||
        !/^[A-Za-z0-9_-]+$/.test(parts[1])) return false
    const pad = '='.repeat((4 - parts[1].length % 4) % 4)
    const raw = atob(parts[1].replaceAll('-', '+').replaceAll('_', '/') + pad)
    const json = new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(raw, char => char.charCodeAt(0)),
    )
    const claims: unknown = JSON.parse(json)
    if (!claims || typeof claims !== 'object' || Array.isArray(claims) ||
        !('email' in claims) || typeof claims.email !== 'string') return false
    const email = claims.email.toLowerCase()
    if (!email.endsWith(EMPLOYEE_DOMAIN)) return false
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email))
    const hex = Array.from(new Uint8Array(digest)).slice(0, 16)
      .map(b => b.toString(16).padStart(2, '0')).join('')
    return verifiedUserId === 'U_' + hex
  } catch {
    return false
  }
}

export async function handleCoeOpsRequest(request: Request, env: CoeOpsEnv): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method.toUpperCase()
  if (url.search || !path.startsWith(PREFIX + '/')) return error(404, 'Not found.')
  const subpath = path.slice(PREFIX.length)
  const single = /^\/sheets\/[A-Za-z0-9._:-]{1,180}$/.test(subpath)
  const permitted = (method === 'GET' && subpath === '/sheets') ||
    (method === 'POST' && (subpath === '/sheets' || subpath === '/import')) ||
    (method === 'PUT' && single)
  if (!permitted) return error(405, 'Method or route not allowed.')
  // Cloudflare Access must be configured on the LYNX hostname. The
  // browser's "SIR" selection is not identity and grants no permissions.
  const actor = await verifyAccessActor(request, {
    CQI_ACCESS_TEAM_DOMAIN: env.COE_OPS_ACCESS_TEAM_DOMAIN,
    CQI_ACCESS_AUD: env.COE_OPS_ACCESS_AUD,
  })
  if (!actor || !(await authorizedCompanyEmployee(request, actor.userId))) return denied()
  const secret = env.COE_OPS_API_KEY
  if (typeof secret !== 'string' || secret.length < 32 || secret.length > 256 || !env.COE_OPS_API?.fetch) {
    return error(503, 'COE OPS server connection is not configured.')
  }
  if (method !== 'GET') {
    // Anti-CSRF: no cross-site form, fetch or browser-based write.
    if (request.headers.get('Origin') !== url.origin) return denied()
    const fetchSite = request.headers.get('Sec-Fetch-Site')
    if (fetchSite && fetchSite !== 'same-origin') return denied()
    if ((request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/json') {
      return error(415, 'JSON required.')
    }
    const length = Number(request.headers.get('content-length'))
    if (Number.isFinite(length) && length > 256_000) return error(413, 'Request too large.')
  }
  try {
    let body: string | undefined
    if (method !== 'GET') {
      body = await request.text()
      if (body.length > 256_000) return error(413, 'Request too large.')
      const parsed: unknown = JSON.parse(body)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return error(400, 'Expected a JSON object.')
    }
    const upstreamRequest = new Request(UPSTREAM + '/api' + subpath, {
      method,
      headers: {
        Authorization: 'Bearer ' + secret,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body }),
      redirect: 'error',
    })
    // Use the private Worker-to-Worker binding, never an external workers.dev fetch.
    const response = await env.COE_OPS_API.fetch(upstreamRequest)
    const length = Number(response.headers.get('content-length'))
    if (Number.isFinite(length) && length > 2_000_000) return error(502, 'COE OPS response exceeded limit.')
    const text = await response.text()
    if (text.length > 2_000_000) return error(502, 'COE OPS response exceeded limit.')
    const contentType = response.headers.get('content-type') || ''
    if (!contentType.toLowerCase().includes('application/json')) return error(502, 'COE OPS returned an unexpected response.')
    return new Response(text, {
      status: response.status,
      headers: { ...REPLY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
    })
  } catch {
    return error(502, 'COE OPS service unavailable.')
  }
}
