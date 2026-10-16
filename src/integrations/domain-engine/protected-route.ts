import {
  verifyAccessActor,
  type AccessConfiguration,
  type VerifiedSdrActor,
} from '../cqi/access-verify.ts'

export type ProtectedDomainEngineEnv = AccessConfiguration & {
  DOMAIN_ENGINE: Fetcher
}

type AccessVerifier = (
  request: Request,
  env: AccessConfiguration,
) => Promise<VerifiedSdrActor | null>

const DOMAIN_ENGINE_ROUTES = new Set([
  '/api/domain-intel',
  '/api/verification-queue',
  '/api/health',
])

const PROTECTED_DOMAIN_ENGINE_ROUTES = new Set([
  '/api/domain-intel',
  '/api/verification-queue',
])

const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store, private',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}

export async function handleDomainEngineRoute(
  request: Request,
  env: ProtectedDomainEngineEnv,
  verify: AccessVerifier = verifyAccessActor,
): Promise<Response | null> {
  const { pathname } = new URL(request.url)
  if (!DOMAIN_ENGINE_ROUTES.has(pathname)) return null

  if (PROTECTED_DOMAIN_ENGINE_ROUTES.has(pathname)) {
    const actor = await verify(request, env)
    if (!actor) {
      return Response.json(
        { ok: false, error: 'Verified LYNX access is required.' },
        { status: 403, headers: PRIVATE_HEADERS },
      )
    }
  }

  return env.DOMAIN_ENGINE.fetch(request)
}
