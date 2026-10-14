/**
 * Narrow, operator-only connection diagnostic for the future SDR Chat bridge.
 *
 * IMPORTANT: The public Lynx UI does not yet authenticate individual SDRs.
 * Do NOT reuse this administrative token for SDR questions or publish client data.
 * Only ECHO's existing read-only /ready endpoint may be contacted here.
 */
type DiagnosticsEnv = {
  CQI_ECHO?: Fetcher
  CQI_DIAGNOSTICS_TOKEN?: string
}

const RESPONSE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}

function tokenMatches(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected || expected.length < 32 ||
      expected.length > 256 || provided.length > 256) {
    return false
  }

  const encoder = new TextEncoder()
  const received = encoder.encode(provided)
  const secret = encoder.encode(expected)
  let mismatch = received.length ^ secret.length

  for (let i = 0; i < Math.max(received.length, secret.length); i += 1) {
    mismatch |= (received[i] || 0) ^ (secret[i] || 0)
  }

  return mismatch === 0
}

function unavailable(): Response {
  // Never surface the VAULT database name, downstream response, or exception.
  return Response.json(
    { ok: false, status: 'UNAVAILABLE' },
    { status: 503, headers: RESPONSE_HEADERS },
  )
}

export async function checkCqiConnection(
  request: Request,
  env: DiagnosticsEnv,
): Promise<Response> {
  // Return the same 404 if the route is misused, disabled or unauthorized.
  // CQI_DIAGNOSTICS_TOKEN is an OPTIONAL, server-only Cloudflare Worker secret.
  if (request.method !== 'GET' ||
      !tokenMatches(request.headers.get('X-CQI-Diagnostics-Token'),
        env.CQI_DIAGNOSTICS_TOKEN)) {
    return Response.json(
      { ok: false, error: 'Not found.' },
      { status: 404, headers: RESPONSE_HEADERS },
    )
  }

  if (!env.CQI_ECHO) return unavailable()

  try {
    const response = await env.CQI_ECHO.fetch(
      new Request('https://echo.internal/ready', { method: 'GET' }),
    )

    if (!response.ok) return unavailable()

    const data = (await response.json()) as {
      service?: unknown
      status?: unknown
      connection?: unknown
      database?: unknown
      read_only?: unknown
    }

    if (data?.service !== 'CQI-01-ECHO' ||
        data.status !== 'UP' ||
        data.connection !== 'UP' ||
        data.database !== 'UP' ||
        data.read_only !== true) {
      return unavailable()
    }

    return Response.json(
      { ok: true, status: 'CONNECTED' },
      { status: 200, headers: RESPONSE_HEADERS },
    )
  } catch {
    return unavailable()
  }
}
