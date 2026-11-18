import test from 'node:test';
import assert from 'node:assert/strict';
import {
 projectChampionshipPerformance,readPerformanceFromChuck
} from '../src/integrations/lynx-otp/championship-performance.ts';

const SDR='U0SDR000001',ATL='U0ATL000001',OTHER='U0SDR000002';
const session={publicId:'otp-'+SDR,slackMemberId:SDR};
const everyDay=()=>Array.from({length:30},(_,i)=>{
 const day='2026-11-'+String(i+1).padStart(2,'0');
 return {day,verifiedQbos:i===1?1:0,cumulativeVerifiedQbos:i>=1?1:0};
});
const sagidays=()=>everyDay().map(x=>({day:x.day,outboundCalls:x.day==='2026-11-03'?5:0}));
const hours=()=>Array.from({length:24},(_,i)=>({hour:i,outboundCalls:i===10?5:0}));
function fixture(role='SDR'){
 const mgr=role==='ATL',member=role==='SDR'?SDR:ATL;
 const sagi=mgr?{
  status:'VERIFIED_MAPPED_CALLS',source:'SAGI_CALL_LOGS_EXACT_EVIDENCE_MAPPINGS',
  timeZone:'SAGI_SOURCE_REPORTED_LOCAL',identityCoverage:'PARTIAL_OR_UNVERIFIED',
  outboundCalls:5,knownDispositionCalls:3,unknownDispositionCalls:2,
  outcomeCoveragePercent:60,
  buckets:{NO_RESPONSE:0,VOICEMAIL:0,CONNECTED_OR_ENGAGED:3,
   NOT_INTERESTED:0,WRONG_CONTACT:0,INVALID_NUMBER:0,CALLBACK_REQUEST:0,UNKNOWN:2},
  sourceDays:sagidays(),hourlyPattern:hours(),
  individualLogsExposed:false,verifiedCallToQboLinkage:false,
  conversionRate:null,globalUnknownIdentityCalls:null
 }:{
  status:'RESTRICTED_TO_VERIFIED_MANAGERS',individualLogsExposed:false,
  verifiedCallToQboLinkage:false,conversionRate:null
 };
 return {
  ok:true,readOnly:true,schema:'CHUCK_CHAMPIONSHIP_PERFORMANCE/v1',
  month:'2026-11',generatedAtUtc:'2026-11-18T13:00:00.000Z',
  subject:{memberId:member,role,administrativeRole:'NONE'},
  visibility:role==='SDR'?'SDR_SELF':'ATL_HISTORICAL_CLUSTER',
  selectedMemberId:role==='SDR'?SDR:null,
  selectedMemberName:role==='SDR'?'Verified Driver 1':null,
  sourceIntegrity:{ledgerConsistent:true,official:false,
   seasonState:'OPEN',clientRecordsExcluded:true,individualSagiLogsExcluded:true},
  production:{source:'SIGNED_CHAMPIONSHIP_DRIVER_LEDGER',
   verifiedQbos:1,productionPoints:10,productiveDays:1,
   mix:{Meeting:1,NDA:0,RFQ:0},
   days:everyDay(),
   target:role==='SDR'?{
    verifiedQbos:1,targetQbos:8,remainingQbos:7,
    attainmentPercent:12.5,forecastStatus:'APPROVED_WORKDAY_CALENDAR_MISSING'}:null,
   expected:{status:'APPROVED_WORKDAY_CALENDAR_MISSING',byDay:null},
   paceAcceleration:{status:'OBSERVED_7_DAY_WINDOWS_NOT_WORKDAY_FORECAST',
    last7Qbos:0,previous7Qbos:1,changeQbos:-1}
  },
  team:{personalSummary:role==='SDR'?{status:'VERIFIED_HISTORICAL_CONSTRUCTOR_PRODUCTION_ONLY',verifiedTeamQbos:1,productionPoints:10,rosterSize:null}:null,
   members:[{memberId:SDR,name:'Verified Driver 1',verifiedQbos:1,
   productionPoints:10,linkedSagiOutboundCalls:mgr?5:null}],
   constructors:[{memberId:ATL,name:'Verified Constructor',rank:1,
    verifiedQbos:1,productionPoints:10}],
   coverageStatus:'VERIFIED_LEDGER_PRODUCERS_ONLY_ZERO_EVENT_ROSTER_NOT_CERTIFIED',
   efficiency:{status:'COMPLETE_ROSTER_AND_APPROVED_WORKDAY_DENOMINATOR_MISSING',
    callsPerWorkday:null,verifiedQbosPerWorkday:null,workloadImbalance:null,
    productionRisk:null,personnelDecisionsSupported:false}},
  intake:{source:'CHUCK_INTAKE_ONLY',coverage:'PARTIAL_OF_ALL_QBO_SOURCES',
   total:3,approved:1,rejected:1,pending:1,unknown:0,
   approvalRatePercent:50},
  sagi,
  activityVsQbo:{method:'INDEPENDENT_PARALLEL_SERIES',conversionRate:null,
   canInferConversion:false,qboDateBasis:'CHICAGO_QBO_ACHIEVEMENT_DATE',
   callDateBasis:'SAGI_SOURCE_REPORTED_LOCAL_DATE',
   qboDays:everyDay().map(x=>({day:x.day,n:x.verifiedQbos})),
   callDays:mgr?sagidays():null},
  diagnostics:mgr?[{code:'REVIEW_SAGI_OUTCOME_COVERAGE',severity:'DATA_QUALITY',
   evidence:{unknownDispositionCalls:2},interpretation:'Do not reveal detail'}]:[],
  policy:{individualCallLogsForSdr:false,clientNamesExcluded:true,
   noUnverifiedCallToQboConversion:true,unmappedCallIdentityNotGuessed:true,
   noShowDoesNotReverseQbo:true},
  rawSagiCallLogs:[{phone:'PRIVATE_PHONE',client:'PRIVATE_CLIENT'}],
  supervisorNotes:'PRIVATE_SUPERVISOR_NOTES'
 };
}
function remote(raw=fixture()){
 const sent=[];
 const env={
  LYNX_CHAMPIONSHIP_IDENTITY_ENABLED:'true',
  LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED:'true',
  LYNX_CHAMPIONSHIP_PERFORMANCE_ENABLED:'true',
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'x'.repeat(48),
  CHUCK_DATA_ENGINE:{fetch:async(req)=>{
   sent.push({url:req.url,body:await req.json(),method:req.method,
    token:req.headers.get('x-chuck-insights-token')});
   return Response.json(raw);
  }}
 };
 return {env,sent};
}

