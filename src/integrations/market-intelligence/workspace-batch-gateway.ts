/** MI09C-1 server-only reviewer batch gateway. No periodic calls or automatic processing. */
import {authorizeWorkspaceActor,type MarketIntelligenceEnv} from './authorization.ts'
import {issueWorkspaceCsrf,verifyWorkspaceCsrf} from './workspace-csrf.ts'

const BASE='/api/mi-batch/'
const ROUTES:Record<string,readonly string[]>={preview:['expectedDiscoveryRevision','limit','cursor'],start:['previewToken','selectedSources','idempotencyKey'],advance:['batchId','expectedBatchRevision','expectedActiveJobRevision','idempotencyKey'],pause:['batchId','expectedBatchRevision','idempotencyKey'],resume:['batchId','expectedBatchRevision','idempotencyKey'],reconcile:['batchId','expectedBatchRevision','idempotencyKey'],status:['batchId']}
const MUTATIONS=new Set(['start','advance','pause','resume','reconcile'])
const HEADERS={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const json=(body:Record<string,unknown>,status=200,extra:Record<string,string>={})=>Response.json(body,{status,headers:{...HEADERS,...extra}})
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
const batch=(x:unknown):x is string=>typeof x==='string'&&/^batch_[a-f0-9]{40}$/.test(x)
const pin=(x:unknown):x is {sourceId:string;sourceHash:string;sourceVersion:number}=>obj(x)&&Object.keys(x).sort().join('|')==='sourceHash|sourceId|sourceVersion'&&/^cb_[a-f0-9]{40}$/.test(String(x.sourceId))&&hash(x.sourceHash)&&integer(x.sourceVersion,1,1000000)
const idem=(x:unknown)=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{4,64}$/.test(x)
const integer=(x:unknown,min:number,max:number)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max
const primitive=(x:unknown)=>x===null||['string','number','boolean'].includes(typeof x)
const pick=(x:Record<string,unknown>,fields:readonly string[])=>Object.fromEntries(fields.filter(k=>Object.hasOwn(x,k)&&primitive(x[k])).map(k=>[k,x[k]]))
const identifier=(x:unknown)=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(x)
const utcDay=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&new Date(x+'T00:00:00.000Z').toISOString().slice(0,10)===x
const instant=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&new Date(x).toISOString()===x
const cursor=(x:unknown)=>x===null||typeof x==='string'&&/^[A-Za-z0-9_-]{40,4096}$/.test(x)
const reasons=new Set([null,'operator_review','source_stale','transient_failure','permanent_failure','retry_exhausted'])
const reason=(x:unknown):x is string|null=>x===null||typeof x==='string'&&reasons.has(x)

async function readBoundedJson(message:Request|Response,maxBytes:number):Promise<unknown>{
 const declared=message.headers.get('content-length')
 if(declared!==null&&/^\d+$/.test(declared)&&Number(declared)>maxBytes){await message.body?.cancel();throw Error('TOO_LARGE')}
 const reader=message.body?.getReader();if(!reader)throw Error('INVALID_JSON')
 const chunks:Uint8Array[]=[];let length=0
 try{
  while(true){const part=await reader.read();if(part.done)break
   length+=part.value.byteLength
   if(length>maxBytes){await reader.cancel();throw Error('TOO_LARGE')}
   chunks.push(part.value)
  }
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as unknown
}

export async function handleWorkspaceBatch(request:Request,env:MarketIntelligenceEnv):Promise<Response>{
 const url=new URL(request.url),name=url.pathname.startsWith(BASE)?url.pathname.slice(BASE.length):''
 if(env.MI_WORKSPACE_REFRESH_ENABLED!=='true'||env.MI09C_SELECTIVE_BATCH_ENABLED!=='true'||(name!=='csrf'&&!Object.hasOwn(ROUTES,name)))return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
 if(url.protocol!=='https:')return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const origin=url.origin,provided=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site')
 if((provided&&provided!==origin)||(site&&!['same-origin','none'].includes(site)))return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const actor=await authorizeWorkspaceActor(request,env,'review',{visibility:'client_private',clientId:'bremer'})
 if(!actor)return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const read=env.CHUCK_LYNX_READ_TOKEN,write=env.CHUCK_LYNX_WRITE_TOKEN
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof read!=='string'||read.length<32||typeof write!=='string'||write.length<32||read===write)return json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)
 if(name==='csrf'){
  if(request.method!=='GET')return json({ok:false,error:'Method not allowed',code:'invalid'},405)
  if(env.MI_WORKSPACE_WRITE_ENABLED!=='true'||provided!==origin||site!=='same-origin')return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
  const csrfToken=await issueWorkspaceCsrf(write,actor.userId,origin)
  return json({ok:true,csrfToken},200,{'Set-Cookie':`__Host-mi-csrf=${csrfToken}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=600`})
 }
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed',code:'invalid'},405)
 if(MUTATIONS.has(name)){
  if(env.MI_WORKSPACE_WRITE_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
  if(provided!==origin||site!=='same-origin')return json({ok:false,error:'Access denied',code:'unauthorized'},403)
  const token=request.headers.get('x-mi-csrf-token')??'',cookies=(request.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-mi-csrf='))
  if(cookies.length!==1||cookies[0].slice('__Host-mi-csrf='.length)!==token||!await verifyWorkspaceCsrf(token,write,actor.userId,origin))return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 }
 if((request.headers.get('content-type')??'').split(';')[0].trim().toLowerCase()!=='application/json')return json({ok:false,error:'JSON required',code:'invalid'},415)
 let input:unknown
 try{input=await readBoundedJson(request,16384)}catch(error){return (error as Error).message==='TOO_LARGE'?
  json({ok:false,error:'Request too large',code:'invalid'},413):json({ok:false,error:'Invalid request',code:'invalid'},400)}
 const selected=await validateInput(name,input,write,actor.userId,origin)
 if(!selected)return json({ok:false,error:'Invalid request',code:'invalid'},400)
 try{
  const reply=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/lynx/bremer/workspace/batch-'+name,{
   method:'POST',redirect:'error',headers:{'content-type':'application/json','x-chuck-lynx-write-token':write,'x-mi-actor-subject':actor.userId,'x-mi-actor-role':'reviewer'},body:JSON.stringify(selected)}))
   let raw:unknown;try{raw=await readBoundedJson(reply,32768)}catch(error){return json({ok:false,error:'Workspace unavailable',code:'unavailable'},(error as Error).message==='TOO_LARGE'?502:503)}
  if(!reply.ok){
   const code=reply.status===409?'stale':reply.status===403?'unauthorized':reply.status===404?'not_found':obj(raw)&&['disabled','invalid','unavailable'].includes(String(raw.code))?String(raw.code):'unavailable'
   return json({ok:false,error:code==='stale'?'Conflicting or stale revision':code==='unauthorized'?'Access denied':code==='disabled'?'Batch disabled':'Workspace unavailable',code},[400,403,404,409,413,429].includes(reply.status)?reply.status:503)
  }
  const projection=await project(name,raw,write,actor.userId,origin)
  return projection?json(projection):json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)
 }catch{return json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)}
}
async function validateInput(name:string,input:unknown,write:string,actorId:string,origin:string):Promise<Record<string,unknown>|null>{
 if(!obj(input)||Object.keys(input).sort().join('|')!==[...ROUTES[name]].sort().join('|'))return null
 if(name==='preview')return (input.expectedDiscoveryRevision===null||hash(input.expectedDiscoveryRevision))&&integer(input.limit,1,5)&&
  (input.cursor===null||typeof input.cursor==='string'&&/^[A-Za-z0-9_-]{40,4096}$/.test(input.cursor))?{...input}:null
 if(name==='start'){
  if(typeof input.previewToken!=='string'||input.previewToken.length<100||input.previewToken.length>8192||
    !Array.isArray(input.selectedSources)||input.selectedSources.length<1||input.selectedSources.length>5||!input.selectedSources.every(pin)||!idem(input.idempotencyKey))return null
  const receipt=await openToken(input.previewToken,write,actorId,origin)
  if(!receipt||receipt.actorId!==actorId||receipt.schema!=='CHUCK_MI09C_BATCH_PREVIEW_RECEIPT/v1'||!Array.isArray(receipt.candidates)||
     receipt.candidates.length>5||!receipt.candidates.every(pin))return null
  let last=-1
  for(const source of input.selectedSources){const index=receipt.candidates.findIndex(x=>JSON.stringify(x)===JSON.stringify(source));if(index<=last)return null;last=index}
  return {previewToken:receipt,selectedSources:input.selectedSources,idempotencyKey:input.idempotencyKey}
 }
 if(!batch(input.batchId))return null
 if(name==='status')return {batchId:input.batchId}
 if(!integer(input.expectedBatchRevision,1,100)||!idem(input.idempotencyKey))return null
 if(name==='advance')return input.expectedActiveJobRevision===null||integer(input.expectedActiveJobRevision,1,100)?{...input}:null
 return {batchId:input.batchId,expectedBatchRevision:input.expectedBatchRevision,idempotencyKey:input.idempotencyKey}
}
async function project(name:string,raw:unknown,write:string,actorId:string,origin:string):Promise<Record<string,unknown>|null>{
 if(!obj(raw)||raw.ok!==true)return null
 if(name==='preview'){
  if(raw.schema!=='CHUCK_MI09C_DISCOVERY_PREVIEW/v1'||raw.status!=='ready'||!hash(raw.discoveryRevision)||
    !Array.isArray(raw.candidates)||raw.candidates.length>5||!raw.candidates.every(pin)||
    !integer(raw.candidateCount,0,5)||raw.candidateCount!==raw.candidates.length||!integer(raw.scanned,0,12)||!cursor(raw.nextCursor)||!obj(raw.quota)||!obj(raw.receipt)||
    Object.keys(raw.quota).sort().join('|')!=='limit|policyVersion|remaining|revision|used|utcDay'||!utcDay(raw.quota.utcDay)||
    !integer(raw.quota.revision,0,1000000)||!identifier(raw.quota.policyVersion)||!integer(raw.quota.limit,1,25)||
    !integer(raw.quota.used,0,25)||!integer(raw.quota.remaining,0,25)||Number(raw.quota.used)+Number(raw.quota.remaining)!==Number(raw.quota.limit))return null
  const receipt=raw.receipt
  const keys=['schema','actorId','scopeKey','discoveryRevision','candidates','parserExtractorVersion','processorRulebookVersion','permissionPolicyRevision','quotaUtcDay','quotaRevision','quotaPolicyVersion','quotaRemaining','issuedAt','expiresAt','signature']
  if(Object.keys(receipt).sort().join('|')!==keys.sort().join('|')||receipt.schema!=='CHUCK_MI09C_BATCH_PREVIEW_RECEIPT/v1'||
    receipt.actorId!==actorId||receipt.scopeKey!=='client_private:bremer'||receipt.discoveryRevision!==raw.discoveryRevision||
    !hash(receipt.signature)||!Array.isArray(receipt.candidates)||JSON.stringify(receipt.candidates)!==JSON.stringify(raw.candidates)||
    !identifier(receipt.parserExtractorVersion)||!identifier(receipt.processorRulebookVersion)||!identifier(receipt.permissionPolicyRevision)||
    !utcDay(receipt.quotaUtcDay)||receipt.quotaUtcDay!==raw.quota.utcDay||!integer(receipt.quotaRevision,0,1000000)||receipt.quotaRevision!==raw.quota.revision||
    !identifier(receipt.quotaPolicyVersion)||receipt.quotaPolicyVersion!==raw.quota.policyVersion||!integer(receipt.quotaRemaining,0,25)||receipt.quotaRemaining!==raw.quota.remaining||
    !instant(receipt.issuedAt)||!instant(receipt.expiresAt)||Date.parse(receipt.expiresAt)<=Date.parse(receipt.issuedAt))return null
  return {ok:true,schema:'CHUCK_MI09C_DISCOVERY_PREVIEW/v1',status:'ready',discoveryRevision:raw.discoveryRevision,
   candidates:raw.candidates.map(x=>({...x})),candidateCount:raw.candidateCount,scanned:raw.scanned,
   nextCursor:typeof raw.nextCursor==='string'&&raw.nextCursor.length<=4096?raw.nextCursor:null,
   quota:pick(raw.quota,['utcDay','revision','policyVersion','remaining','limit','used']),
   previewToken:await sealToken(receipt,write,actorId,origin)}
 }
 if(raw.schema!=='CHUCK_MI09C_BATCH_STATUS/v1'||!['current','replayed','not_found'].includes(String(raw.status)))return null
 if(raw.status==='not_found')return {ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:'not_found'}
 if(!batch(raw.batchId)||!integer(raw.revision,1,100)||!hash(raw.revisionHash)||!['ready','running','paused','blocked','completed'].includes(String(raw.phase))||
   !integer(raw.cursor,0,5)||!integer(raw.total,1,5)||Number(raw.cursor)>Number(raw.total))return null
 if(raw.status==='replayed'&&!Array.isArray(raw.items))return instant(raw.recordedAt)?pick(raw,['ok','schema','status','batchId','revision','revisionHash','phase','cursor','total','recordedAt']):null
 if(!hash(raw.discoveryRevision)||!utcDay(raw.quotaUtcDay)||!instant(raw.createdAt)||!instant(raw.updatedAt))return null
 if(!Array.isArray(raw.items)||raw.items.length!==raw.total||!raw.items.every(obj))return null
 const items=raw.items.map(x=>({sourceId:pinSource(x.sourceId)?x.sourceId:null,sourceHash:hash(x.sourceHash)?x.sourceHash:null,
  sourceVersion:integer(x.sourceVersion,1,1000000)?x.sourceVersion:null,
  phase:['pending','intent','started','executing','paused','completed','stale','needs_operator','quarantined'].includes(String(x.phase))?x.phase:null,
  jobId:typeof x.jobId==='string'&&/^job_[a-f0-9]{40}$/.test(x.jobId)?x.jobId:null,
  workId:hash(x.workId)?x.workId:null,jobRevision:integer(x.jobRevision,1,100)?x.jobRevision:null,
  executionRevision:integer(x.executionRevision,1,100)?x.executionRevision:null,
  reasonCode:reason(x.reasonCode)?x.reasonCode:null}))
 if(items.some((i,index)=>i.sourceId===null||i.sourceHash===null||i.sourceVersion===null||i.phase===null||
  !reason((raw.items as Record<string,unknown>[])[index].reasonCode)))return null
 const safeCounts=obj(raw.counts)?raw.counts:{}
 const counts=Object.fromEntries(['pending','intent','started','executing','paused','completed','stale','needs_operator','quarantined'].filter(k=>integer(safeCounts[k],0,5)).map(k=>[k,safeCounts[k]]))
 return {ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:raw.status,batchId:raw.batchId,revision:raw.revision,revisionHash:raw.revisionHash,
  phase:raw.phase,cursor:raw.cursor,total:raw.total,discoveryRevision:hash(raw.discoveryRevision)?raw.discoveryRevision:null,
  quotaUtcDay:raw.quotaUtcDay,counts,items,createdAt:raw.createdAt,updatedAt:raw.updatedAt}
}
function pinSource(x:unknown){return typeof x==='string'&&/^cb_[a-f0-9]{40}$/.test(x)}
async function cryptKey(secret:string,actor:string,origin:string){
 const encoded=new TextEncoder().encode('CHUCK_MI09C1_BROWSER_RECEIPT\n'+secret+'\n'+actor+'\n'+origin)
 return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encoded),{name:'AES-GCM'},false,['encrypt','decrypt'])
}
function b64(bytes:Uint8Array){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function unb64(s:string){if(!/^[A-Za-z0-9_-]{100,8192}$/.test(s))throw Error('INVALID_MI09C_TOKEN');const t=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));return Uint8Array.from(t,c=>c.charCodeAt(0))}
async function sealToken(value:Record<string,unknown>,secret:string,actor:string,origin:string){
 const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await cryptKey(secret,actor,origin),new TextEncoder().encode(JSON.stringify(value))))
 const full=new Uint8Array(iv.length+cipher.length);full.set(iv);full.set(cipher,iv.length);return b64(full)
}
async function openToken(token:string,secret:string,actor:string,origin:string):Promise<Record<string,unknown>|null>{
 try{const data=unb64(token);if(data.length<40||data.length>6200)return null
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},await cryptKey(secret,actor,origin),data.slice(12))
  const value:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clear));return obj(value)?value:null
 }catch{return null}
}
