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
 'SELECT account,coe_member_id,sdr_member_id,apm_member_id,pm_member_id,atl_member_id,'+
 'atl_name,sagi_workspace_label,active,updated_at '+
 'FROM account_team_mapping ORDER BY account LIMIT 601'
const peopleSql=
 'SELECT member_id,name,email,team,role,manager_member_id,active,updated_at '+
 'FROM org_people ORDER BY team,role,name LIMIT 501'
const sdrSql=
 'SELECT sdr_member_id,sdr_name,sdr_email,atl_member_id,atl_name,atl_email,'+
 'tl_member_id,tl_name,active,updated_at '+
 'FROM sdr_reporting_mapping ORDER BY sdr_name LIMIT 601'
// CAN Stage 2: numeric relationship projection for Admin Control.
 // Only SAGI's source-specific workspace label remains on the legacy account
 // table during this transition. The authorization grants are unchanged.
// Admin-display-only projection preserves unresolved labels for review.
 // It must NEVER be consulted for account authorization or privilege grants.
const accountCanonicalSql =
 'SELECT account,coe_member_id,sdr_member_id,apm_member_id,pm_member_id,'+
 'atl_member_id,atl_name,sagi_workspace_label,active,updated_at '+
 'FROM v_canonical_admin_account_display_only ORDER BY account LIMIT 601'
const peopleCanonicalSql =
 'SELECT member_id,name,email,team,role,manager_member_id,active,updated_at '+
 'FROM v_canonical_org_people_current ORDER BY team,role,name LIMIT 501'
const sdrCanonicalSql =
 'SELECT sdr_member_id,sdr_name,sdr_email,atl_member_id,atl_name,atl_email,'+
 'tl_member_id,tl_name,active,updated_at '+
 'FROM v_canonical_sdr_reporting_current ORDER BY sdr_name LIMIT 601'
const accessRolesSql=
 'SELECT p.member_id,'+
 "CASE WHEN g.public_id IS NOT NULL AND g.revoked_at_utc IS NULL AND "+
 "a.public_id IS NOT NULL AND a.revoked_at_utc IS NULL THEN 'SUPER_ADMIN' "+
 "WHEN a.public_id IS NOT NULL AND a.revoked_at_utc IS NULL THEN 'ADMIN' "+
 "ELSE 'NONE' END AS accessRole,"+
 "v.updated_at_utc AS accessVersion,"+
 "CASE WHEN i.public_id IS NOT NULL AND i.active=1 AND i.verified_at_utc IS NOT NULL "+
 "AND length(trim(i.verified_by))>0 THEN 1 ELSE 0 END AS otpReady "+
 'FROM org_people p '+
 'LEFT JOIN lynx_otp_identities i ON i.slack_member_id=p.member_id '+
 "LEFT JOIN lynx_otp_access_grants a ON a.public_id=i.public_id AND a.permission='lynx.admin' "+
 'LEFT JOIN lynx_admin_full_grants g ON g.public_id=i.public_id '+
 'LEFT JOIN lynx_admin_role_versions v ON v.member_id=p.member_id '+
 'ORDER BY p.team,p.role,p.name LIMIT 501'
const accessRolesCanonicalSql =
 accessRolesSql.replace('FROM org_people p ','FROM v_canonical_org_people_current p ')
