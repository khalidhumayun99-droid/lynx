/**
 * SDRTL v2: permanent settings, exact-source ATL read model, and one-cell
 * transactional auto-audit. No monthly targets, strategies, next actions,
 * typed reasons, or magic APPLY strings from the client.
 *
 * Caller MUST verify a current Slack OTP session and authorize the numeric
 * departmental TL / unique owner identity before any operation.
 */
import type {SdrtlActor} from './sdrtl-management.ts'

type Row=Record<string,unknown>
type Kind='sdr'|'client'|'identity'
type ColumnDef={kind:Kind;column:string;max?:number;values?:readonly string[]}
const SDR_COLUMNS=['account_capacity','risk_level','manager_notes','review_due_date'] as const
const CLIENT_COLUMNS=['priority','risk_level','outreach_mode','review_due_date'] as const
const MONTH=/^20\d{2}-(0[1-9]|1[0-2])$/
const DATE=/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const VIEW_COLUMNS:Record<string,readonly string[]>={
 employees:['employee_name','role_code','atl_name','manager_name','joining_date',
  'account_capacity','risk_level','manager_notes','review_due_date','employee_email','slack_member_id'],
 clients:['client_name','canonical_atl_name','canonical_sdr_name','priority',
  'risk_level','outreach_mode','qbo_count','review_due_date','source_updated_at'],
 atl:['client_name','canonical_sdr_name','priority','risk_level','outreach_mode',
  'qbo_count','review_due_date','source_updated_at'],
 qbo:['id','account','qbo','status','bookedDate','source']
}
const REASON=(kind:Kind,column:string)=>'SDRTL inline update of '+kind+' '+column.replaceAll('_',' ')
const fail=(message:string,status=400)=>({status,body:{ok:false,error:message}})
const ok=(v:Record<string,unknown>)=>({status:200,body:{ok:true,...v}})

