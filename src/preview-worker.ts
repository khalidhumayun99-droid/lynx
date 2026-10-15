interface PreviewEnv {
  ASSETS: Fetcher
}

// Isolated frontend review: no ECHO, VAULT, CHUCK, DOMAIN_ENGINE or D1 access.
export default {
  async fetch(request: Request, env: PreviewEnv): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/')) {
      return Response.json(
        { status: 'DISABLED', message: 'Preview has no backend API access.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      )
    }
    return env.ASSETS.fetch(request)
  },
}
