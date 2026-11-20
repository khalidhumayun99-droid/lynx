/**
 * Private SDR TL management service — authenticated LYNX backend only.
 * No role/account/QBO source mutations. Management plan writes are atomically
 * version-checked and recorded in the existing append-only admin_event_log_v1.
 * Employee grant is bound to a verified numeric identity, not a display name.
 */
export type SdrtlActor={userId:number;memberId:string;isOwner:boolean}
type Row=Record<string,unknown>
const PRANIL_USER_ID=1002
const MONTH=/^20\d{2}-(0[1-9]|1[0-2])$/
const DATE=/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const fail=(error:string,status=400)=>({status,body:{ok:false,error}})
const ok=(body:Record<string,unknown>)=>({status:200,body:{ok:true,...body}})
const tableName=(kind:'sdr'|'client')=>kind==='sdr'?'"SDRTL-SDR-Settings"':'"SDRTL-Client-Management"'

export async function authorizeSdrtl(db:D1Database,publicId:string,memberId:string,ownerGrant:boolean):
 Promise<SdrtlActor|null>{
 try{
  const identity=await db.prepare(
   'SELECT u.user_id,u.primary_role_code,u.operational_team,u.operational_active '+
   'FROM lynx_otp_identities i JOIN user_registry u ON u.slack_member_id=i.slack_member_id '+
   'JOIN org_people p ON p.member_id=i.slack_member_id '+
   'WHERE i.public_id=? AND i.slack_member_id=? AND i.active=1 '+
   'AND i.verified_at_utc IS NOT NULL AND length(trim(i.verified_by))>0 '+
   'AND p.active=1 AND u.operational_active=1 LIMIT 1'
  ).bind(publicId,memberId).first<{
   user_id:number;primary_role_code:string;operational_team:string;operational_active:number
  }>()
  if(!identity||identity.operational_active!==1)return null
  if(ownerGrant)return {userId:identity.user_id,memberId,isOwner:true}
  // The owner delegates SDRTL only to this verified department leader.
  // Ordinary ATL/TL/admin status does not grant access to other employees.
  return identity.user_id===PRANIL_USER_ID&&
   identity.operational_team==='SDR'&&identity.primary_role_code==='TL'
    ?{userId:identity.user_id,memberId,isOwner:false}:null
 }catch{return null}
}

export async function readSdrtlOverview(db:D1Database,monthValue:string){
 if(!MONTH.test(monthValue))return fail('Invalid planning month')
 try{
  const [members,clients,metrics,coverage,employeePlans,accountPlans]=await Promise.all([
   db.prepare('SELECT * FROM "SDRTL-Team-Management" ORDER BY role_code,employee_name LIMIT 250')
    .all<Row>(),
   db.prepare('SELECT * FROM "SDRTL-Client-Overview" ORDER BY client_name,account_key LIMIT 500')
    .all<Row>(),
   db.prepare(
    "SELECT qbo,COUNT(*) AS count FROM qbo_records "+
    "WHERE COALESCE(NULLIF(month_key,''),substr(booked_date,1,7))=? "+
    "GROUP BY qbo ORDER BY count DESC"
   ).bind(monthValue).all<{qbo:string;count:number}>(),
   db.prepare(
    "SELECT COUNT(*) AS count FROM client_team_assignments "+
    "WHERE responsibility='SDR' AND effective_to_utc IS NULL"
   ).first<{count:number}>(),
   db.prepare('SELECT * FROM "SDRTL-SDR-Settings" WHERE period_month=?')
    .bind(monthValue).all<Row>(),
   db.prepare('SELECT * FROM "SDRTL-Client-Management" WHERE period_month=?')
    .bind(monthValue).all<Row>()
  ])
  // Read the exact requested month, never just the latest historical plan.
  // Missing plans remain NULL; zero means an explicitly configured zero target.
  const staffPlans=new Map((employeePlans.results||[]).map(x=>[Number(x.user_id),x]))
  const clientPlans=new Map((accountPlans.results||[]).map(x=>[Number(x.client_id),x]))
  const staff:Row[]=(members.results||[]).map(x=>{
   const plan=staffPlans.get(Number(x.user_id))
   return {...x,
    latest_plan_period_month:plan?monthValue:null,
    // Account capacity is a durable derived rule, not a month-specific target.
    account_capacity:x.account_capacity,
    monthly_qbo_target:plan?.monthly_qbo_target??null,
    monthly_call_target:plan?.monthly_call_target??null,
    attention_level:plan?.attention_level??null,
    attention_reason:plan?.attention_reason??null,
    review_due_date:plan?.review_due_date??null,
    plan_updated_by_user_id:plan?.updated_by_user_id??null,
    plan_updated_at_utc:plan?.updated_at_utc??null,
    plan_version:plan?.version??null}
  })
  const accounts:Row[]=(clients.results||[]).map(x=>{
   const plan=clientPlans.get(Number(x.client_id))
   return {...x,
    latest_plan_period_month:plan?monthValue:null,
    monthly_qbo_target:plan?.monthly_qbo_target??null,
    criticality:plan?.criticality??null,
    strategy:plan?.strategy??null,
    next_action:plan?.next_action??null,
    review_due_date:plan?.review_due_date??null,
    plan_updated_by_user_id:plan?.updated_by_user_id??null,
    plan_updated_at_utc:plan?.updated_at_utc??null,
    plan_version:plan?.version??null}
  })
  const active=staff.filter(x=>x.active===1)
  const counts={activeSdrs:active.filter(x=>x.role_code==='SDR').length,
   activeAtls:active.filter(x=>x.role_code==='ATL').length,
   activeTls:active.filter(x=>x.role_code==='TL').length,
   activeClients:accounts.filter(x=>x.active===1).length,
   qboTotal:(metrics.results||[]).reduce((n,x)=>n+Number(x.count||0),0),
   employeePlans:active.filter(x=>x.plan_version!==null).length,
   clientPlans:accounts.filter(x=>x.plan_version!==null).length}
  return ok({readOnly:false,month:monthValue,staff,clients:accounts,counts,
   qboKinds:metrics.results||[],source:'injcoedb',
   // Avoid a dangerously misleading 0-assigned result until coverage exists.
   assignmentCoverageReady:Number(coverage?.count||0)>0,
   notices:Number(coverage?.count||0)===0?[
    'Verified canonical SDR-client ownership is not populated. Workload and unassigned-account counts are withheld.'
   ]:[]})
 }catch{return fail('SDR Team Management is temporarily unavailable',503)}
}

