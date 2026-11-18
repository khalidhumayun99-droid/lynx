/** Step10: strict private LYNX OTP -> CHUCK Race Control projection. */
export type RaceEnv={
 LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED?:string
 LYNX_CHAMPIONSHIP_CHALLENGE_WRITES_ENABLED?:string
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Session={publicId:string;slackMemberId:string}
type Result={status:number;body:Record<string,unknown>}
const deny=(status:number,error:string):Result=>({status,body:{ok:false,error}})
const MEMBER=/^[UW][A-Z0-9]{8,16}$/
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MONTH=/^20\d{2}-(0[1-9]|1[0-2])$/
const valid=(x:unknown,n=500)=>typeof x==='string'&&x.length>0&&
 x.length<=n&&!/[\u0000-\u001f<>]/.test(x)
const maybeMember=(x:unknown)=>x===null||typeof x==='string'&&MEMBER.test(x)
const maybeCount=(x:unknown)=>x===null||typeof x==='number'&&
 Number.isSafeInteger(x)&&x>=0
const count=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0
const date=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
 !Number.isNaN(Date.parse(x+'T00:00:00Z'))
const safeText=(x:unknown,n=250)=>valid(x,n)&&!/[<>]/.test(String(x))
const OWN='U0AVDCE4CNB'
const DECISION=['PENDING_ACCEPTANCE','ACCEPT','DECLINE','CANCEL']
const RESULT=['OPEN','RESOLVE']
const season=['NOT_OPEN','OPEN','REOPENED','FINALIZED']
function identity(x:any,s:Session){
 if(!x||x.memberId!==s.slackMemberId||
    !['SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM'].includes(x.role)||
    !['NONE','ADMIN','SUPER_ADMIN'].includes(x.administrativeRole)||
    x.administrativeRole==='SUPER_ADMIN'&&x.memberId!==OWN)
  throw Error('Wrong authenticated race subject')
 if(!['SDR','ATL','TL'].includes(x.role)&&x.administrativeRole==='NONE')
  throw Error('Unapproved employee role for Race Control')
 return {memberId:s.slackMemberId,role:x.role,administrativeRole:x.administrativeRole}
}
function challenge(x:any,p:{memberId:string;role:string;administrativeRole:string}){
 if(!x||!safeText(x.challengeId,100)||!date(x.raceFrom)||
    !date(x.raceTo)||!date(x.weekStart)||
    !MEMBER.test(x.challengerId)||!MEMBER.test(x.opponentId)||
    !MEMBER.test(x.challengerAtlId)||!MEMBER.test(x.opponentAtlId)||
    !MEMBER.test(x.tlId)||!DECISION.includes(x.decision)||
    !safeText(x.invitationEvidence,250)||typeof x.correctionPending!=='boolean')
  throw Error('Unverified challenge evidence')
 const admin=p.administrativeRole!=='NONE'
 if(!admin&&(p.role==='SDR'&&![
      x.challengerId,x.opponentId].includes(p.memberId)||
     p.role==='ATL'&&![
      x.challengerAtlId,x.opponentAtlId].includes(p.memberId)||
     p.role==='TL'&&x.tlId!==p.memberId))
  throw Error('Challenge outside role scope')
 let outcome=null
 if(x.outcome!==null){
  const y=x.outcome
  if(!maybeMember(y.winnerId)||!maybeMember(y.beneficiaryAtlId)||
     !count(y.constructorBonusPoints)||
     ![0,2].includes(y.constructorBonusPoints)||
     !count(y.challengerQbos)||!count(y.opponentQbos)||
     !safeText(y.resultEventId,110)||
     (y.challengerQbos===y.opponentQbos)!==(y.winnerId===null)||
     (y.winnerId!==null&&![
      x.challengerId,x.opponentId].includes(y.winnerId))||
     y.beneficiaryAtlId!==(y.winnerId===x.challengerId?x.challengerAtlId:
      y.winnerId===x.opponentId?x.opponentAtlId:null))
   throw Error('Unsigned or inconsistent challenge result')
  outcome={winnerId:y.winnerId,beneficiaryAtlId:y.beneficiaryAtlId,
   constructorBonusPoints:y.constructorBonusPoints,
   challengerQbos:y.challengerQbos,opponentQbos:y.opponentQbos,
   resultEventId:y.resultEventId}
 }
 const dispute=x.dispute
 if(dispute!==null&&(!RESULT.includes(dispute?.state)||
    !(dispute.outcome===null||['CONFIRMED','CORRECTED'].includes(dispute.outcome))))
  throw Error('Unreviewed challenge dispute')
 return {challengeId:x.challengeId,weekStart:x.weekStart,
  raceFrom:x.raceFrom,raceTo:x.raceTo,challengerId:x.challengerId,
  opponentId:x.opponentId,challengerAtlId:x.challengerAtlId,
  opponentAtlId:x.opponentAtlId,tlId:x.tlId,
  invitationEvidence:x.invitationEvidence,decision:x.decision,
  outcome,correctionPending:x.correctionPending,
  dispute:dispute?{state:dispute.state,outcome:dispute.outcome}:null}
}
function projectedHall(x:any){
 if(x===null)return null
 if(!x||!MONTH.test(x.seasonMonth)||!safeText(x.finalizationEventId,100)||
    !/^[a-f0-9]{64}$/.test(String(x.signedProductionSha256))||
    x.constructorBonusOnly!==true||
    x.productionQboCountsUnchanged!==true||
    x.sharedRanksPreserved!==true||
    !Array.isArray(x.driverWinners)||!Array.isArray(x.constructorWinners)||
    !Array.isArray(x.constructorStandings)||
    x.driverWinners.length>200||x.constructorStandings.length>500)
  throw Error('Uncertified Hall of Fame')
 const drivers=x.driverWinners.map((r:any)=>{
  if(!MEMBER.test(r.memberId)||!count(r.productionPoints)||
     r.productionPoints%10)throw Error('Invalid winner')
  return {memberId:r.memberId,productionPoints:r.productionPoints}
 })
 const constructors=x.constructorStandings.map((r:any)=>{
  if(!MEMBER.test(r.memberId)||!count(r.productionPoints)||
     r.productionPoints%10||!count(r.bonusPoints)||
     r.bonusPoints%2||!count(r.totalPoints)||
     r.totalPoints!==r.productionPoints+r.bonusPoints)
   throw Error('Invalid bonus-separated constructor')
  return {memberId:r.memberId,productionPoints:r.productionPoints,
   bonusPoints:r.bonusPoints,totalPoints:r.totalPoints}
 })
 return {seasonMonth:x.seasonMonth,driverWinners:drivers,
  constructorWinners:x.constructorWinners.map((r:any)=>{
   const found=constructors.find(z=>z.memberId===r.memberId)
   if(!found||found.totalPoints!==r.totalPoints)
    throw Error('Winner standings conflict')
   return found
  }),constructorStandings:constructors,monthlyCapPoints:x.monthlyCapPoints??null,
  productionQboCountsUnchanged:true,constructorBonusOnly:true,
  sharedRanksPreserved:true}
}
export function projectRaceControl(raw:unknown,s:Session):Record<string,unknown>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid Race Control')
 const x=raw as Record<string,any>
 if(x.ok!==true||x.readOnly!==true||
    x.schema!=='CHUCK_CHALLENGES_RACE_CONTROL/v1'||
    !MONTH.test(x.month)||x.month<'2026-11'||x.timeZone!=='America/Chicago'||
    !season.includes(x.seasonState)||typeof x.official!=='boolean'||
    !Array.isArray(x.races)||x.races.length<4||x.races.length>6||
    !Array.isArray(x.challenges)||x.challenges.length>1000||
    !Array.isArray(x.potentialOpponents)||x.potentialOpponents.length>500||
    !Array.isArray(x.bonuses)||x.bonuses.length>500)
  throw Error('Invalid source data')
 const p=identity(x.subject,s)
 const races=x.races.map((r:any)=>{
  if(!date(r.from)||!date(r.to)||!date(r.weekStart)||!count(r.raceNumber)||
     !['LOCK','UNLOCK','UNLOCKED'].includes(r.lockStatus)||
     !r.from.startsWith(x.month+'-')||!r.to.startsWith(x.month+'-'))
   throw Error('Invalid weekly window')
  return {raceNumber:r.raceNumber,weekStart:r.weekStart,
   from:r.from,to:r.to,lockStatus:r.lockStatus,
   isPartialWeek:Boolean(r.isPartialWeek)}
 })
 const challenges=x.challenges.map((r:any)=>challenge(r,p))
 const opponents=x.potentialOpponents.map((r:any)=>{
  if(!MEMBER.test(r?.memberId)||!safeText(r.name,90))
   throw Error('Invalid verified opponent')
  return {memberId:r.memberId,name:r.name}
 })
 if(p.role!=='SDR'&&opponents.length)throw Error('Leaked SDR-only opponent directory')
 const c=x.cap===null?null:x.cap
 if(c&&(!count(c.perConstructorMonthlyPoints)||
   c.perConstructorMonthlyPoints<2||c.perConstructorMonthlyPoints>100||
   c.perConstructorMonthlyPoints%2||!valid(c.approvedAtUtc,70)))
  throw Error('Unapproved bonus cap')
 const bonus=x.bonuses.map((r:any)=>{
  if(!MEMBER.test(r?.memberId)||!count(r.bonusPoints)||r.bonusPoints%2||
     c&&r.bonusPoints>c.perConstructorMonthlyPoints)
   throw Error('Constructor bonus ledger reconciliation failure')
  if(p.role==='ATL'&&p.administrativeRole==='NONE'&&r.memberId!==p.memberId)
   throw Error('ATL bonus scope leak')
  return {memberId:r.memberId,bonusPoints:r.bonusPoints}
 })
 const governance=x.governance
 if(!governance||typeof governance.writeFlag!=='boolean'||
    typeof governance.raceControlFlag!=='boolean'||
    governance.ownerOnly!==(p.administrativeRole==='SUPER_ADMIN'&&p.memberId===OWN)||
    governance.oneWeeklySlotPerSdr!==true||
    governance.constructorBonusOnly!==true||
    governance.noProductionOrTargetInflation!==true||
    governance.monthlyCapMustBeReviewed!==true||
    governance.disputesBlockFinalization!==true)
  throw Error('Unsafe challenge controls')
 const hof=projectedHall(x.hallOfFame)
 if(x.official!==(x.seasonState==='FINALIZED'&&hof!==null))
  throw Error('Uncertified official race result')
 return {ok:true,readOnly:true,schema:'CHUCK_CHALLENGES_RACE_CONTROL/v1',
  month:x.month,timeZone:x.timeZone,seasonState:x.seasonState,
  official:x.official,subject:p,races,challenges,
  potentialOpponents:opponents,cap:c?{
   perConstructorMonthlyPoints:c.perConstructorMonthlyPoints,
   approvedAtUtc:c.approvedAtUtc}:null,
  bonuses:bonus,hallOfFame:hof,
  governance:{writeFlag:governance.writeFlag,
   raceControlFlag:governance.raceControlFlag,
   ownerOnly:governance.ownerOnly,
   oneWeeklySlotPerSdr:true,constructorBonusOnly:true,
   noProductionOrTargetInflation:true,monthlyCapMustBeReviewed:true,
   disputesBlockFinalization:true}}
}
async function call(env:RaceEnv,path:string,input:Record<string,unknown>):Promise<Result>{
 if(!env.CHUCK_DATA_ENGINE?.fetch||
    typeof env.CHUCK_INSIGHTS_INTERNAL_TOKEN!=='string'||
    env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return deny(503,'Race Control unavailable')
 try{
  const r=await env.CHUCK_DATA_ENGINE.fetch(new Request(
   'https://chuck-data-engine.internal/v1/private/championship/'+path,{
    method:'POST',headers:{'Content-Type':'application/json',
     'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
    body:JSON.stringify(input)
   }))
  if(r.status===400)return deny(400,'Invalid request')
  if(r.status===403)return deny(403,'Verified challenge scope required')
  if(r.status===404)return deny(404,'Not found')
  if(r.status===409)return deny(409,'Evidence or race state requires review')
  if(!r.ok)return deny(503,'Race Control unavailable')
  const data:unknown=await r.json()
  return {status:200,body:data as Record<string,unknown>}
 }catch{return deny(503,'Race Control unavailable')}
}
export async function readRaceControlFromChuck(env:RaceEnv,s:Session,month:string):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return deny(404,'Not found')
 if(!MONTH.test(month)||month<'2026-11'||!MEMBER.test(s.slackMemberId)||
    !/^[A-Za-z0-9_-]{4,128}$/.test(s.publicId))
  return deny(400,'Invalid request')
 const r=await call(env,'race-control',{publicId:s.publicId,
  slackMemberId:s.slackMemberId,seasonMonth:month})
 if(r.status!==200)return r
 try{
  const data=projectRaceControl(r.body,s)
  if(data.month!==month)throw Error('Wrong month')
  return {status:200,body:data}
 }catch{return deny(503,'Race Control unavailable')}
}
const actionKeys=new Set(['requestId','action','seasonMonth','weekStart','challengeId',
 'opponentId','capPoints','outcome','evidenceRef','reason'])
const actions=new Set(['CAP_APPROVE','INVITE','ACCEPT','DECLINE','CANCEL','SETTLE',
 'REVERSE','DISPUTE_OPEN','DISPUTE_RESOLVE','RACE_LOCK','RACE_UNLOCK',
 'SEASON_OPEN','SEASON_FINALIZE','SEASON_REOPEN','HALL_PUBLISH'])
export async function writeRaceControlToChuck(env:RaceEnv,s:Session,
 body:Record<string,unknown>):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_CHALLENGE_WRITES_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return deny(404,'Not found')
 if(!MEMBER.test(s.slackMemberId)||!/^[A-Za-z0-9_-]{4,128}$/.test(s.publicId)||
    !body||typeof body!=='object'||Array.isArray(body)||
    Object.keys(body).some(k=>!actionKeys.has(k))||
    !UUID.test(String(body.requestId||''))||
    !actions.has(String(body.action||''))||
    !MONTH.test(String(body.seasonMonth||''))||
    !safeText(body.evidenceRef,250)||String(body.evidenceRef).length<12||
    !safeText(body.reason,500)||String(body.reason).length<16)
  return deny(400,'Invalid action')
 const r=await call(env,'race-control/action',{
  publicId:s.publicId,slackMemberId:s.slackMemberId,...body})
 if(r.status!==200)return r
 const x=r.body
 if(x.ok!==true||typeof x.applied!=='boolean'||!safeText(x.status,80)||
    x.action!==body.action)
  return deny(503,'Action could not be verified')
 const result:Record<string,unknown>={ok:true,applied:x.applied,
  status:x.status,action:x.action}
 for(const k of ['challengeId','eventId','winnerId','constructorBonusPoints',
   'outcome','month','capPoints','snapshotSha256','targetRef']){
  if(x[k]!==undefined&&
     (x[k]===null||typeof x[k]==='string'||typeof x[k]==='number'))
   result[k]=x[k]
 }
 return {status:200,body:result}
}
