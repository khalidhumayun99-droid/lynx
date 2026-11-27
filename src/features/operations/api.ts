export type SharingStatus = 'SHARED' | 'NOT_SHARED' | null
export type VerificationStatus = 'NOT_SENT' | 'AWAITING_REPLY' | 'APPROVED' | 'CHANGES_REQUESTED' | null
export interface OperationsAccount {
  account_id: string
  client_name: string
  sir_name: string
  atl_name: string
  next_delivery_due_date: string | null
  delivery_schedule_note: string | null
  record_version: number
}
export interface OperationsSheet {
  workbook_id: string
  workbook_name: string
  processed_at: string | null
  total_leads: number
  account_id: string | null
  client_name: string | null
  sir_name: string | null
  atl_name: string | null
  created_by_name: string | null
  assigned_at_creation_name: string | null
  ownership_display_status: 'VERIFIED' | 'NAME_ONLY_HINT' | 'UNKNOWN'
  campaign: string | null
  year: number | null
  month: string | null
  week: number | null
  mapping_status: 'MATCHED' | 'UNMATCHED' | 'INVALID_NAME' | 'UNVERIFIED'
  sdr_sharing_status: SharingStatus
  sdr_shared_date: string | null
  shared_to_atl_name: string | null
  client_verification_status: VerificationStatus
  client_shared_date: string | null
  client_response_date: string | null
  client_followup_due_date: string | null
  campaign_focus: string | null
  priority_notes: string | null
  manager_notes: string | null
  record_version: number
}
// CHUCK Slack verification files are independent of cleaned workbook IDs.
export interface OperationsVerificationFile {
  workbook_id: string
  client_name: string
  assigned_member_id: string
  uploaded_by: string
  original_filename: string
  stored_filename: string
  size_bytes: number
  uploaded_at_utc: string
  expires_at_utc: string
  notification_channel: string | null
  notification_ts: string | null
  sent_at_utc: string | null
  followup_at_utc: string | null
}
export interface OperationsSummary {
  today: string
  cleaned_today: number
  total_leads_today: number
  shared: number
  not_shared: number
  unrecorded: number
  awaiting_reply: number
  scan_truncated: boolean
}
export type SheetDraft = Pick<OperationsSheet,
  | 'sdr_sharing_status' | 'sdr_shared_date'
  | 'client_verification_status' | 'client_shared_date'
  | 'client_response_date' | 'client_followup_due_date'
  | 'campaign_focus' | 'priority_notes' | 'manager_notes'
>
export type AccountDraft = Pick<OperationsAccount, 'next_delivery_due_date' | 'delivery_schedule_note'>
export const VERIFICATION_OPTIONS: readonly { value: Exclude<VerificationStatus, null>; label: string }[] = [
  { value: 'NOT_SENT', label: 'Not sent' },
  { value: 'AWAITING_REPLY', label: 'Awaiting reply' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'CHANGES_REQUESTED', label: 'Changes requested' },
]
export const SHARING_OPTIONS: readonly { value: Exclude<SharingStatus, null>; label: string }[] = [
  { value: 'NOT_SHARED', label: 'Not shared' },
  { value: 'SHARED', label: 'Shared' },
]

