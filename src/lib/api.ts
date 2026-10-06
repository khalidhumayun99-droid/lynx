import { CAMPAIGNS, CLIENTS, KNOWN_DOMAINS, inferIndustry } from '@/lib/data'
import { isValidDomain, normalizeDomain } from '@/lib/domains'
import type { ResultRow, RunResult } from '@/lib/types'

export type RunDomainCheckInput = {
  clientId: string
  campaignId: string
  domains: string[]
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

const MAX_DOMAINS = 5000

/**
 * When VITE_API_BASE_URL is set (e.g. a Cloudflare Worker backed by D1), requests go to
 * `${VITE_API_BASE_URL}/runs/check`. Otherwise the in-browser mock below is used.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '')

export async function runDomainCheck(input: RunDomainCheckInput): Promise<ApiResult<RunResult>> {
  if (API_BASE_URL) return postJson<RunResult>('/runs/check', input)
  return mockRunDomainCheck(input)
}

async function postJson<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    })
    const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null
    if (!res.ok || !json?.data) return { ok: false, error: json?.error ?? `Request failed (${res.status}).` }
    return { ok: true, data: json.data }
  } catch {
    return { ok: false, error: 'Unable to reach the Domain Engine API.' }
  }
}

async function mockRunDomainCheck(input: RunDomainCheckInput): Promise<ApiResult<RunResult>> {
  const started = performance.now()
  await new Promise((resolve) => setTimeout(resolve, 450))

  const client = CLIENTS.find((c) => c.id === input.clientId)
  const campaign = CAMPAIGNS.find((c) => c.id === input.campaignId && c.clientId === input.clientId)
  if (!client || !campaign) return { ok: false, error: 'Select a valid client and campaign.' }
  if (input.domains.length === 0) return { ok: false, error: 'Paste at least one valid domain.' }
  if (input.domains.length > MAX_DOMAINS)
    return { ok: false, error: `Runs are limited to ${MAX_DOMAINS.toLocaleString()} domains.` }

  const unique = new Set<string>()
  for (const raw of input.domains) {
    const domain = normalizeDomain(raw)
    if (isValidDomain(domain)) unique.add(domain)
  }

  const results: ResultRow[] = [...unique].map((domain) => {
    const known = KNOWN_DOMAINS[domain]
    if (known) {
      const sameClient = known.previousClient === client.name
      return {
        domain,
        status: known.status,
        previousClient: known.previousClient,
        lastTouched: known.lastTouched,
        industry: known.industry,
        product: known.product,
        note: sameClient && known.status === 'existing' ? 'Owned by this client' : known.note,
      }
    }
    return {
      domain,
      status: 'new',
      previousClient: null,
      lastTouched: null,
      industry: inferIndustry(domain),
      product: campaign.product,
      note: null,
    }
  })

  return {
    ok: true,
    data: {
      runId: `RUN-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      clientId: client.id,
      campaignId: campaign.id,
      checkedAt: new Date().toISOString(),
      durationMs: Math.max(1, Math.round(performance.now() - started)),
      results,
    },
  }
}
