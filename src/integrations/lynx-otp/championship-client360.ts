/**
 * LYNX Step 08 — strict Client 360 OTP bridge.
 * Only live Slack OTP supplies publicId/memberId; caller can choose only
 * a reporting month and an account from CHUCK's verified authorized list.
 * Never forward raw QFR, prospect emails, phone or private source bodies.
 */
export type Client360Env={
 LYNX_CHAMPIONSHIP_CLIENT360_ENABLED?:string
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Session={publicId:string;slackMemberId:string}
type Choice={month:string;account?:string}
type Result={status:number;body:Record<string,unknown>}
const fail=(status:number,error:string):Result=>({status,body:{ok:false,error}})
const member=(x:unknown)=>typeof x==='string'&&/^[UW][A-Z0-9]{8,16}$/.test(x)
const month=(x:unknown)=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x)&&
 x>='2026-11'&&x<='2100-12'
const day=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)
const text=(x:unknown,max=160)=>typeof x==='string'&&x.trim().length>0&&
 x.length<=max&&!/[\u0000-\u001f<>]/.test(x)
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0
const nullableCount=(x:unknown)=>x===null||count(x)
const moneyless=(x:any)=>{
 if(!x||!count(x.Meeting)||!count(x.NDA)||!count(x.RFQ))throw Error('Invalid source mix')
 return {Meeting:x.Meeting,NDA:x.NDA,RFQ:x.RFQ}
}
const total=(x:{Meeting:number;NDA:number;RFQ:number})=>x.Meeting+x.NDA+x.RFQ
const sourceStatus=['NO_VERIFIED_LEDGER_AWARDS','VERIFIED_ACCOUNT_LINKS'] as const
const issues=new Set([
 'REVIEW_MISMATCHED_VERIFIED_SOURCE_LINKS','REVIEW_UNMATCHED_ACCOUNT_ALIASES',
 'QFR_SOURCE_STALENESS','APPROVED_CLIENT_INACTIVITY'
])
function opportunity(x:any,selected:boolean){
 if(!x||x.conversionRate!==null||x.unlinkedProgressionInferred!==false||
  !['EVIDENCE_LINKED','NO_VERIFIED_LINKAGE','SELECT_AUTHORIZED_ACCOUNT'].includes(x.status)||
  !Array.isArray(x.examples)||x.examples.length>12)
  throw Error('Invalid opportunity evidence')
 if(!selected){
  if(x.status!=='SELECT_AUTHORIZED_ACCOUNT')throw Error('Leaked account progression')
  return {status:x.status,verifiedLinkedOpportunities:null,
   meetingToNda:null,ndaToRfq:null,completeMeetingNdaRfq:null,
   conversionRate:null,unlinkedProgressionInferred:false,examples:[]}
 }
 if(!count(x.verifiedLinkedOpportunities)||!count(x.meetingToNda)||
  !count(x.ndaToRfq)||!count(x.completeMeetingNdaRfq)||
  x.completeMeetingNdaRfq>x.meetingToNda||
  x.ndaToRfq>x.meetingToNda||x.meetingToNda>x.verifiedLinkedOpportunities)
  throw Error('Invalid reviewed opportunity totals')
 const examples=x.examples.map((e:any)=>{
  if(!text(e.label,60)||!count(e.verifiedStageCount)||
     !Array.isArray(e.stages)||e.stages.length>3||
     e.stages.some((v:unknown)=>!['Meeting','NDA','RFQ'].includes(String(v)))||
     !(e.earliestEvidenceDate===null||day(e.earliestEvidenceDate)))
   throw Error('Invalid reviewed stage')
  return {label:e.label,verifiedStageCount:e.verifiedStageCount,
   stages:[...e.stages],earliestEvidenceDate:e.earliestEvidenceDate}
 })
 return {status:x.status,verifiedLinkedOpportunities:x.verifiedLinkedOpportunities,
  meetingToNda:x.meetingToNda,ndaToRfq:x.ndaToRfq,
  completeMeetingNdaRfq:x.completeMeetingNdaRfq,
  conversionRate:null,unlinkedProgressionInferred:false,examples}
}
function inactivity(x:any,selected:boolean){
 if(!x||!['SELECT_AUTHORIZED_ACCOUNT','THRESHOLD_NOT_APPROVED',
   'NO_VERIFIED_ACTIVITY_BASELINE','APPROVED_INACTIVITY_TRIGGERED',
   'WITHIN_APPROVED_THRESHOLD'].includes(x.status)||
   !nullableCount(x.thresholdDays)||!nullableCount(x.daysSinceVerifiedQbo)||
   typeof x.alert!=='boolean')throw Error('Invalid inactivity')
 if(!selected){
  if(x.status!=='SELECT_AUTHORIZED_ACCOUNT'||x.alert)
   throw Error('Leaked inactivity state')
  return {status:x.status,thresholdDays:null,daysSinceVerifiedQbo:null,
   lastVerifiedDate:null,alert:false}
 }
 const hasThreshold=x.status==='NO_VERIFIED_ACTIVITY_BASELINE'||
  x.status==='APPROVED_INACTIVITY_TRIGGERED'||x.status==='WITHIN_APPROVED_THRESHOLD'
 if(hasThreshold&&(!count(x.thresholdDays)||x.thresholdDays<7||x.thresholdDays>120))
  throw Error('Unapproved inactivity threshold')
 if(!hasThreshold&&x.thresholdDays!==null)throw Error('Unapproved threshold')
 if(x.status==='THRESHOLD_NOT_APPROVED'&&x.alert)throw Error('Invented alert')
 if(x.status==='APPROVED_INACTIVITY_TRIGGERED'&&
    (!x.alert||!count(x.daysSinceVerifiedQbo)||x.daysSinceVerifiedQbo<x.thresholdDays))
  throw Error('Inconsistent inactivity alert')
 return {status:x.status,thresholdDays:x.thresholdDays,
  daysSinceVerifiedQbo:x.daysSinceVerifiedQbo,
  lastVerifiedDate:x.lastVerifiedDate===null||day(x.lastVerifiedDate)?x.lastVerifiedDate:null,
  alert:x.alert}
}
export function projectClient360(raw:unknown,session:Session):Record<string,unknown>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid Client 360')
 const v=raw as Record<string,any>
 if(v.ok!==true||v.readOnly!==true||v.schema!=='CHUCK_CLIENT360/v1'||
    !month(v.month)||v.timeZone!=='America/Chicago'||
    v.subject?.memberId!==session.slackMemberId||
    !['COE','COE_ATL','COE_TL','APM','PM','SDR','ATL','TL'].includes(v.subject?.role)||
    !['NONE','ADMIN','SUPER_ADMIN'].includes(v.subject?.administrativeRole)||
    !['ACCOUNT_OWNER_SCOPED','AUTHORIZED_ADMIN_GLOBAL'].includes(v.visibility)||
    !(v.subject.administrativeRole==='ADMIN'||v.subject.administrativeRole==='SUPER_ADMIN')&&
      !['COE','COE_ATL','COE_TL','APM','PM'].includes(v.subject.role)||
    !Array.isArray(v.accounts)||v.accounts.length>500)
  throw Error('Invalid authority')
 const admin=v.subject.administrativeRole==='ADMIN'||v.subject.administrativeRole==='SUPER_ADMIN'
 if((v.visibility==='AUTHORIZED_ADMIN_GLOBAL')!==admin)
  throw Error('Scope and verified admin grants disagree')
 const accounts=v.accounts.map((a:any)=>{
  if(!a||!text(a.account)||!count(a.verifiedQbos)||
     !count(a.rawSourceRows)||!['COE','APM','AUTHORIZED_ADMIN'].includes(a.ownerLine)||
     a.sourceCoverage!=='RAW_SOURCE_ROWS_NOT_EQUIVALENT_TO_VERIFIED_AWARDS')
   throw Error('Invalid scoped account')
  const mix=moneyless(a.mix)
  if(total(mix)!==a.verifiedQbos||
     !(a.lastVerifiedDate===null||day(a.lastVerifiedDate)))
   throw Error('Invalid verified account QBO')
  return {account:a.account,verifiedQbos:a.verifiedQbos,mix,
   rawSourceRows:a.rawSourceRows,sourceCoverage:a.sourceCoverage,
   lastVerifiedDate:a.lastVerifiedDate,ownerLine:a.ownerLine}
 })
 if(new Set(accounts.map(a=>a.account.toLowerCase().trim())).size!==accounts.length)
  throw Error('Duplicate authorized account')
 const selected=v.selectedAccount
 if(!(selected===null||(text(selected)&&accounts.some(a=>a.account===selected))))
  throw Error('Client scope escalation')
 if(!v.summary||!count(v.summary.verifiedQbos)||!count(v.summary.authorizedAccountCount)||
    v.summary.authorizedAccountCount!==accounts.length||
    v.summary.signedLedgerReconciled!==true||
    !sourceStatus.includes(v.summary.status))
  throw Error('Invalid verified ledger summary')
 const summaryMix=moneyless(v.summary.mix)
 const all=accounts.reduce((sum,a)=>sum+a.verifiedQbos,0)
 const matching=selected?accounts.find(a=>a.account===selected):null
 if(total(summaryMix)!==v.summary.verifiedQbos||
   v.summary.verifiedQbos!==(selected?matching?.verifiedQbos:all))
  throw Error('Unauthorized or unreconciled total')
 const daily=v.daily
 if(!Array.isArray(daily)||daily.length<28||daily.length>31)
  throw Error('Invalid daily activity')
 let running=0,prev=''
 const safeDaily=daily.map((d:any)=>{
  if(!d||!day(d.day)||!d.day.startsWith(v.month+'-')||
    d.day<=prev||!count(d.verifiedQbos)||!count(d.cumulativeVerifiedQbos))
   throw Error('Invalid date series')
  running+=d.verifiedQbos;prev=d.day
  if(d.cumulativeVerifiedQbos!==running)throw Error('Invalid verified day totals')
  return {day:d.day,verifiedQbos:d.verifiedQbos,cumulativeVerifiedQbos:running}
 })
 if(running!==v.summary.verifiedQbos)throw Error('Day/ledger mismatch')
 if(!Array.isArray(v.contributors)||v.contributors.length>50||
    !Array.isArray(v.meetings)||v.meetings.length>25)
  throw Error('Unbounded personal/client details')
 const contributors=v.contributors.map((p:any)=>{
  if(!p||!member(p.memberId)||!text(p.name,100)||!count(p.verifiedQbos))
   throw Error('Invalid verified contributor')
  return {memberId:p.memberId,name:p.name,verifiedQbos:p.verifiedQbos}
 })
 const meetings=v.meetings.map((m:any)=>{
  if(!m||!day(m.achievementDate)||m.kind!=='Meeting'||
     m.source!=='VERIFIED_QBO_LEDGER'||
     m.status!=='APPROVED_QBO_NOT_ATTENDANCE_PROOF'||
     !['string'].includes(typeof m.company)||
     !['string'].includes(typeof m.prospect)||
     m.company.length>100||m.prospect.length>100||
     /[\u0000-\u001f<>]/.test(m.company+m.prospect))
   throw Error('Invalid approved meeting')
  return {achievementDate:m.achievementDate,kind:'Meeting',
   company:m.company,prospect:m.prospect,source:'VERIFIED_QBO_LEDGER',
   status:'APPROVED_QBO_NOT_ATTENDANCE_PROOF'}
 })
 if(!selected&&meetings.length)throw Error('Meeting details unscoped')
 const candidates=v.repeats?.candidates
 if(!Array.isArray(candidates)||candidates.length>20||
    v.repeats.automaticallyDuplicate!==false||
    !['REVIEW_CANDIDATES','NO_EXACT_RECURRENCE_SIGNAL'].includes(v.repeats.status))
  throw Error('Invalid recurrence')
 const review=candidates.map((c:any)=>{
  if(!c||!['COMPANY_EXACT','PROSPECT_EMAIL_EXACT'].includes(c.kind)||
     !text(c.label,160)||!count(c.recordCount)||c.recordCount<2||
     c.classification!=='REVIEW_REQUIRED_NOT_AUTOMATIC_DUPLICATE_OR_REPEAT_PITCH')
   throw Error('Unreviewed recurrence')
  return {kind:c.kind,label:c.label,recordCount:c.recordCount,
   classification:'REVIEW_REQUIRED_NOT_AUTOMATIC_DUPLICATE_OR_REPEAT_PITCH'}
 })
 if(!selected&&review.length)throw Error('Unscoped recurrence details')
 const op=opportunity(v.opportunity,selected!==null)
 const idle=inactivity(v.inactivity,selected!==null)
 const source=v.sourceCoverage
 if(!source||!['FRESH','STALE_OR_UNKNOWN'].includes(source.freshness)||
  !(source.lastSuccessfulQfrRefresh===null||
    typeof source.lastSuccessfulQfrRefresh==='string')||
  source.sourceRowsNotAutomaticallyScored!==true||
  source.scopeExcludedAwards!==null||
  !(source.rawUnmatchedAliases===null||count(source.rawUnmatchedAliases))||
  !(source.missingSignedSourceLinks===null||count(source.missingSignedSourceLinks))||
  (!admin&&(source.rawUnmatchedAliases!==null||source.missingSignedSourceLinks!==null)))
  throw Error('Unscoped source reconciliation')
 if(!Array.isArray(v.issues)||v.issues.length>8)
  throw Error('Unbounded reconciliation issues')
 const safeIssues=v.issues.map((x:any)=>{
  if(!issues.has(x?.code))throw Error('Invalid client issue')
  return {code:x.code}
 })
 const momentum=v.momentum
 if(!momentum||!['FUTURE_MONTH','INSUFFICIENT_OBSERVATION','OBSERVED_CALENDAR_DAYS'].includes(momentum.status)||
   ![momentum.last7,momentum.previous7,momentum.delta].every(x=>x===null||
     (typeof x==='number'&&Number.isSafeInteger(x))))
  throw Error('Invalid observed source pace')
 return {
  ok:true,readOnly:true,schema:'CHUCK_CLIENT360/v1',month:v.month,
  timeZone:'America/Chicago',
  generatedAtUtc:typeof v.generatedAtUtc==='string'?v.generatedAtUtc:null,
  subject:{memberId:session.slackMemberId,role:v.subject.role,
   administrativeRole:v.subject.administrativeRole},
  visibility:v.visibility,selectedAccount:selected,
  accounts,summary:{verifiedQbos:v.summary.verifiedQbos,mix:summaryMix,
   authorizedAccountCount:accounts.length,status:v.summary.status,
   signedLedgerReconciled:true},
  daily:safeDaily,momentum:{status:momentum.status,
   last7:momentum.last7,previous7:momentum.previous7,delta:momentum.delta},
  contributors,meetings,repeats:{status:v.repeats.status,
   automaticallyDuplicate:false,candidates:review},
  opportunity:op,inactivity:idle,
  sourceCoverage:{freshness:source.freshness,
   lastSuccessfulQfrRefresh:source.lastSuccessfulQfrRefresh,
   rawUnmatchedAliases:source.rawUnmatchedAliases,
   missingSignedSourceLinks:source.missingSignedSourceLinks,
   sourceRowsNotAutomaticallyScored:true,scopeExcludedAwards:null},
  issues:safeIssues,
  policy:{clientDetailsNeverPublic:true,accountScopesFromCurrentMapping:true,
   unmatchedAliasesNotGuessed:true,recurrenceNotDuplicateProof:true,
   noUnverifiedStageConversion:true,inactivityRequiresReviewedThreshold:true,
   contributorNamesAuthorizedClientScopeOnly:true}
 }
}
export async function readClient360FromChuck(env:Client360Env,
 session:Session,choice:Choice):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_CLIENT360_ENABLED!=='true'||
    env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return fail(404,'Not found')
 if(!month(choice.month)||!member(session.slackMemberId)||
    !/^[A-Za-z0-9_-]{4,128}$/.test(session.publicId)||
    (choice.account!==undefined&&(!text(choice.account)||choice.account.length>160)))
  return fail(400,'Invalid request')
 if(!env.CHUCK_DATA_ENGINE?.fetch||
    !env.CHUCK_INSIGHTS_INTERNAL_TOKEN||
    env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return fail(503,'Client 360 unavailable')
 try{
  const res=await env.CHUCK_DATA_ENGINE.fetch(new Request(
   'https://chuck-data-engine.internal/v1/private/championship/client360',{
    method:'POST',headers:{'Content-Type':'application/json',
     'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
    body:JSON.stringify({publicId:session.publicId,
     slackMemberId:session.slackMemberId,month:choice.month,
     ...(choice.account?{account:choice.account}:{})})
   }))
  if(res.status===403)return fail(403,'Verified account scope required')
  if(res.status===400)return fail(400,'Invalid request')
  if(!res.ok)return fail(503,'Client 360 unavailable')
  const raw:unknown=await res.json()
  const safe=projectClient360(raw,session)
  if(safe.month!==choice.month||
    (choice.account!==undefined&&safe.selectedAccount!==choice.account))
   throw Error('Upstream account/month mismatch')
  return {status:200,body:safe}
 }catch{return fail(503,'Client 360 unavailable')}
}
