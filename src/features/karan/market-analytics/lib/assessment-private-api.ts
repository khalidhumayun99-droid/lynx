/** MI08: bounded explicit requests. No browser persistence, background compute or publisher fetch. */
import {csrfRequestHeaders} from './workspace-forms.ts'
import type {SharedScope} from './external-private-api.ts'
export type AssessmentRoute='cases'|'case'|'contexts'|'context-submit'|'context-review'|'capabilities'|'capability'|'capability-submit'|'capability-review'|'assessment-preview'|'assessment-start'|'assessment-advance'|'assessment-job'|'assessment-read'|'assessment-history'|'assessment-review'|'rulebook'|'evidence-options'|'evidence'
export type AssessmentResult={state:'current'|'recorded';data:Record<string,unknown>}|{state:'disabled'|'unauthorized'|'stale'|'missing'|'incomplete'|'error'}
export type SourceSelector={domain:'internal'|'external';scope:SharedScope;recordId:string;revision:number;contentHash:string}
export type ClaimSelector={source:SourceSelector;observationId:string}
export type Quantity={numericValue:number|null;unit:string;qualifier:'exact'|'approximately'|'range'|'unknown';rangeLow:number|null;rangeHigh:number|null;sourceDate:string|null;geography:string;application:string;componentRef:string;period:string}
export const ASSESSMENT_INVALIDATION='mi08-private-invalidated'
export const REQUIREMENT_KINDS=['process','material','application','geometry','tolerance','certification','quantity','equipment','sourcing'] as const
export const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const readRoutes=new Set<AssessmentRoute>(['cases','case','contexts','capabilities','capability','assessment-preview','assessment-job','assessment-read','assessment-history','rulebook','evidence-options','evidence'])
const fields:Record<AssessmentRoute,string[]>={cases:['cursor'],case:['caseId'],contexts:['caseId'],'context-submit':['caseId','expectedCaseRevision','expectedCaseHash','expectedRevision','idempotencyKey','context'],'context-review':['caseId','expectedRevision','idempotencyKey','decision','reason'],capabilities:[],capability:['profileId'],'capability-submit':['profileId','expectedRevision','idempotencyKey','entityId','claims'],'capability-review':['profileId','expectedRevision','idempotencyKey','decision','verifiedClaimIds','reason'],'assessment-preview':['caseId','expectedCaseRevision','expectedCaseHash','profileId'],'assessment-start':['caseId','expectedCaseRevision','expectedCaseHash','profileId','idempotencyKey'],'assessment-advance':['jobId','expectedRevision','idempotencyKey'],'assessment-job':['jobId'],'assessment-read':['caseId'],'assessment-history':['caseId','cursor'],'assessment-review':['caseId','assessmentId','expectedAssessmentHash','expectedCaseRevision','idempotencyKey','status','reason'],rulebook:[],'evidence-options':['caseId'],evidence:['source']}
export function assessmentInput(route:AssessmentRoute,input:unknown):Record<string,unknown>|null{
 if(!Object.hasOwn(fields,route)||!plain(input)||!plain(input.scope)||Object.keys(input).some(k=>k!=='scope'&&!fields[route].includes(k)))return null
 const s=input.scope
 if(!(s.visibility==='company_internal'&&Object.keys(s).length===1||s.visibility==='client_private'&&s.clientId==='bremer'&&Object.keys(s).length===2))return null
 for(const [key,value]of Object.entries(input)){
  if(['caseId','profileId','jobId','assessmentId'].includes(key)&&(typeof value!=='string'||!new RegExp('^'+({caseId:'case',profileId:'cap',jobId:'job',assessmentId:'asm'}[key])+'_[a-f0-9]{40}$').test(value)))return null
  if(key.startsWith('expected')&&key.endsWith('Hash')&&(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)))return null
  if(key.startsWith('expected')&&key.endsWith('Revision')&&(!Number.isSafeInteger(value)||Number(value)<0))return null
 }
 if(!readRoutes.has(route)&&(typeof input.idempotencyKey!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{4,119}$/.test(input.idempotencyKey)))return null
 if(new TextEncoder().encode(JSON.stringify(input)).length>128000)return null
 return structuredClone(input)
}
async function json(response:Response):Promise<unknown>{
 const reader=response.body?.getReader();if(!reader)return null
 let size=0,body='';const decoder=new TextDecoder()
 try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>512000){await reader.cancel();return null}body+=decoder.decode(chunk.value,{stream:true})}return JSON.parse(body+decoder.decode())}catch{return null}finally{reader.releaseLock()}
}
function failure(r:Response):AssessmentResult|null{return r.status===401||r.status===403?{state:'unauthorized'}:r.status===404?{state:'disabled'}:r.status===409?{state:'stale'}:!r.ok?{state:'error'}:null}
const operation=(route:AssessmentRoute)=>route==='context-submit'?'context.write':route==='context-review'?'context.review':route==='capability-submit'?'capability.write':route==='capability-review'?'capability.review':route==='assessment-review'?'assessment.review':'assessment.run'
type Options={enabled?:boolean;signal?:AbortSignal;fetchImpl?:typeof fetch}
async function request(route:AssessmentRoute,input:unknown,write:boolean,options:Options):Promise<AssessmentResult>{
 const body=assessmentInput(route,input);if(!body||readRoutes.has(route)===write)return {state:'error'}
 try{
  const signal=options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),fetchImpl=options.fetchImpl??fetch
  let headers:Record<string,string>={'content-type':'application/json'}
  const send=(suffix:string,value:unknown)=>fetchImpl('/api/mi-assessment/'+suffix,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers,body:JSON.stringify(value),signal})
  if(write){const challenge=await send('write-csrf',{scope:body.scope,operation:operation(route)});const denied=failure(challenge);if(denied)return denied;const data=await json(challenge);const verified=plain(data)&&data.ok===true?csrfRequestHeaders(data.csrfToken):null;if(!verified||signal.aborted)return {state:'error'};headers=verified}
  const response=await send(route,body),failed=failure(response);if(failed)return failed
  const data=await json(response);if(!plain(data)||data.ok!==true)return {state:'error'}
  if(['stale','rights_revoked','removed','temporarily_inaccessible','content_changed','unauthorized','denied'].includes(String(data.status)))return {state:'stale'}
  if(data.status==='not_found'||data.status==='missing')return {state:'missing'}
  if(data.status==='incomplete')return {state:'incomplete'}
  if(data.status==='disabled')return {state:'disabled'}
  if(data.status!==(write?'recorded':'current'))return {state:'error'}
  return {state:write?'recorded':'current',data}
 }catch{return {state:'error'}}
}
export async function assessmentRead(route:AssessmentRoute,input:unknown,options:Options={}):Promise<AssessmentResult>{if(options.enabled!==true)return {state:'disabled'};return request(route,input,false,options)}
export async function assessmentWrite(route:AssessmentRoute,input:unknown,options:Options={}):Promise<AssessmentResult>{return request(route,input,true,options)}
export function invalidateAssessments(){window.dispatchEvent(new Event(ASSESSMENT_INVALIDATION))}
