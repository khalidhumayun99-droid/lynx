const DOMAIN_PATTERN =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

export type ParsedDomains = {
  total: number
  valid: number
  duplicates: number
  invalid: number
  normalized: number
  domains: string[]
  invalidTokens: string[]
}

export function tokenize(raw: string): string[] {
  return raw.split(/[\s,;|]+/).filter(Boolean)
}

export function normalizeDomain(raw: string): string {
  let d = raw.trim().toLowerCase()
  d = d.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  d = d.replace(/^[^@/]*@/, '')
  d = d.split(/[/?#]/)[0]
  d = d.replace(/:\d+$/, '')
  d = d.replace(/^www\d*\./, '')
  d = d.replace(/\.+$/, '')
  return d
}

export function isValidDomain(domain: string): boolean {
  return DOMAIN_PATTERN.test(domain)
}

export function parseDomains(raw: string): ParsedDomains {
  const tokens = tokenize(raw)
  const seen = new Set<string>()
  const domains: string[] = []
  const invalidTokens: string[] = []
  let duplicates = 0
  let normalized = 0

  for (const token of tokens) {
    const domain = normalizeDomain(token)
    if (!isValidDomain(domain)) {
      invalidTokens.push(token)
      continue
    }
    if (domain !== token) normalized++
    if (seen.has(domain)) {
      duplicates++
      continue
    }
    seen.add(domain)
    domains.push(domain)
  }

  return {
    total: tokens.length,
    valid: domains.length,
    duplicates,
    invalid: invalidTokens.length,
    normalized,
    domains,
    invalidTokens,
  }
}
