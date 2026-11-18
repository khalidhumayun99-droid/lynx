/**
 * CHUCK Championship Step 07 — strict OTP-scoped Performance/SAGI bridge.
 * Caller supplies only date and optional target; all identity/role attributes
 * come from the live, revocable LYNX Slack OTP cookie and are rechecked by CHUCK.
 */
export type PerformanceBridgeEnv={
 LYNX_CHAMPIONSHIP_PERFORMANCE_ENABLED?:string
 LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED?:string
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Session={publicId:string;slackMemberId:string}
type Choice={month:string;subjectMemberId?:string}
type Result={status:number;body:Record<string,unknown>}
const failure=(status:number,error:string):Result=>({status,body:{ok:false,error}})
const NAME=(x:unknown)=>typeof x==='string'&&x.length<=100&&!/[\u0000-\u001f<>@]/.test(x)
const MEMBER=/^[UW][A-Z0-9]{8,16}$/
const INT=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0
const DEC=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0
const MAYBE=(x:unknown)=>x===null||DEC(x)
const DAY=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)
const MONTH=(x:unknown)=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x)&&x>='2026-11'&&x<='2100-12'
const BUCKETS=['NO_RESPONSE','VOICEMAIL','CONNECTED_OR_ENGAGED',
 'NOT_INTERESTED','WRONG_CONTACT','INVALID_NUMBER',
 'CALLBACK_REQUEST','UNKNOWN'] as const
