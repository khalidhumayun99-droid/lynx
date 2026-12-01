/**
 * CHUCK QBO Records: schema-driven administrator field contract.
 *
 * Keeps 51 editable base fields and explicitly recognizes newer CHUCK-managed
 * workflow storage fields in the current 66-column production schema. This
 * module VALIDATES proposed edits only; it grants no database permissions,
 * exposes no data API and performs no mutation or deletion.
 *
 * Safety: id (referenced by intake/audit/ops), refresh_run_id (source
 * provenance), and updated_at (optimistic version) are system-managed.
 * Every other field is visible to the editor, including advanced fields,
 * but advanced corrections require a separate reviewed workflow.
 */
export const QBO_ADMIN_COLUMNS=[
 'record_type','id','email','booked_date','account','prospect_name',
 'prospect_email','job_title','phone_number','company_name','os_update',
 'source','qbo','actual_date','meeting_time','time_zone','material',
 'volume','commodity_offered','specific_part','urgency','call_summary',
 'call_recording','sdr_rating','atl','team_lead','tl_rating','approved',
 'client_invited','invite_accepted','verdict','event','qt_msop',
 'slack_update','meeting_datetime_ist','meeting_datetime_ct',
 'canonical_status','achievement_date','month_key','week_start',
 'slot_ct','is_approved','is_show','is_no_show','is_cancelled',
 'is_rescheduled','is_confirmed','lead_days','rating_gap',
 'refresh_run_id','updated_at'
] as const

/** CHUCK-managed provenance/workflow fields added after the original 51-column
 * admin contract. They are recognized for schema integrity and archive fidelity,
 * but are NOT added to the editable/displayed administrator field registry.
 * Unknown future columns still fail the preflight until reviewed.
 */
export const QBO_WORKFLOW_STORAGE_COLUMNS=[
 'workflow_submission_id','workflow_submission_key',
 'workflow_source_channel_id','workflow_slack_team_id',
 'workflow_sdr_member_id','workflow_atl_member_id','workflow_tl_member_id',
 'workflow_nonmeeting_events_json','workflow_last_decision_json',
 'workflow_delivery_json','workflow_last_pm_event_json',
 'workflow_last_reschedule_json','workflow_last_identity_json',
 'call_recording_file_id','workflow_qfr_source_schedule_json',
 // Optional future identity snapshots: system-owned and archive-preserved.
 'recorded_client_id','recorded_client_account_key'
] as const;
export const QBO_RECORD_STORAGE_COLUMNS=[
 ...QBO_ADMIN_COLUMNS,...QBO_WORKFLOW_STORAGE_COLUMNS
] as const;

export type QboAdminColumn=typeof QBO_ADMIN_COLUMNS[number]
export type QboValue=string|number|null
export type QboRecord=Record<string,unknown>
export type QboPatch=Partial<Record<QboAdminColumn,QboValue>>
export type QboFieldMode='system'|'advanced'|'standard'
export type QboFieldSpec={
 name:QboAdminColumn
 type:'text'|'real'|'integer'
 mode:QboFieldMode
 nullable:boolean
 description:string
}
const SYSTEM=new Set<QboAdminColumn>(['id','refresh_run_id','updated_at'])
const NUMBER_FIELDS=new Set<QboAdminColumn>(['sdr_rating','tl_rating','rating_gap'])
const INTEGER_FIELDS=new Set<QboAdminColumn>([
 'is_approved','is_show','is_no_show','is_cancelled','is_rescheduled',
 'is_confirmed','lead_days'
])
const ADVANCED=new Set<QboAdminColumn>([
 'record_type','qbo','source','email','account','atl','team_lead',
 'approved','verdict','event','canonical_status',
 'achievement_date','booked_date','actual_date','month_key',
 'week_start','meeting_datetime_ct','meeting_datetime_ist','slot_ct',
 'is_approved','is_show','is_no_show','is_cancelled',
 'is_rescheduled','is_confirmed','lead_days','rating_gap'
])
const NONNULL=new Set<QboAdminColumn>([
 'record_type','id','qbo','is_approved','is_show','is_no_show',
 'is_cancelled','is_rescheduled','is_confirmed','updated_at'
])
const DATE=new Set<QboAdminColumn>([
 'booked_date','actual_date','achievement_date','week_start'
])
const COLUMN_SET=new Set<string>(QBO_ADMIN_COLUMNS)
const STORAGE_SCHEMA_SET=new Set<string>(QBO_RECORD_STORAGE_COLUMNS)
export const QBO_FIELD_SPECS:readonly QboFieldSpec[]=Object.freeze(
 QBO_ADMIN_COLUMNS.map(name=>({
  name,
  type:NUMBER_FIELDS.has(name)?'real' as const:INTEGER_FIELDS.has(name)?'integer' as const:'text' as const,
  mode:SYSTEM.has(name)?'system' as const:ADVANCED.has(name)?'advanced' as const:'standard' as const,
  nullable:!NONNULL.has(name),
  description:SYSTEM.has(name)?'System-owned identity, source or version metadata':
   ADVANCED.has(name)?'Changes QBO classification, ownership or computed reporting':'Record content'
 }))
)
export const qboField=(name:string)=>QBO_FIELD_SPECS.find(x=>x.name===name)
export function validateQboSchemaColumns(columns:readonly string[]){
 const missing=QBO_ADMIN_COLUMNS.filter(c=>!columns.includes(c))
 const extra=columns.filter(c=>!STORAGE_SCHEMA_SET.has(c))
 return {ok:missing.length===0&&extra.length===0,missing,extra}
}
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&
 Number.isFinite(new Date(v+'T00:00:00Z').getTime())&&
 new Date(v+'T00:00:00Z').toISOString().startsWith(v)
