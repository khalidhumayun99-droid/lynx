/** MI07: explicit selected inputs only. No publisher fetch or browser persistence. */
import {csrfRequestHeaders} from './workspace-forms.ts'
export const COMPANY_SCOPE={visibility:'company_internal'} as const
export type SharedScope=typeof COMPANY_SCOPE|{visibility:'client_private';clientId:'bremer'}
export type SharedRoute='sources'|'source'|'source-history'|'source-submit'|'source-review'|'case-create'|'workspace-search'
export type SharedResult={state:'current'|'recorded';data:Record<string,unknown>}|{state:'disabled'|'unauthorized'|'stale'|'error'}
export type SourceMetadata={url:string;publisher:string;publishedAt:string|null}
const SOURCE=/^src_[a-f0-9]{40}$/,HASH=/^[a-f0-9]{64}$/,KEY=/^[A-Za-z0-9][A-Za-z0-9_-]{4,119}$/
const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const exact=(x:Record<string,unknown>,fields:string[],required=fields)=>Object.keys(x).every(k=>fields.includes(k))&&required.every(k=>Object.hasOwn(x,k))
const text=(x:unknown,min:number,max:number):x is string=>typeof x==='string'&&x.trim().length>=min&&x.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x)
const date=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x.slice(0,10)
const enumValue=(x:unknown,values:string[])=>typeof x==='string'&&values.includes(x)
const scope=(x:unknown)=>plain(x)&&((x.visibility==='company_internal'&&exact(x,['visibility']))||(x.visibility==='client_private'&&x.clientId==='bremer'&&exact(x,['visibility','clientId'])))
const revision=(x:unknown,min=1)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=51
const sourceId=(x:unknown)=>typeof x==='string'&&SOURCE.test(x)
const secureUrl=(x:unknown)=>{if(typeof x!=='string'||x.length>2048)return false;try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&u.hostname.includes('.')&&!/^\d+(\.\d+){3}$/.test(u.hostname)}catch{return false}}
export function selectLocalSource(draft:unknown,id:string):SourceMetadata|null{
 if(!plain(draft)||!plain(draft.brief)||!Array.isArray(draft.brief.cards))return null
 const c=draft.brief.cards.find(x=>plain(x)&&x.sourceId===id)
 if(!plain(c)||!secureUrl(c.url)||!text(c.publisher,2,250)||(c.publishedAt!==null&&!date(c.publishedAt)))return null
 return {url:c.url as string,publisher:c.publisher,publishedAt:c.publishedAt as string|null}
}
export function validateSharedInput(route:SharedRoute,input:unknown):Record<string,unknown>|null{
 if(!plain(input)||!scope(input.scope))return null
 if(route==='sources'){
  if(!exact(input,['scope','cursor','pageSize','reviewStatus'],['scope'])||('cursor'in input&&!text(input.cursor,1,2048))||('pageSize'in input&&(!Number.isInteger(input.pageSize)||Number(input.pageSize)<1||Number(input.pageSize)>25))||('reviewStatus'in input&&!enumValue(input.reviewStatus,['pending','approved','rejected'])))return null
 }else if(route==='source'||route==='source-history'){
  if(!exact(input,route==='source'?['scope','sourceId']:['scope','sourceId','cursor'],['scope','sourceId'])||!sourceId(input.sourceId)||('cursor'in input&&!text(input.cursor,1,2048)))return null
 }else if(route==='workspace-search'){
  if(!exact(input,['scope']))return null
 }else{
  if(typeof input.idempotencyKey!=='string'||!KEY.test(input.idempotencyKey))return null
  if(route==='source-submit'){
   if(!exact(input,['scope','sourceId','expectedRevision','idempotencyKey','consent','draft'],['scope','expectedRevision','idempotencyKey','consent','draft'])||input.consent!==true||!revision(input.expectedRevision,0)||((input.expectedRevision===0)!==!Object.hasOwn(input,'sourceId'))||('sourceId'in input&&!sourceId(input.sourceId))||!plain(input.draft))return null
   const d=input.draft
   if(!exact(d,['url','publisher','publishedAt','collectedAt','eventAt','originUrl','syndicatedFrom','reuseStatus','rightsNote','retention','excerpt','observations'])||!secureUrl(d.url)||!secureUrl(d.originUrl)||(d.syndicatedFrom!==null&&!secureUrl(d.syndicatedFrom))||!text(d.publisher,2,250)||(d.publishedAt!==null&&!date(d.publishedAt))||!date(d.collectedAt)||(d.eventAt!==null&&!date(d.eventAt))||!enumValue(d.reuseStatus,['permitted','unknown','restricted','prohibited'])||!text(d.rightsNote,0,1500)||!enumValue(d.retention,['excerpt','metadata_only'])||!text(d.excerpt,0,12000)||!Array.isArray(d.observations)||d.observations.length>25)return null
   if((d.reuseStatus!=='permitted'||d.retention==='metadata_only')&&(d.retention!=='metadata_only'||d.excerpt!==''||d.observations.length!==0))return null
   const ids=new Set<string>()
   for(const o of d.observations){
    if(!plain(o)||!exact(o,['observationId','claim','assertionKind','modality','polarity','startOffset','endOffset'])||!text(o.observationId,3,180)||!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(o.observationId)||ids.has(o.observationId)||!text(o.claim,1,2500)||!enumValue(o.assertionKind,['reported','inferred','negated','hypothetical'])||!enumValue(o.modality,['confirmed','proposed','conditional','unknown'])||!enumValue(o.polarity,['positive','negative','neutral','unknown'])||!Number.isInteger(o.startOffset)||Number(o.startOffset)<0||!Number.isInteger(o.endOffset)||Number(o.endOffset)<=Number(o.startOffset)||Number(o.endOffset)>d.excerpt.length)return null
    ids.add(o.observationId)
   }
  }else if(route==='source-review'){
   if(!exact(input,['scope','sourceId','expectedRevision','idempotencyKey','decision','reason'])||!sourceId(input.sourceId)||!revision(input.expectedRevision)||!enumValue(input.decision,['approved','rejected','rights_revoked','temporarily_inaccessible','content_changed','removed'])||!text(input.reason,4,1200))return null
  }else if(route==='case-create'){
   if(!exact(input,['scope','idempotencyKey','question','hypothesis','market','application','sourceRefs'],['scope','idempotencyKey','question','hypothesis','market','application'])||!text(input.question,3,1500)||!text(input.hypothesis,3,1500)||!text(input.market,1,250)||!text(input.application,1,250))return null
   if('sourceRefs'in input&&(!Array.isArray(input.sourceRefs)||input.sourceRefs.length>5||input.sourceRefs.some(x=>!plain(x)||!exact(x,['scope','sourceId','revision','contentHash'])||!scope(x.scope)||!sourceId(x.sourceId)||!revision(x.revision)||typeof x.contentHash!=='string'||!HASH.test(x.contentHash))))return null
  }else return null
 }
 return structuredClone(input)
}
const noncurrent=new Set(['stale','rights_revoked','removed','temporarily_inaccessible','content_changed','not_found','missing'])
function validResponse(route:SharedRoute,d:Record<string,unknown>,write:boolean):boolean{
 if(d.ok!==true)return false
 if(write){
  if(d.status!=='recorded'||!revision(d.revision)||typeof d.revisionHash!=='string'||!HASH.test(d.revisionHash))return false
  if(route==='case-create')return typeof d.caseId==='string'&&/^case_[a-f0-9]{40}$/.test(d.caseId)
  return sourceId(d.sourceId)&&typeof d.sourceHash==='string'&&HASH.test(d.sourceHash)&&['pending','in_review','approved','rejected'].includes(String(d.reviewStatus))&&date(d.recordedAt)&&text(d.signature,32,512)
 }
 if(noncurrent.has(String(d.status)))return true
 if(route==='workspace-search')return d.indexStatus==='INDEX_UNAVAILABLE'||d.status==='INDEX_UNAVAILABLE'
 if(d.status!=='current')return false
 if(route==='sources')return d.coverage==='bounded_r2'&&d.indexStatus==='INDEX_UNAVAILABLE'&&Array.isArray(d.items)&&d.items.length<=25&&d.items.every(x=>plain(x)&&sourceId(x.sourceId)&&(noncurrent.has(String(x.status))||revision(x.revision)&&typeof x.revisionHash==='string'&&HASH.test(x.revisionHash)&&text(x.publisher,2,250)&&secureUrl(x.url)&&text(x.reviewStatus,1,40)))&&typeof d.hasMore==='boolean'
 if(route==='source')return sourceId(d.sourceId)&&revision(d.revision)&&typeof d.revisionHash==='string'&&HASH.test(d.revisionHash)&&plain(d.source)&&d.source.schema==='CHUCK_EXTERNAL_SOURCE/v1'&&d.source.sourceId===d.sourceId&&d.source.revision===d.revision&&typeof d.source.sourceHash==='string'&&HASH.test(d.source.sourceHash)&&plain(d.source.rights)&&plain(d.source.lineage)&&Array.isArray(d.source.observations)&&d.source.observations.length<=300&&d.source.observations.every(o=>plain(o)&&text(o.observationId,3,180)&&text(o.claim,1,2500)&&o.verificationStatus==='unverified')&&plain(d.manifest)&&d.manifest.schema==='CHUCK_EXTERNAL_MANIFEST/mi-07/v1'&&typeof d.excerpt==='string'&&d.excerpt.length<=12000
 if(route==='source-history')return sourceId(d.sourceId)&&Array.isArray(d.items)&&d.items.length<=50&&d.items.every(x=>plain(x)&&validResponse('source',{...x,ok:true,status:'current',sourceId:d.sourceId},false))
 return false
}
type Options={enabled?:boolean;fetchImpl?:typeof fetch;signal?:AbortSignal}
async function boundedJson(r:Response):Promise<unknown>{
 const reader=r.body?.getReader();if(!reader)return null
 let size=0,raw='';const decoder=new TextDecoder()
 try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>256000){await reader.cancel();return null}raw+=decoder.decode(chunk.value,{stream:true})}raw+=decoder.decode();return JSON.parse(raw)}finally{reader.releaseLock()}
}
const failure=(r:Response):SharedResult|null=>r.status===401||r.status===403?{state:'unauthorized'}:r.status===404?{state:'disabled'}:r.status===409?{state:'stale'}:!r.ok?{state:'error'}:null
export async function sharedRead(route:SharedRoute,input:unknown,options:Options={}):Promise<SharedResult>{
 if(options.enabled!==true)return {state:'disabled'}
 const body=validateSharedInput(route,input)
 if(!body||!['sources','source','source-history','workspace-search'].includes(route))return {state:'error'}
 try{
  const signal=options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)
  const r=await (options.fetchImpl??fetch)('/api/mi-shared/'+route,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal})
  const failed=failure(r);if(failed)return failed
  const data=await boundedJson(r);if(!plain(data)||!validResponse(route,data,false))return {state:'error'}
  if(noncurrent.has(String(data.status)))return {state:'stale'}
  if(route==='sources'&&Array.isArray(data.items))data.items=data.items.map(x=>plain(x)&&noncurrent.has(String(x.status))?{status:x.status,sourceId:x.sourceId}:x)
  return {state:'current',data}
 }catch{return {state:'error'}}
}
export async function sharedWrite(route:SharedRoute,input:unknown,options:Options={}):Promise<SharedResult>{
 const body=validateSharedInput(route,input)
 if(!body||!['source-submit','source-review','case-create'].includes(route)||new TextEncoder().encode(JSON.stringify(body)).length>64000)return {state:'error'}
 try{
  const signal=options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000),fetchImpl=options.fetchImpl??fetch
  const operation=route==='source-submit'?'source.submit':route==='case-create'?'case.write':body.decision==='rights_revoked'||body.decision==='removed'?'source.revoke':'source.review'
  const issue=await fetchImpl('/api/mi-shared/write-csrf',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({scope:body.scope,operation}),signal})
  const denied=failure(issue);if(denied)return denied
  const challenge=await boundedJson(issue);const headers=plain(challenge)&&challenge.ok===true?csrfRequestHeaders(challenge.csrfToken):null
  if(!headers||signal.aborted)return {state:'error'}
  const r=await fetchImpl('/api/mi-shared/'+route,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers,body:JSON.stringify(body),signal})
  const failed=failure(r);if(failed)return failed
  const data=await boundedJson(r)
  if(!plain(data)||!validResponse(route,data,true))return {state:'error'}
  if(route!=='case-create'&&(data.revision!==Number(body.expectedRevision)+1||('sourceId'in body&&data.sourceId!==body.sourceId)||(route==='source-submit'&&data.reviewStatus!=='pending')))return {state:'error'}
  return {state:'recorded',data}
 }catch{return {state:'error'}}
}
export const PRIVATE_INVALIDATION='mi07-private-invalidated'
export function invalidateSharedPrivate(){window.dispatchEvent(new Event(PRIVATE_INVALIDATION))}
