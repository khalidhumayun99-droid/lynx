/**
 * COE OPS: same-origin LYNX -> COE OPS Worker gateway.
 * No employee-facing API key. All requests require independently verified
 * Cloudflare Access JWT and explicit permitted actor IDs.
 */
import { verifyAccessActor } from '../cqi/access-verify.ts'

export type CoeOpsEnv = {
  COE_OPS_API_KEY?: string
  COE_OPS_ACCESS_TEAM_DOMAIN?: string
  COE_OPS_ACCESS_AUD?: string
  COE_OPS_ALLOWED_EMAILS?: string
}

const PREFIX = '/api/coe-ops'
const UPSTREAM = 'https://coe-ops-api.injindiaops.workers.dev'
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
async function authorizedActor(env: CoeOpsEnv, userId: string): Promise<boolean> {
  const raw = env.COE_OPS_ALLOWED_EMAILS
  if (!raw || raw.length > 8192) return false
  const emails = raw.split(',').map(x => x.trim().toLowerCase()).filter(Boolean)
  if (!emails.length || emails.length > 100 || emails.some(x => !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(x))) return false
  for (const email of emails) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email))
    const id = 'U_' + Array.from(new Uint8Array(bytes)).slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('')
    if (id === userId) return true
  }
  return false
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
  if (!actor || !(await authorizedActor(env, actor.userId))) return denied()
  const secret = env.COE_OPS_API_KEY
  if (typeof secret !== 'string' || secret.length < 32 || secret.length > 256) {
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
    const response = await fetch(UPSTREAM + '/api' + subpath, {
      method,
      headers: {
        Authorization: 'Bearer ' + secret,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body }),
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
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