function isoDate(v:unknown):v is string{
 return typeof v==='string'&&DATE.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&
  new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v
}
function validateColumn(kind:Kind,column:string,value:unknown){
 if(kind==='sdr'&&!SDR_COLUMNS.includes(column as typeof SDR_COLUMNS[number]))return false
 if(kind==='client'&&!CLIENT_COLUMNS.includes(column as typeof CLIENT_COLUMNS[number]))return false
 if(kind==='identity'&&column!=='joining_date')return false
 if(column==='joining_date')return value===null||isoDate(value)
 if(column==='review_due_date')return value===null||isoDate(value)
 if(column==='account_capacity')return Number.isSafeInteger(value)&&
  typeof value==='number'&&value>=0&&value<=100
 if(column==='risk_level')return value===null||['HIGH','MEDIUM','LOW'].includes(String(value))
 if(column==='priority')return value===null||['CRITICAL','HIGH','NORMAL','LOW'].includes(String(value))
 if(column==='outreach_mode')return ['EMAIL_ONLY','CALLS_AND_EMAIL','UNSPECIFIED'].includes(String(value))
 if(column==='manager_notes')return value===null||(typeof value==='string'&&
  value.length<=2000&&value.trim()===value)
 return false
}
export function validateSdrtlCell(raw:unknown):{
 ok:true;kind:Kind;subjectId:number;column:string;value:string|number|null;
 expectedVersion:number;expectedValue?:string|null
}|{ok:false;error:string}{
 if(raw===null||typeof raw!=='object'||Array.isArray(raw))return {ok:false,error:'Invalid cell update'}
 const input=raw as Record<string,unknown>,keys=Object.keys(input)
 const kind=input.kind
 const fields=kind==='identity'?
  ['kind','subjectId','column','value','expectedValue']:
  ['kind','subjectId','column','value','expectedVersion']
 if(keys.length!==fields.length||keys.some(k=>!fields.includes(k))||
  fields.some(k=>!(k in input)))return {ok:false,error:'Unexpected edit fields'}
 if(kind!=='sdr'&&kind!=='client'&&kind!=='identity')return {ok:false,error:'Unknown editor'}
 if(!Number.isSafeInteger(input.subjectId)||Number(input.subjectId)<1||
  typeof input.column!=='string'||!validateColumn(kind,input.column,input.value))
  return {ok:false,error:'Invalid management value'}
 if(kind==='identity'){
  if(input.expectedValue!==null&&(typeof input.expectedValue!=='string'||!isoDate(input.expectedValue)))
   return {ok:false,error:'Invalid previous date'}
  return {ok:true,kind,subjectId:Number(input.subjectId),column:input.column,
   value:input.value as string|null,expectedVersion:0,expectedValue:input.expectedValue as string|null}
 }
 if(!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<0||
  Number(input.expectedVersion)>999999)return {ok:false,error:'Invalid row version'}
 return {ok:true,kind,subjectId:Number(input.subjectId),column:input.column,
  value:input.value as string|number|null,expectedVersion:Number(input.expectedVersion)}
}
export async function readSdrtlDashboardV2(db:D1Database,month:string){
 if(!MONTH.test(month))return fail('Invalid performance month')
 try{
  const [people,clients,atl,types,byClient,overview,coverage]=await Promise.all([
   db.prepare('SELECT * FROM "SDRTL-Team-Management" ORDER BY role_code,employee_name LIMIT 250').all<Row>(),
   db.prepare('SELECT * FROM "SDRTL-Client-Overview" ORDER BY client_name,account_key LIMIT 500').all<Row>(),
   db.prepare('SELECT * FROM "SDRTL-ATL-Summary" ORDER BY atl_name LIMIT 60').all<Row>(),
   db.prepare("SELECT qbo,COUNT(*) AS count FROM qbo_records "+
    "WHERE COALESCE(NULLIF(month_key,''),substr(booked_date,1,7))=? GROUP BY qbo ORDER BY count DESC")
    .bind(month).all<{qbo:string;count:number}>(),
   db.prepare(
    "SELECT c.client_id,COUNT(q.id) AS qbo_count, "+
    "SUM(CASE WHEN q.is_approved=1 THEN 1 ELSE 0 END) AS approved_count,"+
    "SUM(CASE WHEN q.is_show=1 THEN 1 ELSE 0 END) AS show_count,"+
    "SUM(CASE WHEN q.is_no_show=1 THEN 1 ELSE 0 END) AS no_show_count "+
    "FROM client_registry c LEFT JOIN qbo_records q ON "+
    "lower(trim(q.account))=lower(trim(c.account_key)) AND "+
    "COALESCE(NULLIF(q.month_key,''),substr(q.booked_date,1,7))=? "+
    "GROUP BY c.client_id"
   ).bind(month).all<{client_id:number;qbo_count:number;approved_count:number;show_count:number;no_show_count:number}>(),
   db.prepare("SELECT COUNT(*) AS total,SUM(is_approved) AS approved,"+
    "SUM(is_show) AS show_meetings,SUM(is_no_show) AS no_show_meetings,"+
    "SUM(is_cancelled) AS cancelled,SUM(is_rescheduled) AS rescheduled "+
    "FROM qbo_records WHERE COALESCE(NULLIF(month_key,''),substr(booked_date,1,7))=?")
    .bind(month).first<Row>(),
   db.prepare("SELECT COUNT(*) AS count FROM client_team_assignments "+
    "WHERE responsibility='SDR' AND effective_to_utc IS NULL").first<{count:number}>()
  ])
  const clientMonth=new Map((byClient.results||[]).map(x=>[Number(x.client_id),x]))
  const staff=people.results||[]
  const accounts=(clients.results||[]).map(x=>{
   const matched=clientMonth.get(Number(x.client_id))
   return {...x,qbo_count:Number(matched?.qbo_count||0),
    approved_count:Number(matched?.approved_count||0),
    show_count:Number(matched?.show_count||0),
    no_show_count:Number(matched?.no_show_count||0)}
  })
  const atlCards=(atl.results||[]).map(a=>{
   const mine=accounts.filter(x=>x.active===1&&x.canonical_atl_user_id===a.atl_user_id)
   return {...a,qbo_on_mapped_accounts:mine.reduce((n,x)=>n+Number(x.qbo_count||0),0),
    approved_on_mapped_accounts:mine.reduce((n,x)=>n+Number(x.approved_count||0),0),
    // No false booking-time attribution to today's ATL or current SDR.
    qbo_attribution_note:'Activity for currently ATL-assigned accounts; not historical employee credit.'}
  })
  const sdr=staff.filter(x=>x.active===1&&x.role_code==='SDR')
  const activeClients=accounts.filter(x=>x.active===1)
  const report={
   activeSdrs:sdr.length,
   activeAtls:staff.filter(x=>x.active===1&&x.role_code==='ATL').length,
   activeTls:staff.filter(x=>x.active===1&&x.role_code==='TL').length,
   activeClients:activeClients.length,
   qboTotal:Number(overview?.total||0),
   approved:Number(overview?.approved||0),
   shows:Number(overview?.show_meetings||0),
   noShows:Number(overview?.no_show_meetings||0),
   cancelled:Number(overview?.cancelled||0),
   rescheduled:Number(overview?.rescheduled||0),
   totalSdrCapacity:sdr.reduce((n,x)=>n+Number(x.account_capacity||0),0),
   emailOnlyAccounts:activeClients.filter(x=>x.outreach_mode==='EMAIL_ONLY').length,
   highPriorityAccounts:activeClients.filter(x=>x.priority==='HIGH'||x.priority==='CRITICAL').length,
   highRiskAccounts:activeClients.filter(x=>x.risk_level==='HIGH').length,
   missingAtl:activeClients.filter(x=>x.canonical_atl_user_id===null).length,
   overdueReviews:activeClients.filter(x=>typeof x.review_due_date==='string'&&
    x.review_due_date<new Date().toISOString().slice(0,10)).length,
   employeeSettings:sdr.filter(x=>x.plan_version!==null).length,
   clientSettings:activeClients.filter(x=>x.plan_version!==null).length
  }
  return ok({month,staff,clients:accounts,atlSummaries:atlCards,counts:report,
   qboKinds:types.results||[],assignmentCoverageReady:Number(coverage?.count||0)>0,
   warnings:Number(coverage?.count||0)===0?[
    'Canonical SDR-to-client assignments are not populated. SDR workloads and free capacity cannot be verified.'
   ]:[],source:'injcoedb'})
 }catch{return fail('SDRTL v2 read model is unavailable',503)}
}

