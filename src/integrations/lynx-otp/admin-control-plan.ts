/**
 * Admin Control governed change engine (v1).
 *
 * Never trust a browser actor, role or assignment. The owning LYNX OTP gateway
 * first verifies an active session plus the live lynx.admin entitlement.
 *
 * Preview: only SELECTs. Returns an HMAC-authenticated, short-lived proposal
 * bound to the current OTP session, employee, exact revision and change reason.
 * Commit: requires a separate live write entitlement, recent OTP authentication,
 * explicit confirmation, the feature flag, revision compare-and-swap and an
 * audit row in the same D1 batch. No legacy operator-password impersonation.
 *
 * Initial actions: account.create, account.assign, sdr.assign.
 * Creating a NEW SDR is deliberately excluded until Slack identity ownership
 * can be independently verified, rather than trusting an entered member ID.
 */
type Row=Record<string,unknown>
export type ChangeContext={publicId:string;slackMemberId:string;sessionHash:string}
export type ChangeResult={status:number;body:Record<string,unknown>}
type RequestShape={
 action:'account.create'|'account.assign'|'sdr.assign'
 key:string
 patch:{atlMemberId:string|null;active?:boolean}
 reason:string
 expectedUpdatedAt:string|null
}
type Plan={v:1;sub:string;sid:string;expiresAt:number;request:RequestShape}
type View={before:Row|null;after:Row;summary:string}
const CURRENT=1
const PREVIEW_TTL=3*60*1000
const ENCODER=new TextEncoder()
const DECODER=new TextDecoder()
const ok=(body:Record<string,unknown>,status=200):ChangeResult=>({status,body:{ok:status<400,...body}})
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const exact=(v:Record<string,unknown>,allowed:string[],required:string[])=>Object.keys(v).every(k=>allowed.includes(k))&&required.every(k=>k in v)
const code=(v:unknown):v is string=>typeof v==='string'&&/^[UW][A-Z0-9]{8,16}$/.test(v)
const name=(v:unknown):v is string=>typeof v==='string'&&v.length>=2&&v.length<=120&&v.trim()===v&&!/[\u0000-\u001f<>]/.test(v)
const reasonOk=(v:unknown):v is string=>typeof v==='string'&&v.length>=12&&v.length<=500&&v.trim()===v&&!/[\u0000-\u001f]/.test(v)
const version=(v:unknown):v is string|null=>v===null||typeof v==='string'&&v.length<=64&&/^[0-9TZ:.,+-]+$/.test(v)
const utf8url=(str:string)=>btoa(String.fromCharCode(...ENCODER.encode(str))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const fromUrl=(str:string)=>{
 if(!/^[A-Za-z0-9_-]+$/.test(str)||str.length>6000)throw Error('Bad ticket')
 const binary=atob(str.replace(/-/g,'+').replace(/_/g,'/'))
 return DECODER.decode(Uint8Array.from(binary,c=>c.charCodeAt(0)))
}
async function hmac(secret:string,msg:string){
 const key=await crypto.subtle.importKey('raw',ENCODER.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
 return {key,bytes:ENCODER.encode('LYNX_ADMIN_INTENT_V1:'+msg)}
}
async function sign(secret:string,payload:string){
 const x=await hmac(secret,payload)
 return utf8url(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',x.key,x.bytes))))
}
async function verify(secret:string,payload:string,signature:string){
 try{
  const x=await hmac(secret,payload)
  const raw=atob(signature.replace(/-/g,'+').replace(/_/g,'/'))
  if(raw.length!==32)return false
  return await crypto.subtle.verify('HMAC',x.key,Uint8Array.from(raw,c=>c.charCodeAt(0)),x.bytes)
 }catch{return false}
}
async function first(db:D1Database,sql:string,...params:unknown[]):Promise<Row|null>{
 return await db.prepare(sql).bind(...params).first<Row>()
}
function parseRequest(input:unknown):RequestShape|null{
 if(!object(input)||!exact(input,['action','key','patch','reason','expectedUpdatedAt'],['action','key','patch','reason']))
  return null
 const action=input.action
 if(!['account.create','account.assign','sdr.assign'].includes(String(action))||
    !reasonOk(input.reason)||!object(input.patch))return null
 if(!exact(input.patch,['atlMemberId','active'],['atlMemberId'])||
    !('atlMemberId' in input.patch))return null
 if(action==='account.create'){
  if(!name(input.key)||!code(input.patch.atlMemberId)||
    'active' in input.patch||'expectedUpdatedAt' in input)return null
  return {action,key:input.key,patch:{atlMemberId:input.patch.atlMemberId as string},
   reason:input.reason,expectedUpdatedAt:null}
 }
 if(action==='account.assign'){
  if(!name(input.key)||!('expectedUpdatedAt' in input)||
     !version(input.expectedUpdatedAt)||
     !(input.patch.atlMemberId===null||code(input.patch.atlMemberId))||
     ('active' in input.patch&&typeof input.patch.active!=='boolean'))return null
  return {action,key:input.key,patch:{
   atlMemberId:input.patch.atlMemberId as string|null,
   ...('active' in input.patch?{active:input.patch.active as boolean}:{})
  },reason:input.reason,expectedUpdatedAt:input.expectedUpdatedAt as string|null}
 }
 if(!code(input.key)||!code(input.patch.atlMemberId)||
    'active' in input.patch||!('expectedUpdatedAt' in input)||
    !version(input.expectedUpdatedAt))return null
 return {action:'sdr.assign',key:input.key,patch:{atlMemberId:input.patch.atlMemberId as string},
  reason:input.reason,expectedUpdatedAt:input.expectedUpdatedAt as string|null}
}
async function targetAtl(db:D1Database,memberId:string|null){
 if(memberId===null)return null
 const row=await first(db,"SELECT member_id,name,email FROM org_people WHERE member_id=? AND role='ATL' AND active=1",memberId)
 return row&&typeof row.name==='string'&&name(row.name)?row:null
}
function stale(){return ok({error:'Record changed. Refresh and preview the change again.'},409)}
function invalid(message:string,status=400){return ok({error:message},status)}
async function proposal(db:D1Database,r:RequestShape):Promise<ChangeResult & {view?:View}>{
 const dest=await targetAtl(db,r.patch.atlMemberId)
 if(r.patch.atlMemberId!==null&&!dest)return invalid('Choose a verified active ATL.',400)
 const owner=r.patch.atlMemberId,ownerName=dest?.name??null
 if(r.action==='account.create'){
  const duplicate=await first(db,'SELECT account FROM account_team_mapping WHERE lower(account)=lower(?) LIMIT 1',r.key)
  if(duplicate)return invalid('An account with this name already exists.',409)
  const view={before:null,after:{account:r.key,atl_member_id:owner,atl_name:ownerName,active:1},
   summary:'Create a new active account with an assigned ATL.'}
  return {...ok({}),view}
 }
 if(r.action==='account.assign'){
  const before=await first(db,
   'SELECT account,atl_member_id,atl_name,active,updated_at FROM account_team_mapping WHERE account=? LIMIT 1',r.key)
  if(!before)return invalid('Account not found.',404)
  if((before.updated_at??null)!==r.expectedUpdatedAt)return stale()
  const after={...before,atl_member_id:owner,atl_name:ownerName,
   active:'active' in r.patch?(r.patch.active?1:0):before.active}
  if(before.atl_member_id===after.atl_member_id&&Number(before.active)===Number(after.active))
   return invalid('The proposed assignment makes no changes.',409)
  return {...ok({}),view:{before,after,summary:'Change the assigned ATL or account active status.'}}
 }
 // The directory and reporting assignment must agree before any transfer.
 const before=await first(db,
  'SELECT sdr_member_id,sdr_name,sdr_email,atl_member_id,atl_name,active,updated_at '+
  'FROM sdr_reporting_mapping WHERE sdr_member_id=? LIMIT 1',r.key)
 const employee=await first(db,
  "SELECT member_id,role,active,manager_member_id FROM org_people WHERE member_id=? AND role='SDR' LIMIT 1",r.key)
 if(!before||!employee||Number(employee.active)!==1||Number(before.active)!==1)
  return invalid('Active SDR must exist in both organization and reporting mappings.',409)
 if((before.updated_at??null)!==r.expectedUpdatedAt)return stale()
 if((employee.manager_member_id??null)!==(before.atl_member_id??null))
  return invalid('SDR manager and reporting mappings disagree. Reconcile them before changing ownership.',409)
 if(before.atl_member_id===owner)return invalid('This SDR already reports to that ATL.',409)
 const after={...before,atl_member_id:owner,atl_name:ownerName}
 return {...ok({}),view:{before:{...before,manager_member_id:employee.manager_member_id},
  after,summary:'Transfer this existing SDR to a verified ATL, updating organization and reporting mappings.'}}
}
export async function previewAdminChange(db:D1Database,input:unknown,ctx:ChangeContext,secret:string,now:number):Promise<ChangeResult>{
 const r=parseRequest(input)
 if(!r)return invalid('Invalid change request. Provide action, key, validated patch and meaningful reason.')
 const output=await proposal(db,r)
 if(!output.view)return output
 const payload:Plan={v:CURRENT,sub:ctx.publicId,sid:ctx.sessionHash,expiresAt:now+PREVIEW_TTL,request:r}
 const encoded=utf8url(JSON.stringify(payload))
 const mac=await sign(secret,encoded)
 return ok({preview:{...output.view,action:r.action,key:r.key,reason:r.reason},
  ticket:encoded+'.'+mac,expiresInSeconds:PREVIEW_TTL/1000,requiresConfirmation:true})
}
export async function checkAdminWriteGrant(db:D1Database,publicId:string){
 try{
  const row=await first(db,
   'SELECT 1 AS granted FROM lynx_admin_write_grants WHERE public_id=? AND revoked_at_utc IS NULL LIMIT 1',publicId)
  return row?.granted===1
 }catch{return false}
}
async function readTicket(ticket:unknown,ctx:ChangeContext,secret:string,now:number):Promise<RequestShape|null>{
 if(typeof ticket!=='string'||ticket.length>6500)return null
 const parts=ticket.split('.')
 if(parts.length!==2||!(await verify(secret,parts[0],parts[1])))return null
 try{
  const obj:unknown=JSON.parse(fromUrl(parts[0]))
  if(!object(obj)||obj.v!==CURRENT||obj.sub!==ctx.publicId||obj.sid!==ctx.sessionHash||
    typeof obj.expiresAt!=='number'||obj.expiresAt<=now||obj.expiresAt>now+PREVIEW_TTL||
    !object(obj.request))return null
  // Exactly reconstruct the validated canonical request; reject any injected fields.
  const request=parseRequest(obj.request)
  if(!request||JSON.stringify(request)!==JSON.stringify(obj.request))return null
  return request
 }catch{return null}
}
function updatedAt(after:Row,now:number){
 const current=typeof after.updated_at==='string'?Date.parse(after.updated_at):0
 return new Date(Math.max(now,Number.isFinite(current)?current+1:now)).toISOString()
}
function audit(db:D1Database,id:string,ctx:ChangeContext,r:RequestShape,v:View,at:string,guard:string,params:unknown[]){
 const sql='INSERT INTO admin_control_audit_log'+
  '(event_id,operator_id,entity_type,entity_key,action,before_json,after_json,reason,created_at) '+
  'SELECT ?,?,?,?,?,?,?,?,? WHERE '+guard
 return db.prepare(sql).bind(id,'slack:'+ctx.slackMemberId,
  r.action.startsWith('account.')?'account':'sdr',r.key,r.action,
  v.before===null?null:JSON.stringify(v.before),JSON.stringify(v.after),
  r.reason,at,...params)
}
export async function applyAdminChange(db:D1Database,input:unknown,ctx:ChangeContext,secret:string,now:number):Promise<ChangeResult>{
 if(!object(input)||!exact(input,['ticket','confirmation'],['ticket','confirmation'])||
    input.confirmation!=='APPLY')return invalid('Explicit confirmation is required.')
 const request=await readTicket(input.ticket,ctx,secret,now)
 if(!request)return invalid('Preview expired or does not belong to this session. Preview again.',409)
 const result=await proposal(db,request)
 if(!result.view)return result
 const view=result.view,at=updatedAt(view.before||{},now),id=crypto.randomUUID()
 const stmts:D1PreparedStatement[]=[]
 if(request.action==='account.create'){
  stmts.push(db.prepare(
   'INSERT INTO account_team_mapping(account,active,atl_member_id,atl_name,updated_at,updated_by_member_id) '+
   'VALUES(?,1,?,?,?,?)'
  ).bind(request.key,request.patch.atlMemberId,view.after.atl_name,at,ctx.slackMemberId))
  view.after.updated_at=at
  stmts.push(audit(db,id,ctx,request,view,at,
   'EXISTS(SELECT 1 FROM account_team_mapping WHERE account=? AND updated_at=?)',
   [request.key,at]))
 }else if(request.action==='account.assign'){
  view.after.updated_at=at
  const active=Number(view.after.active)
  stmts.push(db.prepare(
   'UPDATE account_team_mapping SET atl_member_id=?,atl_name=?,active=?,updated_at=?,updated_by_member_id=? '+
   'WHERE account=? AND updated_at IS ?'
  ).bind(request.patch.atlMemberId,view.after.atl_name,active,at,
   ctx.slackMemberId,request.key,request.expectedUpdatedAt))
  stmts.push(audit(db,id,ctx,request,view,at,
   'EXISTS(SELECT 1 FROM account_team_mapping WHERE account=? AND updated_at=? AND atl_member_id IS ?)',
   [request.key,at,request.patch.atlMemberId]))
 }else{
  const original= view.before!
  const manager=original.manager_member_id??null
  view.after.updated_at=at
  stmts.push(db.prepare(
   'UPDATE sdr_reporting_mapping SET atl_member_id=?,atl_name=?,atl_email=?,updated_at=? '+
   'WHERE sdr_member_id=? AND updated_at IS ? AND active=1 AND EXISTS('+
   "SELECT 1 FROM org_people WHERE member_id=? AND role='SDR' AND active=1 AND manager_member_id IS ?)"
  ).bind(request.patch.atlMemberId,view.after.atl_name,
   (await targetAtl(db,request.patch.atlMemberId!))?.email||null,
   at,request.key,request.expectedUpdatedAt,request.key,manager))
  stmts.push(db.prepare(
   "UPDATE org_people SET manager_member_id=?,updated_at=?,updated_by_member_id=? "+
   "WHERE member_id=? AND role='SDR' AND active=1 AND manager_member_id IS ? AND "+
   'EXISTS(SELECT 1 FROM sdr_reporting_mapping WHERE sdr_member_id=? AND updated_at=? AND atl_member_id=?)'
  ).bind(request.patch.atlMemberId,at,ctx.slackMemberId,
   request.key,manager,request.key,at,request.patch.atlMemberId))
  stmts.push(audit(db,id,ctx,request,view,at,
   'EXISTS(SELECT 1 FROM sdr_reporting_mapping WHERE sdr_member_id=? AND updated_at=? AND atl_member_id=?)',
   [request.key,at,request.patch.atlMemberId]))
 }
 try{
  const results=await db.batch(stmts)
  if(!Array.isArray(results)||results.length!==stmts.length||
    results.some(x=>x.meta?.changes!==1))return stale()
  return ok({eventId:id,action:request.action,key:request.key,applied:true,
   recordedIn:'admin_control_audit_log',at})
 }catch(e){
  const message=String(e)
  if(/constraint|UNIQUE|FOREIGN KEY|conflict/i.test(message))return stale()
  return invalid('Change not applied; verify database/audit availability and try again.',503)
 }
}