type BUCKET=typeof BUCKETS[number]
function rank(x:any){
 if(!x||!MEMBER.test(x.memberId)||!NAME(x.name)||
  !INT(x.verifiedQbos)||!INT(x.productionPoints)||
  x.productionPoints!==x.verifiedQbos*10)throw Error('Invalid ranked source')
 return {memberId:x.memberId,name:x.name,verifiedQbos:x.verifiedQbos,
  productionPoints:x.productionPoints,...(INT(x.rank)&&x.rank>0?{rank:x.rank}:{})}
}
function days(x:unknown,month:string){
 if(!Array.isArray(x)||x.length<28||x.length>31)throw Error('Invalid daily trend')
 const seen=new Set<string>()
 return x.map((r:any)=>{
  if(!r||!DAY(r.day)||!r.day.startsWith(month+'-')||seen.has(r.day)||
   !INT(r.verifiedQbos)||!INT(r.cumulativeVerifiedQbos))throw Error('Invalid daily point')
  seen.add(r.day)
  return {day:r.day,verifiedQbos:r.verifiedQbos,
   cumulativeVerifiedQbos:r.cumulativeVerifiedQbos}
 })
}
function intake(x:any){
 if(!x||x.source!=='CHUCK_INTAKE_ONLY'||x.coverage!=='PARTIAL_OF_ALL_QBO_SOURCES'||
   !INT(x.total)||!INT(x.approved)||!INT(x.rejected)||!INT(x.pending)||!INT(x.unknown)||
   x.total!==x.approved+x.rejected+x.pending+x.unknown||
   !MAYBE(x.approvalRatePercent))throw Error('Invalid intake')
 return {source:'CHUCK_INTAKE_ONLY',coverage:'PARTIAL_OF_ALL_QBO_SOURCES',
  total:x.total,approved:x.approved,rejected:x.rejected,
  pending:x.pending,unknown:x.unknown,
  approvalRatePercent:x.approvalRatePercent}
}
function approvedTarget(x:any){
 if(x===null)return null
 if(!x||!INT(x.verifiedQbos)||!MAYBE(x.targetQbos)||
  !MAYBE(x.remainingQbos)||!MAYBE(x.attainmentPercent)||
  !NAME(x.forecastStatus))throw Error('Invalid approved target')
 return {verifiedQbos:x.verifiedQbos,targetQbos:x.targetQbos,
  remainingQbos:x.remainingQbos,attainmentPercent:x.attainmentPercent,
  forecastStatus:x.forecastStatus}
}
function sagisource(x:any,role:string){
 const restricted=x?.status==='RESTRICTED_TO_VERIFIED_MANAGERS'
 if(role==='SDR'){
  if(!restricted||x.individualLogsExposed!==false||
     x.verifiedCallToQboLinkage!==false||x.conversionRate!==null)
   throw Error('SDR privacy contract violation')
  return {status:'RESTRICTED_TO_VERIFIED_MANAGERS',
   individualLogsExposed:false,verifiedCallToQboLinkage:false,conversionRate:null}
 }
 if(!x||!['VERIFIED_MAPPED_CALLS','NO_VERIFIED_MAPPED_CALLS'].includes(x.status)||
   x.individualLogsExposed!==false||
   x.verifiedCallToQboLinkage!==false||x.conversionRate!==null||
   x.source!=='SAGI_CALL_LOGS_EXACT_EVIDENCE_MAPPINGS'||
   x.timeZone!=='SAGI_SOURCE_REPORTED_LOCAL'||
   x.identityCoverage!=='PARTIAL_OR_UNVERIFIED'||
   !INT(x.outboundCalls)||!INT(x.knownDispositionCalls)||
   !INT(x.unknownDispositionCalls)||
   x.knownDispositionCalls+x.unknownDispositionCalls!==x.outboundCalls||
   !MAYBE(x.outcomeCoveragePercent))
  throw Error('Invalid SAGI source')
 const buckets=Object.fromEntries(BUCKETS.map(k=>{
  if(!INT(x.buckets?.[k]))throw Error('Invalid disposition bucket')
  return [k,x.buckets[k]]
 })) as Record<BUCKET,number>
 if(Object.values(buckets).reduce((n,v)=>n+v,0)!==x.outboundCalls)
  throw Error('Unreconciled SAGI dispositions')
 if(!Array.isArray(x.sourceDays)||x.sourceDays.length<28||
  x.sourceDays.length>31||!Array.isArray(x.hourlyPattern)||
  x.hourlyPattern.length!==24)throw Error('Invalid SAGI coverage')
 const sourceDays=x.sourceDays.map((r:any)=>{
  if(!r||!DAY(r.day)||!INT(r.outboundCalls))throw Error('Invalid SAGI daily data')
  return {day:r.day,outboundCalls:r.outboundCalls}
 })
 const hourlyPattern=x.hourlyPattern.map((r:any,i:number)=>{
  if(!r||r.hour!==i||!INT(r.outboundCalls))throw Error('Invalid hourly data')
  return {hour:i,outboundCalls:r.outboundCalls}
 })
 if(sourceDays.reduce((n:number,r:any)=>n+r.outboundCalls,0)!==x.outboundCalls||
   hourlyPattern.reduce((n:number,r:any)=>n+r.outboundCalls,0)!==x.outboundCalls)
  throw Error('SAGI daily/hourly mismatch')
 return {status:x.status,source:x.source,timeZone:x.timeZone,
  identityCoverage:x.identityCoverage,individualLogsExposed:false,
  verifiedCallToQboLinkage:false,conversionRate:null,outboundCalls:x.outboundCalls,
  knownDispositionCalls:x.knownDispositionCalls,unknownDispositionCalls:x.unknownDispositionCalls,
  outcomeCoveragePercent:x.outcomeCoveragePercent,buckets,sourceDays,hourlyPattern}
}
export function projectChampionshipPerformance(raw:unknown,session:Session):Record<string,unknown>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid performance')
 const v=raw as Record<string,any>
 if(v.ok!==true||v.readOnly!==true||
  v.schema!=='CHUCK_CHAMPIONSHIP_PERFORMANCE/v1'||!MONTH(v.month)||
  v.subject?.memberId!==session.slackMemberId||
  !['SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM'].includes(v.subject?.role)||
  !['NONE','ADMIN','SUPER_ADMIN'].includes(v.subject?.administrativeRole)||
  !['SDR_SELF','ATL_HISTORICAL_CLUSTER','TL_HISTORICAL_CLUSTER','AUTHORIZED_ADMIN_GLOBAL'].includes(v.visibility)||
  v.sourceIntegrity?.ledgerConsistent!==true||
  v.sourceIntegrity?.clientRecordsExcluded!==true||
  v.sourceIntegrity?.individualSagiLogsExcluded!==true||
  !INT(v.production?.verifiedQbos)||!INT(v.production?.productionPoints)||
  v.production.productionPoints!==v.production.verifiedQbos*10||
  !INT(v.production.productiveDays))
  throw Error('Invalid source authority')
 const role=v.subject.role
 if(role==='SDR'&&(v.visibility!=='SDR_SELF'||v.selectedMemberId!==session.slackMemberId))
  throw Error('SDR scope violation')
 if(!Array.isArray(v.team?.members)||v.team.members.length>500||
    !Array.isArray(v.team?.constructors)||v.team.constructors.length>500)
  throw Error('Unbounded team')
 const teamMembers=v.team.members.map((x:any)=>{
  const r=rank(x)
  if(!(x.linkedSagiOutboundCalls===null||INT(x.linkedSagiOutboundCalls)))
   throw Error('Unverified member calling count')
  if(role==='SDR'&&(r.memberId!==session.slackMemberId||
    x.linkedSagiOutboundCalls!==null))
   throw Error('SDR private calling scope violation')
  return {...r,linkedSagiOutboundCalls:x.linkedSagiOutboundCalls}
 })
 const teamSummary=v.team.personalSummary;
 let personalSummary=null;
 if(role==='SDR'){
  if(!teamSummary||![
    'VERIFIED_HISTORICAL_CONSTRUCTOR_PRODUCTION_ONLY',
    'HISTORICAL_TEAM_MEMBERSHIP_UNVERIFIED',
    'TEAM_SUMMARY_RESTRICTED'
   ].includes(teamSummary.status)||
   !(teamSummary.verifiedTeamQbos===null||INT(teamSummary.verifiedTeamQbos))||
   !(teamSummary.productionPoints===null||INT(teamSummary.productionPoints))||
   teamSummary.rosterSize!==null||
   (teamSummary.productionPoints!==null&&
    teamSummary.productionPoints!==teamSummary.verifiedTeamQbos*10))
   throw Error('Invalid anonymous SDR team summary')
  personalSummary={status:teamSummary.status,
   verifiedTeamQbos:teamSummary.verifiedTeamQbos,
   productionPoints:teamSummary.productionPoints,
   rosterSize:null}
 }else if(teamSummary!==null)
  throw Error('Unexpected personal summary in manager view')
 const constructors=v.team.constructors.map(rank)
 const daily=days(v.production.days,v.month)
 const sum=daily.reduce((n,r)=>n+r.verifiedQbos,0)
 if(sum!==v.production.verifiedQbos||
   daily[daily.length-1].cumulativeVerifiedQbos!==sum||
   daily.filter(x=>x.verifiedQbos>0).length!==v.production.productiveDays||
   daily.some((x,i)=>x.cumulativeVerifiedQbos!==
     daily.slice(0,i+1).reduce((n,r)=>n+r.verifiedQbos,0)))
  throw Error('Unreconciled canonical production series')
 const mix=v.production.mix
 if(!mix||!INT(mix.Meeting)||!INT(mix.NDA)||!INT(mix.RFQ)||
  mix.Meeting+mix.NDA+mix.RFQ!==sum)
  throw Error('Invalid verified source mix')
 const selected=v.selectedMemberId===null?null:
  MEMBER.test(v.selectedMemberId)?v.selectedMemberId:null
 if(v.selectedMemberId!==null&&!selected)throw Error('Invalid selected member')
 const sagi=sagisource(v.sagi,role)
 const original=teamMembers.reduce((n:number,x:{verifiedQbos:number})=>n+x.verifiedQbos,0)
 // A selected-member drilldown has a narrower production total than the
 // team's persistent standings. An unselected view must reconcile exactly.
 if(!selected&&original!==sum)throw Error('Unscoped team production')
 const efficiency=v.team.efficiency
 if(!efficiency||efficiency.status!==
    'COMPLETE_ROSTER_AND_APPROVED_WORKDAY_DENOMINATOR_MISSING'||
    efficiency.callsPerWorkday!==null||
    efficiency.verifiedQbosPerWorkday!==null||
    efficiency.workloadImbalance!==null||
    efficiency.productionRisk!==null||
    efficiency.personnelDecisionsSupported!==false)
   throw Error('Unverified personnel/efficiency metric')
 const p=v.production.paceAcceleration
 if(!p||!['INSUFFICIENT_14_CALENDAR_DAYS','FUTURE_MONTH_NOT_STARTED',
    'OBSERVED_7_DAY_WINDOWS_NOT_WORKDAY_FORECAST'].includes(p.status)||
    ![p.last7Qbos,p.previous7Qbos,p.changeQbos].every(x=>
       x===null||(typeof x==='number'&&Number.isSafeInteger(x))))
  throw Error('Invalid observed momentum')
 const expected=v.production.expected
 if(!expected||!NAME(expected.status)||
   !(expected.byDay===null||Array.isArray(expected.byDay)))
  throw Error('Invalid expected series')
 const goalLine=expected.byDay===null?null:expected.byDay.map((x:any)=>{
  if(!x||!DAY(x.day)||!DEC(x.expectedCumulativeQbos))
   throw Error('Uncertified expected day')
  return {day:x.day,expectedCumulativeQbos:x.expectedCumulativeQbos}
 })
 if(goalLine&&goalLine.length!==daily.length)throw Error('Expected calendar mismatch')
 const safeDiagnostics=Array.isArray(v.diagnostics)?v.diagnostics.slice(0,8).map((x:any)=>{
  if(!['REVIEW_SAGI_OUTCOME_COVERAGE','VERIFY_SAGI_IDENTITY_LINKS',
      'REVIEW_VERIFIED_TARGET_PACE'].includes(x?.code)||
     !['DATA_QUALITY','INVESTIGATE'].includes(x?.severity))
    throw Error('Invalid diagnostic')
  return {code:x.code,severity:x.severity}
 }):[]
 const approval=intake(v.intake)
 if(role==='SDR'&&sagi.status!=='RESTRICTED_TO_VERIFIED_MANAGERS')
  throw Error('SDR received SAGI call analytics')
 return {
  ok:true,readOnly:true,schema:'CHUCK_CHAMPIONSHIP_PERFORMANCE/v1',
  month:v.month,generatedAtUtc:DAY(String(v.generatedAtUtc).slice(0,10))?
   v.generatedAtUtc:null,
  timeZone:'America/Chicago',
  subject:{memberId:session.slackMemberId,role,administrativeRole:v.subject.administrativeRole},
  visibility:v.visibility,selectedMemberId:selected,
  selectedMemberName:selected&&NAME(v.selectedMemberName)?v.selectedMemberName:null,
  sourceIntegrity:{ledgerConsistent:true,official:v.sourceIntegrity.official===true,
   seasonState:NAME(v.sourceIntegrity.seasonState)?v.sourceIntegrity.seasonState:'UNKNOWN',
   clientRecordsExcluded:true,individualSagiLogsExcluded:true},
  production:{source:'SIGNED_CHAMPIONSHIP_DRIVER_LEDGER',
   verifiedQbos:sum,productionPoints:sum*10,
   productiveDays:v.production.productiveDays,
   mix:{Meeting:mix.Meeting,NDA:mix.NDA,RFQ:mix.RFQ},days:daily,
   target:approvedTarget(v.production.target),
   expected:{status:expected.status,byDay:goalLine},
   paceAcceleration:{status:p.status,last7Qbos:p.last7Qbos,
    previous7Qbos:p.previous7Qbos,changeQbos:p.changeQbos}},
  team:{personalSummary,members:teamMembers,constructors,
   coverageStatus:'VERIFIED_LEDGER_PRODUCERS_ONLY_ZERO_EVENT_ROSTER_NOT_CERTIFIED',
   efficiency:{status:'COMPLETE_ROSTER_AND_APPROVED_WORKDAY_DENOMINATOR_MISSING',
    callsPerWorkday:null,verifiedQbosPerWorkday:null,workloadImbalance:null,
    productionRisk:null,personnelDecisionsSupported:false}},
  intake:approval,sagi,
  activityVsQbo:{method:'INDEPENDENT_PARALLEL_SERIES',conversionRate:null,
   canInferConversion:false,qboDateBasis:'CHICAGO_QBO_ACHIEVEMENT_DATE',
   callDateBasis:'SAGI_SOURCE_REPORTED_LOCAL_DATE',
   qboDays:daily.map(x=>({day:x.day,n:x.verifiedQbos})),
   callDays:'sourceDays'in sagi?sagi.sourceDays:null},
  diagnostics:safeDiagnostics,
  policy:{individualCallLogsForSdr:false,clientNamesExcluded:true,
   noUnverifiedCallToQboConversion:true,unmappedCallIdentityNotGuessed:true,
   noShowDoesNotReverseQbo:true}
 }
}
export async function readPerformanceFromChuck(
 env:PerformanceBridgeEnv,session:Session,choice:Choice
):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_PERFORMANCE_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return failure(404,'Not found')
 if(!MONTH(choice.month)||!MEMBER.test(session.slackMemberId)||
    !/^[A-Za-z0-9_-]{4,128}$/.test(session.publicId)||
    (choice.subjectMemberId!==undefined&&!MEMBER.test(choice.subjectMemberId)))
  return failure(400,'Invalid request')
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||
   env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return failure(503,'Performance intelligence unavailable')
 try{
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request(
   'https://chuck-data-engine.internal/v1/private/championship/performance',{
    method:'POST',headers:{'Content-Type':'application/json',
     'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
    body:JSON.stringify({publicId:session.publicId,
     slackMemberId:session.slackMemberId,month:choice.month,
     ...(choice.subjectMemberId?{subjectMemberId:choice.subjectMemberId}:{})})
   }))
  if(upstream.status===403)return failure(403,'Verified Performance scope required')
  if(!upstream.ok)return failure(503,'Performance intelligence unavailable')
  const raw:unknown=await upstream.json()
  const safe=projectChampionshipPerformance(raw,session)
  if(safe.month!==choice.month||
     (choice.subjectMemberId&&safe.selectedMemberId!==choice.subjectMemberId))
   throw Error('Scope mismatch')
  return {status:200,body:safe}
 }catch{return failure(503,'Performance intelligence unavailable')}
}
