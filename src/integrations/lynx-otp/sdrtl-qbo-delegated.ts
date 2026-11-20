/**
 * Delegated SDR TL QBO actions. Caller MUST authenticate the OTP session and
 * authorize the verified SDR TL actor before entering this module. This path
 * deliberately does not reuse or relax the owner-only admin QBO permission.
 * Existing QBO source-safe editors, signed previews and audit are reused.
 */
import {listQboForAdmin,getQboForAdmin,previewQboForAdmin,previewArchiveQboForAdmin,verifiedQboSchema} from './qbo-record-read.ts'
import {applyQboEdit,archiveQbo,restoreQbo,listArchivedQbo,qboAdminWriteReady} from './qbo-record-write.ts'
import {loadQboEditOptions} from './qbo-field-options.ts'
import {issueQboIntent,readQboIntent} from './qbo-intent.ts'

type Result={status:number;body:Record<string,unknown>}
type Context={publicId:string;sessionHash:string;slackMemberId:string;createdMs:number}
const fail=(status:number,error:string):Result=>({status,body:{ok:false,error}})
const ok=(body:Record<string,unknown>):Result=>({status:200,body:{ok:true,...body}})
const PREFIX='/api/lynx-auth/sdrtl/qbo/'
export const SDRTL_QBO_SUFFIXES=Object.freeze([
 'search','record','capabilities','options','preview','archive-preview',
 'edit','archive','restore','restore-preview','archived'
])
const RESPONSE_ID=/^[A-Za-z0-9][A-Za-z0-9:_-]{0,79}$/
const fresh=(actor:Context,now:number)=>Number.isSafeInteger(actor.createdMs)&&
 actor.createdMs<=now&&now-actor.createdMs<=10*60*1000

