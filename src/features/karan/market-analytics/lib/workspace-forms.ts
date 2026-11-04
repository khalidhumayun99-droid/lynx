/** MI-06: browser has only input data. Actor/roles and verification are server-derived. */
export type WorkspaceWriteRoute='case-create'|'event-record'|'review-record'
const CASE=/^case_[a-f0-9]{40}$/, ASSESSMENT=/^asm_[a-f0-9]{40}$/, HASH=/^[a-f0-9]{64}$/
const KEY=/^[A-Za-z0-9][A-Za-z0-9_-]{4,119}$/
const codes={
 decision:new Set(['advance','disqualify','defer','close','reopen']),
 action:new Set(['contacted','research_requested','followup_scheduled','quotation_sent']),
 outcome:new Set(['reply_received','no_response','requirements_confirmed','qualified','order_placed','lost']),
}
const plain=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
function exact(x:Record<string,unknown>,allowed:string[],required:string[]):boolean{
 return Object.keys(x).every(y=>allowed.includes(y))&&required.every(y=>Object.prototype.hasOwnProperty.call(x,y))
}
const safeText=(x:unknown,min:number,max:number)=>typeof x==='string'&&x.trim().length>=min&&x.length<=max&&!/[\u0000-\u001f]/.test(x)
export function validateCaseWrite(route:WorkspaceWriteRoute,body:unknown):Record<string,unknown>|null{
 if(!plain(body)||!KEY.test(String(body.idempotencyKey||''))||
   typeof body.idempotencyKey!=='string')return null
 if(route==='case-create'){
  const fields=['question','hypothesis','market','application','idempotencyKey','assessmentId','expectedReportHash']
  if(!exact(body,fields,fields.slice(0,5))||
   !safeText(body.question,3,1500)||!safeText(body.hypothesis,3,1500)||
   !safeText(body.market,1,250)||!safeText(body.application,1,250))return null
  const one='assessmentId' in body,two='expectedReportHash' in body
  if(one!==two||(one&&(typeof body.assessmentId!=='string'||typeof body.expectedReportHash!=='string'||!ASSESSMENT.test(body.assessmentId)||
   !HASH.test(body.expectedReportHash))))return null
 }else if(route==='event-record'){
  const fields=['caseId','expectedRevision','category','code','reason','occurredAt','idempotencyKey']
  if(!exact(body,fields,fields)||typeof body.caseId!=='string'||!CASE.test(body.caseId)||
   !Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<1||Number(body.expectedRevision)>51||
   typeof body.category!=='string'||!Object.hasOwn(codes,body.category)||typeof body.code!=='string'||
   !codes[body.category as keyof typeof codes].has(body.code)||
   !safeText(body.reason,4,1200)||typeof body.occurredAt!=='string'||
   !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(body.occurredAt)||
   !Number.isFinite(Date.parse(body.occurredAt))||new Date(body.occurredAt).toISOString().slice(0,10)!==body.occurredAt.slice(0,10))return null
 }else if(route==='review-record'){
  const fields=['caseId','expectedRevision','status','reason','idempotencyKey']
  if(!exact(body,fields,fields)||typeof body.caseId!=='string'||!CASE.test(body.caseId)||
   !Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<1||Number(body.expectedRevision)>51||
   typeof body.status!=='string'||!['in_review','approved','rejected'].includes(body.status)||
   !safeText(body.reason,4,1200))return null
 }else return null
 return {...body}
}
export function csrfRequestHeaders(token:unknown):Record<string,string>|null{
 if(typeof token!=='string'||token.length<32||token.length>128||!/^[A-Za-z0-9_-]+$/.test(token))return null
 return {'content-type':'application/json','x-mi-csrf-token':token}
}
