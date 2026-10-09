export interface ChuckPhase2BindingEnv {
  CHUCK_PHASE2?: Fetcher
}

export function isChuckPhase2Request(pathname: string): boolean {
  return pathname === '/api/chuck' || pathname.startsWith('/api/chuck/')
}

export async function forwardToChuckPhase2(
  request: Request,
  env: ChuckPhase2BindingEnv,
): Promise<Response> {
  if (!env.CHUCK_PHASE2) {
    return Response.json(
      {
        ok: false,
        error: 'CHUCK Phase 2 service binding is not configured.',
      },
      { status: 503 },
    )
  }

  const incomingUrl = new URL(request.url)
  const upstreamUrl = new URL(request.url)

  upstreamUrl.pathname =
    incomingUrl.pathname.replace(/^\/api\/chuck/, '') || '/'

  return env.CHUCK_PHASE2.fetch(new Request(upstreamUrl, request))
}
