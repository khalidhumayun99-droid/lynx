/** MI-06 allowlisted public projections; arbitrary upstream fields never cross the gateway. */
export type WorkspaceReadRoute='cases'|'case'|'case-events'
const CASE=/^case_[a-f0-9]{40}$/,EVENT=/^event_[a-f0-9]{40}$/,HASH=/^[a-f0-9]{64}$/
const SUBJECT=/^U_[a-f0-9]{32}$/
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const array=(v:unknown,max:number):v is unknown[]=>Array.isArray(v)&&v.length<=max
const revision=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=1&&Number(v)<=51
const pick=(v:unknown,keys:string[]):Record<string,unknown>=>{
 const out:Record<string,unknown>={};if(obj(v))for(const key of keys)if(Object.hasOwn(v,key))out[key]=v[key];return out
}
const ref=(v:unknown)=>pick(v,['domain','recordId','revision','contentHash'])
const refs=(v:unknown)=>Array.isArray(v)?v.map(ref):[]
const evidence=(v:unknown)=>Array.isArray(v)?v.map(x=>({...pick(x,['unitId','unitVersion','evidenceId','startOffset','endOffset']),
 recordRef:obj(x)?ref(x.recordRef):{},...(obj(x)&&x.origin?{origin:pick(x.origin,['refKind','refId'])}:{})})):[]
const dimension=(v:unknown)=>obj(v)?{state:v.state,evidenceRefs:evidence(v.evidenceRefs)}:{}

export function validWorkspaceReadInput(route:WorkspaceReadRoute,body:Record<string,unknown>):boolean{
 const keys=route==='cases'?['cursor']:route==='case'?['caseId']:['caseId','offset']
 if(Object.keys(body).some(k=>!keys.includes(k)))return false
 if(route==='cases')return body.cursor===undefined||(typeof body.cursor==='string'&&body.cursor.length>0&&body.cursor.length<=256)
 if(typeof body.caseId!=='string'||!CASE.test(body.caseId))return false
 return route==='case'||body.offset===undefined||(Number.isSafeInteger(body.offset)&&Number(body.offset)>=0&&Number(body.offset)<=50&&Number(body.offset)%10===0)
}
export function projectWorkspaceRead(route:WorkspaceReadRoute,raw:unknown,scope:{visibility:string;clientId?:string}={visibility:'client_private',clientId:'bremer'}):Record<string,unknown>|null{
 if(!obj(raw)||raw.ok!==true)return null
 if(['stale','not_found'].includes(String(raw.status)))return {ok:true,status:raw.status}
 if(raw.status!=='current')return null
 if(route==='cases'){
  if(!array(raw.items,25)||typeof raw.hasMore!=='boolean'||
   (raw.hasMore?(typeof raw.nextCursor!=='string'||raw.nextCursor.length>256):raw.nextCursor!==null))return null
  const items=[]
  for(const row of raw.items){
   if(!obj(row)||!CASE.test(String(row.caseId)))return null
   if(row.status==='stale'){items.push({caseId:row.caseId,status:'stale'});continue}
   if(row.status!=='current'||!revision(row.revision)||typeof row.question!=='string'||row.question.length>1500)return null
   items.push({...pick(row,['caseId','status','question','reviewStatus','lifecycle','revision','updatedAt']),assessmentRef:row.assessmentRef?ref(row.assessmentRef):null})
  }
  return {ok:true,status:'current',items,hasMore:raw.hasMore,nextCursor:raw.nextCursor}
 }
 if(!CASE.test(String(raw.caseId))||!revision(raw.revision))return null
 if(route==='case'){
  const c=raw.case
  if(!obj(c)||c.schema!=='CHUCK_INTELLIGENCE_CASE/v1'||c.caseId!==raw.caseId||c.revision!==raw.revision||
   !obj(c.scope)||c.scope.visibility!==scope.visibility||c.scope.clientId!==scope.clientId||!SUBJECT.test(String(c.ownerId))||
   !HASH.test(String(raw.revisionHash))||!array(c.history,51)||!array(c.eventRefs,50)||
   !array(c.companyRoles,100)||!array(c.evidenceRefs,300)||!array(c.observationRefs,300)||!array(c.blockers,80)||!array(c.nextQuestions,80)||
   !Number.isSafeInteger(raw.eventsCount)||raw.eventsCount!==c.eventRefs.length)return null
  const projected={...pick(c,['schema','caseId','revision','domain','ownerId','question','hypothesis','market','application','lifecycle','verificationStatus','processingStatus','reviewStatus','updatedAt']),
   scope:{...scope},companyRoles:c.companyRoles.map(x=>pick(x,['entityId','role'])),
   evidenceRefs:c.evidenceRefs.map(x=>({...pick(x,['stance']),evidence:obj(x)?evidence([x.evidence])[0]:{}})),
   observationRefs:c.observationRefs.map(x=>({...pick(x,['stance']),recordRef:obj(x)?ref(x.recordRef):{}})),
   demand:dimension(c.demand),fit:dimension(c.fit),accessibility:dimension(c.accessibility),
   blockers:c.blockers.map(x=>({...pick(x,['code','reason']),evidenceRefs:obj(x)?evidence(x.evidenceRefs):[]})),
   nextQuestions:c.nextQuestions.filter(x=>typeof x==='string'),eventRefs:refs(c.eventRefs),history:c.history.map(x=>pick(x,['revision','contentHash','recordedAt']))}
  return {...pick(raw,['ok','status','caseId','revision','revisionHash','eventsCount']),case:projected,assessmentRef:raw.assessmentRef?ref(raw.assessmentRef):null}
 }
 if(!array(raw.events,10)||!Number.isSafeInteger(raw.offset)||Number(raw.offset)<0||Number(raw.offset)%10!==0||
   !Number.isSafeInteger(raw.total)||Number(raw.total)>50||Number(raw.total)<0||typeof raw.hasMore!=='boolean'||
   (raw.hasMore?raw.nextOffset!==Number(raw.offset)+10:raw.nextOffset!==null))return null
 const events=[]
 for(const e of raw.events){
  if(!obj(e)||!EVENT.test(String(e.eventId))||!obj(e.actor)||!SUBJECT.test(String(e.actor.subjectId))||
   e.actor.identityProvider!=='cloudflare_access'||!obj(e.caseRef)||e.caseRef.recordId!==raw.caseId||
   e.verificationStatus!=='unverified'||!['decision','action','outcome','review'].includes(String(e.category)))return null
  events.push({...pick(e,['schema','eventId','idempotencyKey','category','code','status','reason','occurredAt','recordedAt','verificationStatus','reviewStatus']),
   actor:pick(e.actor,['subjectId','identityProvider']),caseRef:ref(e.caseRef),sourceRefs:refs(e.sourceRefs),assessmentRefs:refs(e.assessmentRefs),evidenceRefs:evidence(e.evidenceRefs)})
 }
 return {...pick(raw,['ok','status','caseId','revision','total','offset','hasMore','nextOffset']),events}
}
