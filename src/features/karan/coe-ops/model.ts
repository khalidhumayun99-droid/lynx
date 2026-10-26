import * as XLSX from 'xlsx'

// COE OPS pilot: browser-only test data. No production D1 or messaging calls.
export type CleanerWorkbook = {
  id: string
  name: string
  owner: string
  importedAt?: string
  client?: string
  campaign?: string
  focus?: string
  contacts?: number
  fileUrl?: string
}

export type ActivityKind = 'sdr_share' | 'client_sent' | 'client_reply' | 'focus_change'
export type ReplyOutcome = 'received' | 'approved' | 'changes_requested' | 'clarification' | 'rejected'

export type OpsActivity = {
  id: string
  workbookId: string
  kind: ActivityKind
  occurredOn: string
  recordedAt: string
  recipient?: string
  channel?: string
  contacts?: number
  dueOn?: string
  requestId?: string
  outcome?: ReplyOutcome
  focus?: string
  priority?: 'normal' | 'high'
  note?: string
}

export type PreviewState = {
  source: 'sample' | 'import'
  workbooks: CleanerWorkbook[]
  activities: OpsActivity[]
}

export const OPS_PREVIEW_STORAGE_KEY = 'lynx:coe-ops:browser-only-pilot:v1'

const text = (input: unknown): string => String(input ?? '').trim()
const normalizedHeader = (input: unknown): string =>
  text(input).replace(/[\uFEFF\u200B-\u200D]/g, '').replace(/\s+/g, '_').toLowerCase()

function getColumn(headers: string[], ...candidates: string[]): number {
  return headers.findIndex((header) => candidates.includes(header))
}

function cell(row: unknown[], index: number): string {
  return index < 0 ? '' : text(row[index])
}

/** Import the actual cleaner workbook metadata without any API access or D1 writes. */
export function parseCleanerExport(data: ArrayBuffer, filename: string): CleanerWorkbook[] {
  if (data.byteLength > 8 * 1024 * 1024) throw new Error('Preview imports are limited to 8 MB.')
  const lower = filename.toLowerCase()
  if (!['.csv', '.xls', '.xlsx'].some((extension) => lower.endsWith(extension))) {
    throw new Error('Please select a CSV, XLS, or XLSX export from coe_workbooks.')
  }

  const book = lower.endsWith('.csv')
    ? XLSX.read(new TextDecoder().decode(new Uint8Array(data)), { type: 'string', raw: true })
    : XLSX.read(data, { type: 'array', raw: true })

  let selectedRows: unknown[][] | null = null
  let headerAt = -1
  for (const sheetName of book.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[sheetName], {
      header: 1,
      raw: false,
      blankrows: false,
      defval: '',
    }) as unknown[][]
    const idx = rows.slice(0, 40).findIndex((row) => {
      const headers = row.map(normalizedHeader)
      return ['workbook_id', 'workbook_name', 'workbook_owner'].every((key) => headers.includes(key))
    })
    if (idx >= 0) {
      selectedRows = rows
      headerAt = idx
      break
    }
  }
  if (!selectedRows || headerAt < 0) {
    throw new Error('No coe_workbooks table found. Expected workbook_id, workbook_name and workbook_owner columns.')
  }
  const headers = selectedRows[headerAt].map(normalizedHeader)
  const idCol = getColumn(headers, 'workbook_id')
  const nameCol = getColumn(headers, 'workbook_name')
  const ownerCol = getColumn(headers, 'workbook_owner')
  const dateCol = getColumn(headers, 'cleaned_at', 'completed_at', 'created_at')
  const clientCol = getColumn(headers, 'client', 'client_name')
  const campaignCol = getColumn(headers, 'campaign', 'campaign_name')
  const focusCol = getColumn(headers, 'prospecting_focus', 'sheet_focus', 'focus')
  const contactCol = getColumn(headers, 'contact_count', 'contacts_count', 'lead_count', 'total_contacts')
  const fileCol = getColumn(headers, 'file_url', 'drive_link', 'storage_url')

  const byId = new Map<string, CleanerWorkbook>()
  for (const row of selectedRows.slice(headerAt + 1)) {
    if (row.every((value) => !text(value))) continue
    const id = cell(row, idCol)
    const name = cell(row, nameCol)
    if (!id || !name) throw new Error('Every imported workbook must have a workbook_id and workbook_name.')
    if (id.length > 255 || name.length > 600) throw new Error('An imported workbook has an unusually long ID or filename.')
    const owner = cell(row, ownerCol)
    const rawContacts = cell(row, contactCol)
    const contacts = rawContacts && /^\d+$/.test(rawContacts) ? Number(rawContacts) : undefined
    const candidate: CleanerWorkbook = {
      id, name, owner,
      importedAt: cell(row, dateCol) || undefined,
      client: cell(row, clientCol) || undefined,
      campaign: cell(row, campaignCol) || undefined,
      focus: cell(row, focusCol) || undefined,
      contacts: contacts !== undefined && Number.isSafeInteger(contacts) ? contacts : undefined,
      fileUrl: cell(row, fileCol) || undefined,
    }
    const existing = byId.get(id)
    if (existing && existing.name !== name) {
      throw new Error('Conflicting workbook names found for the same workbook_id: ' + id)
    }
    byId.set(id, candidate)
    if (byId.size > 5000) throw new Error('The test supports at most 5,000 unique workbooks per import.')
  }
  if (byId.size === 0) throw new Error('The coe_workbooks export has no records.')
  return [...byId.values()]
}