export async function saveSdrtlCellV2(db:D1Database,actor:SdrtlActor,raw:unknown){
 const validated=validateSdrtlCell(raw)
 if(!validated.ok)return fail(validated.error,400)
 const {kind,subjectId,column,value,expectedVersion}=validated
 const key=kind==='client'?'client_id':'user_id'
 const table=kind==='client'?'"SDRTL-Client-Management"':'"SDRTL-SDR-Settings"'
 const scope=kind==='client'?
  "EXISTS(SELECT 1 FROM client_registry c WHERE c.client_id=? AND c.operational_active=1)":
  "EXISTS(SELECT 1 FROM user_registry u WHERE u.user_id=? AND u.operational_active=1 "+
   "AND u.operational_team='SDR' AND u.primary_role_code "+
   (column==='account_capacity'?"='SDR'":"IN ('SDR','ATL')")+")"
 try{
  const now=new Date().toISOString(),requestId='sdrtl:'+crypto.randomUUID()
  if(kind==='identity'){
   // The authoritative registry date has compare-and-swap semantics too.
   const before=await db.prepare("SELECT user_id,joining_date,joining_date_source "+
    "FROM user_registry WHERE user_id=? AND operational_team='SDR' "+
    "AND primary_role_code IN ('SDR','ATL','TL') AND operational_active=1")
    .bind(subjectId).first<Row>()
   if(!before)return fail('Employee not available in the SDR department',404)
   if((before.joining_date??null)!==(validated.expectedValue??null))
    return fail('Joining date changed. Refresh before retrying.',409)
   if((before.joining_date??null)===value)return ok({saved:true,version:null,value})
   const after={...before,joining_date:value,joining_date_source:'SDRTL_VERIFIED_INLINE_CORRECTION'}
   const mutation=db.prepare("UPDATE user_registry SET joining_date=?,"+
    "joining_date_source='SDRTL_VERIFIED_INLINE_CORRECTION' "+
    "WHERE user_id=? AND joining_date IS ? AND operational_team='SDR' "+
    "AND operational_active=1")
    .bind(value,subjectId,validated.expectedValue??null)
   const audit=auditStatement(db,{actor,kind,subjectId,column,requestId,now,before,after})
   await db.batch([mutation,audit])
   return ok({saved:true,value,version:null,requestId})
  }
  const before=await db.prepare('SELECT * FROM '+table+' WHERE '+key+'=?')
   .bind(subjectId).first<Row>()
  const actual=before?Number(before.version):0
  if(actual!==expectedVersion)return fail('This record changed. Refresh before saving.',409)
  const existing=before?.[column]??(column==='outreach_mode'?'UNSPECIFIED':
    column==='account_capacity'?2:null)
  if(existing===value)return ok({saved:true,value,version:actual})
  const next=actual+1
  const mutation=actual===0?
   db.prepare('INSERT INTO '+table+' ('+key+','+column+',updated_by_user_id,updated_at_utc) '+
    'SELECT ?,?,?,? WHERE '+scope+' AND NOT EXISTS (SELECT 1 FROM '+table+' WHERE '+key+'=?)')
    .bind(subjectId,value,actor.userId,now,subjectId,subjectId):
   db.prepare('UPDATE '+table+' SET '+column+'=?,updated_by_user_id=?,'+
    'updated_at_utc=?,version=version+1 WHERE '+key+'=? AND version=? AND '+scope)
    .bind(value,actor.userId,now,subjectId,actual,subjectId)
  const after={...(before||{}),[key]:subjectId,[column]:value,version:next,
   updated_by_user_id:actor.userId,updated_at_utc:now}
  const audit=auditStatement(db,{actor,kind,subjectId,column,requestId,now,before,after})
  await db.batch([mutation,audit])
  return ok({saved:true,value,version:next,requestId})
 }catch{return fail('Update rejected: record changed or audit could not be written',409)}
}
function auditStatement(db:D1Database,entry:{
 actor:SdrtlActor;kind:Kind;subjectId:number;column:string;requestId:string;now:string;
 before:Row|null;after:Row
}){
 const {actor,kind,subjectId,column,requestId,now,before,after}=entry
 return db.prepare("INSERT INTO admin_event_log_v1("+
  "event_id,request_id,event_sequence,actor_user_id,actor_member_id,"+
  "entity_type,entity_key,action,source_system,before_json,after_json,"+
  "context_json,reason,recorded_at_utc,schema_version,guard) "+
  "VALUES(?,?,0,?,?,?,?,?,'LYNX_SDRTL',?,?,?,?,?,1,CASE WHEN changes()=1 THEN 1 ELSE 0 END)")
  .bind(requestId+':0',requestId,actor.userId,actor.memberId,
   kind==='client'?'account':'person',kind+':'+subjectId,
   'sdrtl.inline.'+column,before?JSON.stringify(before):null,JSON.stringify(after),
   JSON.stringify({kind,column,method:'inline_autosave',uiPromptedReason:false}),
   REASON(kind,column),now)
}
export async function readSdrtlPreferencesV2(db:D1Database,userId:number){
 try{
  const rows=await db.prepare('SELECT view_key,columns_json,sort_json,group_by,version '+
   'FROM "SDRTL-View-Preferences" WHERE user_id=?').bind(userId).all<Row>()
  return ok({preferences:rows.results||[]})
 }catch{return fail('Column preferences unavailable',503)}
}
export async function saveSdrtlPreferencesV2(db:D1Database,actor:SdrtlActor,raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('Invalid column preferences')
 const x=raw as Record<string,unknown>
 if(Object.keys(x).length!==5||
  !['view','columns','sort','groupBy','expectedVersion'].every(k=>k in x))
  return fail('Unexpected column preference fields')
 const view=x.view
 if(typeof view!=='string'||!Object.hasOwn(VIEW_COLUMNS,view))return fail('Unknown table view')
 if(!Array.isArray(x.columns)||x.columns.length<1||x.columns.length>25)return fail('Invalid columns')
 const cols=x.columns
 if(cols.some(v=>typeof v!=='string'||!VIEW_COLUMNS[view].includes(v))||
   new Set(cols).size!==cols.length)return fail('Unknown or duplicate columns')
 const pinned=view==='employees'?'employee_name':view==='qbo'?'id':'client_name'
 if(!cols.includes(pinned))return fail('Identifier column cannot be hidden')
 if(!x.sort||typeof x.sort!=='object'||Array.isArray(x.sort))return fail('Invalid sort')
 const sort=x.sort as Record<string,unknown>
 if(Object.keys(sort).some(k=>!['field','direction','widths'].includes(k))||
   sort.field!==undefined&&
    (typeof sort.field!=='string'||!VIEW_COLUMNS[view].includes(sort.field))||
   sort.direction!==undefined&&sort.direction!=='asc'&&sort.direction!=='desc')
  return fail('Unknown sort fields')
 if(sort.widths!==undefined){
  if(!sort.widths||typeof sort.widths!=='object'||Array.isArray(sort.widths))
   return fail('Invalid column widths')
  const widths=sort.widths as Record<string,unknown>
  if(Object.entries(widths).some(([k,v])=>!VIEW_COLUMNS[view].includes(k)||
    !Number.isSafeInteger(v)||Number(v)<70||Number(v)>600))
   return fail('Invalid column width')
 }
 if(!['ATL','SDR','CLIENT','NONE',null].includes(x.groupBy as string|null))
  return fail('Unsupported grouping')
 if(!Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<0)
  return fail('Invalid layout version')
 try{
  const prev=await db.prepare('SELECT version FROM "SDRTL-View-Preferences" '+
   'WHERE user_id=? AND view_key=?').bind(actor.userId,view).first<{version:number}>()
  const actual=prev?Number(prev.version):0
  if(actual!==x.expectedVersion)return fail('Column layout changed. Refresh first.',409)
  const columns=JSON.stringify(cols),sortJson=JSON.stringify(sort)
  const now=new Date().toISOString()
  const result=actual===0?
   await db.prepare('INSERT INTO "SDRTL-View-Preferences" '+
    '(user_id,view_key,columns_json,sort_json,group_by,updated_at_utc) VALUES(?,?,?,?,?,?)')
    .bind(actor.userId,view,columns,sortJson,x.groupBy,now).run():
   await db.prepare('UPDATE "SDRTL-View-Preferences" SET columns_json=?,sort_json=?,'+
    'group_by=?,updated_at_utc=?,version=version+1 WHERE user_id=? AND view_key=? AND version=?')
    .bind(columns,sortJson,x.groupBy,now,actor.userId,view,actual).run()
  if(result.meta.changes!==1)return fail('Column layout changed. Reload.',409)
  return ok({saved:true,version:actual+1,view})
 }catch{return fail('Column layout could not be saved',409)}
}
