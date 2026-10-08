interface Env {
  DB: D1Database
  ASSETS: Fetcher
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/domain-intel') {
      const website = url.searchParams.get('website')

      if (!website) {
        return Response.json(
          {
            ok: false,
            error: 'website is required',
          },
          { status: 400 },
        )
      }

      const normalized = normalizeDomain(website)

      if (!normalized) {
        return Response.json(
          {
            ok: false,
            error: 'invalid website',
          },
          { status: 400 },
        )
      }

      const row = await env.DB
        .prepare(`
          SELECT
            website,
            what_they_make,
            commodity,
            materials_required,
            manufacturing_role,
            buyer_supplier_classification,
            fit_note,
            evidence_confidence
          FROM company_commodity_dictionary
          WHERE website = ?
          LIMIT 1
        `)
        .bind(normalized)
        .first()

      if (!row) {
        return Response.json({
          ok: true,
          verified: false,
          website: normalized,
          intel: null,
        })
      }

      return Response.json({
        ok: true,
        verified: true,
        website: normalized,
        intel: row,
      })
    }

    return env.ASSETS.fetch(request)
  },
}

function normalizeDomain(value: string): string | null {
  let input = value.trim().toLowerCase()

  if (!input) return null

  if (input.includes('@')) {
    input = input.split('@').pop() ?? ''
  }

  input = input.replace(/^https?:\/\//, '')
  input = input.replace(/^www\./, '')
  input = input.split('/')[0]
  input = input.split('?')[0]
  input = input.split('#')[0]
  input = input.replace(/\.$/, '')

  if (!input.includes('.')) {
    return null
  }

  return input
}