interface Env {
  ASSETS: Fetcher
  DOMAIN_ENGINE: Fetcher
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      return env.DOMAIN_ENGINE.fetch(request)
    }
    return env.ASSETS.fetch(request)
  },
}
