export type RefreshData=Record<string,unknown>&{ok:true;status:string;jobId?:string;phase?:string;executionRevision?:number;previewToken?:string;job?:Record<string,unknown>}
export type ApprovedDispatchResult={ok:true;schema:string;status:string;dispatchId:string;target?:'manual_refresh'|'selective_batch';targetId?:string;revision?:number;attempts?:number;maxAttempts?:number;retryAt?:string|null;lastErrorCode?:string|null;targetPhase?:string|null;targetRevision?:number|null;targetCursor?:number|null}
type Mutation='start'|'advance'|'pause'|'resume'
const JOB=/^job_[a-f0-9]{40}$/,MEETING=/^cb_[a-f0-9]{40}$/,HASH=/^[a-f0-9]{64}$/
const allowed=['ok','schema','status','source','processor','quota','estimatedChangedRevisions','wouldReuseOutput','previewToken','jobId','workId','approvedRequestId','sourceId','sourceHash','sourceVersion','admissionUtcDay','jobRevision','jobRevisionHash','executionRevision','executionRevisionHash','phase','attempt','reasonCode','nextAction','retryAt','recordedAt','updatedAt','sourceStatus','job','output','usage','lease','dispatchId','target','targetId','revision','attempts','maxAttempts','lastErrorCode','targetPhase','targetRevision','targetCursor']
const dispatchStatuses=new Set(['queued','running','retry_wait','paused','quarantined','completed','outcome_unknown','not_found'])
const dispatchPhases=new Set(['unknown','ready','running','pause_pending','paused','failure_committed','stale','needs_operator','quarantined','output_committed','completed','blocked'])
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const pick=(x:Record<string,unknown>)=>Object.fromEntries(allowed.filter(k=>Object.hasOwn(x,k)).map(k=>[k,structuredClone(x[k])])) as RefreshData

async function post(name:string,body:Record<string,unknown>,csrf=false):Promise<RefreshData>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000)
 try{
  const headers:Record<string,string>={'content-type':'application/json'}
  if(csrf){const challenge=await fetch('/api/mi-refresh/csrf',{method:'GET',credentials:'same-origin',signal:controller.signal}),data:unknown=await challenge.json();if(!challenge.ok||!obj(data)||typeof data.csrfToken!=='string')throw Error('WORKSPACE_REFRESH_UNAVAILABLE');headers['x-mi-csrf-token']=data.csrfToken}
  const response=await fetch('/api/mi-refresh/'+name,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(body),signal:controller.signal})
  const data:unknown=await response.json();if(!response.ok||!valid(name,data))throw Error(obj(data)&&typeof data.code==='string'?'WORKSPACE_REFRESH_'+data.code.toUpperCase():'WORKSPACE_REFRESH_UNAVAILABLE')
  return pick(data)
 }catch(error){if((error as Error)?.name==='AbortError')throw Error('WORKSPACE_REFRESH_TIMEOUT');throw error}finally{clearTimeout(timer)}
}
function valid(name:string,value:unknown):value is Record<string,unknown>&{ok:true;status:string}{
 if(!obj(value)||value.ok!==true||typeof value.status!=='string')return false
 if(name.startsWith('approved-dispatch'))return value.schema==='CHUCK_MI09_APPROVED_DISPATCH_STATUS/v1'&&
  /^dispatch_[a-f0-9]{40}$/.test(String(value.dispatchId||''))&&
  dispatchStatuses.has(value.status)&&
  (value.status==='not_found'||['manual_refresh','selective_batch'].includes(String(value.target))&&typeof value.targetId==='string'&&
   Number.isSafeInteger(value.revision)&&Number.isSafeInteger(value.attempts)&&Number.isSafeInteger(value.maxAttempts)&&
   (value.targetPhase===null||dispatchPhases.has(String(value.targetPhase)))&&(value.targetRevision===null||Number.isSafeInteger(value.targetRevision)))
 if(name==='preview')return value.status==='ready'&&obj(value.source)&&MEETING.test(String(value.source.meetingId||''))&&HASH.test(String(value.source.sourceHash||''))&&Number.isSafeInteger(value.source.sourceVersion)&&typeof value.previewToken==='string'&&value.previewToken.length>=100
 if(name==='status'&&!JOB.test(String(value.jobId||'')))return false
 return name!=='status'||typeof value.phase==='string'
}
export function previewWorkspaceRefresh(input:{meetingId:string;expectedSourceHash:string;sourceVersion:number}){if(!MEETING.test(input.meetingId)||!HASH.test(input.expectedSourceHash)||!Number.isSafeInteger(input.sourceVersion)||input.sourceVersion<1)return Promise.reject(Error('INVALID_WORKSPACE_REFRESH_INPUT'));return post('preview',input)}
export function mutateWorkspaceRefresh(name:Mutation,input:Record<string,unknown>){return post(name,input,true)}
export function readWorkspaceRefresh(jobId:string){if(!JOB.test(jobId))return Promise.reject(Error('INVALID_WORKSPACE_REFRESH_INPUT'));return post('status',{jobId})}
export function queueApprovedWorkDispatch(input:Record<string,unknown>){return post('approved-dispatch',input,true) as Promise<ApprovedDispatchResult>}
export function readApprovedWorkDispatch(dispatchId:string){if(!/^dispatch_[a-f0-9]{40}$/.test(dispatchId))return Promise.reject(Error('INVALID_WORKSPACE_REFRESH_INPUT'));return post('approved-dispatch-status',{dispatchId}) as Promise<ApprovedDispatchResult>}
export function reconcileApprovedWorkDispatch(input:{dispatchId:string;expectedRevision:number;idempotencyKey:string}){return post('approved-dispatch-reconcile',input,true) as Promise<ApprovedDispatchResult>}
export function controlApprovedWorkDispatch(action:'pause'|'resume',input:{dispatchId:string;expectedRevision:number;idempotencyKey:string}){return post('approved-dispatch-'+action,input,true) as Promise<ApprovedDispatchResult>}
export function loadPendingDispatchKey(identity:string){const storageKey=`mi09c:approved-dispatch:${identity}`,existing=sessionStorage.getItem(storageKey);if(existing)return existing;const value='mi09c-'+crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem(storageKey,value);return value}
export function clearPendingDispatchKey(identity:string){sessionStorage.removeItem(`mi09c:approved-dispatch:${identity}`)}
export function loadPendingRefreshKey(operation:Mutation,identity:string){const storageKey=`mi09b:${operation}:${identity}`,existing=sessionStorage.getItem(storageKey);if(existing)return existing;const value='mi09b-'+crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem(storageKey,value);return value}
export function clearPendingRefreshKey(operation:Mutation,identity:string){sessionStorage.removeItem(`mi09b:${operation}:${identity}`)}
