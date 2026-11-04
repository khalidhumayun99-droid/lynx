import {csrfRequestHeaders,validateCaseWrite,type WorkspaceWriteRoute} from './workspace-forms.ts'
export type WorkspaceReceipt={ok:true;status:'recorded';caseId:string;revision:number;revisionHash:string;
 eventId?:string;eventHash?:string;category?:string;verificationStatus?:string}
export type WorkspaceMutationResult={state:'recorded';receipt:WorkspaceReceipt}|
 {state:'disabled'|'unauthorized'|'stale'|'error'}
const CASE=/^case_[a-f0-9]{40}$/,EVENT=/^event_[a-f0-9]{40}$/,HASH=/^[a-f0-9]{64}$/
export async function submitWorkspaceMutation(route:WorkspaceWriteRoute,body:Record<string,unknown>,
 fetchImpl:typeof fetch=fetch):Promise<WorkspaceMutationResult>{
 const fields=validateCaseWrite(route,body)
 if(!fields)return {state:'error'}
 try{
  const issue=await fetchImpl('/api/mi-private/write-csrf',{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(issue.status===401||issue.status===403)return {state:'unauthorized'}
  if(issue.status===404)return {state:'disabled'}
  if(!issue.ok)return {state:'error'}
  const challenge:unknown=await issue.json()
  if(!challenge||typeof challenge!=='object'||!('csrfToken' in challenge))return {state:'error'}
  const headers=csrfRequestHeaders(challenge.csrfToken)
  if(!headers)return {state:'error'}
  const response=await fetchImpl('/api/mi-private/'+route,{method:'POST',credentials:'same-origin',cache:'no-store',
   redirect:'error',headers,body:JSON.stringify(fields),signal:AbortSignal.timeout(15000)})
  if(response.status===401||response.status===403)return {state:'unauthorized'}
  if(response.status===404)return {state:'disabled'}
  if(response.status===409)return {state:'stale'}
  if(!response.ok)return {state:'error'}
  const data:unknown=await response.json()
  if(!data||typeof data!=='object')return {state:'error'}
  const x=data as Record<string,unknown>
  if(x.ok!==true||x.status!=='recorded'||!CASE.test(String(x.caseId||''))||
   !Number.isSafeInteger(x.revision)||Number(x.revision)<1||Number(x.revision)>51||!HASH.test(String(x.revisionHash||'')))return {state:'error'}
  if(route!=='case-create'&&(!EVENT.test(String(x.eventId||''))||!HASH.test(String(x.eventHash||''))||x.verificationStatus!=='unverified'||
   x.category!==(route==='review-record'?'review':fields.category)))return {state:'error'}
  return {state:'recorded',receipt:data as WorkspaceReceipt}
 }catch{return {state:'error'}}
}
