/**
 * QBO administrator mutations. Entire module requires a separate LYNX write
 * flag, current server-side per-action grant and an OTP session created
 * within ten minutes. Never invoke with a browser-supplied actor.
 *
 * A D1 batch is one transaction. The final audit INSERT uses changes() plus
 * CHECK(guard=1): a stale canonical UPDATE / DELETE or failed archive
 * restoration aborts the complete batch, including preceding override rows.
 */
import {QBO_ADMIN_COLUMNS,QBO_RECORD_STORAGE_COLUMNS,validateQboPatch} from '../admin-control/qbo-field-contract.ts'
import {validateQboReferencePatch} from './qbo-field-options.ts'
import {atlOwnsQbo,atlQboScopeSql,validAtlQboPatch} from './atl-qbo-scope.ts'
type Row=Record<string,unknown>
type Actor={publicId:string;slackMemberId:string;otpCreatedMs:number}
type Result={status:number;body:Record<string,unknown>}
const err=(status:number,message:string):Result=>({status,body:{ok:false,error:message}})
const ok=(body:Record<string,unknown>):Result=>({status:200,body:{ok:true,...body}})
const object=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)
const ID=/^[A-Za-z0-9][A-Za-z0-9:_-]{0,79}$/
const REQUEST=/^[A-Za-z0-9_-]{20,80}$/
const REASON=/^[^\u0000-\u001f]{12,500}$/
const FRESH_MS=10*60*1000
const COLS=QBO_ADMIN_COLUMNS.join(',')
function valid(raw:unknown,mode:'APPLY'|'ARCHIVE'|'RESTORE'){
 if(!object(raw))return null
 const allow=mode==='APPLY'?
  ['id','expectedUpdatedAt','reason','requestId','confirmation','patch','advancedConfirmation']:
  mode==='ARCHIVE'?
  ['id','expectedUpdatedAt','reason','requestId','confirmation']:
  ['id','archivedAt','reason','requestId','confirmation']
 if(Object.keys(raw).some(k=>!allow.includes(k))||!allow.every(k=>
   ['advancedConfirmation'].includes(k)||k in raw))return null
 if(typeof raw.id!=='string'||!ID.test(raw.id)||
    typeof raw.requestId!=='string'||!REQUEST.test(raw.requestId)||
    typeof raw.reason!=='string'||!REASON.test(raw.reason)||raw.reason.trim()!==raw.reason||
    raw.confirmation!==mode)return null
 const version=mode==='RESTORE'?raw.archivedAt:raw.expectedUpdatedAt
 if(typeof version!=='string'||version.length>75)return null
 if(mode==='APPLY'&&!object(raw.patch))return null
 return raw
}
async function first(db:D1Database,sql:string,...args:unknown[]){
 return db.prepare(sql).bind(...args).first<Row>()
}
async function record(db:D1Database,id:string){
 return first(db,'SELECT '+COLS+' FROM qbo_records WHERE id=? LIMIT 1',id)
}
/** Archive snapshots must preserve ALL storage fields, including internal CHUCK
 * workflow lineage not exposed in the administrator editor. */