export async function readSdrtlHistory(db:D1Database){
 try{
  const [admin,qbo]=await Promise.all([
   db.prepare(
    "SELECT event_id,actor_user_id,entity_type,entity_key,action,reason,"+
    "before_json,after_json,recorded_at_utc FROM admin_event_log_v1 "+
    "WHERE source_system='LYNX_SDRTL' ORDER BY recorded_at_utc DESC LIMIT 60"
   ).all<Row>(),
   db.prepare(
    "SELECT q.event_id,u.user_id AS actor_user_id,'qbo' AS entity_type,"+
    "q.record_id AS entity_key,'qbo.'||q.action AS action,q.reason,"+
    "q.before_json,q.after_json,q.recorded_at AS recorded_at_utc "+
    "FROM qbo_admin_action_audit q LEFT JOIN user_registry u "+
    "ON u.slack_member_id=q.actor_member_id "+
    "ORDER BY q.recorded_at DESC LIMIT 60"
   ).all<Row>()
  ])
  const events=[...(admin.results||[]),...(qbo.results||[])]
   .sort((a,b)=>String(b.recorded_at_utc||'').localeCompare(String(a.recorded_at_utc||'')))
   .slice(0,60)
  return ok({events})
 }catch{return fail('SDR management audit unavailable',503)}
}