const mappingAuditSql=
 'SELECT change_id,entity_type,entity_key,action,field_name,old_value,new_value,'+
 'changed_by_member_id,changed_at FROM mapping_audit_log '+
 'ORDER BY changed_at DESC,change_id DESC LIMIT 121'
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
 'account_team_mapping'|'org_people'|'sdr_reporting_mapping'|'v_canonical_account_team_current'|'v_canonical_org_people_current'|'v_canonical_sdr_reporting_current'|'admin_control_audit_log'|'mapping_audit_log'){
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
type KnownTable='admin_control_audit_log'|'mapping_audit_log'|
 'lynx_otp_identities'|'lynx_otp_access_grants'|'lynx_admin_full_grants'|
 'lynx_admin_role_versions'
async function hasTable(db:D1Database,table:KnownTable){
 return Boolean(await db.prepare(
  "SELECT name FROM sqlite_master WHERE type='table' AND name=?"
 ).bind(table).first())
}
export async function getAdminControlSnapshot(db:D1Database,operatorId:string,
 {canonical=false}:{canonical?:boolean}={}){
 const [accountRows,peopleRows,sdrRows,allAccounts,allPeople,allSdrs,hasAudit,hasMappingAudit]=
  await Promise.all([
   rows(db,canonical?accountCanonicalSql:accountSql),
   rows(db,canonical?peopleCanonicalSql:peopleSql),
   rows(db,canonical?sdrCanonicalSql:sdrSql),
   count(db,canonical?'v_canonical_account_team_current':'account_team_mapping'),
   count(db,canonical?'v_canonical_org_people_current':'org_people'),
   count(db,canonical?'v_canonical_sdr_reporting_current':'sdr_reporting_mapping'),
   hasTable(db,'admin_control_audit_log'),
   hasTable(db,'mapping_audit_log')
  ])
 const accounts=short(accountRows,600)
 const roleTables:KnownTable[]=['lynx_otp_identities','lynx_otp_access_grants',
  'lynx_admin_full_grants','lynx_admin_role_versions']
 const roleReady=(await Promise.all(roleTables.map(t=>hasTable(db,t)))).every(Boolean)
 const roleRows=roleReady?await rows(db,canonical?accessRolesCanonicalSql:accessRolesSql):[]
 const byMember=new Map(roleRows.map(x=>[String(x.member_id||''),x]))
 const people:Row[]=short(peopleRows,500).map(person=>{
  const access=byMember.get(String(person.member_id||''))
  const accessRole=roleReady?String(access?.accessRole||'NONE'):'UNAVAILABLE'
  const operationalRole=String(person.role||'')
  return {...person,accessRole,accessVersion:access?.accessVersion??null,
   otpReady:Number(access?.otpReady)===1,
   roles:[operationalRole,...(['ADMIN','SUPER_ADMIN'].includes(accessRole)?[accessRole]:[])]
   }
 })
 const sdrs=short(sdrRows,600)
 const atls=people.filter(x=>x.role==='ATL'&&bool(x.active))
  .map(x=>({memberId:x.member_id,name:x.name}))
 const [auditTotal,mappingAuditTotal]=await Promise.all([
  hasAudit?count(db,'admin_control_audit_log'):Promise.resolve(null),
  hasMappingAudit?count(db,'mapping_audit_log'):Promise.resolve(null)
 ])
 return {
  ok:true as const,operatorId,role:'admin' as const,ownAtl:null,
  source:'injcoedb',readOnly:true as const,
  accounts,people,sdrs,atls,
  dualRoleSchemaReady:roleReady,
  stats:{
   totalAccounts:allAccounts,totalPeople:allPeople,totalSdrMappings:allSdrs,
   activeAccounts:accounts.filter(x=>bool(x.active)).length,
   unmappedAccounts:accounts.filter(x=>!x.atl_member_id).length,
   unmappedSdrs:sdrs.filter(x=>!x.atl_member_id).length,
   auditEvents:auditTotal,mappingHistoryEvents:mappingAuditTotal,
   auditAvailable:hasAudit,mappingHistoryAvailable:hasMappingAudit,
   accountListTruncated:allAccounts>accounts.length,
   peopleListTruncated:allPeople>people.length,
   sdrListTruncated:allSdrs>sdrs.length
  }
 }
}
export async function getAdminControlAudit(db:D1Database){
 const [hasAdmin,hasMapping]=await Promise.all([
  hasTable(db,'admin_control_audit_log'),hasTable(db,'mapping_audit_log')
 ])
 if(!hasAdmin&&!hasMapping)return {
  ok:true as const,readOnly:true as const,auditAvailable:false,
  mappingHistoryAvailable:false,events:[],auditCount:null,
  mappingHistoryCount:null,historyTruncated:false
 }
 const [adminRows,mappingRows,adminCount,mappingCount]=await Promise.all([
  hasAdmin?rows(db,auditSql):Promise.resolve([]),
  hasMapping?rows(db,mappingAuditSql):Promise.resolve([]),
  hasAdmin?count(db,'admin_control_audit_log'):Promise.resolve(null),
  hasMapping?count(db,'mapping_audit_log'):Promise.resolve(null)
 ])
 const events=[
  ...short(adminRows,120).map(x=>({
   eventId:String(x.event_id||''),operatorId:String(x.operator_id||''),
   entity:String(x.entity_type||''),key:String(x.entity_key||''),
   action:String(x.action||''),before:jsonValue(x.before_json),
   after:jsonValue(x.after_json),reason:String(x.reason||''),
   at:String(x.created_at||''),source:'admin_control_audit_log' as const
  })),
  ...short(mappingRows,120).map(x=>({
   eventId:String(x.change_id||''),operatorId:String(x.changed_by_member_id||''),
   entity:String(x.entity_type||''),key:String(x.entity_key||''),
   action:String(x.action||''),
   before:{[String(x.field_name||'field')]:x.old_value??null},
   after:{[String(x.field_name||'field')]:x.new_value??null},
   reason:null,at:String(x.changed_at||''),source:'mapping_audit_log' as const
  }))
 ].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,120)
 return {ok:true as const,readOnly:true as const,auditAvailable:hasAdmin,
  mappingHistoryAvailable:hasMapping,events,auditCount:adminCount,
  mappingHistoryCount:mappingCount,
  historyTruncated:(adminCount||0)+(mappingCount||0)>events.length}
}
