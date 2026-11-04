import {authorizeAssessmentActor,ASSESSMENT_PERMISSIONS,type AssessmentPermission,type AssessmentEnv} from './assessment-authorization.ts'
import {isObject,sharedScopeKey} from './shared-authorization.ts'
import {issueWorkspaceCsrf,verifyWorkspaceCsrf} from './workspace-csrf.ts'
import {projectAssessmentResponse} from './assessment-projection.ts'
const BASE='/api/mi-assessment/'
export const ASSESSMENT_FIELDS:Record<string,readonly string[]>={
 cases:['scope','cursor'],case:['scope','caseId'],rulebook:['scope'],
 'evidence-options':['scope','caseId'],evidence:['scope','source'],
 contexts:['scope','caseId'],
 'context-submit':['scope','caseId','expectedCaseRevision','expectedCaseHash','expectedRevision','idempotencyKey','context'],
 'context-review':['scope','caseId','expectedRevision','idempotencyKey','decision','reason'],
 capabilities:['scope'],capability:['scope','profileId'],
 'capability-submit':['scope','profileId','expectedRevision','idempotencyKey','entityId','claims'],
 'capability-review':['scope','profileId','expectedRevision','idempotencyKey','decision','verifiedClaimIds','reason'],
 'assessment-preview':['scope','caseId','expectedCaseRevision','expectedCaseHash','profileId'],
 'assessment-start':['scope','caseId','expectedCaseRevision','expectedCaseHash','profileId','idempotencyKey'],
 'assessment-advance':['scope','jobId','expectedRevision','idempotencyKey'],
 'assessment-job':['scope','jobId'],'assessment-read':['scope','caseId'],'assessment-history':['scope','caseId','cursor'],
 'assessment-review':['scope','caseId','assessmentId','expectedAssessmentHash','expectedCaseRevision','idempotencyKey','status','reason'],
 'write-csrf':['scope','operation'],
}
const permissions:Record<string,AssessmentPermission>={'context-submit':'context.write','context-review':'context.review','capability-submit':'capability.write','capability-review':'capability.review','assessment-start':'assessment.run','assessment-advance':'assessment.run','assessment-review':'assessment.review'}
const securityHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const json=(body:Record<string,unknown>,status=200,more:Record<string,string>={})=>Response.json(body,{status,headers:{...securityHeaders,...more}})
export async function readAssessmentJson(message:Request|Response,max:number):Promise<unknown>{
 if(Number(message.headers.get('content-length')||0)>max){await message.body?.cancel();throw Error('TOO_LARGE')}
 const reader=message.body?.getReader();if(!reader)throw Error('INVALID_JSON')
 const chunks:Uint8Array[]=[];let length=0
 try{while(true){const p=await reader.read();if(p.done)break;length+=p.value.byteLength;if(length>max){await reader.cancel();throw Error('TOO_LARGE')}chunks.push(p.value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as unknown
}
export async function handleAssessmentIntelligence(request:Request,env:AssessmentEnv):Promise<Response>{
 const url=new URL(request.url),name=url.pathname.slice(BASE.length)
 if(!url.pathname.startsWith(BASE)||!Object.hasOwn(ASSESSMENT_FIELDS,name)||env.MI_ASSESSMENT_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured'},404)
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405)
 const origin=url.origin,write=Object.hasOwn(permissions,name)||name==='write-csrf'
 if(url.protocol!=='https:'||(request.headers.get('Origin')&&request.headers.get('Origin')!==origin)||(request.headers.get('Sec-Fetch-Site')&&!['same-origin','none'].includes(request.headers.get('Sec-Fetch-Site')!))||(write&&request.headers.get('Origin')!==origin))return json({ok:false,error:'Access denied'},403)
 if(write&&env.MI_ASSESSMENT_WRITE_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured'},404)
 if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json({ok:false,error:'JSON required'},415)
 let input:unknown
 try{input=await readAssessmentJson(request,131072)}catch(e){return json({ok:false,error:'Invalid request'},(e as Error).message==='TOO_LARGE'?413:400)}
 if(!isObject(input)||Object.keys(input).some(k=>!ASSESSMENT_FIELDS[name].includes(k))||!sharedScopeKey(input.scope))return json({ok:false,error:'Invalid request'},400)
 let operation=permissions[name]??'read'
 if(name==='write-csrf'){
  if(!ASSESSMENT_PERMISSIONS.includes(input.operation as AssessmentPermission)||input.operation==='read')return json({ok:false,error:'Invalid operation'},400)
  operation=input.operation as AssessmentPermission
 }
 const read=env.CHUCK_LYNX_READ_TOKEN,writeToken=env.CHUCK_LYNX_WRITE_TOKEN
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof read!=='string'||read.length<32||read.length>256||typeof writeToken!=='string'||writeToken.length<32||writeToken.length>256||read===writeToken)return json({ok:false,error:'Assessment workspace unavailable'},503)
 const actor=await authorizeAssessmentActor(request,env,input.scope,operation)
 if(!actor)return json({ok:false,error:'Access denied'},403)
 if(name==='write-csrf'){
  const csrfToken=await issueWorkspaceCsrf(writeToken,actor.userId,origin)
  return json({ok:true,csrfToken},200,{'Set-Cookie':`__Host-mi-csrf=${csrfToken}; Secure; SameSite=Strict; Path=/; Max-Age=600`})
 }
 if(write){
  const token=request.headers.get('x-mi-csrf-token')||'',cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mi-csrf='))
  if(cookies.length!==1||cookies[0].slice(15)!==token||!await verifyWorkspaceCsrf(token,writeToken,actor.userId,origin))return json({ok:false,error:'Access denied'},403)
 }
 try{
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/lynx/assessment/'+name,{method:'POST',redirect:'error',headers:{'content-type':'application/json',...(write?{'x-chuck-lynx-write-token':writeToken}:{'x-chuck-lynx-read-token':read}),'x-mi-policy-version':'mi-08/v1','x-mi-actor-subject':actor.userId,'x-mi-assessment-grants':JSON.stringify(actor.assessmentGrants)},body:JSON.stringify(input)}))
  if(!upstream.ok)return json({ok:false,error:upstream.status===409?'Stale or conflicting revision':upstream.status===403?'Access denied':'Assessment workspace unavailable'},[400,403,404,409,413,429].includes(upstream.status)?upstream.status:503)
  const data=projectAssessmentResponse(name,await readAssessmentJson(upstream,524288),input.scope as {visibility:string;clientId?:string})
  return data?json(data):json({ok:false,error:'Assessment workspace unavailable'},503)
 }catch{return json({ok:false,error:'Assessment workspace unavailable'},503)}
}
