/**
 * MI-04: optional, read-only browser adapter for the server-verified MI-03 gateway.
 * It never holds a Cloudflare Access token, CHUCK token, client role or raw URL.
 * ALL current MI-04 components leave enabled=false. Step 5 wires approved data.
 */
import {validWorkspaceReadInput,projectWorkspaceRead} from '../../../../integrations/market-intelligence/workspace-read.ts'
import {readBoundedJson} from '../../../../integrations/market-intelligence/bounded-json.ts'
export type PrivateDataState<T> =
 | {state:'disabled'}
 | {state:'unauthorized'}
 | {state:'loading'}
 | {state:'empty'}
 | {state:'stale'}
 | {state:'unprocessed'}
 | {state:'error'}
 | {state:'current';data:T}

export type PrivateReadRoute='meetings'|'meeting'|'evidence-page'|'intelligence-page'|'connected'|'assessments'|'assessment'|'cases'|'case'|'case-events'|'overview'

const PATHS:Record<PrivateReadRoute,string>={
 cases:'/api/mi-private/cases',case:'/api/mi-private/case','case-events':'/api/mi-private/case-events',
 overview:'/api/mi-private/overview',
 meetings:'/api/mi-private/meetings',
 meeting:'/api/mi-private/meeting',
 'evidence-page':'/api/mi-private/evidence-page',
 'intelligence-page':'/api/mi-private/intelligence-page',
 connected:'/api/mi-private/connected',
 assessments:'/api/mi-private/assessments',
 assessment:'/api/mi-private/assessment',
}
const ID=/^cb_[0-9a-f]{40}$/
const ASSESSMENT=/^asm_[0-9a-f]{40}$/
const HASH=/^[0-9a-f]{64}$/
const UNIT=/^\d{9,13}\.\d{1,9}$/
const KINDS=new Set(['observations','cases','actions','entities'])
const MAX_BYTES=512000
const MAX_INPUT=2048