function integer(value:unknown,max:number):number|null|undefined{
 if(value===null||value==='')return null
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>max)return undefined
 return value
}
function words(value:unknown,max:number):string|null|undefined{
 if(value===null||value==='')return null
 if(typeof value!=='string'||value.trim()!==value||value.length>max)return undefined
 return value
}
const asDate=(value:unknown):string|null|undefined=>{
 const text=words(value,10)
 if(text===undefined||text===null)return text
 return DATE.test(text)&&!Number.isNaN(Date.parse(text+'T00:00:00Z'))?text:undefined
}
export function validateSdrtlPlan(input:unknown):{ok:true;data:{
 kind:'sdr'|'client';subjectId:number;periodMonth:string;expectedVersion:number;
 values:Record<string,string|number|null>;reason:string
}}|{ok:false;error:string}{
 if(!input||typeof input!=='object'||Array.isArray(input))return {ok:false,error:'Invalid plan'}
 const x=input as Record<string,unknown>
 const core=['kind','subjectId','periodMonth','expectedVersion','reason','values','confirmation']
 if(Object.keys(x).length!==core.length||core.some(k=>!(k in x))||
  Object.keys(x).some(k=>!core.includes(k)))return {ok:false,error:'Unexpected plan fields'}
 if(x.kind!=='sdr'&&x.kind!=='client')return {ok:false,error:'Unknown plan type'}
 if(!Number.isSafeInteger(x.subjectId)||Number(x.subjectId)<1||
  !Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<0||
  Number(x.expectedVersion)>9999999||typeof x.periodMonth!=='string'||
  !MONTH.test(x.periodMonth)||typeof x.reason!=='string'||
  x.reason.trim()!==x.reason||x.reason.length<12||x.reason.length>500||
  x.confirmation!=='APPLY')return {ok:false,error:'Invalid period, version, reason or confirmation'}
 if(!x.values||typeof x.values!=='object'||Array.isArray(x.values))
  return {ok:false,error:'Invalid management values'}
 const raw=x.values as Record<string,unknown>
 const fields=x.kind==='sdr'?
  ['account_capacity','monthly_qbo_target','monthly_call_target','attention_level','attention_reason','review_due_date']:
  ['monthly_qbo_target','criticality','strategy','next_action','review_due_date']
 if(Object.keys(raw).length!==fields.length||fields.some(k=>!(k in raw))||
  Object.keys(raw).some(k=>!fields.includes(k)))return {ok:false,error:'Unexpected management fields'}
 const values:Record<string,string|number|null>={}
 for(const field of fields){
  const value=raw[field]
  const val=field==='account_capacity'?integer(value,100):
   field==='monthly_qbo_target'?integer(value,10000):
   field==='monthly_call_target'?integer(value,1000000):
   field==='review_due_date'?asDate(value):
   field==='attention_level'?words(value,20):
   field==='criticality'?words(value,20):
   field==='attention_reason'?words(value,2000):
   field==='strategy'?words(value,4000):words(value,2000)
  if(val===undefined)return {ok:false,error:'Invalid '+field}
  if(field==='attention_level'&&val!==null&&
   !['LOW','MEDIUM','HIGH','NEEDS_REVIEW'].includes(String(val)))
   return {ok:false,error:'Invalid attention level'}
  if(field==='criticality'&&val!==null&&
   !['LOW','NORMAL','HIGH','CRITICAL'].includes(String(val)))
   return {ok:false,error:'Invalid criticality'}
  values[field]=val
 }
 return {ok:true,data:{kind:x.kind,subjectId:Number(x.subjectId),
  periodMonth:x.periodMonth,expectedVersion:Number(x.expectedVersion),
  values,reason:x.reason}}
}
export async function saveSdrtlPlan(db:D1Database,actor:SdrtlActor,input:unknown){
 const validated=validateSdrtlPlan(input)
 if(!validated.ok)return fail(validated.error)
 const {kind,subjectId,periodMonth,expectedVersion,reason,values}=validated.data
 const table=tableName(kind)
 const key=kind==='sdr'?'user_id':'client_id'
 const scope=kind==='sdr'?
  "EXISTS(SELECT 1 FROM user_registry u WHERE u.user_id=? "+
  "AND u.operational_team='SDR' AND u.primary_role_code IN ('SDR','ATL') AND u.operational_active=1)":
  'EXISTS(SELECT 1 FROM client_registry c WHERE c.client_id=? AND c.operational_active=1)'
 const fields=Object.keys(values)
 try{
  const before=await db.prepare('SELECT * FROM '+table+' WHERE '+key+'=? AND period_month=?')
   .bind(subjectId,periodMonth).first<Row>()
  if((before?Number(before.version):0)!==expectedVersion)
   return fail('Plan changed. Refresh before saving.',409)
  const now=new Date().toISOString()
  const data=fields.map(f=>values[f])
  const mutation=expectedVersion===0?
   db.prepare('INSERT INTO '+table+' ('+key+',period_month,'+fields.join(',')+
    ',updated_by_user_id,updated_at_utc) SELECT ?,?,'+fields.map(()=>'?').join(',')+
    ',?,? WHERE '+scope+' AND NOT EXISTS(SELECT 1 FROM '+table+
    ' WHERE '+key+'=? AND period_month=?)')
    .bind(subjectId,periodMonth,...data,actor.userId,now,subjectId,subjectId,periodMonth):
   db.prepare('UPDATE '+table+' SET '+fields.map(f=>f+'=?').join(',')+
    ',updated_by_user_id=?,updated_at_utc=?,version=version+1 '+
    'WHERE '+key+'=? AND period_month=? AND version=? AND '+scope)
    .bind(...data,actor.userId,now,subjectId,periodMonth,expectedVersion,subjectId)
  const after={...values,[key]:subjectId,period_month:periodMonth,version:expectedVersion+1}
  const requestId='sdrtl:'+crypto.randomUUID()
  // D1 batch is atomic. The guard checks the immediately preceding mutation
  // affected exactly one row. No audit write is possible for a stale/no-op CAS.
  const audit=db.prepare(
   "INSERT INTO admin_event_log_v1(event_id,request_id,event_sequence,"+
   "actor_user_id,actor_member_id,entity_type,entity_key,action,source_system,"+
   "before_json,after_json,context_json,reason,recorded_at_utc,schema_version,guard) "+
   "VALUES(?,?,0,?,?,?,?,?,'LYNX_SDRTL',?,?,?,?,?,1,"+
   "CASE WHEN changes()=1 THEN 1 ELSE 0 END)"
  ).bind(
   requestId+':0',requestId,actor.userId,actor.memberId,
   kind==='sdr'?'person':'account',
   table+':'+subjectId+':'+periodMonth,'sdrtl.'+kind+'.plan.save',
   before?JSON.stringify(before):null,JSON.stringify(after),
   JSON.stringify({periodMonth,version:expectedVersion+1}),
   reason,now
  )
  await db.batch([mutation,audit])
  return ok({saved:true,kind,subjectId,month:periodMonth,
   version:expectedVersion+1,requestId})
 }catch{return fail('Plan changed or could not be audited; refresh and retry',409)}
}
