/** Public export column contract. IDs are stable DTO keys, NEVER SQL fragments.
 * No raw identity fields, prospect email/phone, recording URLs or raw event JSON.
 * Caller must construct a sanitized business DTO after server-side row authorization.
 */
export const QBO_EXPORT_COLUMNS = [
  {
    "id": "response_id",
    "label": "Response ID",
    "group": "Employee attribution",
    "standard": true,
    "required": true
  },
  {
    "id": "sdr_name",
    "label": "SDR Name",
    "group": "Employee attribution",
    "standard": true,
    "required": false
  },
  {
    "id": "recorded_atl_name",
    "label": "SDR ATL Name (recorded)",
    "group": "Employee attribution",
    "standard": true,
    "required": false
  },
  {
    "id": "recorded_tl_name",
    "label": "SDR TL Name (recorded)",
    "group": "Employee attribution",
    "standard": true,
    "required": false
  },
  {
    "id": "current_atl_name",
    "label": "Current ATL Name",
    "group": "Employee attribution",
    "standard": false,
    "required": false
  },
  {
    "id": "current_tl_name",
    "label": "Current TL Name",
    "group": "Employee attribution",
    "standard": false,
    "required": false
  },
  {
    "id": "attribution_basis",
    "label": "Attribution Basis",
    "group": "Employee attribution",
    "standard": true,
    "required": false
  },
  {
    "id": "attribution_quality",
    "label": "Attribution Quality",
    "group": "Employee attribution",
    "standard": true,
    "required": false
  },
  {
    "id": "account",
    "label": "Client / Account",
    "group": "Client and prospect",
    "standard": true,
    "required": false
  },
  {
    "id": "company",
    "label": "Company",
    "group": "Client and prospect",
    "standard": true,
    "required": false
  },
  {
    "id": "prospect",
    "label": "Prospect",
    "group": "Client and prospect",
    "standard": true,
    "required": false
  },
  {
    "id": "title",
    "label": "Job Title",
    "group": "Client and prospect",
    "standard": false,
    "required": false
  },
  {
    "id": "qbo_type",
    "label": "QBO Type",
    "group": "QBO details",
    "standard": true,
    "required": false
  },
  {
    "id": "record_type",
    "label": "Record Type",
    "group": "QBO details",
    "standard": false,
    "required": false
  },
  {
    "id": "source",
    "label": "Source",
    "group": "QBO details",
    "standard": false,
    "required": false
  },
  {
    "id": "metrics_eligible",
    "label": "QBO Metrics Eligible",
    "group": "QBO details",
    "standard": false,
    "required": false
  },
  {
    "id": "achievement_date",
    "label": "Achievement Date",
    "group": "Dates",
    "standard": true,
    "required": false
  },
  {
    "id": "booked_date",
    "label": "Booked Date",
    "group": "Dates",
    "standard": true,
    "required": false
  },
  {
    "id": "scheduled_date",
    "label": "Scheduled Date",
    "group": "Dates",
    "standard": true,
    "required": false
  },
  {
    "id": "meeting_time",
    "label": "Meeting Time",
    "group": "Dates",
    "standard": false,
    "required": false
  },
  {
    "id": "time_zone",
    "label": "Time Zone",
    "group": "Dates",
    "standard": false,
    "required": false
  },
  {
    "id": "meeting_datetime_ct",
    "label": "Meeting Date / Time (CT)",
    "group": "Dates",
    "standard": false,
    "required": false
  },
  {
    "id": "meeting_datetime_ist",
    "label": "Meeting Date / Time (IST)",
    "group": "Dates",
    "standard": false,
    "required": false
  },
  {
    "id": "master_approval",
    "label": "Master Approval",
    "group": "Approval",
    "standard": true,
    "required": false
  },
  {
    "id": "workflow_approval",
    "label": "Workflow Approval",
    "group": "Approval",
    "standard": true,
    "required": false
  },
  {
    "id": "approval_discrepancy",
    "label": "Approval Discrepancy",
    "group": "Approval",
    "standard": true,
    "required": false
  },
  {
    "id": "client_invited",
    "label": "Client Invited",
    "group": "Approval",
    "standard": false,
    "required": false
  },
  {
    "id": "invite_accepted",
    "label": "Invite Accepted",
    "group": "Approval",
    "standard": false,
    "required": false
  },
  {
    "id": "meeting_outcome",
    "label": "Meeting Outcome",
    "group": "Meeting outcome",
    "standard": true,
    "required": false
  },
  {
    "id": "source_verdict",
    "label": "Source Verdict",
    "group": "Meeting outcome",
    "standard": false,
    "required": false
  },
  {
    "id": "source_event",
    "label": "Source Event",
    "group": "Meeting outcome",
    "standard": false,
    "required": false
  },
  {
    "id": "cancelled",
    "label": "Cancelled",
    "group": "Meeting outcome",
    "standard": true,
    "required": false
  },
  {
    "id": "rescheduled",
    "label": "Rescheduled",
    "group": "Meeting outcome",
    "standard": true,
    "required": false
  },
  {
    "id": "pm_prospect_showed",
    "label": "PM Prospect Attendance",
    "group": "Meeting outcome",
    "standard": false,
    "required": false
  },
  {
    "id": "pm_client_showed",
    "label": "PM Client Attendance",
    "group": "Meeting outcome",
    "standard": false,
    "required": false
  },
  {
    "id": "material",
    "label": "Material",
    "group": "Product context",
    "standard": false,
    "required": false
  },
  {
    "id": "volume",
    "label": "Volume",
    "group": "Product context",
    "standard": false,
    "required": false
  },
  {
    "id": "commodity",
    "label": "Commodity",
    "group": "Product context",
    "standard": false,
    "required": false
  },
  {
    "id": "specific_part",
    "label": "Specific Part",
    "group": "Product context",
    "standard": false,
    "required": false
  },
  {
    "id": "urgency",
    "label": "Urgency",
    "group": "Product context",
    "standard": false,
    "required": false
  },
  {
    "id": "sdr_rating",
    "label": "SDR Rating",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "tl_rating",
    "label": "TL Rating",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "pm_rating",
    "label": "PM Rating",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "call_summary",
    "label": "Call Summary",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "pm_notes",
    "label": "PM Notes",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "pm_update_date",
    "label": "PM Update Date (UTC)",
    "group": "Ratings and notes",
    "standard": false,
    "required": false
  },
  {
    "id": "sdr_booking",
    "label": "SDR Booking",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "atl_approval",
    "label": "ATL Approval Stage",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "tl_review",
    "label": "TL Review",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "sdr_scheduling",
    "label": "SDR Scheduling",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "reporting",
    "label": "Reporting",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_count",
    "label": "Follow-up Count",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_1",
    "label": "Follow-up 1",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_2",
    "label": "Follow-up 2",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_3",
    "label": "Follow-up 3",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_4",
    "label": "Follow-up 4",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "followup_5",
    "label": "Follow-up 5",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "reschedule_count",
    "label": "Reschedule Count",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "reschedule_1",
    "label": "Reschedule 1",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "reschedule_2",
    "label": "Reschedule 2",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "reschedule_3",
    "label": "Reschedule 3",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "next_followup_due",
    "label": "Next Follow-up Due (UTC)",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "next_followup_status",
    "label": "Next Follow-up Status",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "next_action_due",
    "label": "Next Scheduled Action Due (UTC)",
    "group": "Stage and follow-ups",
    "standard": false,
    "required": false
  },
  {
    "id": "activity_present",
    "label": "Activity Present",
    "group": "Data quality",
    "standard": true,
    "required": false
  },
  {
    "id": "source_record_updated",
    "label": "Source Record Updated",
    "group": "Data quality",
    "standard": false,
    "required": false
  },
  {
    "id": "activity_updated",
    "label": "Activity Updated (UTC)",
    "group": "Data quality",
    "standard": false,
    "required": false
  },
  {
    "id": "legacy_data_quality",
    "label": "Legacy Data Quality",
    "group": "Data quality",
    "standard": true,
    "required": false
  },
  {
    "id": "status_quality",
    "label": "Status Quality",
    "group": "Data quality",
    "standard": true,
    "required": false
  }
] as const
export type QboExportColumnId = typeof QBO_EXPORT_COLUMNS[number]['id']
export type QboExportColumn = typeof QBO_EXPORT_COLUMNS[number]
export const REQUIRED_QBO_COLUMNS: QboExportColumnId[] = QBO_EXPORT_COLUMNS.filter(c=>c.required).map(c=>c.id)
export const DEFAULT_QBO_COLUMNS: QboExportColumnId[] = QBO_EXPORT_COLUMNS.filter(c=>c.standard).map(c=>c.id)
export const ALL_QBO_COLUMNS: QboExportColumnId[] = QBO_EXPORT_COLUMNS.map(c=>c.id)
export const QBO_EXPORT_GROUPS = [...new Set(QBO_EXPORT_COLUMNS.map(c=>c.group))]
const allowed = new Set<string>(ALL_QBO_COLUMNS)
export const RESTRICTED_QBO_COLUMN_LABELS = ['Prospect Email','Prospect Phone','Call Recording Link'] as const