export async function handleSdrtlQbo(db:D1Database,request:Request,actor:Context,
 secret:string,enabled:boolean,now:number):Promise<Result>{
 const path=new URL(request.url).pathname
 if(!path.startsWith(PREFIX))return fail(404,'Not found')
 const action=path.slice(PREFIX.length)
 if(!SDRTL_QBO_SUFFIXES.includes(action))return fail(404,'Not found')
 const read=['search','record','capabilities','options','archived'].includes(action)
 if(request.method!==(read?'GET':'POST'))return fail(405,'Method not allowed')
 const schema=await verifiedQboSchema(db)
 if(!schema.ok)return fail(503,'QBO source schema verification failed')
 const url=new URL(request.url)
 const params=url.searchParams
 const queryFields=action==='search'?['query','offset']:
  action==='record'?['id']:action==='archived'?['offset']:[]
 if([...params.keys()].some(k=>!queryFields.includes(k)))return fail(400,'Unexpected query')
 const safeWriter=enabled&&await qboAdminWriteReady(db)
 const permitted=safeWriter&&fresh(actor,now)
 if(action==='capabilities')return ok({
  readOnly:!permitted,canEdit:permitted,canArchive:permitted,canRestore:permitted,
  enabled,requiresFreshOtp:!fresh(actor,now),sourceGuardsReady:safeWriter,
  reason:!enabled?'Department QBO writes are disabled by release policy':
   !safeWriter?'QBO source protection must pass schema validation':
   !fresh(actor,now)?'Sign in with a fresh Slack OTP to edit QBO records':
   'Department QBO actions require an approved, signed preview and permanent audit.'
 })
 if(action==='search')return listQboForAdmin(db,{
  query:params.get('query')||'',offset:params.get('offset')||'0',limit:'25'
 })
 if(action==='record')return getQboForAdmin(db,params.get('id'))
 if(action==='options')return ok(await loadQboEditOptions(db))
 if(action==='archived'){
  const value=params.get('offset')||'0'
  if(!/^\d{1,4}$/.test(value))return fail(400,'Invalid offset')
  return listArchivedQbo(db,Number(value))
 }
 const origin=request.headers.get('Origin')
 const here=new URL(request.url)
 if(here.protocol!=='https:'||origin!==here.origin||
  ['same-site','cross-site'].includes(request.headers.get('Sec-Fetch-Site')||''))
  return fail(403,'Same-origin signed action required')
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))
  return fail(415,'JSON expected')
 const text=await request.text()
 if(text.length>16000)return fail(413,'QBO request too large')
 let parsed:unknown
 try{parsed=JSON.parse(text)}catch{return fail(400,'Invalid JSON')}
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return fail(400,'Invalid action')
 const x=parsed as Record<string,unknown>
 const context={publicId:actor.publicId,sessionHash:actor.sessionHash}
 const edit=action==='edit'||action==='preview'
 const archive=action==='archive'||action==='archive-preview'
 const restore=action==='restore'||action==='restore-preview'
 if(!edit&&!archive&&!restore)return fail(404,'Unknown QBO operation')
 if(action==='preview'||action==='archive-preview'){
  const result=action==='preview'?
   await previewQboForAdmin(db,parsed):await previewArchiveQboForAdmin(db,parsed)
  if(result.status!==200)return result
  const id=String(x.id),version=String(x.expectedUpdatedAt)
  const payload=edit?
   {id:x.id,expectedUpdatedAt:x.expectedUpdatedAt,patch:x.patch,reason:x.reason}:
   {id:x.id,expectedUpdatedAt:x.expectedUpdatedAt,reason:x.reason}
  const ticket=await issueQboIntent(secret,context,edit?'edit':'archive',
   id,version,payload,now)
  return ok({...result.body,ticket,expiresInSeconds:180})
 }
 if(!permitted)return fail(403,'Department QBO writes are not enabled or require a fresh OTP')
 if(action==='restore-preview'){
  if(Object.keys(x).length!==3||!['id','archivedAt','reason'].every(k=>k in x)||
   typeof x.id!=='string'||!RESPONSE_ID.test(x.id)||
   typeof x.archivedAt!=='string'||x.archivedAt.length>75||
   typeof x.reason!=='string'||x.reason.trim()!==x.reason||
   x.reason.length<12||x.reason.length>500)
   return fail(400,'Invalid restore preview')
  const record=await db.prepare('SELECT archived_at FROM qbo_admin_archives WHERE record_id=? AND restored_at IS NULL LIMIT 1')
   .bind(x.id).first<{archived_at:string}>()
  if(!record||record.archived_at!==x.archivedAt)return fail(409,'Archive changed')
  const payload={id:x.id,archivedAt:x.archivedAt,reason:x.reason}
  const ticket=await issueQboIntent(secret,context,'restore',x.id,x.archivedAt,payload,now)
  return ok({readOnly:true,action:'restore',id:x.id,archivedAt:x.archivedAt,
   reason:x.reason,ticket,expiresInSeconds:180,applied:false})
 }
 const mode=edit?'edit':archive?'archive':'restore'
 const keys=mode==='edit'?['id','expectedUpdatedAt','patch','reason']:
  mode==='archive'?['id','expectedUpdatedAt','reason']:['id','archivedAt','reason']
 const allowed=new Set([...keys,'ticket','confirmation',...(mode==='edit'?['advancedConfirmation']:[])])
 if(keys.some(k=>!(k in x))||Object.keys(x).some(k=>!allowed.has(k))||
  typeof x.ticket!=='string')return fail(403,'Signed preview required')
 const payload=Object.fromEntries(keys.map(k=>[k,x[k]]))
 const ticket=await readQboIntent(secret,context,x.ticket,mode,payload,now)
 const version=mode==='restore'?x.archivedAt:x.expectedUpdatedAt
 if(!ticket||ticket.id!==x.id||ticket.version!==version)
  return fail(403,'Signed QBO preview expired or changed')
 const input={...payload,requestId:ticket.requestId,confirmation:x.confirmation,
  ...(mode==='edit'&&'advancedConfirmation' in x?
   {advancedConfirmation:x.advancedConfirmation}:{})}
 const identity={publicId:actor.publicId,slackMemberId:actor.slackMemberId,
  otpCreatedMs:actor.createdMs}
 return mode==='edit'?applyQboEdit(db,input,identity,now):
  mode==='archive'?archiveQbo(db,input,identity,now):
  restoreQbo(db,input,identity,now)
}
