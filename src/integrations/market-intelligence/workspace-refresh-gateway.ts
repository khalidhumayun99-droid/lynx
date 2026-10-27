import {authorizeWorkspaceActor,type MarketIntelligenceEnv} from './authorization.ts'
import {issueWorkspaceCsrf,verifyWorkspaceCsrf} from './workspace-csrf.ts'

const BASE='/api/mi-refresh/'
const ROUTES:Record<string,readonly string[]>={preview:['meetingId','expectedSourceHash','sourceVersion'],start:['previewToken','idempotencyKey'],advance:['jobId','expectedJobRevision','expectedExecutionRevision','idempotencyKey'],pause:['jobId','expectedJobRevision','expectedExecutionRevision','idempotencyKey'],resume:['jobId','expectedJobRevision','expectedExecutionRevision','idempotencyKey'],status:['jobId']}
const MUTATIONS=new Set(['start','advance','pause','resume'])
const HEADERS={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const json=(body:Record<string,unknown>,status=200,extra:Record<string,string>={})=>Response.json(body,{status,headers:{...HEADERS,...extra}})
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
const meeting=(x:unknown)=>typeof x==='string'&&/^cb_[a-f0-9]{40}$/.test(x)
const job=(x:unknown)=>typeof x==='string'&&/^job_[a-f0-9]{40}$/.test(x)
const idem=(x:unknown)=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{4,79}$/.test(x)

export async function handleWorkspaceRefresh(request:Request,env:MarketIntelligenceEnv):Promise<Response>{
 const url=new URL(request.url),name=url.pathname.startsWith(BASE)?url.pathname.slice(BASE.length):''
 if(env.MI_WORKSPACE_REFRESH_ENABLED!=='true'||(name!=='csrf'&&!Object.hasOwn(ROUTES,name)))return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
 if(url.protocol!=='https:')return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const origin=url.origin,provided=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site')
 if((provided&&provided!==origin)||(site&&!['same-origin','none'].includes(site)))return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const actor=await authorizeWorkspaceActor(request,env,'review',{visibility:'client_private',clientId:'bremer'})
 if(!actor)return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 const read=env.CHUCK_LYNX_READ_TOKEN,write=env.CHUCK_LYNX_WRITE_TOKEN
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof read!=='string'||read.length<32||typeof write!=='string'||write.length<32||read===write)return json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)
 if(name==='csrf'){
  if(request.method!=='GET')return json({ok:false,error:'Method not allowed',code:'invalid'},405)
  if(env.MI_WORKSPACE_WRITE_ENABLED!=='true'||provided!==origin)return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
  const csrfToken=await issueWorkspaceCsrf(write,actor.userId,origin)
  return json({ok:true,csrfToken},200,{'Set-Cookie':`__Host-mi-csrf=${csrfToken}; Secure; SameSite=Strict; Path=/; Max-Age=600`})
 }
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed',code:'invalid'},405)
 const mutation=MUTATIONS.has(name)
 if(mutation){
  if(env.MI_WORKSPACE_WRITE_ENABLED!=='true')return json({ok:false,error:'Endpoint not configured',code:'disabled'},404)
  if(provided!==origin||site!=='same-origin')return json({ok:false,error:'Access denied',code:'unauthorized'},403)
  const token=request.headers.get('x-mi-csrf-token')||'',cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mi-csrf='))
  if(cookies.length!==1||cookies[0].slice('__Host-mi-csrf='.length)!==token||!await verifyWorkspaceCsrf(token,write,actor.userId,origin))return json({ok:false,error:'Access denied',code:'unauthorized'},403)
 }
 if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json({ok:false,error:'JSON required',code:'invalid'},415)
 let input:unknown
 try{const text=await request.text();if(text.length>16384)return json({ok:false,error:'Request too large',code:'invalid'},413);input=JSON.parse(text)}catch{return json({ok:false,error:'Invalid request',code:'invalid'},400)}
 const selected=validateInput(name,input);if(!selected)return json({ok:false,error:'Invalid request',code:'invalid'},400)
 try{
  const upstreamName='refresh-'+name,result=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/lynx/bremer/workspace/'+upstreamName,{method:'POST',redirect:'error',headers:{'content-type':'application/json','x-chuck-lynx-write-token':write,'x-mi-actor-subject':actor.userId,'x-mi-actor-role':'reviewer'},body:JSON.stringify(selected)}))
  let raw:unknown;try{const text=await result.text();if(text.length>524288)throw Error('TOO_LARGE');raw=JSON.parse(text)}catch{return json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)}
  if(!result.ok){const code=result.status===409?'stale':result.status===403?'unauthorized':result.status===404?'not_found':obj(raw)&&['disabled','invalid','unavailable'].includes(String(raw.code))?String(raw.code):'unavailable';return json({ok:false,error:code==='stale'?'Conflicting or stale revision':code==='unauthorized'?'Access denied':code==='disabled'?'Refresh disabled':'Workspace unavailable',code},[400,403,404,409,413,429].includes(result.status)?result.status:503)}
  const projected=project(name,raw);return projected?json(projected):json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)
 }catch{return json({ok:false,error:'Workspace unavailable',code:'unavailable'},503)}
}

