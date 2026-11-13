/**
 * Read-only Admin Control data projection over existing CHUCK D1 mappings.
 *
 * Caller MUST authenticate a non-expired LYNX OTP session AND check a live
 * lynx.admin D1 grant before invoking either query. No writes, no inferred
 * employee attribution, no privileged Domain Engine operator impersonation.
 * These are fixed SELECT queries only; personal record visibility is gated
 * in the owning Worker, not the React dashboard.
 */
type Row=Record<string,unknown>
const accountSql=
 'SELECT account,coe_member_id,apm_member_id,pm_member_id,atl_member_id,'+
 'atl_name,sagi_workspace_label,active,updated_at '+
 'FROM account_team_mapping ORDER BY account LIMIT 601'
const peopleSql=
 'SELECT member_id,name,email,team,role,manager_member_id,active,updated_at '+
 'FROM org_people WHERE role IN (\'SDR\',\'ATL\',\'TL\') ORDER BY role,name LIMIT 501'
const sdrSql=
 'SELECT sdr_member_id,sdr_name,sdr_email,atl_member_id,atl_name,atl_email,'+
 'tl_member_id,tl_name,active,updated_at '+
 'FROM sdr_reporting_mapping ORDER BY sdr_name LIMIT 601'
const auditSql=
 'SELECT event_id,operator_id,entity_type,entity_key,action,before_json,'+
 'after_json,reason,created_at FROM admin_control_audit_log '+
 'ORDER BY created_at DESC,event_id DESC LIMIT 121'
async function rows(db:D1Database,sql:string):Promise<Row[]>{
 const output=await db.prepare(sql).all<Row>()
 if(!output.success)throw Error('Database query failed')
 return output.results||[]
}
async function count(db:D1Database,table:
 'account_team_mapping'|'org_people'|'sdr_reporting_mapping'|'admin_control_audit_log'){
 const row=await db.prepare('SELECT COUNT(*) AS n FROM '+table).first<{n:number}>()
 return Number(row?.n||0)
}
const short=(a:Row[],cap:number)=>a.slice(0,cap)
const bool=(n:unknown)=>Number(n)===1
function jsonValue(raw:unknown):Record<string,unknown>|null{
 if(typeof raw!=='string')return null
 try{
  const value:unknown=JSON.parse(raw)
  return value&&typeof value==='object'&&!Array.isArray(value)
   ?value as Record<string,unknown>:null
 }catch{return null}
}
async function auditPresent(db:D1Database){
 return Boolean(await db.prepare(
  "SELECT name FROM sqlite_master WHERE type='table' AND name='admin_control_audit_log'"
 ).first())
}
export async function getAdminControlSnapshot(db:D1Database,operatorId:string){
 const [accountRows,peopleRows,sdrRows,allAccounts,allPeople,allSdrs,hasAudit]=
  await Promise.all([
   rows(db,accountSql),rows(db,peopleSql),rows(db,sdrSql),
   count(db,'account_team_mapping'),count(db,'org_people'),
   count(db,'sdr_reporting_mapping'),auditPresent(db)
  ])
 const accounts=short(accountRows,600)
 const people=short(peopleRows,500)
 const sdrs=short(sdrRows,600)
 const atls=people.filter(x=>x.role==='ATL'&&bool(x.active))
  .map(x=>({memberId:x.member_id,name:x.name}))
 const auditTotal=hasAudit?await count(db,'admin_control_audit_log'):null
 return {
  ok:true as const,operatorId,role:'admin' as const,ownAtl:null,
  source:'injcoedb',readOnly:true as const,
  accounts,people,sdrs,atls,
  stats:{
   totalAccounts:allAccounts,totalPeople:allPeople,totalSdrMappings:allSdrs,
   activeAccounts:accounts.filter(x=>bool(x.active)).length,
   unmappedAccounts:accounts.filter(x=>!x.atl_member_id).length,
   unmappedSdrs:sdrs.filter(x=>!x.atl_member_id).length,
   auditEvents:auditTotal,auditAvailable:hasAudit,
   accountListTruncated:allAccounts>accounts.length,
   peopleListTruncated:allPeople>people.length,
   sdrListTruncated:allSdrs>sdrs.length
  }
 }
}
export async function getAdminControlAudit(db:D1Database){
 if(!await auditPresent(db))return {
  ok:true as const,readOnly:true as const,auditAvailable:false,events:[],
  auditCount:null,historyTruncated:false
 }
 const [all,total]=await Promise.all([
  rows(db,auditSql),count(db,'admin_control_audit_log')
 ])
 const events=short(all,120).map(x=>({
  eventId:x.event_id,operatorId:x.operator_id,entity:x.entity_type,
  key:x.entity_key,action:x.action,before:jsonValue(x.before_json),
  after:jsonValue(x.after_json),reason:x.reason,at:x.created_at
 }))
 return {ok:true as const,readOnly:true as const,auditAvailable:true,events,
  auditCount:total,historyTruncated:total>events.length}
}
