/**
 * LYNX Step 09 — strict session-only, role-scoped COO Operations bridge.
 * Identity comes from the revocable LYNX OTP cookie, never browser payload.
 * All upstream responses are projected into an allowlist before disclosure.
 */
export type OpsEnv={
 LYNX_CHAMPIONSHIP_OPS_ENABLED?:string
 LYNX_CHAMPIONSHIP_OPS_WRITES_ENABLED?:string
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Session={publicId:string;slackMemberId:string}
type Result={status:number;body:Record<string,unknown>}
const deny=(status:number,error:string):Result=>({status,body:{ok:false,error}})
const MEMBER=/^[UW][A-Z0-9]{8,16}$/
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MONTH=/^\d{4}-(0[1-9]|1[0-2])$/
const STAGES=['DETECTED','REVIEWED','ASSIGNED','ACTIONED','RESOLVED'] as const
const CATEGORY=['TARGET_PACE','SAGI_EVIDENCE','CLIENT_COVERAGE',
 'MEETING_EXECUTION','DATA_RECONCILIATION','COACHING_PLAN','OTHER'] as const
const PRIORITY=['LOW','MEDIUM','HIGH','CRITICAL'] as const
const ROLES=['ATL','TL','COE','COE_ATL','COE_TL','APM','PM'] as const
const VISIBILITY=['ATL_CURRENT_SCOPE','TL_VERIFIED_HIERARCHY',
 'VERIFIED_CLIENT_ASSIGNMENTS','AUTHORIZED_ADMIN_GLOBAL'] as const
const safe=(x:unknown,max=1000)=>typeof x==='string'&&x.length<=max&&
 !/[\u0000-\u001f<>]/.test(x)
const integer=(x:unknown):x is number=>typeof x==='number'&&
 Number.isSafeInteger(x)&&x>=0
const maybeCount=(x:unknown)=>x===null||integer(x)
const day=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
 !Number.isNaN(Date.parse(x+'T00:00:00Z'))
const managerId=(x:unknown)=>typeof x==='string'&&MEMBER.test(x)
const accountName=(x:unknown)=>safe(x,160)&&String(x).trim().length>=2
const validScope=(kind:unknown,ref:unknown)=>kind==='CLIENT'?accountName(ref):
 ['ATL','TL'].includes(String(kind))&&managerId(ref)
const status=(x:unknown)=>STAGES.includes(x as typeof STAGES[number])
const priority=(x:unknown)=>PRIORITY.includes(x as typeof PRIORITY[number])
const category=(x:unknown)=>CATEGORY.includes(x as typeof CATEGORY[number])
function authorizeSubject(x:any,session:Session){
 if(!x||x.memberId!==session.slackMemberId||
    !['SDR',...ROLES].includes(x.role)||
    !['NONE','ADMIN','SUPER_ADMIN'].includes(x.administrativeRole))
  throw Error('Untrusted COO identity')
 const admin=x.administrativeRole==='ADMIN'||x.administrativeRole==='SUPER_ADMIN'
 if(!ROLES.includes(x.role)&&!admin)throw Error('Unapproved COO role')
 return {memberId:session.slackMemberId,role:x.role,
  administrativeRole:x.administrativeRole}
}
function scopeRead(x:any){
 if(!x||!validScope(x.kind,x.ref)||!safe(x.label,160)||
    !Array.isArray(x.ownerOptions)||x.ownerOptions.length>100)
  throw Error('Invalid verified scope')
 const ownerOptions=x.ownerOptions.map((a:any)=>{
  if(!managerId(a?.memberId)||!safe(a?.name,100)||!a.name.trim())
   throw Error('Invalid authorized action owner')
  return {memberId:a.memberId,name:a.name}
 })
 if(new Set(ownerOptions.map((a:any)=>a.memberId)).size!==ownerOptions.length)
  throw Error('Duplicated action owners')
 return {kind:x.kind,ref:x.ref,label:x.label,ownerOptions}
}
function historyEvent(x:any){
 if(!x||!safe(x.eventId,100)||!status(x.stage)||!managerId(x.actorMemberId)||
   !priority(x.priority)||!safe(x.observation)||x.observation.length<20||
   !safe(x.stepEvidenceRef,250)||x.stepEvidenceRef.length<12||
   !(x.afterEvidenceRef===null||
     (safe(x.afterEvidenceRef,250)&&x.afterEvidenceRef.length>=12))||
   !(x.ownerMemberId===null||managerId(x.ownerMemberId))||
   !(x.dueOn===null||day(x.dueOn))||
   !safe(x.atUtc,64))throw Error('Invalid historical evidence')
 return {eventId:x.eventId,stage:x.stage,actorMemberId:x.actorMemberId,
  priority:x.priority,observation:x.observation,
  stepEvidenceRef:x.stepEvidenceRef,afterEvidenceRef:x.afterEvidenceRef,
  ownerMemberId:x.ownerMemberId,dueOn:x.dueOn,atUtc:x.atUtc}
}
function caseRead(x:any){
 if(!x||!safe(x.caseId,100)||!safe(x.eventId,100)||
    !status(x.stage)||!validScope(x.scopeKind,x.scopeRef)||
    !category(x.category)||!priority(x.priority)||
    !safe(x.observation)||x.observation.length<20||
    !safe(x.sourceEvidenceRef,250)||x.sourceEvidenceRef.length<12||
    !safe(x.stepEvidenceRef,250)||x.stepEvidenceRef.length<12||
    !(x.afterEvidenceRef===null||
      (safe(x.afterEvidenceRef,250)&&x.afterEvidenceRef.length>=12))||
    !(x.ownerMemberId===null||managerId(x.ownerMemberId))||
    !(x.dueOn===null||day(x.dueOn))||
    !safe(x.createdAtUtc,64)||!safe(x.updatedAtUtc,64)||
    !Array.isArray(x.history)||x.history.length<1||x.history.length>5)
  throw Error('Invalid case')
 const history=x.history.map(historyEvent)
 if(!history.some((e:any)=>e.eventId===x.eventId&&e.stage===x.stage))
  throw Error('Unreconciled issue history')
 const path=STAGES.slice(0,STAGES.indexOf(x.stage)+1)
 if(history.length!==path.length||
    new Set(history.map((e:any)=>e.stage)).size!==history.length||
    path.some(t=>!history.some((e:any)=>e.stage===t)))
  throw Error('Invalid case lifecycle')
 return {caseId:x.caseId,eventId:x.eventId,stage:x.stage,
  scopeKind:x.scopeKind,scopeRef:x.scopeRef,category:x.category,
  priority:x.priority,observation:x.observation,
  sourceEvidenceRef:x.sourceEvidenceRef,stepEvidenceRef:x.stepEvidenceRef,
  afterEvidenceRef:x.afterEvidenceRef,ownerMemberId:x.ownerMemberId,
  dueOn:x.dueOn,createdAtUtc:x.createdAtUtc,updatedAtUtc:x.updatedAtUtc,
  history}
}
function managerSource(x:any){
 const known=['STEP07_NOT_RELEASED','EVIDENCE_UNAVAILABLE',
  'VERIFIED_SCOPED_CHAMPIONSHIP_EVIDENCE']
 if(!x||!known.includes(x.status)||!maybeCount(x.verifiedQbos)||
    !Array.isArray(x.atlComparison)||x.atlComparison.length>60||
    !Array.isArray(x.diagnostics)||x.diagnostics.length>5)
  throw Error('Invalid verified manager source')
 const comparisons=x.atlComparison.map((a:any)=>{
  if(!managerId(a.memberId)||!maybeCount(a.verifiedQbos)||
     !maybeCount(a.productionPoints)||a.verifiedQbos!==null&&
     a.productionPoints!==null&&a.productionPoints!==a.verifiedQbos*10)
   throw Error('Invalid signed ATL comparison')
  return {memberId:a.memberId,verifiedQbos:a.verifiedQbos,
   productionPoints:a.productionPoints}
 })
 const diagnostics=x.diagnostics.map((d:any)=>{
  if(!['REVIEW_SAGI_OUTCOME_COVERAGE','VERIFY_SAGI_IDENTITY_LINKS',
    'REVIEW_VERIFIED_TARGET_PACE'].includes(d?.code)||
    d.classification!=='INVESTIGATION_PROMPT_NOT_EMPLOYEE_JUDGMENT'||
    !safe(d.interpretation,180))throw Error('Unsafe automated diagnostic')
  return {code:d.code,interpretation:d.interpretation,
   classification:d.classification}
 })
 const sag=x.sagi===null?null:{
  status:String(x.sagi.status||'').slice(0,80),
  outboundCalls:x.sagi.outboundCalls,
  unknownDispositionCalls:x.sagi.unknownDispositionCalls,
  individualCallLogsExposed:false,conversionRate:null
 }
 if(sag&&(!safe(sag.status,80)||!maybeCount(sag.outboundCalls)||
   !maybeCount(sag.unknownDispositionCalls)||
   x.sagi.individualCallLogsExposed!==false||x.sagi.conversionRate!==null))
  throw Error('SAGI privacy violation')
 const target=x.target===null?null:{
  targetQbos:x.target.targetQbos,remainingQbos:x.target.remainingQbos,
  forecastStatus:x.target.forecastStatus
 }
 if(target&&(!maybeCount(target.targetQbos)||
    !maybeCount(target.remainingQbos)||!safe(target.forecastStatus,80)))
  throw Error('Invalid target evidence')
 const pacing=x.pacing===undefined?null:{
  status:x.pacing.status,last7Qbos:x.pacing.last7Qbos,
  previous7Qbos:x.pacing.previous7Qbos
 }
 if(pacing&&(!safe(pacing.status,80)||
   !maybeCount(pacing.last7Qbos)||!maybeCount(pacing.previous7Qbos)))
  throw Error('Invalid source pace')
 return {status:x.status,verifiedQbos:x.verifiedQbos,
  productiveDays:maybeCount(x.productiveDays)?x.productiveDays??null:null,
  target,sagi:sag,atlComparison:comparisons,pacing,diagnostics}
}
function clientSource(x:any){
 if(!x||!['STEP08_NOT_RELEASED','CLIENT_360_SOURCE_UNAVAILABLE',
   'VERIFIED_SCOPED_CLIENT_360'].includes(x.status)||
   !maybeCount(x.verifiedQbos)||!maybeCount(x.authorizedAccounts)||
   !Array.isArray(x.issues)||x.issues.length>8)
  throw Error('Invalid Client360 source')
 return {status:x.status,verifiedQbos:x.verifiedQbos,
  authorizedAccounts:x.authorizedAccounts,
  issues:x.issues.map((a:any)=>{
   if(!safe(a?.code,100)||
     a.classification!=='INVESTIGATION_PROMPT_NOT_EMPLOYEE_JUDGMENT')
    throw Error('Unsafe client diagnostic')
   return {code:a.code,classification:a.classification}
  })}
}
export function projectOpsControl(raw:unknown,session:Session):Record<string,unknown>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid COO source')
 const x=raw as Record<string,any>
 if(x.ok!==true||x.readOnly!==true||x.schema!=='CHUCK_OPS_CONTROL/v1'||
    !MONTH.test(x.month)||x.month<'2026-11'||x.timeZone!=='America/Chicago'||
    !safe(x.generatedAtUtc,64)||
    !VISIBILITY.includes(x.visibility))
  throw Error('Invalid COO authority')
 const subject=authorizeSubject(x.subject,session)
 const isAdmin=subject.administrativeRole==='ADMIN'||
  subject.administrativeRole==='SUPER_ADMIN'
 if((x.visibility==='AUTHORIZED_ADMIN_GLOBAL')!==isAdmin||
   (!isAdmin&&(subject.role==='ATL'&&x.visibility!=='ATL_CURRENT_SCOPE'||
    subject.role==='TL'&&x.visibility!=='TL_VERIFIED_HIERARCHY'||
    !['ATL','TL'].includes(subject.role)&&x.visibility!=='VERIFIED_CLIENT_ASSIGNMENTS')))
  throw Error('Manager scope does not match verified identity')
 const op=x.operations,integrity=x.sourceIntegrity
 if(!op||typeof op.writeEnabled!=='boolean'||
    !integer(op.scopeCount)||!Array.isArray(op.scopes)||op.scopes.length>500||
    op.scopeCount!==op.scopes.length||
    !Array.isArray(op.cases)||op.cases.length>200||
    !op.counts||!Array.isArray(integrity?.sourceAvailability?.manager?.atlComparison)||
    !Array.isArray(integrity?.sourceAvailability?.client?.issues)||
    integrity?.noInferredEmployeeJudgment!==true||
    integrity.individualSagiLogsExcluded!==true)
  throw Error('Invalid COO scope metadata')
 if((subject.administrativeRole==='ADMIN'||
    subject.administrativeRole==='SUPER_ADMIN'&&
    subject.memberId!=='U0AVDCE4CNB')&&op.writeEnabled)
  throw Error('Admin cannot mutate issue queue')
 const scopes=op.scopes.map(scopeRead),permitted=new Set(scopes.map((s:ReturnType<typeof scopeRead>)=>s.kind+':'+s.ref))
 if(permitted.size!==scopes.length)throw Error('Duplicate authorized scopes')
 const cases=op.cases.map(caseRead)
 if(cases.some((c:ReturnType<typeof caseRead>)=>!permitted.has(c.scopeKind+':'+c.scopeRef)))
  throw Error('Unscoped issue in COO read')
 const stageCounts={detected:0,reviewed:0,assigned:0,actioned:0,
  resolved:0,open:0,overdue:0}
 for(const c of cases){
  stageCounts[c.stage.toLowerCase() as keyof typeof stageCounts]++
  if(c.stage!=='RESOLVED')stageCounts.open++
 }
 for(const [k,v] of Object.entries(stageCounts)){
  if(!integer(op.counts[k])||(k!=='overdue'&&op.counts[k]!==v))
   throw Error('COO source totals do not reconcile')
 }
 if(op.counts.overdue>op.counts.open||typeof op.queueMayRequirePagination!=='boolean')
  throw Error('Unbounded COO queue')
 const manager=managerSource(integrity.sourceAvailability.manager),
  client=clientSource(integrity.sourceAvailability.client)
 if(!safe(integrity.historicalAttribution,90))
  throw Error('Invalid reported hierarchy evidence')
 if(!x.policy||x.policy.actionQueueAppendOnly!==true||
    x.policy.allTransitionsHaveEvidence!==true||
    x.policy.noAutomaticCaseCreation!==true||
    x.policy.noEmployeeRoleOrQboMutation!==true||
    x.policy.missingSourceNotZeroPerformance!==true||
    x.policy.adminReadOnly!==(subject.administrativeRole==='ADMIN'))
  throw Error('Untrustworthy COO operating policy')
 return {ok:true,readOnly:true,schema:'CHUCK_OPS_CONTROL/v1',
  month:x.month,generatedAtUtc:x.generatedAtUtc,timeZone:'America/Chicago',
  visibility:x.visibility,subject,
  sourceIntegrity:{historicalAttribution:integrity.historicalAttribution,
   noInferredEmployeeJudgment:true,individualSagiLogsExcluded:true,
   sourceAvailability:{manager,client}},
  operations:{writeEnabled:op.writeEnabled,scopeCount:op.scopeCount,
   scopes,cases,counts:{...stageCounts,overdue:op.counts.overdue},
   queueMayRequirePagination:op.queueMayRequirePagination},
  policy:{actionQueueAppendOnly:true,allTransitionsHaveEvidence:true,
   noAutomaticCaseCreation:true,adminReadOnly:subject.administrativeRole==='ADMIN',
   noEmployeeRoleOrQboMutation:true,missingSourceNotZeroPerformance:true}
 }
}
async function send(env:OpsEnv,path:string,input:Record<string,unknown>):Promise<Result>{
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||
    env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return deny(503,'Operations Control unavailable')
 try{
  const r=await env.CHUCK_DATA_ENGINE.fetch(new Request(
    'https://chuck-data-engine.internal/v1/private/championship/'+path,{
    method:'POST',headers:{'Content-Type':'application/json',
      'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
    body:JSON.stringify(input)
   }))
  if(r.status===403)return deny(403,'Verified manager scope required')
  if(r.status===400)return deny(400,'Invalid request')
  if(r.status===409)return deny(409,'Action changed; refresh and retry')
  if(!r.ok)return deny(503,'Operations Control unavailable')
  const raw:unknown=await r.json()
  return {status:200,body:raw as Record<string,unknown>}
 }catch{return deny(503,'Operations Control unavailable')}
}
export async function readOpsFromChuck(env:OpsEnv,session:Session,
 month:string):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_OPS_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return deny(404,'Not found')
 if(!MONTH.test(month)||month<'2026-11'||month>'2100-12'||
    !MEMBER.test(session.slackMemberId)||!safe(session.publicId,128))
  return deny(400,'Invalid request')
 const x=await send(env,'operations',{publicId:session.publicId,
  slackMemberId:session.slackMemberId,month})
 if(x.status!==200)return x
 try{
  const projected=projectOpsControl(x.body,session)
  if(projected.month!==month)throw Error('Season mismatch')
  return {status:200,body:projected}
 }catch{return deny(503,'Operations Control unavailable')}
}
const allowedAction=new Set(['requestId','stage','caseId','previousEventId',
 'scopeKind','scopeRef','category','priority','observation',
 'evidenceRef','ownerMemberId','dueOn'])