type BaseResponse = { ok: boolean; error?: string }
async function request<T extends BaseResponse>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: 'no-store', credentials: 'same-origin', ...init })
  const body: T | null = await response.json().catch(() => null) as T | null
  if (!response.ok || !body?.ok) {
    throw new Error(body?.error || ('Operations request failed (' + response.status + ')'))
  }
  return body
}
export async function fetchOperations(signal?: AbortSignal): Promise<{
  accounts: OperationsAccount[]
  sheets: OperationsSheet[]
  summary: OperationsSummary
  scanTruncated: boolean
}> {
  const [accounts, summary] = await Promise.all([
    request<BaseResponse & { accounts: OperationsAccount[] }>('/api/operations/accounts', { signal }),
    request<BaseResponse & OperationsSummary>('/api/operations/summary', { signal }),
  ])
  let offset = 0
  const sheets: OperationsSheet[] = []
  let scanTruncated = false
  for (let page = 0; page < 20; page += 1) {
    const batch = await request<BaseResponse & { sheets: OperationsSheet[]; total: number; scan_truncated: boolean }>(
      '/api/operations/sheets?limit=100&offset=' + offset, { signal },
    )
    sheets.push(...batch.sheets)
    offset += batch.sheets.length
    scanTruncated = batch.scan_truncated
    if (!batch.sheets.length || offset >= batch.total) break
  }
  return { accounts: accounts.accounts, sheets, summary, scanTruncated: scanTruncated || summary.scan_truncated }
}
export async function fetchVerifications(signal?: AbortSignal): Promise<{ verifications: OperationsVerificationFile[]; scanTruncated: boolean }> {
  let offset = 0
  const verifications: OperationsVerificationFile[] = []
  let scanTruncated = false
  for (let page = 0; page < 20; page += 1) {
    const batch = await request<BaseResponse & { verifications: OperationsVerificationFile[]; total: number; scan_truncated: boolean }>(
      '/api/operations/verifications?limit=100&offset=' + offset, { signal },
    )
    verifications.push(...batch.verifications)
    offset += batch.verifications.length
    scanTruncated = batch.scan_truncated
    if (!batch.verifications.length || offset >= batch.total) break
  }
  return {verifications, scanTruncated}
}
export const verificationFileLabel = (v: Pick<OperationsVerificationFile, 'sent_at_utc'>): string =>
  v.sent_at_utc ? 'Sent to client' : 'Not sent to client'
export function exportVerificationRows(rows: OperationsVerificationFile[]): string {
  const columns = ['Workbook ID','Client','Original Filename','Assigned Member','Uploaded By','Uploaded At UTC','Sent At UTC','Follow-up At UTC','R2 Expires At UTC']
  const csv = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
  return [columns, ...rows.map(r => [r.workbook_id,r.client_name,r.original_filename,r.assigned_member_id,r.uploaded_by,r.uploaded_at_utc,r.sent_at_utc,r.followup_at_utc,r.expires_at_utc])]
    .map(row => row.map(csv).join(',')).join('\r\n')
}
export function patchSheet(id: string, version: number, draft: SheetDraft): Promise<{ ok: boolean; record_version: number }> {
  return request('/api/operations/sheets/' + encodeURIComponent(id), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedVersion: version, ...draft }),
  })
}
export function patchAccount(id: string, version: number, draft: AccountDraft): Promise<{ ok: boolean; record_version: number }> {
  return request('/api/operations/accounts/' + encodeURIComponent(id), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedVersion: version, ...draft }),
  })
}
const display = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
const displayTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
export function displayDate(value: string | null | undefined, includeTime = false): string {
  if (!value) return 'Not set'
  const d = new Date(value.length === 10 ? value + 'T00:00:00+05:30' : value)
  return Number.isNaN(d.getTime()) ? 'Invalid date' : (includeTime ? displayTime : display).format(d)
}
export function todayIST(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(date)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return get('year') + '-' + get('month') + '-' + get('day')
}
export function dueLevel(date: string | null, today = todayIST()): 'none' | 'overdue' | 'today' | 'soon' | 'future' {
  if (!date) return 'none'
  if (date < today) return 'overdue'
  if (date === today) return 'today'
  const from = Date.parse(today + 'T00:00:00Z')
  const to = Date.parse(date + 'T00:00:00Z')
  return to - from <= 7 * 86400000 ? 'soon' : 'future'
}
export const sharingLabel = (value: SharingStatus): string => value === 'SHARED' ? 'Shared' : value === 'NOT_SHARED' ? 'Not shared' : 'Unrecorded'
export const verificationLabel = (value: VerificationStatus): string =>
  VERIFICATION_OPTIONS.find(item => item.value === value)?.label ?? 'Unrecorded'

export function exportSheetRows(rows: OperationsSheet[]): string {
  const headers = ['Workbook','Client','Campaign','Current COE','Current ATL','Created By','COE At First Verification','Mapping Status','Cleaned At','Total Leads']
  const csv = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
  return [headers, ...rows.map(s => [s.workbook_name,s.client_name,s.campaign,s.sir_name,s.atl_name,
    s.created_by_name,s.assigned_at_creation_name,s.mapping_status,s.processed_at,s.total_leads])]
    .map(row => row.map(csv).join(',')).join('\r\n')
}