export function samplePreview(day: string): PreviewState {
  return {
    source: 'sample',
    workbooks: [
      { id: 'DEMO-101', name: 'Sample_HVAC_Controls_October.xlsx', owner: 'COE-A', client: 'Example Client A', campaign: 'HVAC Outreach', focus: 'Building automation buyers', contacts: 120 },
      { id: 'DEMO-102', name: 'Sample_Data_Centers_October.csv', owner: 'COE-B', client: 'Example Client B', campaign: 'Data Centers', focus: 'Critical infrastructure procurement', contacts: 80 },
      { id: 'DEMO-103', name: 'Sample_Aerospace_Suppliers.csv', owner: 'COE-A', client: 'Example Client A', campaign: 'Aerospace', focus: 'Manufacturing and supply chain', contacts: 145 },
      { id: 'DEMO-104', name: 'Sample_Industrial_Pumps.csv', owner: 'COE-C', client: 'Example Client C', campaign: 'Fluid Systems', focus: 'Industrial pump OEMs', contacts: 60 },
    ],
    activities: [
      { id: 'demo-sdr', workbookId: 'DEMO-101', kind: 'sdr_share', occurredOn: day, recordedAt: day + 'T09:00:00Z', recipient: 'SDR Alpha, SDR Beta', channel: 'Email', contacts: 120 },
      { id: 'demo-verify', workbookId: 'DEMO-101', kind: 'client_sent', occurredOn: day, recordedAt: day + 'T09:30:00Z', recipient: 'Client verification team', channel: 'Drive link', dueOn: day, note: 'Awaiting sample review' },
      { id: 'demo-verify-2', workbookId: 'DEMO-102', kind: 'client_sent', occurredOn: day, recordedAt: day + 'T10:00:00Z', recipient: 'Client B', channel: 'Email', dueOn: day },
      { id: 'demo-reply', workbookId: 'DEMO-102', kind: 'client_reply', occurredOn: day, recordedAt: day + 'T11:00:00Z', requestId: 'demo-verify-2', outcome: 'changes_requested', note: 'Example: remove the excluded segment' },
    ],
  }
}

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  sdr_share: 'Shared with SDR',
  client_sent: 'Sent for client verification',
  client_reply: 'Client replied',
  focus_change: 'Focus / strategy updated',
}

export const OUTCOME_LABELS: Record<ReplyOutcome, string> = {
  received: 'Reply received (not reviewed)',
  approved: 'Approved',
  changes_requested: 'Changes requested',
  clarification: 'Clarification',
  rejected: 'Rejected',
}

export function pendingVerifications(activities: readonly OpsActivity[]): OpsActivity[] {
  const answered = new Set(
    activities.filter((item) => item.kind === 'client_reply' && item.requestId).map((item) => item.requestId),
  )
  return activities.filter((item) => item.kind === 'client_sent' && !answered.has(item.id))
}

export function dispatchesFor(workbookId: string, activities: readonly OpsActivity[]): OpsActivity[] {
  return activities.filter((item) => item.workbookId === workbookId && item.kind === 'sdr_share')
}

export function verificationLabel(workbookId: string, activities: readonly OpsActivity[]): string {
  const unresolved = pendingVerifications(activities).filter((item) => item.workbookId === workbookId)
  if (unresolved.length) return 'Awaiting reply (' + unresolved.length + ')'
  const replied = [...activities].reverse().find((item) => item.workbookId === workbookId && item.kind === 'client_reply')
  if (replied) return replied.outcome ? 'Replied · ' + OUTCOME_LABELS[replied.outcome] : 'Replied'
  return 'Not requested'
}

export function currentFocus(book: CleanerWorkbook, activities: readonly OpsActivity[]): string {
  const latest = [...activities].reverse().find((item) =>
    item.workbookId === book.id && item.kind === 'focus_change' && item.focus,
  )
  return latest?.focus || book.focus || 'Not supplied'
}

export function dailyStats(workbooks: readonly CleanerWorkbook[], activities: readonly OpsActivity[], day: string) {
  const ids = new Set(workbooks.map((item) => item.id))
  const valid = activities.filter((item) => ids.has(item.workbookId))
  const today = valid.filter((item) => item.occurredOn === day)
  const shared = today.filter((item) => item.kind === 'sdr_share')
  const pending = pendingVerifications(valid)
  return {
    registered: workbooks.length,
    sharedSheets: new Set(shared.map((item) => item.workbookId)).size,
    dispatchEvents: shared.length,
    verificationSent: today.filter((item) => item.kind === 'client_sent').length,
    awaitingReply: pending.length,
    overdue: pending.filter((item) => Boolean(item.dueOn && item.dueOn < day)).length,
    replies: today.filter((item) => item.kind === 'client_reply').length,
    priorityUpdates: today.filter((item) => item.kind === 'focus_change' && item.priority === 'high').length,
  }
}

