/**
 * CQI-07: fail-closed validation of Cloudflare Access application JWTs.
 * LYNX uses Worker Static Assets: ctx.access is not forwarded to its user Worker.
 * The asserted email/header is NEVER trusted before RS256 + iss/aud/time checks.
 *
 * Deliberately dependency-free: native WebCrypto (RSASSA-PKCS1-v1_5/SHA-256).
 * Review before activation; Cloudflare Access must additionally protect CQI URLs.
 * https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
 */
export type AccessConfiguration = {
  CQI_ACCESS_TEAM_DOMAIN?: string
  CQI_ACCESS_AUD?: string
}

export type VerifiedSdrActor = {
  // ECHO policy key is "T_LYNX:U_<32-hex>"; no email/identity crosses to ECHO.
  userId: string
  teamId: 'T_LYNX'
  channelId: 'C_SDR_CHAT'
  threadId: string
  policyKey: string
}

type JwtHeader = { alg?: unknown; kid?: unknown; crit?: unknown; jwk?: unknown; jku?: unknown }
type JwtClaims = {
  iss?: unknown; aud?: unknown; exp?: unknown; nbf?: unknown; iat?: unknown;
  email?: unknown
}
type Jwk = {
  kty?: unknown; kid?: unknown; alg?: unknown; use?: unknown;
  n?: unknown; e?: unknown
}

const TEAM_PATTERN = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/
const B64URL = /^[A-Za-z0-9_-]+$/
const MAX_TOKEN_LENGTH = 8192

function decodePart(encoded: string): unknown {
  if (!encoded || encoded.length > 6000 || !B64URL.test(encoded)) throw Error('Malformed JWT')
  const pad = '='.repeat((4 - encoded.length % 4) % 4)
  const raw = atob(encoded.replaceAll('-', '+').replaceAll('_', '/') + pad)
  const bytes = Uint8Array.from(raw, char => char.charCodeAt(0))
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

function bytes(encoded: string): Uint8Array {
  if (!encoded || encoded.length > 3000 || !B64URL.test(encoded)) throw Error('Malformed signature')
  const pad = '='.repeat((4 - encoded.length % 4) % 4)
  const raw = atob(encoded.replaceAll('-', '+').replaceAll('_', '/') + pad)
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}

function validIdentity(email: unknown): email is string {
  return typeof email === 'string' && email.length <= 254 &&
    /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)
}

async function stableActor(email: string): Promise<VerifiedSdrActor> {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.toLowerCase()))
  const key = Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('')
  const userId='U_'+key.slice(0,32)
  return {
    userId,teamId:'T_LYNX',channelId:'C_SDR_CHAT',
    threadId:'thread_'+key.slice(0,32),
    policyKey:'T_LYNX:'+userId
  }
}

/**
 * Returns null for *every* missing/malformed/unverifiable token.
 * No fallback to the untrusted email header, cookie, or client-supplied actor.
 */
export async function verifyAccessActor(
  request: Request,
  env: AccessConfiguration,
  fetchKeys: typeof fetch = fetch,
): Promise<VerifiedSdrActor | null> {
  const issuer=env.CQI_ACCESS_TEAM_DOMAIN
  const audience=env.CQI_ACCESS_AUD
  if (typeof issuer !== 'string' || !TEAM_PATTERN.test(issuer) ||
      typeof audience !== 'string' || !/^[A-Za-z0-9_.:-]{16,128}$/.test(audience)) {
    return null
  }
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!jwt || jwt.length > MAX_TOKEN_LENGTH) return null

  try {
    const parts = jwt.split('.')
    if (parts.length !== 3) return null
    const header = decodePart(parts[0]) as JwtHeader
    const claims = decodePart(parts[1]) as JwtClaims
    if (!header || typeof header !== 'object' || Array.isArray(header) ||
        header.alg !== 'RS256' || typeof header.kid !== 'string' ||
        !/^[A-Za-z0-9_.-]{1,128}$/.test(header.kid) ||
        header.crit !== undefined || header.jwk !== undefined ||
        header.jku !== undefined) return null
    if (!claims || typeof claims !== 'object' || Array.isArray(claims)) return null
    const now = Math.floor(Date.now()/1000)
    if (claims.iss !== issuer ||
        !(claims.aud === audience ||
          (Array.isArray(claims.aud) && claims.aud.includes(audience))) ||
        typeof claims.exp !== 'number' || !Number.isSafeInteger(claims.exp) ||
        claims.exp <= now ||
        typeof claims.iat !== 'number' || !Number.isSafeInteger(claims.iat) ||
        claims.iat > now + 30 ||
        (claims.nbf !== undefined && (
          typeof claims.nbf !== 'number' ||
          !Number.isSafeInteger(claims.nbf) || claims.nbf > now + 30
        )) ||
        !validIdentity(claims.email)) return null

    // URL is derived exclusively from a validated, configured Access team
    // domain, not from untrusted JWT claims. Never follow JWT key URLs.
    const keysResponse = await fetchKeys(issuer+'/cdn-cgi/access/certs',{
      method:'GET',
      headers:{accept:'application/json'},
      signal:AbortSignal.timeout(5000),
    })
    if (!keysResponse.ok) return null
    const raw = await keysResponse.text()
    if (raw.length > 32_768) return null
    const remote = JSON.parse(raw) as { keys?: Jwk[] }
    const jwk = Array.isArray(remote?.keys)
      ? remote.keys.find(k=>k?.kid === header.kid) : undefined
    if (!jwk || jwk.kty !== 'RSA' ||
        (jwk.alg !== undefined && jwk.alg !== 'RS256') ||
        (jwk.use !== undefined && jwk.use !== 'sig') ||
        typeof jwk.n !== 'string' || !B64URL.test(jwk.n) ||
        jwk.n.length < 250 || jwk.n.length > 1100 ||
        typeof jwk.e !== 'string' || jwk.e !== 'AQAB') return null
    const key = await crypto.subtle.importKey('jwk',
      {kty:'RSA',n:jwk.n,e:jwk.e,alg:'RS256',ext:true},
      {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
    const signed = new TextEncoder().encode(parts[0]+'.'+parts[1])
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),signed)
    return valid ? stableActor(claims.email) : null
  } catch {
    // Key-fetch failure and all parsing / signature failures are deny-by-default.
    return null
  }
}
