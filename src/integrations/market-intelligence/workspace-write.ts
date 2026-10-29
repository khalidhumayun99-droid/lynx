/** MI-06: separate private mutation boundary. No public/admin or outreach forwarding. */
import {authorizeWorkspaceActor,authorizeWorkspaceWriteRequest,type MarketIntelligenceEnv} from './authorization.ts'
import {validateCaseWrite,type WorkspaceWriteRoute} from '../../features/karan/market-analytics/lib/workspace-forms.ts'
import {issueWorkspaceCsrf} from './workspace-csrf.ts'
import {readBoundedJson} from './bounded-json.ts'
const PREFIX='/api/mi-private/'
const WRITE=new Set(['case-create','event-record','review-record'])
const responseHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
 'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'}
const json=(value:Record<string,unknown>,status:number,other:Record<string,string>={})=>Response.json(value,{status,headers:{...responseHeaders,...other}})
const denied=()=>json({ok:false,error:'Access denied'},403)
const missing=()=>json({ok:false,error:'Endpoint not configured'},404)
const unavailable=()=>json({ok:false,error:'Workspace unavailable'},503)
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
function sameOrigin(request:Request){
 const origin=new URL(request.url).origin
 const provided=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site')
 return (!provided||provided===origin)&&(!site||site==='same-origin')
}
export async function handleWorkspaceWrite(request:Request,env:MarketIntelligenceEnv):Promise<Response>{
 const path=new URL(request.url).pathname
 if(!path.startsWith(PREFIX))return missing()
 const key=path.slice(PREFIX.length)
 if(key!=='write-csrf'&&!WRITE.has(key))return missing()
 if(env.MI_PRIVATE_ENABLED!=='true'||env.MI_WORKSPACE_WRITE_ENABLED!=='true')return missing()
 if(new URL(request.url).protocol!=='https:'||!sameOrigin(request))return denied()
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof env.CHUCK_LYNX_WRITE_TOKEN!=='string'||
  env.CHUCK_LYNX_WRITE_TOKEN.length<32||env.CHUCK_LYNX_WRITE_TOKEN.length>256||
  env.CHUCK_LYNX_WRITE_TOKEN===env.CHUCK_LYNX_READ_TOKEN)return unavailable()
 if(key==='write-csrf'){
  if(request.method!=='GET')return json({ok:false,error:'Method not allowed'},405)
  // A reviewer who can only review is not allowed to create cases/events.
  const reviewer=await authorizeWorkspaceActor(request,env,'review',{visibility:'client_private',clientId:'bremer'})
  const writer=reviewer?null:await authorizeWorkspaceActor(request,env,'write',{visibility:'client_private',clientId:'bremer'})
  if(!reviewer&&!writer)return denied()
  const value=await issueWorkspaceCsrf(env.CHUCK_LYNX_WRITE_TOKEN,(reviewer??writer)!.userId,new URL(request.url).origin)
  return json({ok:true,csrfToken:value},200,{'Set-Cookie':`__Host-mi-csrf=${value}; Secure; SameSite=Strict; Path=/; Max-Age=600`})
 }
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405)
 const operation=key==='review-record'?'review':'write'
 if(!await authorizeWorkspaceWriteRequest(request,env,{visibility:'client_private',clientId:'bremer'},operation))return denied()
 const actor=await authorizeWorkspaceActor(request,env,operation,{visibility:'client_private',clientId:'bremer'})
 if(!actor)return denied()
 if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')
  return json({ok:false,error:'JSON required'},415)
 let body:unknown
 try{body=await readBoundedJson(request,4096)}
 catch(error){return (error as Error).message==='TOO_LARGE'?json({ok:false,error:'Request too large'},413):json({ok:false,error:'Invalid request'},400)}
 const selected=validateCaseWrite(key as WorkspaceWriteRoute,body)
 if(!selected)return json({ok:false,error:'Invalid request'},400)
 try{
  const target='https://chuck-data-engine.internal/v1/lynx/bremer/workspace/'+key
  const result=await env.CHUCK_DATA_ENGINE.fetch(new Request(target,{method:'POST',headers:{
   'content-type':'application/json','x-chuck-lynx-write-token':env.CHUCK_LYNX_WRITE_TOKEN,
   'x-mi-actor-subject':actor.userId,'x-mi-actor-role':operation==='review'?'reviewer':'writer'
  },body:JSON.stringify(selected),redirect:'error'}))
  if(result.status===409)return json({ok:false,error:'The case changed or this submission conflicts. Refresh before retrying.'},409)
  if(!result.ok)return unavailable()
  const data:unknown=await readBoundedJson(result,10240)
  if(!obj(data)||data.ok!==true||data.status!=='recorded'||
    typeof data.caseId!=='string'||!/^case_[a-f0-9]{40}$/.test(data.caseId)||
    !Number.isSafeInteger(data.revision)||Number(data.revision)<1||Number(data.revision)>51||typeof data.revisionHash!=='string'||
    !/^[a-f0-9]{64}$/.test(data.revisionHash))return unavailable()
  const receipt:Record<string,unknown>={ok:true,status:'recorded',caseId:data.caseId,
   revision:data.revision,revisionHash:data.revisionHash}
  if(key!=='case-create'){
    if(typeof data.eventId!=='string'||!/^event_[a-f0-9]{40}$/.test(data.eventId)||
      typeof data.eventHash!=='string'||!/^[a-f0-9]{64}$/.test(data.eventHash)||
      data.verificationStatus!=='unverified'||data.category!==(key==='review-record'?'review':selected.category))return unavailable()
    receipt.eventId=data.eventId;receipt.eventHash=data.eventHash
    receipt.category=key==='review-record'?'review':data.category
    receipt.verificationStatus='unverified'
  }
  return json(receipt,200)
 }catch{return unavailable()}
}