/** Validate on the server, even if the UI already validated.
 * Missing columns => standard preset. Explicit [] => required columns only.
 * Reject unknown, duplicate and restricted keys. Canonical order is intentional.
 */
export function resolveQboExportColumns(value: unknown): QboExportColumnId[] {
 if(value===undefined)return [...DEFAULT_QBO_COLUMNS]
 if(!Array.isArray(value)||value.length>ALL_QBO_COLUMNS.length)throw Error('Invalid export columns')
 const requested = new Set<string>()
 for(const id of value){
  if(typeof id!=='string'||!allowed.has(id)||requested.has(id))throw Error('Invalid export columns')
  requested.add(id)
 }
 return QBO_EXPORT_COLUMNS.filter(c=>c.required||requested.has(c.id)).map(c=>c.id)
}
export type QboExportCell = string | number | boolean | null
export type QboExportRow = Partial<Record<QboExportColumnId,QboExportCell>> & {response_id:string}

/** Defense in depth, not a substitute for field-specific upstream sanitation.
 * Do not serialize objects/arrays or raw JSON. Strip recognizable Slack IDs.
 * Free text such as notes must already have been reviewed/sanitized by the DTO builder.
 */
function safeCell(value: unknown): string {
 if(value===null||value===undefined)return ''
 if(typeof value!=='string'&&typeof value!=='number'&&typeof value!=='boolean')throw Error('Non-scalar export value')
 if(typeof value==='number'&&!Number.isFinite(value))throw Error('Invalid export value')
 let s=String(value)
 if(/^\s*[\[{]/u.test(s))return '[Redacted structured value]'
 s=s.replace(/\b[UW][A-Z0-9]{8,16}\b/g,'[Redacted employee identifier]')
 // Neutralize formula prefixes, including leading whitespace/control characters.
 if(typeof value==='string'&&/^(?:[\s\u0000-\u001f\u007f\uFEFF]*[=+\-@]|[\t\r\n])/u.test(s))s="'"+s
 return s
}
const quote=(v:string)=>'"'+v.replace(/"/g,'""')+'"'
/** Server-only use on scoped, normalized DTOs; never pass request-supplied rows.
 * This projector changes only columns, not row inclusion or authorization.
 * Reject duplicate Response IDs rather than silently lose or double count records.
 */
export function buildSelectedQboCsv(rows:readonly QboExportRow[],selection:unknown):string {
 const ids=resolveQboExportColumns(selection)
 const labels=ids.map(id=>QBO_EXPORT_COLUMNS.find(c=>c.id===id)!.label)
 const seen=new Set<string>()
 const body=rows.map(row=>{
  if(typeof row.response_id!=='string'||!row.response_id.trim()||seen.has(row.response_id))throw Error('Missing or duplicate Response ID')
  seen.add(row.response_id)
  return ids.map(id=>quote(safeCell(row[id]))).join(',')
 })
 return '\uFEFF'+[labels.map(quote).join(','),...body].join('\r\n')+'\r\n'
}
