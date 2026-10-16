import {
  CAMPAIGNS,
  CLIENTS,
  KNOWN_DOMAINS,
  inferIndustry,
} from '@/lib/data'

import {
  isValidDomain,
  normalizeDomain,
} from '@/lib/domains'

import type {
  ResultRow,
  RunResult,
} from '@/lib/types'

export type RunDomainCheckInput = {
  clientId: string
  campaignId: string
  domains: string[]
}

export type ApiResult<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      error: string
    }

/* ----------------------------------------
   COMPANY INTELLIGENCE TYPES
----------------------------------------- */

export type CompanyIntel = {
  website: string
  what_they_make: string | null
  commodity: string | null
  materials_required: string | null
  manufacturing_role: string | null
  buyer_supplier_classification: string | null
  fit_note: string | null
  evidence_confidence: string | null
}

export type BuyerContact = {
  id: number
  company_name: string | null
  first_name: string | null
  last_name: string | null
  email_id: string | null
  job_title: string | null
  company_domain_name: string | null
  personaPriority: number | null
  personaOrder: number | null
  personaKeyword: string | null
  personaMatched: boolean
}

export type DomainIntelResult = {
  verified: boolean
  website: string
  domainHash: string
  intel: CompanyIntel | null
  rankingVersion: number
  contactCount: number
  matchedContactCount: number
  contacts: BuyerContact[]
}

export type DomainIntelBatchResult = {
  results: DomainIntelResult[]
  invalidDomains: string[]
}

const MAX_DOMAINS = 5000

/**
 * Optional external API base URL.
 *
 * When undefined:
 * - runDomainCheck continues using the frontend mock
 * - domain-intel requests use the current origin, e.g.
 *   /api/domain-intel?website=example.com
 */
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''

/* ----------------------------------------
   RUN DOMAIN CHECK
----------------------------------------- */

export async function runDomainCheck(
  input: RunDomainCheckInput,
): Promise<ApiResult<RunResult>> {
  if (API_BASE_URL) {
    return postJson<RunResult>('/runs/check', input)
  }

  return mockRunDomainCheck(input)
}

/* ----------------------------------------
   FEATURE 1/2:
   COMMODITY DICTIONARY LOOKUP
----------------------------------------- */

export async function getDomainIntel(
  website: string,
): Promise<ApiResult<DomainIntelResult>> {
  try {
    const normalized = normalizeDomain(website)

    if (!isValidDomain(normalized)) {
      return {
        ok: false,
        error: 'Invalid domain.',
      }
    }

    const url =
      `${API_BASE_URL}/api/domain-intel` +
      `?website=${encodeURIComponent(normalized)}`

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      credentials: 'include',
    })

    const json = (await response
      .json()
      .catch(() => null)) as
      | {
          ok?: boolean
          verified?: boolean
          website?: string
          domainHash?: string
          intel?: CompanyIntel | null
          rankingVersion?: number
          contactCount?: number
          matchedContactCount?: number
          contacts?: BuyerContact[]
          error?: string
        }
      | null

    if (!response.ok || !json?.ok) {
      return {
        ok: false,
        error:
          json?.error ??
          `Intel lookup failed (${response.status}).`,
      }
    }

    return {
      ok: true,
      data: {
        verified: Boolean(json.verified),
        website: json.website ?? normalized,
        domainHash: json.domainHash ?? '',
        intel: json.intel ?? null,
        rankingVersion: json.rankingVersion ?? 1,
        contactCount: json.contactCount ?? 0,
        matchedContactCount: json.matchedContactCount ?? 0,
        contacts: Array.isArray(json.contacts) ? json.contacts : [],
      },
    }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the Company Intelligence API.',
    }
  }
}

/* ----------------------------------------
   LIVE BATCH DOMAIN INTELLIGENCE
----------------------------------------- */

export async function getDomainIntelBatch(
  domains: string[],
): Promise<ApiResult<DomainIntelBatchResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/domain-intel/batch`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ domains }),
    })

    const json = (await response
      .json()
      .catch(() => null)) as
      | {
          ok?: boolean
          results?: DomainIntelResult[]
          invalidDomains?: string[]
          error?: string
        }
      | null

    if (!response.ok || !json?.ok || !Array.isArray(json.results)) {
      return {
        ok: false,
        error:
          json?.error ??
          `Live intelligence lookup failed (${response.status}).`,
      }
    }

    return {
      ok: true,
      data: {
        results: json.results,
        invalidDomains: Array.isArray(json.invalidDomains)
          ? json.invalidDomains
          : [],
      },
    }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the live Domain Intelligence API.',
    }
  }
}

/* ----------------------------------------
   GENERIC POST HELPER
----------------------------------------- */

async function postJson<T>(
  path: string,
  body: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(body),
    })

    const json = (await res
      .json()
      .catch(() => null)) as
      | {
          data?: T
          error?: string
        }
      | null

    if (!res.ok || !json?.data) {
      return {
        ok: false,
        error:
          json?.error ??
          `Request failed (${res.status}).`,
      }
    }

    return {
      ok: true,
      data: json.data,
    }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the Domain Engine API.',
    }
  }
}

/* ----------------------------------------
   CURRENT MOCK DOMAIN CHECK
----------------------------------------- */

async function mockRunDomainCheck(
  input: RunDomainCheckInput,
): Promise<ApiResult<RunResult>> {
  const started = performance.now()

  await new Promise((resolve) =>
    setTimeout(resolve, 450),
  )

  const client = CLIENTS.find(
    (c) => c.id === input.clientId,
  )

  const campaign = CAMPAIGNS.find(
    (c) =>
      c.id === input.campaignId &&
      c.clientId === input.clientId,
  )

  if (!client || !campaign) {
    return {
      ok: false,
      error: 'Select a valid client and campaign.',
    }
  }

  if (input.domains.length === 0) {
    return {
      ok: false,
      error: 'Paste at least one valid domain.',
    }
  }

  if (input.domains.length > MAX_DOMAINS) {
    return {
      ok: false,
      error: `Runs are limited to ${MAX_DOMAINS.toLocaleString()} domains.`,
    }
  }

  const unique = new Set<string>()

  for (const raw of input.domains) {
    const domain = normalizeDomain(raw)

    if (isValidDomain(domain)) {
      unique.add(domain)
    }
  }

  const results: ResultRow[] = [...unique].map(
    (domain) => {
      const known = KNOWN_DOMAINS[domain]

      if (known) {
        const sameClient =
          known.previousClient === client.name

        return {
          domain,
          status: known.status,
          previousClient: known.previousClient,
          lastTouched: known.lastTouched,
          industry: known.industry,
          product: known.product,
          note:
            sameClient &&
            known.status === 'existing'
              ? 'Owned by this client'
              : known.note,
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
    },
  )

  return {
    ok: true,
    data: {
      runId: `RUN-${Date.now()
        .toString(36)
        .toUpperCase()
        .slice(-6)}`,

      clientId: client.id,
      campaignId: campaign.id,
      checkedAt: new Date().toISOString(),

      durationMs: Math.max(
        1,
        Math.round(performance.now() - started),
      ),

      results,
    },
  }
}