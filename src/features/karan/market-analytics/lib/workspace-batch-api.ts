/** Step 9C-1 browser API: explicit user actions only; never fetch on module import. */
export type SourcePin={sourceId:string;sourceHash:string;sourceVersion:number}
export type BatchItem=SourcePin&{phase:string;jobId:string|null;workId:string|null;jobRevision:number|null;executionRevision:number|null;reasonCode:string|null}
export type BatchResult={ok:true;schema:string;status:string;previewToken?:string;discoveryRevision?:string;candidates?:SourcePin[];candidateCount?:number;scanned?:number;nextCursor?:string|null;quota?:{remaining:number;utcDay?:string};batchId?:string;revision?:number;revisionHash?:string;phase?:string;cursor?:number;total?:number;items?:BatchItem[];counts?:Record<string,number>;quotaUtcDay?:string;createdAt?:string;updatedAt?:string}
type Mutation='start'|'advance'|'pause'|'resume'|'reconcile'
type AdvanceCommand={batchId:string;expectedBatchRevision:number;expectedActiveJobRevision:number|null;idempotencyKey:string}
type SimpleCommand={batchId:string;expectedBatchRevision:number;idempotencyKey:string}
export type PendingBatchCommand={operation:'advance';input:AdvanceCommand}|{operation:'pause'|'resume'|'reconcile';input:SimpleCommand}
const HASH=/^[a-f0-9]{64}$/,
 SOURCE=/^cb_[a-f0-9]{40}$/,
 BATCH=/^batch_[a-f0-9]{40}$/,
 IDEM=/^[A-Za-z0-9][A-Za-z0-9_-]{4,64}$/
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const integer=(x:unknown,min:number,max:number)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max
const pin=(x:unknown):x is SourcePin=>obj(x)&&SOURCE.test(String(x.sourceId))&&HASH.test(String(x.sourceHash))&&integer(x.sourceVersion,1,1000000)
const phases=new Set(['ready','running','paused','blocked','completed'])
const reasons=new Set(['operator_review','source_stale','transient_failure','permanent_failure','retry_exhausted'])
const utcDay=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00.000Z'))
const instant=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))
function valid(name:string,v:unknown):v is Record<string,unknown>&{ok:true;schema:string;status:string}{
 if(!obj(v)||v.ok!==true||typeof v.schema!=='string'||typeof v.status!=='string')return false
 if(name==='preview')return v.schema==='CHUCK_MI09C_DISCOVERY_PREVIEW/v1'&&v.status==='ready'&&HASH.test(String(v.discoveryRevision))&&
  Array.isArray(v.candidates)&&v.candidates.length<=5&&v.candidates.every(pin)&&integer(v.candidateCount,0,5)&&v.candidateCount===v.candidates.length&&
  integer(v.scanned,0,12)&&(v.nextCursor===null||typeof v.nextCursor==='string'&&/^[A-Za-z0-9_-]{40,4096}$/.test(v.nextCursor))&&
  typeof v.previewToken==='string'&&v.previewToken.length>=100&&obj(v.quota)&&integer(v.quota.remaining,0,25)&&
  (!Object.hasOwn(v.quota,'utcDay')||utcDay(v.quota.utcDay))
 if(name==='status'&&v.status==='not_found')return v.schema==='CHUCK_MI09C_BATCH_STATUS/v1'
 if(v.schema!=='CHUCK_MI09C_BATCH_STATUS/v1'||!['current','replayed'].includes(v.status)||!BATCH.test(String(v.batchId))||
  !integer(v.revision,1,100)||!HASH.test(String(v.revisionHash))||!phases.has(String(v.phase))||!integer(v.cursor,0,5)||!integer(v.total,1,5)||Number(v.cursor)>Number(v.total))return false
 if(Object.hasOwn(v,'quotaUtcDay')&&v.quotaUtcDay!==null&&!utcDay(v.quotaUtcDay)||
  Object.hasOwn(v,'createdAt')&&v.createdAt!==null&&!instant(v.createdAt)||Object.hasOwn(v,'updatedAt')&&v.updatedAt!==null&&!instant(v.updatedAt))return false
 if(v.status==='replayed'&&!Array.isArray(v.items))return true
 if(!Array.isArray(v.items)||v.items.length!==v.total)return false
 if(v.phase==='completed'&&v.cursor!==v.total)return false
 return v.items.every(x=>pin(x)&&obj(x)&&['pending','intent','started','executing','paused','completed','stale','needs_operator','quarantined'].includes(String((x as Record<string,unknown>).phase))&&
  ((x as BatchItem).jobId===null||/^job_[a-f0-9]{40}$/.test(String((x as BatchItem).jobId)))&&((x as BatchItem).workId===null||HASH.test(String((x as BatchItem).workId)))&&
  ((x as BatchItem).jobRevision===null||integer((x as BatchItem).jobRevision,1,100))&&((x as BatchItem).executionRevision===null||integer((x as BatchItem).executionRevision,1,100))&&
  ((x as BatchItem).reasonCode===null||reasons.has(String((x as BatchItem).reasonCode))))
}
function project(name:string,v:Record<string,unknown>&{ok:true;schema:string;status:string}):BatchResult{
 if(name==='preview')return {ok:true,schema:v.schema,status:'ready',previewToken:v.previewToken as string,discoveryRevision:v.discoveryRevision as string,
  candidates:(v.candidates as SourcePin[]).map(x=>({sourceId:x.sourceId,sourceHash:x.sourceHash,sourceVersion:x.sourceVersion})),
  candidateCount:v.candidateCount as number,scanned:v.scanned as number,nextCursor:typeof v.nextCursor==='string'?v.nextCursor:null,
  quota:{remaining:(v.quota as {remaining:number}).remaining,utcDay:typeof (v.quota as {utcDay?:string}).utcDay==='string'?(v.quota as {utcDay:string}).utcDay:undefined}}
 if(v.status==='not_found')return {ok:true,schema:v.schema,status:'not_found'}
 const out:BatchResult={ok:true,schema:v.schema,status:v.status,batchId:v.batchId as string,revision:v.revision as number,revisionHash:v.revisionHash as string,
  phase:v.phase as string,cursor:v.cursor as number,total:v.total as number,
  quotaUtcDay:typeof v.quotaUtcDay==='string'?v.quotaUtcDay:undefined,
  createdAt:typeof v.createdAt==='string'?v.createdAt:undefined,updatedAt:typeof v.updatedAt==='string'?v.updatedAt:undefined}
 if(Array.isArray(v.items))out.items=(v.items as BatchItem[]).map(x=>({sourceId:x.sourceId,sourceHash:x.sourceHash,sourceVersion:x.sourceVersion,
  phase:x.phase,jobId:x.jobId??null,workId:x.workId??null,jobRevision:x.jobRevision??null,executionRevision:x.executionRevision??null,reasonCode:x.reasonCode??null}))
 if(obj(v.counts))out.counts=Object.fromEntries(['pending','intent','started','executing','paused','completed','stale','needs_operator','quarantined'].filter(k=>integer((v.counts as Record<string,unknown>)[k],0,5)).map(k=>[k,(v.counts as Record<string,unknown>)[k] as number]))
 return out
}
async function post(name:string,body:Record<string,unknown>,mutation=false):Promise<BatchResult>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10_000)
 try{
  const headers:Record<string,string>={'content-type':'application/json'}
  if(mutation){const challenge=await fetch('/api/mi-batch/csrf',{method:'GET',credentials:'same-origin',signal:controller.signal}),data:unknown=await challenge.json()
   if(!challenge.ok||!obj(data)||typeof data.csrfToken!=='string'||data.csrfToken.length<32)throw Error('MI09C_BATCH_UNAVAILABLE')
   headers['x-mi-csrf-token']=data.csrfToken}
  const response=await fetch('/api/mi-batch/'+name,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(body),signal:controller.signal})
  const data:unknown=await response.json()
  if(!response.ok)throw Error(obj(data)&&['stale','disabled','unauthorized','invalid'].includes(String(data.code))?'MI09C_BATCH_'+String(data.code).toUpperCase():'MI09C_BATCH_UNAVAILABLE')
  if(!valid(name,data))throw Error('MI09C_BATCH_UNAVAILABLE')
  return project(name,data)
 }catch(e){if((e as Error)?.name==='AbortError')throw Error('MI09C_BATCH_TIMEOUT');throw e}finally{clearTimeout(timer)}
}
export function previewWorkspaceBatch(input:{expectedDiscoveryRevision:string|null;limit:number;cursor:string|null}){
 if(!(input.expectedDiscoveryRevision===null||HASH.test(input.expectedDiscoveryRevision))||!integer(input.limit,1,5)||
  !(input.cursor===null||/^[A-Za-z0-9_-]{40,4096}$/.test(input.cursor)))return Promise.reject(Error('INVALID_MI09C_BATCH_INPUT'))
 return post('preview',input)
}
export function startWorkspaceBatch(input:{previewToken:string;selectedSources:SourcePin[];idempotencyKey:string}){
 if(typeof input.previewToken!=='string'||input.previewToken.length<100||!Array.isArray(input.selectedSources)||input.selectedSources.length<1||input.selectedSources.length>5||
  !input.selectedSources.every(pin)||!IDEM.test(input.idempotencyKey))return Promise.reject(Error('INVALID_MI09C_BATCH_INPUT'))
 return post('start',input,true)
}
export function advanceWorkspaceBatch(input:{batchId:string;expectedBatchRevision:number;expectedActiveJobRevision:number|null;idempotencyKey:string}){
 if(!BATCH.test(input.batchId)||!integer(input.expectedBatchRevision,1,100)||!(input.expectedActiveJobRevision===null||integer(input.expectedActiveJobRevision,1,100))||!IDEM.test(input.idempotencyKey))return Promise.reject(Error('INVALID_MI09C_BATCH_INPUT'))
 return post('advance',input,true)
}
export function pauseWorkspaceBatch(input:{batchId:string;expectedBatchRevision:number;idempotencyKey:string}){return simple('pause',input)}
export function resumeWorkspaceBatch(input:{batchId:string;expectedBatchRevision:number;idempotencyKey:string}){return simple('resume',input)}
export function reconcileWorkspaceBatch(input:{batchId:string;expectedBatchRevision:number;idempotencyKey:string}){return simple('reconcile',input)}
function simple(name:'pause'|'resume'|'reconcile',input:{batchId:string;expectedBatchRevision:number;idempotencyKey:string}){
 if(!BATCH.test(input.batchId)||!integer(input.expectedBatchRevision,1,100)||!IDEM.test(input.idempotencyKey))return Promise.reject(Error('INVALID_MI09C_BATCH_INPUT'))
 return post(name,input,true)
}
export function readWorkspaceBatchStatus(batchId:string){if(!BATCH.test(batchId))return Promise.reject(Error('INVALID_MI09C_BATCH_INPUT'));return post('status',{batchId})}
export function loadPendingBatchKey(operation:Mutation,identity:string){
 if(!['start','advance','pause','resume','reconcile'].includes(operation)||!/^(?:batch_[a-f0-9]{40}|[a-f0-9]{64})$/.test(identity))throw Error('INVALID_MI09C_BATCH_INPUT')
 const storageKey=`mi09c1:${operation}:${identity}`,value=sessionStorage.getItem(storageKey)
 if(value&&IDEM.test(value))return value
 const generated='mi09c-'+crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem(storageKey,generated);return generated
}
export function clearPendingBatchKey(operation:Mutation,identity:string){if(/^(?:batch_[a-f0-9]{40}|[a-f0-9]{64})$/.test(identity))sessionStorage.removeItem(`mi09c1:${operation}:${identity}`)}
const pendingStorageKey=(batchId:string)=>`mi09c1:command:${batchId}`
function validPending(value:unknown,batchId:string):value is PendingBatchCommand{
 if(!obj(value)||!['advance','pause','resume','reconcile'].includes(String(value.operation))||!obj(value.input)||value.input.batchId!==batchId||
  !BATCH.test(batchId)||!integer(value.input.expectedBatchRevision,1,100)||!IDEM.test(String(value.input.idempotencyKey)))return false
 const keys=Object.keys(value.input).sort().join('|')
 return value.operation==='advance'?keys==='batchId|expectedActiveJobRevision|expectedBatchRevision|idempotencyKey'&&
  (value.input.expectedActiveJobRevision===null||integer(value.input.expectedActiveJobRevision,1,100)):
  keys==='batchId|expectedBatchRevision|idempotencyKey'
}
export function readPendingBatchCommand(batchId:string):PendingBatchCommand|null{
 if(!BATCH.test(batchId))return null
 try{const value:unknown=JSON.parse(sessionStorage.getItem(pendingStorageKey(batchId))??'null')
  if(!validPending(value,batchId)||sessionStorage.getItem(`mi09c1:${value.operation}:${batchId}`)!==value.input.idempotencyKey)return null
  return value
 }catch{return null}
}
export function preparePendingBatchCommand(operation:'advance'|'pause'|'resume'|'reconcile',input:{batchId:string;expectedBatchRevision:number;expectedActiveJobRevision?:number|null}):PendingBatchCommand{
 const existing=readPendingBatchCommand(input.batchId);if(existing)return existing
 if(!BATCH.test(input.batchId)||!integer(input.expectedBatchRevision,1,100)||operation==='advance'&&!(input.expectedActiveJobRevision===null||integer(input.expectedActiveJobRevision,1,100)))throw Error('INVALID_MI09C_BATCH_INPUT')
 const idempotencyKey=loadPendingBatchKey(operation,input.batchId)
 const command:PendingBatchCommand=operation==='advance'?{operation,input:{batchId:input.batchId,expectedBatchRevision:input.expectedBatchRevision,
  expectedActiveJobRevision:input.expectedActiveJobRevision??null,idempotencyKey}}:{operation,input:{batchId:input.batchId,expectedBatchRevision:input.expectedBatchRevision,idempotencyKey}}
 sessionStorage.setItem(pendingStorageKey(input.batchId),JSON.stringify(command));return command
}
export function executePendingBatchCommand(command:PendingBatchCommand){
 if(command.operation==='advance')return advanceWorkspaceBatch(command.input)
 if(command.operation==='pause')return pauseWorkspaceBatch(command.input)
 if(command.operation==='resume')return resumeWorkspaceBatch(command.input)
 return reconcileWorkspaceBatch(command.input)
}
export function clearPendingBatchCommand(batchId:string){
 const command=readPendingBatchCommand(batchId);if(command)clearPendingBatchKey(command.operation,batchId)
 if(BATCH.test(batchId))sessionStorage.removeItem(pendingStorageKey(batchId))
}