export type ReadOptions={
 enabled?:boolean
 fetchImpl?:typeof fetch
 signal?:AbortSignal
}
function plain(value:unknown):value is Record<string,unknown>{
 return !!value && typeof value==='object' && !Array.isArray(value)
}
function selected(route:PrivateReadRoute,body:unknown):body is Record<string,unknown>{
 if(!plain(body))return false
 if(route==='cases'||route==='case'||route==='case-events'||route==='overview')return validWorkspaceReadInput(route,body)
 const keys=Object.keys(body)
 const allow:Record<PrivateReadRoute,ReadonlyArray<string>>={
  cases:['cursor'],case:['caseId'],'case-events':['caseId','offset'],overview:['periodStart','periodEnd'],
  meetings:['offset'],meeting:['meetingId','page'],
  'evidence-page':['meetingId','sourceHash','sourceVersion','unitId','cursor'],
  'intelligence-page':['meetingId','sourceHash','sourceVersion','kind','offset'],
  connected:[],assessments:['offset'],assessment:['assessmentId'],
 }
 if(keys.some(x=>!allow[route].includes(x)))return false
 if(route==='meetings'||route==='assessments')return body.offset===undefined||
  (Number.isSafeInteger(body.offset) && Number(body.offset)>=0 && Number(body.offset)<=500 &&
   Number(body.offset)%(route==='meetings'?25:20)===0)
 if(route==='meeting')return ID.test(String(body.meetingId||''))&&
  (body.page===undefined||(Number.isSafeInteger(body.page)&&Number(body.page)>=0&&Number(body.page)<=99))
 if(route==='assessment')return ASSESSMENT.test(String(body.assessmentId||''))
 if(route==='evidence-page'||route==='intelligence-page'){
  if(!ID.test(String(body.meetingId||''))||!HASH.test(String(body.sourceHash||''))||
    !Number.isSafeInteger(body.sourceVersion)||Number(body.sourceVersion)<1)return false
  if(route==='evidence-page')return UNIT.test(String(body.unitId||''))&&
   (body.cursor===undefined||(Number.isSafeInteger(body.cursor)&&
    Number(body.cursor)>=0&&Number(body.cursor)<=1_000_000&&Number(body.cursor)%8000===0))
  return KINDS.has(String(body.kind||''))&&
   (body.offset===undefined||(Number.isSafeInteger(body.offset)&&
    Number(body.offset)>=0&&Number(body.offset)<=15000&&Number(body.offset)%15===0))
 }
 return keys.length===0
}
function safeResponse(route:PrivateReadRoute,data:Record<string,unknown>):boolean{
 if(route==='cases'||route==='case'||route==='case-events'||route==='overview')return projectWorkspaceRead(route,data)!==null
 const status=data.status
 if(data.ok!==true||typeof status!=='string')return false
 if(['missing','not_found','not_processed','stale'].includes(status))return true
 if(route==='meetings' && status==='archived')return Array.isArray(data.meetings)
 if(route==='meeting' && status==='current')return plain(data.meeting)&&ID.test(String(data.meeting.id||''))&&Array.isArray(data.messages)
 if(route==='evidence-page'&&status==='current')return ID.test(String(data.meetingId||''))&&
  HASH.test(String(data.sourceHash||''))&&UNIT.test(String(data.unitId||''))&&
  typeof data.chunk==='string'&&data.chunk.length<=8000&&Number.isSafeInteger(data.totalChars)&&
  typeof data.hasMore==='boolean'
 if(route==='intelligence-page'&&status==='current')return ID.test(String(data.meetingId||''))&&
  HASH.test(String(data.sourceHash||''))&&KINDS.has(String(data.kind||''))&&
  Array.isArray(data.items)&&Number.isSafeInteger(data.total)&&typeof data.hasMore==='boolean'
 if(route==='connected' && status==='current')return HASH.test(String(data.graphHash||''))&&
  Number.isSafeInteger(data.sourceCount) && Number(data.sourceCount)>=0
 if(route==='assessments'&&status==='current')return Array.isArray(data.items) &&
  Number.isSafeInteger(data.assessmentCount)&&Number(data.assessmentCount)>=0&&
  Number.isSafeInteger(data.offset)&&Number.isSafeInteger(data.pageSize)&&
  typeof data.hasMore==='boolean'
 if(route==='assessment'&&status==='current')return plain(data.assessment)&&
  ASSESSMENT.test(String(data.assessment.id||''))
 return false
}
export async function readPrivateIntelligence<T=Record<string,unknown>>(
 route:PrivateReadRoute,body:Record<string,unknown>={},options:ReadOptions={}
):Promise<PrivateDataState<T>>{
 if(options.enabled!==true)return {state:'disabled'}
 if(!Object.prototype.hasOwnProperty.call(PATHS,route)||!selected(route,body))return {state:'error'}
 const encoded=JSON.stringify(body)
 if(encoded.length>MAX_INPUT)return {state:'error'}
 try{
  const response=await (options.fetchImpl??fetch)(PATHS[route],{
   method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'content-type':'application/json'},body:encoded,
   signal:options.signal??AbortSignal.timeout(8000),
  })
  if(response.status===401||response.status===403)return {state:'unauthorized'}
  if(response.status===404)return {state:'disabled'}
  if(response.status===409)return {state:'stale'}
  if(!response.ok)return {state:'error'}
  let decoded:unknown
  if(route==='overview')decoded=await readBoundedJson(response,MAX_BYTES)
  else{
   const text=await response.text()
   if(text.length>MAX_BYTES)return {state:'error'}
   decoded=JSON.parse(text)
  }
  if(!plain(decoded)||!safeResponse(route,decoded))return {state:'error'}
  if(decoded.status==='stale')return {state:'stale'}
  if(decoded.status==='not_processed')return {state:'unprocessed'}
  if(['not_found','missing'].includes(String(decoded.status)))return {state:'empty'}
  if(route==='meetings'&&Array.isArray(decoded.meetings)&&decoded.meetings.length===0)return {state:'empty'}
  if(route==='assessments'&&Array.isArray(decoded.items)&&decoded.items.length===0)return {state:'empty'}
  return {state:'current',data:decoded as T}
 }catch{return {state:'error'}}
}
