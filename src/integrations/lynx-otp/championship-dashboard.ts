/**
 * Step 06: LYNX OTP -> private CHUCK Championship dashboard bridge.
 * This module receives ONLY server-derived identifiers from the existing
 * OTP session. Browser supplies month and optional target selection, NEVER
 * employee identity, authorization role, or service credentials.
 */
export type ChampionshipDashboardEnv={
 LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED?:string
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Subject={publicId:string;slackMemberId:string}
type Selection={month:string;targetKind?:'SDR'|'ATL';targetMemberId?:string}
type Result={status:number;body:Record<string,unknown>}
const unavailable:Result={status:503,body:{ok:false,error:'Championship dashboard temporarily unavailable'}}
const deny:Result={status:403,body:{ok:false,error:'Verified Championship access required'}}
const member=/^[UW][A-Z0-9]{8,16}$/
const VALID_SCHEMA='CHUCK_CHAMPIONSHIP_DASHBOARD/v1'
const INT=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0
const textValue=(x:unknown,max=130)=>
 typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f<>@]/.test(x)
function rank(x:any){
 if(!x||!member.test(x.memberId)||!textValue(x.name,95)||
    !INT(x.rank)||x.rank<1||!INT(x.verifiedQbos)||
    !INT(x.productionPoints)||x.productionPoints!==10*x.verifiedQbos||
    typeof x.sharedRank!=='boolean')throw Error('Invalid participant');
 return {memberId:x.memberId,name:x.name,rank:x.rank,sharedRank:x.sharedRank,
  verifiedQbos:x.verifiedQbos,productionPoints:x.productionPoints};
}
function ranks(list:unknown){
 if(!Array.isArray(list)||list.length>500)throw Error('Invalid participant list');
 return list.map(rank);
}
function race(x:any){
 if(!x||!INT(x.raceNumber)||x.raceNumber<1||x.raceNumber>6||
    !/^\d{4}-\d{2}-\d{2}$/.test(String(x.weekStart))||
    !/^\d{4}-\d{2}-\d{2}$/.test(String(x.from))||
    !/^\d{4}-\d{2}-\d{2}$/.test(String(x.to))||
    x.from>x.to||typeof x.isPartialWeek!=='boolean'||
    !['UPCOMING','IN_PROGRESS_PROVISIONAL','COMPLETE_PROVISIONAL','FINAL'].includes(x.displayState)||
    !INT(x.jointFirstDrivers)||!INT(x.jointFirstConstructors))
  throw Error('Invalid race');
 return {raceNumber:x.raceNumber,weekStart:x.weekStart,from:x.from,to:x.to,
  isPartialWeek:x.isPartialWeek,displayState:x.displayState,
  drivers:ranks(x.drivers),constructors:ranks(x.constructors),
  jointFirstDrivers:x.jointFirstDrivers,jointFirstConstructors:x.jointFirstConstructors};
}
function target(x:any){
 if(x===null)return null;
 if(!x||!['SDR','ATL'].includes(x.targetKind)||
   !member.test(x.memberId)||!textValue(x.memberName,95)||
   !(x.targetQbos===null||(INT(x.targetQbos)&&x.targetQbos>=1))||
   !textValue(x.targetSource,45)||!textValue(x.targetVersionId,150)||
   !INT(x.verifiedQbos)||!INT(x.productionPoints)||
   x.productionPoints!==x.verifiedQbos*10||
   !(x.attainmentPercent===null||typeof x.attainmentPercent==='number')||
   !(x.remainingQbos===null||INT(x.remainingQbos))||
   !textValue(x.forecastStatus,85)||!textValue(x.calendarStatus,85)||
   !textValue(x.sourceFreshnessStatus,85)||!textValue(x.effectiveTargetStatus,85))
  throw Error('Invalid target');
 const f=x.forecast;
 let forecast=null;
 if(f!==null){
  if(!f||!INT(f.elapsedEffectiveWorkdays)||!INT(f.remainingEffectiveWorkdays)||
     !(f.requiredQbosPerRemainingWorkday===null||typeof f.requiredQbosPerRemainingWorkday==='number')||
     !(f.projectedEndMonthQbos===null||typeof f.projectedEndMonthQbos==='number'))
   throw Error('Invalid forecast');
  forecast={elapsedEffectiveWorkdays:f.elapsedEffectiveWorkdays,
   remainingEffectiveWorkdays:f.remainingEffectiveWorkdays,
   requiredQbosPerRemainingWorkday:f.requiredQbosPerRemainingWorkday,
   projectedEndMonthQbos:f.projectedEndMonthQbos};
 }
 return {targetKind:x.targetKind,memberId:x.memberId,memberName:x.memberName,
  targetQbos:x.targetQbos,targetSource:x.targetSource,
  targetVersionId:x.targetVersionId,
  effectiveTargetStatus:x.effectiveTargetStatus,
  verifiedQbos:x.verifiedQbos,productionPoints:x.productionPoints,
  attainmentPercent:x.attainmentPercent,remainingQbos:x.remainingQbos,
  forecastStatus:x.forecastStatus,calendarStatus:x.calendarStatus,
  sourceFreshnessStatus:x.sourceFreshnessStatus,forecast};
}
/** Defense in depth: never pass arbitrary upstream fields to the browser. */
export function projectChampionshipDashboard(raw:unknown,session:Subject):Record<string,unknown>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid response');
 const v=raw as Record<string,any>;
 if(v.ok!==true||v.readOnly!==true||v.schema!==VALID_SCHEMA||
    v.subject?.memberId!==session.slackMemberId||
    !textValue(v.subject?.name,95)||
    !['SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM'].includes(v.subject?.role)||
    !['NONE','ADMIN','SUPER_ADMIN'].includes(v.subject?.administrativeRole)||
    !['SDR_SELF','ATL_HISTORICAL_CLUSTER','TL_HISTORICAL_CLUSTER','AUTHORIZED_ADMIN_GLOBAL'].includes(v.visibility)||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v.month))||
    !['OPEN','REOPENED','FINALIZED','NOT_OPEN'].includes(v.season?.status)||
    typeof v.season?.official!=='boolean'||
    typeof v.season?.provisional!=='boolean'||
    v.season?.provisional===v.season?.official||
    !INT(v.overview?.driverProductionPoints)||
    !INT(v.overview?.constructorProductionPoints)||
    v.overview?.sourceMix===null||
    !INT(v.overview?.sourceMix?.meetings)||
    !INT(v.overview?.sourceMix?.ndas)||
    !INT(v.overview?.sourceMix?.rfqs)||
    !Array.isArray(v.races)||v.races.length<4||v.races.length>6||
    v.reconciliation?.ledgerConsistent!==true||
    !textValue(v.reconciliation?.sourceCoverageStatus,70))
  throw Error('Invalid dashboard projection');
 const drivers=ranks(v.standings?.drivers),constructors=ranks(v.standings?.constructors);
 const races=v.races.map(race);
 // Every weekly aggregate must reconcile to the MONTHLY member totals.
 // This prevents inconsistent graphs even if a future backend accidentally
 // returns a different week set or duplicates a member in a race.
 const checkRaceRows=(type:'drivers'|'constructors',monthly:ReturnType<typeof ranks>)=>{
  const month=new Map(monthly.map(x=>[x.memberId,x.productionPoints]));
  if(month.size!==monthly.length)throw Error('Duplicate monthly participant');
  const byWeek=new Map<string,number>();
  let combined=0;
  const seen=new Set<number>();
  for(const w of races){
   if(seen.has(w.raceNumber))throw Error('Duplicate race');
   seen.add(w.raceNumber);
   const rows=w[type];
   if(new Set(rows.map(x=>x.memberId)).size!==rows.length)
    throw Error('Duplicate weekly participant');
   for(const row of rows){
    if(!month.has(row.memberId))throw Error('Unlisted weekly participant');
    byWeek.set(row.memberId,(byWeek.get(row.memberId)||0)+row.productionPoints);
    combined+=row.productionPoints;
   }
  }
  for(const row of monthly)
   if((byWeek.get(row.memberId)||0)!==row.productionPoints)
    throw Error('Monthly/weekly production mismatch');
  return combined;
 };
 const weeklyDriver=checkRaceRows('drivers',drivers);
 const weeklyConstructor=checkRaceRows('constructors',constructors);
 if(weeklyDriver!==v.overview.driverProductionPoints||
    weeklyConstructor!==v.overview.constructorProductionPoints)
  throw Error('Charts do not reconcile to verified ledger production');
 const tgt=target(v.selectedTarget);
 const allowMaybeCount=(x:unknown)=>x===null||INT(x);
 for(const k of ['pendingSourceCount','candidateSourceCount',
  'reviewedExclusions','approvedStageOnlyCount'])
  if(!allowMaybeCount(v.reconciliation[k]))throw Error('Invalid coverage');
 if(tgt&&tgt.memberId!==session.slackMemberId&&
    v.visibility==='SDR_SELF')throw Error('Foreign target in SDR scope');
 if(v.visibility==='SDR_SELF'&&
    drivers.some((x:any)=>x.memberId!==session.slackMemberId))
  throw Error('Unscoped SDR scoreboard');
 // Transfers may legitimately produce MULTIPLE historical Constructors for
 // one SDR; they are not treated as unauthorized foreign team rows.
 if(drivers.reduce((n:number,x:any)=>n+x.productionPoints,0)!==v.overview.driverProductionPoints||
    constructors.reduce((n:number,x:any)=>n+x.productionPoints,0)!==v.overview.constructorProductionPoints||
    (v.overview.sourceMix.meetings+v.overview.sourceMix.ndas+v.overview.sourceMix.rfqs)*10!==
      v.overview.driverProductionPoints)
  throw Error('Unreconciled dashboard totals');
 const position=v.ownDriverPosition;
 let ownDriverPosition=null;
 if(v.subject.role==='SDR'){
  if(!position||!(position.rank===null||(INT(position.rank)&&position.rank>=1))||
     typeof position.sharedRank!=='boolean'||
     !['UNRANKED','TRAILING','JOINT_LEAD','SOLE_LEAD'].includes(position.status)||
     !(position.gapToTieNextRankPoints===null||INT(position.gapToTieNextRankPoints))||
     !(position.gapToTieNextRankQbos===null||INT(position.gapToTieNextRankQbos)))
    throw Error('Invalid personal rank');
  ownDriverPosition={rank:position.rank,sharedRank:position.sharedRank,
   gapToTieNextRankPoints:position.gapToTieNextRankPoints,
   gapToTieNextRankQbos:position.gapToTieNextRankQbos,
   status:position.status};
 }
 return {
  ok:true,readOnly:true,schema:VALID_SCHEMA,month:v.month,
  generatedAtUtc:textValue(v.generatedAtUtc,40)?v.generatedAtUtc:null,
  timeZone:'America/Chicago',
  subject:{memberId:v.subject.memberId,name:v.subject.name,
   role:v.subject.role,administrativeRole:v.subject.administrativeRole},
  visibility:v.visibility,
  season:{status:v.season.status,official:v.season.official,
   provisional:v.season.provisional,source:'IMMUTABLE_VERIFIED_QBO_LEDGER',
   pointsPerQbo:10},
  overview:{verifiedDrivers:drivers.length,verifiedConstructors:constructors.length,
   driverProductionPoints:v.overview.driverProductionPoints,
   constructorProductionPoints:v.overview.constructorProductionPoints,
   sourceMix:{meetings:v.overview.sourceMix.meetings,
    ndas:v.overview.sourceMix.ndas,rfqs:v.overview.sourceMix.rfqs},
   attendance:{showRate:null,status:'OUTCOME_RECONCILIATION_PENDING'}},
  standings:{drivers,constructors},races,ownDriverPosition,selectedTarget:tgt,
  targetUnavailableReason:v.targetUnavailableReason===null?null:
   textValue(v.targetUnavailableReason,100)?v.targetUnavailableReason:'TARGET_UNAVAILABLE',
  reconciliation:{ledgerConsistent:true,
   pendingSourceCount:v.reconciliation.pendingSourceCount,
   candidateSourceCount:v.reconciliation.candidateSourceCount,
   reviewedExclusions:v.reconciliation.reviewedExclusions,
   approvedStageOnlyCount:v.reconciliation.approvedStageOnlyCount,
   sourceCoverageStatus:v.reconciliation.sourceCoverageStatus,
   scoringRowsVerified:textValue(v.reconciliation.scoringRowsVerified,50)?
    v.reconciliation.scoringRowsVerified:'UNVERIFIED'},
  policy:{targetEditsAffectProduction:false,challengeBonusesExcluded:true,
   noShowDoesNotReversePoints:true,clientDetailsExcluded:true}
 };
}
export async function readChampionshipDashboardFromChuck(
 env:ChampionshipDashboardEnv,session:Subject,selection:Selection
):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return {status:404,body:{ok:false,error:'Not found'}};
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||
    env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)return unavailable;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(selection.month)||
    !/^[A-Za-z0-9_-]{4,128}$/.test(session.publicId)||
    !member.test(session.slackMemberId))
  return {status:400,body:{ok:false,error:'Invalid request'}};
 const custom=Boolean(selection.targetKind&&selection.targetMemberId);
 if(Boolean(selection.targetKind)!==Boolean(selection.targetMemberId)||
    (custom&&(!['SDR','ATL'].includes(selection.targetKind!)||
      !member.test(selection.targetMemberId!))))
  return {status:400,body:{ok:false,error:'Invalid request'}};
 try{
  const payload={publicId:session.publicId,slackMemberId:session.slackMemberId,
   month:selection.month,...(custom?{
    targetKind:selection.targetKind,targetMemberId:selection.targetMemberId}:{})};
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request(
   'https://chuck-data-engine.internal/v1/private/championship/dashboard',{
    method:'POST',
    headers:{'Content-Type':'application/json',
     'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
    body:JSON.stringify(payload)
   }));
  if(upstream.status===403)return deny;
  if(!upstream.ok)return unavailable;
  const result:unknown=await upstream.json();
  const safe=projectChampionshipDashboard(result,session);
  if(safe.month!==selection.month)throw Error('Month mismatch');
  return {status:200,body:safe};
 }catch{return unavailable}
}