function validateInput(name:string,input:unknown):Record<string,unknown>|null{
 if(!obj(input)||Object.keys(input).sort().join('|')!==[...ROUTES[name]].sort().join('|'))return null
 if(name==='preview')return meeting(input.meetingId)&&hash(input.expectedSourceHash)&&Number.isSafeInteger(input.sourceVersion)&&Number(input.sourceVersion)>=1?{meetingId:input.meetingId,expectedSourceHash:input.expectedSourceHash,sourceVersion:input.sourceVersion}:null
 if(name==='start'){
  if(typeof input.previewToken!=='string'||input.previewToken.length<100||input.previewToken.length>8192||!idem(input.idempotencyKey))return null
  try{const receipt=JSON.parse(decodeToken(input.previewToken)) as unknown;return obj(receipt)?{previewReceipt:receipt,idempotencyKey:input.idempotencyKey}:null}catch{return null}
 }
 if(!job(input.jobId))return null
 if(name==='status')return {jobId:input.jobId}
 return Number.isSafeInteger(input.expectedJobRevision)&&Number(input.expectedJobRevision)>=1&&Number.isSafeInteger(input.expectedExecutionRevision)&&Number(input.expectedExecutionRevision)>=1&&idem(input.idempotencyKey)?{jobId:input.jobId,expectedJobRevision:input.expectedJobRevision,expectedExecutionRevision:input.expectedExecutionRevision,idempotencyKey:input.idempotencyKey}:null
}

function project(name:string,raw:unknown):Record<string,unknown>|null{
 if(!obj(raw)||raw.ok!==true)return null
 if(name==='preview'){
  if(raw.status!=='ready'||!obj(raw.source)||!meeting(raw.source.meetingId)||!hash(raw.source.sourceHash)||!Number.isSafeInteger(raw.source.sourceVersion)||!obj(raw.receipt))return null
  return {ok:true,schema:raw.schema,status:'ready',source:pick(raw.source,['meetingId','sourceHash','sourceVersion']),processor:pickObj(raw.processor,['schema','parserExtractorVersion','rulebookVersion']),quota:pickObj(raw.quota,['schema','scopeKey','operation','utcDay','revision','used','limit','remaining','policyVersion']),estimatedChangedRevisions:raw.estimatedChangedRevisions,wouldReuseOutput:raw.wouldReuseOutput,previewToken:encodeToken(JSON.stringify(raw.receipt))}
 }
 const result=pick(raw,['ok','schema','status','jobId','workId','approvedRequestId','sourceId','sourceHash','sourceVersion','admissionUtcDay','jobRevision','jobRevisionHash','executionRevision','executionRevisionHash','phase','attempt','reasonCode','nextAction','retryAt','recordedAt','updatedAt','sourceStatus'])
 if(obj(raw.job))result.job=pick(raw.job,['revision','revisionHash','state','progress','createdAt','updatedAt'])
 if(obj(raw.output))result.output={...pick(raw.output,['schema','status','sourceId','sourceHash','sourceVersion','rulesetVersion']),coverage:pickObj(raw.output.coverage,['source_line_count','accounted_line_count','classified_line_count','unclassified_line_count','structural_line_count'])}
 if(obj(raw.usage))result.usage=pick(raw.usage,['r2Reads','r2Writes','d1RowsRead','d1RowsWritten','cpuMilliseconds'])
 if(obj(raw.lease))result.lease=pick(raw.lease,['status','revision','activeJobId'])
 return result
}
function primitive(x:unknown){return x===null||['string','number','boolean'].includes(typeof x)}
function pick(x:Record<string,unknown>,fields:readonly string[]){return Object.fromEntries(fields.filter(k=>Object.hasOwn(x,k)&&primitive(x[k])).map(k=>[k,x[k]]))}
function pickObj(x:unknown,fields:readonly string[]){return obj(x)?pick(x,fields):{}}
function encodeToken(value:string){const bytes=new TextEncoder().encode(value);let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decodeToken(value:string){if(!/^[A-Za-z0-9_-]+$/.test(value))throw Error('INVALID_TOKEN');const padded=value.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((value.length+3)%4);const binary=atob(padded),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