test('SDR projection removes every SAGI individual call detail and unexpected data',()=>{
 const x=projectChampionshipPerformance(fixture(),session);
 assert.equal(x.ok,true);assert.equal(x.production.verifiedQbos,1);
 assert.equal(x.production.target.targetQbos,8);
 assert.equal(x.sagi.status,'RESTRICTED_TO_VERIFIED_MANAGERS');
 assert.equal(x.activityVsQbo.callDays,null);
 assert.equal(x.activityVsQbo.conversionRate,null);
 assert.equal(x.intake.approvalRatePercent,50);
 const text=JSON.stringify(x);
 for(const needle of ['PRIVATE_PHONE','PRIVATE_CLIENT','PRIVATE_SUPERVISOR_NOTES',
   'rawSagiCallLogs','supervisorNotes','Do not reveal detail'])
  assert(!text.includes(needle));
});
test('SDR projection rejects even one injected SAGI aggregate',()=>{
 const fake=fixture();fake.sagi={
  status:'VERIFIED_MAPPED_CALLS',
  outboundCalls:5,individualLogsExposed:false,
  verifiedCallToQboLinkage:false,conversionRate:null
 };
 assert.throws(()=>projectChampionshipPerformance(fake,session));
});
test('SDR cannot receive another team member or a forged respondent role',()=>{
 const foreign=fixture();
 foreign.team.members.push({memberId:OTHER,name:'Other employee',
  verifiedQbos:0,productionPoints:0,linkedSagiOutboundCalls:null});
 assert.throws(()=>projectChampionshipPerformance(foreign,session));
 const fake=fixture();fake.subject.memberId=OTHER;
 assert.throws(()=>projectChampionshipPerformance(fake,session));
 const role=fixture();role.subject.role='ATL';
 assert.throws(()=>projectChampionshipPerformance(role,session));
});
test('valid ATL source projection preserves ONLY verified manager aggregates',()=>{
 const x=projectChampionshipPerformance(fixture('ATL'),{
  publicId:'otp-'+ATL,slackMemberId:ATL
 });
 assert.equal(x.ok,true);
 assert.equal(x.sagi.outboundCalls,5);
 assert.equal(x.sagi.unknownDispositionCalls,2);
 assert.equal(x.sagi.buckets.UNKNOWN,2);
 assert.equal(x.sagi.hourlyPattern[10].outboundCalls,5);
 assert.equal(x.team.members[0].linkedSagiOutboundCalls,5);
 assert.equal(x.sagi.conversionRate,null);
 const raw=JSON.stringify(x);
 assert(!raw.includes('PRIVATE_PHONE'));
 assert(!raw.includes('PRIVATE_CLIENT'));
 assert(!raw.includes('globalUnknownIdentityCalls'));
});
test('false daily/chart sums or incorrect verified disposition totals fail closed',()=>{
 const x=fixture();x.production.productionPoints=20;
 assert.throws(()=>projectChampionshipPerformance(x,session));
 const y=fixture();y.production.days[1].verifiedQbos=2;
 assert.throws(()=>projectChampionshipPerformance(y,session));
 const z=fixture('ATL');z.sagi.buckets.UNKNOWN=3;
 assert.throws(()=>projectChampionshipPerformance(z,{
  publicId:'otp-'+ATL,slackMemberId:ATL
 }));
 const zz=fixture('ATL');zz.sagi.sourceDays[3].outboundCalls=100;
 assert.throws(()=>projectChampionshipPerformance(zz,{
  publicId:'otp-'+ATL,slackMemberId:ATL
 }));
});
test('unknown approval denominators and approved expected trend validations are explicit',()=>{
 const bad=fixture();bad.intake.total=100;
 assert.throws(()=>projectChampionshipPerformance(bad,session));
 const expected=fixture();
 expected.production.expected={
  status:'APPROVED_TARGET_AND_CALENDAR',
  byDay:everyDay().map(x=>({day:x.day,expectedCumulativeQbos:8*Number(x.day.slice(-2))/30}))
 };
 const okay=projectChampionshipPerformance(expected,session);
 assert.equal(okay.production.expected.byDay.length,30);
 assert.equal(okay.production.expected.status,'APPROVED_TARGET_AND_CALENDAR');
});
test('private bridge is disabled until all three release gates are enabled',async()=>{
 const {env,sent}=remote();
 env.LYNX_CHAMPIONSHIP_PERFORMANCE_ENABLED='false';
 assert.equal((await readPerformanceFromChuck(env,session,{month:'2026-11'})).status,404);
 env.LYNX_CHAMPIONSHIP_PERFORMANCE_ENABLED='true';
 env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED='false';
 assert.equal((await readPerformanceFromChuck(env,session,{month:'2026-11'})).status,404);
 assert.equal(sent.length,0);
});
test('server sends only verified subject IDs and month through service binding',async()=>{
 const {env,sent}=remote();
 const result=await readPerformanceFromChuck(env,session,{month:'2026-11'});
 assert.equal(result.status,200);assert.equal(sent.length,1);
 assert.equal(sent[0].method,'POST');
 assert.deepEqual(Object.keys(sent[0].body).sort(),['month','publicId','slackMemberId']);
 assert.equal(sent[0].body.slackMemberId,SDR);
 assert.equal(sent[0].token,'x'.repeat(48));
 assert.equal(result.body.selectedMemberId,SDR);
 assert(!JSON.stringify(result.body).includes('PRIVATE_CLIENT'));
});
test('403 target denial does not forward upsteam personal identifiers',async()=>{
 const {env}=remote();
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({
  error:'PRIVATE_PERSON',memberId:OTHER,ok:false
 },{status:403});
 const result=await readPerformanceFromChuck(env,session,{
  month:'2026-11',subjectMemberId:OTHER
 });
 assert.equal(result.status,403);
 assert(!JSON.stringify(result.body).includes(OTHER));
 assert(!JSON.stringify(result.body).includes('PRIVATE_PERSON'));
});
test('invalid target or upstream month fails closed',async()=>{
 const {env,sent}=remote();
 assert.equal((await readPerformanceFromChuck(env,session,{
  month:'2026-11',subjectMemberId:'<script>'
 })).status,400);
 assert.equal(sent.length,0);
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({...fixture(),month:'2026-12'});
 assert.equal((await readPerformanceFromChuck(env,session,{
  month:'2026-11'
 })).status,503);
});

test('SDR cannot receive individual mapped-call totals inside otherwise allowed team records',()=>{
 const raw=fixture();
 raw.team.members[0].linkedSagiOutboundCalls=999;
 assert.throws(()=>projectChampionshipPerformance(raw,session));
});

test('SDR team summary is anonymous aggregate only, not a colleague or call detail',()=>{
 const x=projectChampionshipPerformance(fixture(),session);
 assert.equal(x.team.personalSummary.verifiedTeamQbos,1);
 assert.equal(x.team.personalSummary.productionPoints,10);
 assert.equal(x.team.personalSummary.rosterSize,null);
 const bad=fixture();
 bad.team.personalSummary.memberId=OTHER;
 const projected=projectChampionshipPerformance(bad,session);
 assert(!JSON.stringify(projected).includes(OTHER));
});

test('unverified per-employee efficiency or risk metrics are rejected rather than published',()=>{
 const x=fixture();
 x.team.efficiency.productionRisk=0.9;
 assert.throws(()=>projectChampionshipPerformance(x,session));
 const y=fixture();
 y.team.efficiency.callsPerWorkday=29;
 assert.throws(()=>projectChampionshipPerformance(y,session));
});