function csvSafe(input: unknown): string {
  const value = text(input)
  // Prevent exported tracking notes or filenames from becoming spreadsheet formulas.
  const safe = /^[=+\-@]/.test(value) ? "'" + value : value
  return '"' + safe.replace(/"/g, '""') + '"'
}

export function activityReportCsv(
  workbooks: readonly CleanerWorkbook[],
  activities: readonly OpsActivity[],
  fromDate: string,
  toDate: string,
): string {
  const byId = new Map(workbooks.map((workbook) => [workbook.id, workbook]))
  const headers = [
    'ACTIVITY_DATE', 'ACTIVITY_TYPE', 'WORKBOOK_ID', 'WORKBOOK_NAME',
    'WORKBOOK_OWNER', 'CLIENT', 'CAMPAIGN', 'RECIPIENT', 'CHANNEL',
    'CONTACTS', 'VERIFICATION_REQUEST_ID', 'REPLY_OUTCOME', 'DUE_DATE',
    'PRIORITY', 'FOCUS', 'NOTES', 'RECORDED_AT',
  ]
  const rows = activities
    .filter((item) => item.occurredOn >= fromDate && item.occurredOn <= toDate && byId.has(item.workbookId))
    .map((item) => {
      const workbook = byId.get(item.workbookId)!
      return [
        item.occurredOn, ACTIVITY_LABELS[item.kind], item.workbookId, workbook.name,
        workbook.owner, workbook.client, workbook.campaign, item.recipient, item.channel,
        item.contacts, item.requestId, item.outcome, item.dueOn,
        item.priority, item.focus, item.note, item.recordedAt,
      ]
    })
  return [headers.map(csvSafe).join(','), ...rows.map((row) => row.map(csvSafe).join(','))].join('\r\n')
}


/**
 * Simple manager-facing XLSX report. One summary and one traceable movement log.
 * Generated entirely in-browser for the prototype; never calls D1 or exports contacts.
 */
export function buildDailyReportWorkbook(
  workbooks: readonly CleanerWorkbook[],
  activities: readonly OpsActivity[],
  day: string,
): XLSX.WorkBook {
  const stats = dailyStats(workbooks, activities, day)
  const workbookById = new Map(workbooks.map((item) => [item.id, item]))
  const events = activities.filter((item) => item.occurredOn === day && workbookById.has(item.workbookId))
  const summaryRows: (string | number)[][] = [
    ['COE OPS - DAILY TEST REPORT', ''],
    ['Report date', day],
    ['Environment', 'LOCAL PROTOTYPE - TEST EVENTS ONLY'],
    ['', ''],
    ['Metric', 'Value'],
    ['Sheets shared with SDRs (unique)', stats.sharedSheets],
    ['SDR sharing events', stats.dispatchEvents],
    ['Client verification requests sent', stats.verificationSent],
    ['Client replies received', stats.replies],
    ['Client replies pending (current)', stats.awaitingReply],
    ['Pending verifications overdue (current)', stats.overdue],
    ['Important focus updates recorded', stats.priorityUpdates],
    ['Cleaner workbook records imported', stats.registered],
  ]
  const eventRows: (string | number)[][] = [[
    'Date', 'Action', 'Sheet ID', 'Sheet name', 'Owner', 'Client',
    'Campaign', 'Recipient', 'Channel', 'Reply outcome', 'Follow-up due',
    'Priority', 'Updated focus', 'Notes', 'Recorded at',
  ]]
  for (const event of events) {
    const book = workbookById.get(event.workbookId)!
    eventRows.push([
      event.occurredOn, ACTIVITY_LABELS[event.kind], event.workbookId, book.name, book.owner,
      book.client ?? '', book.campaign ?? '', event.recipient ?? '', event.channel ?? '',
      event.outcome ? OUTCOME_LABELS[event.outcome] : '', event.dueOn ?? '',
      event.priority ?? '', event.focus ?? '', event.note ?? '', event.recordedAt,
    ])
  }
  const result = XLSX.utils.book_new()
  const summary = XLSX.utils.aoa_to_sheet(summaryRows)
  summary['!cols'] = [{ wch: 43 }, { wch: 46 }]
  const log = XLSX.utils.aoa_to_sheet(eventRows)
  log['!cols'] = [
    { wch: 15 }, { wch: 30 }, { wch: 24 }, { wch: 44 }, { wch: 22 },
    { wch: 25 }, { wch: 26 }, { wch: 38 }, { wch: 16 }, { wch: 26 },
    { wch: 16 }, { wch: 14 }, { wch: 40 }, { wch: 48 }, { wch: 28 },
  ]
  XLSX.utils.book_append_sheet(result, summary, 'Daily Summary')
  XLSX.utils.book_append_sheet(result, log, 'Sheet Movements')
  return result
}
