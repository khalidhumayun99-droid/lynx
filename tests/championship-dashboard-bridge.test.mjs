import test from 'node:test';
import assert from 'node:assert/strict';
import {
 projectChampionshipDashboard,readChampionshipDashboardFromChuck
} from '../src/integrations/lynx-otp/championship-dashboard.ts';

const SDR='U0SDR000001',ATL='U0ATL000001',ATL2='U0ATL000002';
const subject={publicId:'otp-'+SDR,slackMemberId:SDR};
const points=(memberId,name,score,rank=1)=>({
 memberId,name,rank,sharedRank:false,verifiedQbos:score/10,productionPoints:score
});
function fixture(){
 const driver=points(SDR,'Driver One',10);
 const team=points(ATL,'Constructor One',10);
 const weeks=[
  {raceNumber:1,weekStart:'2026-11-01',from:'2026-11-01',to:'2026-11-07',
   isPartialWeek:false,displayState:'COMPLETE_PROVISIONAL',
   drivers:[driver],constructors:[team],jointFirstDrivers:1,jointFirstConstructors:1},
  {raceNumber:2,weekStart:'2026-11-08',from:'2026-11-08',to:'2026-11-14',
   isPartialWeek:false,displayState:'COMPLETE_PROVISIONAL',
   drivers:[],constructors:[],jointFirstDrivers:0,jointFirstConstructors:0},
  {raceNumber:3,weekStart:'2026-11-15',from:'2026-11-15',to:'2026-11-21',
   isPartialWeek:false,displayState:'IN_PROGRESS_PROVISIONAL',
   drivers:[],constructors:[],jointFirstDrivers:0,jointFirstConstructors:0},
  {raceNumber:4,weekStart:'2026-11-22',from:'2026-11-22',to:'2026-11-28',
   isPartialWeek:false,displayState:'UPCOMING',
   drivers:[],constructors:[],jointFirstDrivers:0,jointFirstConstructors:0},
  {raceNumber:5,weekStart:'2026-11-29',from:'2026-11-29',to:'2026-11-30',
   isPartialWeek:true,displayState:'UPCOMING',
   drivers:[],constructors:[],jointFirstDrivers:0,jointFirstConstructors:0}
 ];
 return {ok:true,readOnly:true,schema:'CHUCK_CHAMPIONSHIP_DASHBOARD/v1',
  month:'2026-11',generatedAtUtc:'2026-11-17T13:00:00.000Z',
  timeZone:'America/Chicago',
  subject:{memberId:SDR,name:'Driver One',role:'SDR',administrativeRole:'NONE'},
  visibility:'SDR_SELF',
  season:{status:'OPEN',official:false,provisional:true,
   source:'IMMUTABLE_VERIFIED_QBO_LEDGER',pointsPerQbo:10},
  overview:{verifiedDrivers:1,verifiedConstructors:1,driverProductionPoints:10,
   constructorProductionPoints:10,sourceMix:{meetings:1,ndas:0,rfqs:0},
   attendance:{showRate:null,status:'OUTCOME_RECONCILIATION_PENDING'}},
  standings:{drivers:[driver],constructors:[team]},races:weeks,
  ownDriverPosition:{rank:1,sharedRank:false,gapToTieNextRankPoints:null,
   gapToTieNextRankQbos:null,status:'SOLE_LEAD'},
  selectedTarget:{targetKind:'SDR',memberId:SDR,memberName:'Driver One',
   targetQbos:8,targetSource:'STANDARD_8_RULE',
   targetVersionId:'CHAMPIONSHIP-TARGET-1.0',effectiveTargetStatus:'VERIFIED',
   verifiedQbos:1,productionPoints:10,attainmentPercent:12.5,
   remainingQbos:7,forecastStatus:'APPROVED_WORKDAY_CALENDAR_MISSING',
   calendarStatus:'APPROVED_WORKDAY_CALENDAR_MISSING',
   sourceFreshnessStatus:'FRESH',forecast:null},
  targetUnavailableReason:null,
  reconciliation:{ledgerConsistent:true,pendingSourceCount:null,candidateSourceCount:null,
   reviewedExclusions:null,approvedStageOnlyCount:null,
   sourceCoverageStatus:'RESTRICTED',scoringRowsVerified:'HAS_VERIFIED_EVENTS'},
  policy:{targetEditsAffectProduction:false,challengeBonusesExcluded:true,
   noShowDoesNotReversePoints:true,clientDetailsExcluded:true}
 };
}
function connected(raw=fixture()){
 const sent=[];
 const env={LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED:'true',
  LYNX_CHAMPIONSHIP_IDENTITY_ENABLED:'true',
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'s'.repeat(48),
  CHUCK_DATA_ENGINE:{
   async fetch(request){
    sent.push({url:request.url,method:request.method,
     header:request.headers.get('x-chuck-insights-token'),
     body:await request.json()});
    return Response.json(raw);
   }
  }};
 return {env,sent};
}
test('Strict projection contains verified data and strips private unexpected records',()=>{
 const raw={...fixture(),clientName:'confidential prospect',qboRows:[{email:'confidential@example.test'}]};
 const response=projectChampionshipDashboard(raw,subject);
 assert.equal(response.ok,true);assert.equal(response.readOnly,true);
 assert.equal(response.month,'2026-11');
 assert.equal(response.ownDriverPosition.rank,1);
 assert.equal(response.selectedTarget.targetQbos,8);
 assert.equal(response.overview.attendance.showRate,null);
 assert.equal(response.standings.drivers[0].memberId,SDR);
 assert(!JSON.stringify(response).includes('confidential'));
 assert(!JSON.stringify(response).includes('example.test'));
});
test('A historically transferred SDR may have multiple Constructor entries',()=>{
 const r=fixture();
 r.standings.drivers[0]={...r.standings.drivers[0],verifiedQbos:2,productionPoints:20};
 r.overview.driverProductionPoints=20;r.overview.constructorProductionPoints=20;
 r.overview.sourceMix.meetings=2;
 r.standings.constructors.push(points(ATL2,'Second Historic ATL',10,1));
 const original=r.standings.constructors[0];
 const d=r.races[1].drivers;
 d.push(points(SDR,'Driver One',10,1));
 r.races[1].constructors.push(points(ATL2,'Second Historic ATL',10,1));
 const projected=projectChampionshipDashboard(r,subject);
 assert.equal(projected.standings.constructors.length,2);
 assert.equal(projected.overview.driverProductionPoints,20);
 assert.equal(projected.overview.constructorProductionPoints,20);
 assert.equal(original.memberId,ATL);
});
test('Raw upstream double-counting, foreign SDR and spoofed current role fail closed',()=>{
 const base=fixture();
 assert.throws(()=>projectChampionshipDashboard({
  ...base,overview:{...base.overview,driverProductionPoints:20}
 },subject));
 const leaked=fixture();
 leaked.standings.drivers.push(points('U0SDR000002','Other Driver',10));
 assert.throws(()=>projectChampionshipDashboard(leaked,subject));
 const forged=fixture();
 forged.subject.memberId='U0SDR000002';
 assert.throws(()=>projectChampionshipDashboard(forged,subject));
});
test('No client or contact details in the signed projected dashboard',()=>{
 const raw=fixture();
 raw.standings.drivers[0].name='email@sample.invalid';
 assert.throws(()=>projectChampionshipDashboard(raw,subject));
});
test('Read bridge is disabled until explicit LYNX release flag',async()=>{
 const {env,sent}=connected();
 env.LYNX_CHAMPIONSHIP_DASHBOARD_ENABLED='false';
 const r=await readChampionshipDashboardFromChuck(env,subject,{month:'2026-11'});
 assert.equal(r.status,404);assert.equal(sent.length,0);
});
test('Actual private bridge sends only verified server identity and private token',async()=>{
 const {env,sent}=connected();
 const result=await readChampionshipDashboardFromChuck(env,subject,{month:'2026-11'});
 assert.equal(result.status,200);assert.equal(sent.length,1);
 assert.equal(sent[0].method,'POST');
 assert.equal(sent[0].body.publicId,subject.publicId);
 assert.equal(sent[0].body.slackMemberId,subject.slackMemberId);
 assert.equal(sent[0].body.month,'2026-11');
 assert.deepEqual(Object.keys(sent[0].body).sort(),['month','publicId','slackMemberId']);
 assert.equal(sent[0].header,'s'.repeat(48));
 assert.equal(result.body.selectedTarget.targetSource,'STANDARD_8_RULE');
});
test('Cross-scope upstream 403 is a generic denial without identity leakage',async()=>{
 const {env}=connected();
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({
  ok:false,error:'SENSITIVE',memberId:'U0SDR000002'
 },{status:403});
 const r=await readChampionshipDashboardFromChuck(env,subject,{
  month:'2026-11',targetKind:'SDR',targetMemberId:'U0SDR000002'});
 assert.equal(r.status,403);
 assert(!JSON.stringify(r.body).includes('SENSITIVE'));
 assert(!JSON.stringify(r.body).includes('U0SDR000002'));
});
test('Malformed upstream data and mismatched month return unavailable',async()=>{
 const {env}=connected();
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({...fixture(),month:'2026-12'});
 const r=await readChampionshipDashboardFromChuck(env,subject,{month:'2026-11'});
 assert.equal(r.status,503);
});
test('Browser cannot override or omit verified target selector values',async()=>{
 const {env,sent}=connected();
 const r=await readChampionshipDashboardFromChuck(env,subject,{
  month:'2026-11',targetKind:'SDR'});
 assert.equal(r.status,400);
 assert.equal(sent.length,0);
});

test('Week graph mismatches are rejected before the browser receives them',()=>{
 const bad=fixture();
 bad.races[0].drivers[0]={...bad.races[0].drivers[0],
  verifiedQbos:2,productionPoints:20};
 assert.throws(()=>projectChampionshipDashboard(bad,subject));
});