export async function writeOpsToChuck(env:OpsEnv,session:Session,
 payload:Record<string,unknown>):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_OPS_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_OPS_WRITES_ENABLED!=='true')
  return deny(404,'Not found')
 if(!MEMBER.test(session.slackMemberId)||
    !/^[A-Za-z0-9_-]{4,128}$/.test(session.publicId)||
    !payload||typeof payload!=='object'||Array.isArray(payload)||
    Object.keys(payload).some(k=>!allowedAction.has(k))||
    !UUID.test(String(payload.requestId||''))||
    !status(payload.stage)||!safe(payload.observation)||
    String(payload.observation).length<20||
    !safe(payload.evidenceRef,250)||
    String(payload.evidenceRef).length<12)
  return deny(400,'Invalid action request')
 const response=await send(env,'operations/action',{
  publicId:session.publicId,slackMemberId:session.slackMemberId,...payload})
 if(response.status!==200)return response
 const data=response.body
 if(data.ok!==true||typeof data.applied!=='boolean'||
    !['ALREADY_APPLIED',...STAGES].includes(String(data.status))||
    !status(data.stage)||!safe(data.caseId,100)||!safe(data.eventId,100))
  return deny(503,'Operations Control unavailable')
 return {status:200,body:{ok:true,applied:data.applied,status:data.status,
  stage:data.stage,caseId:data.caseId,eventId:data.eventId}}
}