async function archiveSourceRecord(db:D1Database,id:string){
 return first(db,'SELECT * FROM qbo_records WHERE id=? LIMIT 1',id)
}
export async function qboAdminWriteReady(db:D1Database){
 // All 12 D1-safe grouped triggers MUST be present. Checking only the old
 // monolithic trigger names would incorrectly authorize a broken migration.
 const grouped=Array.from({length:6},(_,i)=>String(i+1).padStart(2,'0'))
  .flatMap(n=>['insert','update'].map(event=>
   'trg_qbo_admin_override_'+event+'_grp_'+n))
 const mandatory=['qbo_admin_field_overrides','qbo_admin_archives',
  'qbo_admin_action_audit','trg_qbo_admin_prevent_archived_reimport',...grouped]
 const result=await db.prepare("SELECT name FROM sqlite_master WHERE "+
  "(type='table' AND name IN ('qbo_admin_field_overrides','qbo_admin_archives','qbo_admin_action_audit')) "+
  "OR (type='trigger' AND (name='trg_qbo_admin_prevent_archived_reimport' "+
  "OR name LIKE 'trg_qbo_admin_override_insert_grp_%' "+
  "OR name LIKE 'trg_qbo_admin_override_update_grp_%'))"
 ).all<{name:string}>()
 const found=new Set((result.results||[]).map(x=>x.name))
 return mandatory.every(x=>found.has(x))
}
async function check(db:D1Database,input:Row,actor:Actor,now:number,action:string){
 if(!Number.isSafeInteger(actor.otpCreatedMs)||actor.otpCreatedMs>now||
    now-actor.otpCreatedMs>FRESH_MS)return err(403,'Fresh CHUCK OTP login required within ten minutes.')
 const existing=await first(db,
  'SELECT record_id,action,actor_member_id FROM qbo_admin_action_audit WHERE request_id=? LIMIT 1',
  input.requestId)
 if(existing)return String(existing.record_id)===String(input.id)&&existing.action===action&&
   existing.actor_member_id===actor.slackMemberId?
   ok({applied:true,idempotent:true,action,id:input.id}):
   err(409,'Request already used for another change.')
 if(!await qboAdminWriteReady(db))return err(503,'QBO archive/override migration is unavailable.')
 return null
}
function atLeastNewer(previous:unknown,now:number){
 const old=typeof previous==='string'?Date.parse(previous):NaN
 return new Date(Math.max(now,Number.isFinite(old)?old+1:now)).toISOString()
}
function audit(db:D1Database,input:Row,actor:Actor,action:string,at:string,before:unknown,after:unknown){
 return db.prepare(
  'INSERT INTO qbo_admin_action_audit '+
  '(event_id,request_id,record_id,action,actor_member_id,reason,before_json,after_json,recorded_at,guard) '+
  'VALUES(?,?,?,?,?,?,?,?,?,changes())'
 ).bind(crypto.randomUUID(),input.requestId,input.id,action,actor.slackMemberId,input.reason,
  before===null?null:JSON.stringify(before),after===null?null:JSON.stringify(after),at)
}
export async function applyQboEdit(db:D1Database,raw:unknown,actor:Actor,now:number,atlScope?:{testChannel:string}):Promise<Result>{
 const input=valid(raw,'APPLY')
 if(!input)return err(400,'Invalid edit, record version or explicit confirmation.')
 if(atlScope&&(!validAtlQboPatch(input.patch)||!await atlOwnsQbo(db,String(input.id),actor.slackMemberId,atlScope.testChannel)))
  return err(403,'Only your verified cluster submission fields may be corrected.')
 const state=await check(db,input,actor,now,'edit')
 if(state)return state
 const original=await record(db,String(input.id))
 if(!original)return err(404,'QBO record not found.')
 if(original.updated_at!==input.expectedUpdatedAt)return err(409,'Stale record. Reload and preview again.')
 if(atlScope&&(original.is_approved===1||original.approved==='Yes')&&object(input.patch)&&('prospect_name' in input.patch||'prospect_email' in input.patch))return err(409,'Approved prospect identity changes require the existing identity workflow.')
 const change=validateQboPatch(input.patch,original)
 if(!change.ok)return err(400,change.error)
 const references=await validateQboReferencePatch(db,change.patch)
 if(!references.ok)return err(400,references.error)
 if(change.advancedFields.length&&input.advancedConfirmation!=='ACCEPT_REPORTING_IMPACT')
  return err(400,'Confirm the impact on historical QBO reporting.')
 const changes=Object.entries(change.patch)
 const at=atLeastNewer(original.updated_at,now)
 const statements:D1PreparedStatement[]=[]
 for(const [field,value] of changes){
  statements.push(db.prepare(
   'INSERT INTO qbo_admin_field_overrides '+
   '(record_id,field_name,value_json,active,actor_member_id,reason,modified_at) '+
   'VALUES(?,?,?,1,?,?,?) ON CONFLICT(record_id,field_name) DO UPDATE SET '+
   'value_json=excluded.value_json,active=1,actor_member_id=excluded.actor_member_id,'+
   'reason=excluded.reason,modified_at=excluded.modified_at'
  ).bind(input.id,field,JSON.stringify(value),actor.slackMemberId,input.reason,at))
 }
 const safeFields=changes.map(([field])=>field)
 const sync=atlScope?{status:'PENDING',request_id:input.requestId,actor_member_id:actor.slackMemberId,at}:null
 const sql='UPDATE qbo_records SET '+safeFields.map(x=>x+'=?').join(',')+
  ',updated_at=?'+(sync?",workflow_delivery_json=json_set(coalesce(workflow_delivery_json,'{}'),'$.ATL_CONTENT_SYNC',json(?))":'')+
  ' WHERE id=? AND updated_at IS ?'+(atlScope?' AND '+atlQboScopeSql():'')
 statements.push(db.prepare(sql).bind(...changes.map(([,value])=>value),at,...(sync?[JSON.stringify(sync)]:[]),input.id,input.expectedUpdatedAt,...(atlScope?[actor.slackMemberId,atlScope.testChannel,atlScope.testChannel]:[])))
 statements.push(audit(db,input,actor,'edit',at,change.before,change.after))
 try{
  await db.batch(statements)
  return ok({applied:true,action:'edit',id:input.id,newVersion:at,
   fields:safeFields,advancedFields:change.advancedFields,warnings:change.warnings,...(sync?{slackSync:'PENDING'}:{})})
 }catch{return err(409,'Edit not committed. Reload and retry.')}
}
export async function archiveQbo(db:D1Database,raw:unknown,actor:Actor,now:number):Promise<Result>{
 const input=valid(raw,'ARCHIVE')
 if(!input)return err(400,'Invalid archive request, record version or confirmation.')
 const state=await check(db,input,actor,now,'archive')
 if(state)return state
 const original=await archiveSourceRecord(db,String(input.id))
 if(!original)return err(404,'QBO record not found.')
 if(original.updated_at!==input.expectedUpdatedAt)return err(409,'Stale record. Preview archive again.')
 const archived=await first(db,'SELECT restored_at FROM qbo_admin_archives WHERE record_id=?',input.id)
 if(archived&&archived.restored_at===null)return err(409,'QBO record is already archived.')
 const at=new Date(now).toISOString()
 try{
  await db.batch([
   db.prepare('INSERT OR REPLACE INTO qbo_admin_archives '+
    '(record_id,snapshot_json,archived_at,archived_by,reason,restored_at,restored_by) '+
    'VALUES(?,?,?,?,?,NULL,NULL)'
   ).bind(input.id,JSON.stringify(original),at,actor.slackMemberId,input.reason),
   db.prepare('DELETE FROM qbo_records WHERE id=? AND updated_at IS ?').bind(input.id,input.expectedUpdatedAt),
   audit(db,input,actor,'archive',at,
    {version:original.updated_at,source:original.refresh_run_id,recordType:original.record_type},
    {archived:true})
  ])
  return ok({applied:true,action:'archive',id:input.id,archivedAt:at,reversible:true})
 }catch{return err(409,'Archive not committed. Reload and retry.')}
}
export async function restoreQbo(db:D1Database,raw:unknown,actor:Actor,now:number):Promise<Result>{
 const input=valid(raw,'RESTORE')
 if(!input)return err(400,'Invalid restore request, archive version or confirmation.')
 const state=await check(db,input,actor,now,'restore')
 if(state)return state
 const archived=await first(db,
  'SELECT snapshot_json,archived_at,restored_at FROM qbo_admin_archives WHERE record_id=?',input.id)
 if(!archived||archived.restored_at!==null||archived.archived_at!==input.archivedAt)
  return err(409,'Archive changed. Reload before restoring.')
 if(await record(db,String(input.id)))return err(409,'A current record already uses that Response ID.')
 let parsed:unknown
 try{parsed=JSON.parse(String(archived.snapshot_json))}
 catch{return err(503,'Archive snapshot could not be read.')}
 if(!object(parsed)||QBO_ADMIN_COLUMNS.some(col=>!(col in parsed)))
  return err(503,'Archive snapshot is missing QBO fields.')
 const at=new Date(now).toISOString()
 // Rebuild only columns explicitly allowlisted by the reviewed system-owned
 // storage contract. Older archive snapshots may predate some workflow fields;
 // for these, D1 column defaults are used rather than inventing historical data.
 // Browser input never controls SQL identifiers or values used for restoration.
 const columns=QBO_RECORD_STORAGE_COLUMNS.filter(col=>Object.hasOwn(parsed,col))
 const extracts=columns.map(col=>col==='id'?'record_id':"json_extract(snapshot_json,'$."+col+"')").join(',')
 const sql='INSERT INTO qbo_records ('+columns.join(',')+') SELECT '+extracts+
  ' FROM qbo_admin_archives WHERE record_id=? AND restored_at=?'
 try{
  await db.batch([
   db.prepare('UPDATE qbo_admin_archives SET restored_at=?,restored_by=? '+
    'WHERE record_id=? AND archived_at=? AND restored_at IS NULL')
    .bind(at,actor.slackMemberId,input.id,input.archivedAt),
   db.prepare(sql).bind(input.id,at),
   audit(db,input,actor,'restore',at,{archived:true},
    {restored:true,source:parsed.refresh_run_id})
  ])
  return ok({applied:true,action:'restore',id:input.id})
 }catch{return err(409,'Restore not committed. Reload and retry.')}
}
export async function listArchivedQbo(db:D1Database,offset=0):Promise<Result>{
 const page=Number.isSafeInteger(offset)?Math.min(5000,Math.max(0,offset)):0
 const result=await db.prepare('SELECT record_id,archived_at,reason FROM qbo_admin_archives '+
  'WHERE restored_at IS NULL ORDER BY archived_at DESC LIMIT 26 OFFSET ?').bind(page).all()
 return ok({readOnly:true,records:(result.results||[]).slice(0,25).map(row=>({...row,record_id:String(row.record_id)})),
  hasMore:(result.results||[]).length>25,offset:page})
}
