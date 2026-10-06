export type DomainStatus = 'new' | 'existing' | 'dnp' | 'qbo'

export type Client = {
  id: string
  name: string
  code: string
}

export type Campaign = {
  id: string
  clientId: string
  name: string
  product: string
}

export type ResultRow = {
  domain: string
  status: DomainStatus
  previousClient: string | null
  lastTouched: string | null
  industry: string
  product: string | null
  note: string | null
}

export type RunResult = {
  runId: string
  clientId: string
  campaignId: string
  checkedAt: string
  durationMs: number
  results: ResultRow[]
}

export const STATUS_META: Record<
  DomainStatus,
  { label: string; description: string }
> = {
  new: { label: 'New', description: 'No prior record — clear to prospect' },
  existing: { label: 'Existing', description: 'Already worked for another client' },
  dnp: { label: 'DNP', description: 'Do Not Prospect — suppressed' },
  qbo: { label: 'QBO', description: 'Active customer in QuickBooks Online' },
}

export const STATUS_ORDER: DomainStatus[] = ['new', 'existing', 'dnp', 'qbo']