function normalise(field:QboFieldSpec,value:unknown):QboValue|undefined{
 if(value===null)return field.nullable?null:undefined
 if(field.type==='integer'){
  return typeof value==='number'&&Number.isSafeInteger(value)&&
   (field.name==='lead_days'||value===0||value===1)?value:undefined
 }
 if(field.type==='real')return typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<1e9?value:undefined
 if(typeof value!=='string'||value.length>100000||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value))return undefined
 if((DATE.has(field.name)&&value!==''&&!validDate(value))||
   (field.name==='month_key'&&value!==''&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)))return undefined
 if(field.name==='record_type'&&!['Meeting','NonMeeting'].includes(value))return undefined
 if(field.name==='qbo'&&!['Meeting','NDA','RFQ'].includes(value))return undefined
 return value
}
export type QboPatchResult=
 |{ok:false;error:string}
 |{ok:true;patch:QboPatch;before:QboPatch;after:QboPatch;
    advancedFields:QboAdminColumn[];warnings:string[]}

/**
 * The proposed record is validated as a whole, not as disconnected cells.
 * The actual server MUST load the authoritative D1 row and check version,
 * source ownership, explicit grants and step-up authorization separately.
 */
export function validateQboPatch(input:unknown,current:QboRecord):QboPatchResult{
 if(!obj(input)||!obj(current))return {ok:false,error:'Invalid QBO edit request'}
 const fields=Object.keys(input)
 if(!fields.length||fields.length>48)return {ok:false,error:'A change must include 1–48 fields'}
 const patch:QboPatch={},before:QboPatch={},after:QboPatch={}
 const advanced:QboAdminColumn[]=[]
 for(const key of fields){
  if(!COLUMN_SET.has(key))return {ok:false,error:'Unknown QBO column: '+key}
  const spec=qboField(key)!
  if(spec.mode==='system')return {ok:false,error:'System-owned column requires a dedicated migration: '+key}
  const value=normalise(spec,input[key])
  if(value===undefined)return {ok:false,error:'Invalid value for '+key}
  if(!Object.prototype.hasOwnProperty.call(current,key))
   return {ok:false,error:'Current row lacks the expected schema: '+key}
  if(current[key]===value)continue
  const column=key as QboAdminColumn
  patch[column]=value
  before[column]=current[key] as QboValue
  after[column]=value
  if(spec.mode==='advanced')advanced.push(column)
 }
 if(!Object.keys(patch).length)return {ok:false,error:'The proposed QBO record has no changes'}
 const recordType=patch.record_type??current.record_type
 const qbo=patch.qbo??current.qbo
 if(!((recordType==='Meeting'&&qbo==='Meeting')||
    (recordType==='NonMeeting'&&(qbo==='NDA'||qbo==='RFQ'))))
  return {ok:false,error:'record_type and qbo classification must remain consistent'}
 const outcome=['is_show','is_no_show','is_cancelled'].map(k=>patch[k as QboAdminColumn]??current[k])
 if(outcome.filter(v=>v===1).length>1)return {ok:false,error:'A record cannot be both Show, No Show and Cancelled'}
 const warnings:string[]=[]
 if(advanced.length)warnings.push('Advanced corrections can affect QBO, ATL, TL and client performance reporting.')
 if('achievement_date' in patch||'booked_date' in patch||'actual_date' in patch)
  warnings.push('Date corrections require revalidating month_key, week_start, lead_days and meeting timezone fields.')
 if('is_approved' in patch||'canonical_status' in patch||'verdict' in patch)
  warnings.push('Approval/status corrections must be reconciled with CHUCK intake and Ops audit history.')
 if('sdr_rating' in patch||'tl_rating' in patch||'rating_gap' in patch)
  warnings.push('Rating corrections must reconcile rating_gap and review evidence.')
 return {ok:true,patch,before,after,advancedFields:advanced,warnings}
}
export type QboAdminDeleteMode='archive'|'restore'|'permanent-purge'
export function qboDeletionPolicy(mode:QboAdminDeleteMode){
 if(mode==='archive')return {
  permittedWithSeparateGrant:true,
  requiresExplicitRecordId:true,
  requiresReason:true,
  reversible:true,
  guard:'Retain immutable original snapshot and a tombstone respected by both QFR and CHUCK ingestion'
 }
 if(mode==='restore')return {
  permittedWithSeparateGrant:true,
  requiresExplicitRecordId:true,
  requiresReason:true,
  reversible:true,
  guard:'Validate archive snapshot, collisions and provenance before restoring reporting visibility'
 }
 return {
  permittedWithSeparateGrant:false,
  requiresExplicitRecordId:true,
  requiresReason:true,
  reversible:false,
  guard:'Separate two-person retention-approved purge and verified external backup'
 }
}
