import type { DomainIntelResult } from '@/lib/api'

export const CONTACT_COUNT_OPTIONS = [5, 10, 15, 20, 25] as const

// COE_MASTER contacts are already returned in ranked order by the live backend.
export function selectRankedDomainContacts(
  selectedIds: ReadonlySet<number>,
  result: DomainIntelResult,
  limit: number | 'all',
): Set<number> {
  const next = new Set(selectedIds)
  if (result.dnp) return next

  const domainIds = new Set(result.contacts.map((contact) => contact.id))
  for (const id of domainIds) next.delete(id)

  const count = limit === 'all' ? result.contacts.length : Math.max(0, Math.floor(limit))
  for (const contact of result.contacts.slice(0, count)) next.add(contact.id)
  return next
}

// Commodity Dictionary verification is not the same as COE contact availability.
// DNP companies must not be routed into a new prospecting workflow.
export function getSeamlessProspectingDomains(results: DomainIntelResult[]): string[] {
  return [...new Set(
    results
      .filter((result) => !result.dnp && !result.suppressedContacts && result.contactCount === 0)
      .map((result) => result.website),
  )]
}

export function seamlessProspectingCsv(domains: string[]): string {
  return [
    'DOMAIN',
    ...domains.map((domain) => '"' + domain.replace(/"/g, '""') + '"'),
  ].join('\n')
}
