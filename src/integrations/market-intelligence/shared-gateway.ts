import {authorizeSharedActor,sharedScopeKey,isObject,PERMISSIONS,type SharedPermission,type SharedEnv} from './shared-authorization.ts'
import {issueWorkspaceCsrf,verifyWorkspaceCsrf} from './workspace-csrf.ts'

const BASE='/api/mi-shared/'
const fields:Record<string,readonly string[]>={
 sources:['scope','cursor','pageSize','reviewStatus'],source:['scope','sourceId'],'source-history':['scope','sourceId','cursor','pageSize'],
 'source-submit':['scope','idempotencyKey','consent','expectedRevision','sourceId','draft'],
 'source-review':['scope','sourceId','expectedRevision','idempotencyKey','decision','reason'],
 cases:['scope','cursor'],case:['scope','caseId'],'case-events':['scope','caseId','offset'],
 'case-create':['scope','question','hypothesis','market','application','idempotencyKey','sourceRefs','assessmentId','expectedReportHash'],
 'event-record':['scope','caseId','expectedRevision','category','code','reason','occurredAt','idempotencyKey'],
 'review-record':['scope','caseId','expectedRevision','status','reason','idempotencyKey'],
 'write-csrf':['scope','operation'],'workspace-search':['scope'],
}
const writePermission:Record<string,SharedPermission>={'source-submit':'source.submit','source-review':'source.review','case-create':'case.write','event-record':'case.write','review-record':'case.review'}
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const json=(body:Record<string,unknown>,status=200,more:Record<string,string>={})=>Response.json(body,{status,headers:{...headers,...more}})
const pick=(x:Record<string,unknown>,names:readonly string[])=>Object.fromEntries(names.filter(n=>Object.hasOwn(x,n)).map(n=>[n,x[n]]))
async function boundedJson(message:Request|Response,max:number):Promise<unknown>{
 if(Number(message.headers.get('content-length')||0)>max)throw Error('TOO_LARGE')
 const reader=message.body?.getReader();if(!reader)throw Error('INVALID_JSON')
 const chunks:Uint8Array[]=[];let length=0
 try{while(true){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>max){await reader.cancel();throw Error('TOO_LARGE')}chunks.push(part.value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as unknown
}
const refFields=['domain','recordId','revision','contentHash']
function projectRef(x:unknown):unknown{return isObject(x)?pick(x,refFields):null}
function projectEvidence(x:unknown):unknown{
 if(!isObject(x))return null
 const result=pick(x,['unitId','unitVersion','evidenceId','startOffset','endOffset'])
 result.recordRef=projectRef(x.recordRef);return result
}
function projectSource(x:Record<string,unknown>){
 const result=pick(x,['schema','sourceId','revision','sourceHash','scope','url','publisher','publishedAt','collectedAt','reviewStatus'])
 result.scope=isObject(x.scope)?pick(x.scope,['visibility','clientId']):null
 result.lineage=isObject(x.lineage)?pick(x.lineage,['originUrl','retrievedVia','syndicatedFrom']):null
 result.rights=isObject(x.rights)?pick(x.rights,['reuseStatus','note']):null
 result.contentRef=projectRef(x.contentRef)
 result.observations=Array.isArray(x.observations)?x.observations.map(o=>{
  if(!isObject(o))return null
  return {...pick(o,['observationId','claim','assertionKind','modality','polarity','verificationStatus']),caseRefs:Array.isArray(o.caseRefs)?o.caseRefs.map(projectRef):[],evidenceRefs:Array.isArray(o.evidenceRefs)?o.evidenceRefs.map(projectEvidence):[]}
 }):[]
 return result
}
function projectManifest(x:Record<string,unknown>){
 const result=pick(x,['schema','sourceId','revision','submitterId','originGroupId','retention','availability','eventAt','recordedAt'])
 result.scope=isObject(x.scope)?pick(x.scope,['visibility','clientId']):null
 result.review=isObject(x.review)?pick(x.review,['decision','actorId','reason','recordedAt']):null
 result.history=Array.isArray(x.history)?x.history.map(h=>isObject(h)?pick(h,['revision','revisionHash']):null):[]
 return result
}
function projection(route:string,raw:unknown,scope:Record<string,unknown>):Record<string,unknown>|null{
 if(!isObject(raw)||raw.ok!==true||typeof raw.status!=='string')return null
 if(['stale','not_found','rights_revoked','removed','temporarily_inaccessible','content_changed'].includes(raw.status))return pick(raw,['ok','status','sourceId'])
 if(!['current','recorded'].includes(raw.status))return null
 const result=pick(raw,['ok','status','sourceId','caseId','revision','revisionHash','sourceHash','reviewStatus','recordedAt','signature','hasMore','nextCursor','coverage','indexStatus','eventsCount','assessmentRef','total','offset','nextOffset'])
 if(Array.isArray(raw.items))result.items=raw.items.map(x=>{
  if(!isObject(x))return {}
  if(typeof x.status==='string'&&x.status!=='current')return pick(x,['sourceId','caseId','status'])
  const item=pick(x,['sourceId','caseId','revision','revisionHash','publisher','url','reviewStatus','availability','originGroupId','collectedAt','publishedAt','retention','status','question','lifecycle','updatedAt'])
  if(route==='source-history'){
   if(isObject(x.source))item.source=projectSource(x.source)
   if(isObject(x.manifest))item.manifest=projectManifest(x.manifest)
   if(typeof x.excerpt==='string'&&x.excerpt.length<=16000)item.excerpt=x.excerpt
  }
  return item
 })
 if(isObject(raw.source)){
  if(sharedScopeKey(raw.source.scope)!==sharedScopeKey(scope))return null
  result.source=projectSource(raw.source)
 }
 if(isObject(raw.manifest))result.manifest=projectManifest(raw.manifest)
 if(typeof raw.excerpt==='string'&&raw.excerpt.length<=16000)result.excerpt=raw.excerpt
 if(Array.isArray(raw.history))result.history=raw.history.map(x=>{
  if(!isObject(x))return null
  const item=pick(x,['revision','revisionHash','sourceId','sourceHash','recordedAt','reviewStatus','availability'])
  if(isObject(x.manifest))item.manifest=projectManifest(x.manifest)
  return item
 })
 // Shared cases use the strict MI06 projection, imported below, for nested records.
 if(route==='case'||route==='case-events'||route==='cases')return projectWorkspaceRead(route,raw,scope as {visibility:string;clientId?:string})
 if(route==='case-create'||route==='event-record'||route==='review-record'){
  for(const key of ['eventId','eventHash','category','verificationStatus'])if(Object.hasOwn(raw,key))result[key]=raw[key]
 }
 return result
}
import {projectWorkspaceRead} from './workspace-read.ts'
export async function handleSharedIntelligence(request:Request,env:SharedEnv):Promise<Response>{
 const name=new URL(request.url).pathname.slice(BASE.length)
 if(!new URL(request.url).pathname.startsWith(BASE)||!Object.hasOwn(fields,name)||env.MI_SHARED_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured'},404)
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405)
 const origin=new URL(request.url).origin,write=Object.hasOwn(writePermission,name)||name==='write-csrf'
 if(new URL(request.url).protocol!=='https:'||(request.headers.get('Origin')&&request.headers.get('Origin')!==origin)||(request.headers.get('Sec-Fetch-Site')&&!['same-origin','none'].includes(request.headers.get('Sec-Fetch-Site')!))||(write&&request.headers.get('Origin')!==origin))return json({ok:false,error:'Access denied'},403)
 if(write&&env.MI_SHARED_WRITE_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured'},404)
 if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json({ok:false,error:'JSON required'},415)
 let input:unknown
 try{input=await boundedJson(request,65536)}catch(error){return json({ok:false,error:'Invalid request'},(error as Error).message==='TOO_LARGE'?413:400)}
 if(!isObject(input)||Object.keys(input).some(k=>!fields[name].includes(k))||!sharedScopeKey(input.scope))return json({ok:false,error:'Invalid request'},400)
 if(input.pageSize!==undefined&&(!Number.isSafeInteger(input.pageSize)||Number(input.pageSize)<1||Number(input.pageSize)>25))return json({ok:false,error:'Invalid page size'},400)
 let operation:SharedPermission=writePermission[name]??'read'
 if(name==='source-review'&&['rights_revoked','removed'].includes(String(input.decision)))operation='source.revoke'
 if(name==='write-csrf'){
  if(!PERMISSIONS.includes(input.operation as SharedPermission)||input.operation==='read')return json({ok:false,error:'Invalid operation'},400)
  operation=input.operation as SharedPermission
 }
 const readToken=env.CHUCK_LYNX_READ_TOKEN,writeToken=env.CHUCK_LYNX_WRITE_TOKEN
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof readToken!=='string'||readToken.length<32||readToken.length>256||typeof writeToken!=='string'||writeToken.length<32||writeToken.length>256||readToken===writeToken)return json({ok:false,error:'Shared library unavailable'},503)
 const actor=await authorizeSharedActor(request,env,input.scope,operation)
 if(!actor)return json({ok:false,error:'Access denied'},403)
 if(name==='workspace-search')return json({ok:true,status:'INDEX_UNAVAILABLE',coverage:'bounded_r2'})
 if(name==='write-csrf'){
  const csrfToken=await issueWorkspaceCsrf(writeToken,actor.userId,origin)
  return json({ok:true,csrfToken},200,{'Set-Cookie':`__Host-mi-csrf=${csrfToken}; Secure; SameSite=Strict; Path=/; Max-Age=600`})
 }
 if(write){
  const token=request.headers.get('x-mi-csrf-token')||'',cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mi-csrf='))
  if(cookies.length!==1||cookies[0].slice(15)!==token||!await verifyWorkspaceCsrf(token,writeToken,actor.userId,origin))return json({ok:false,error:'Access denied'},403)
 }
 try{
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/lynx/shared/'+name,{method:'POST',redirect:'error',headers:{'content-type':'application/json',...(write?{'x-chuck-lynx-write-token':writeToken}:{'x-chuck-lynx-read-token':readToken}),'x-mi-actor-subject':actor.userId,'x-mi-policy-version':'mi-07/v1','x-mi-grants':JSON.stringify(actor.grants)},body:JSON.stringify(input)}))
  if(!upstream.ok)return json({ok:false,error:upstream.status===409?'Stale or conflicting revision':upstream.status===403?'Access denied':'Shared library unavailable'},[400,403,404,409,413,429].includes(upstream.status)?upstream.status:503)
  const data=projection(name,await boundedJson(upstream,262144),input.scope as Record<string,unknown>)
  return data?json(data):json({ok:false,error:'Shared library unavailable'},503)
 }catch{return json({ok:false,error:'Shared library unavailable'},503)}
}
