import test from 'node:test';
import assert from 'node:assert/strict';
import {projectRaceControl,readRaceControlFromChuck,writeRaceControlToChuck}
 from '../src/integrations/lynx-otp/championship-race-control.ts';
const SDR='U0SDR000001',ALT='U0SDR000002',ATL='U0ATL000001',TL='U0TL0000001';
const OWNER='U0AVDCE4CNB',SECOND='U0BGWJ4LFBM';
const me={publicId:'otp-'+SDR,slackMemberId:SDR};
const uuid=()=>crypto.randomUUID();
function fixture(member=SDR,role='SDR',admin='NONE'){
 const p={memberId:member,role,administrativeRole:admin};
 return {
  ok:true,readOnly:true,schema:'CHUCK_CHALLENGES_RACE_CONTROL/v1',
  month:'2026-11',timeZone:'America/Chicago',generatedAtUtc:'2026-11-18T12:00:00Z',
  subject:p,seasonState:'OPEN',official:false,
  races:[
   ['2026-11-01','2026-11-01','2026-11-07'],
   ['2026-11-08','2026-11-08','2026-11-14'],
   ['2026-11-15','2026-11-15','2026-11-21'],
   ['2026-11-22','2026-11-22','2026-11-28'],
   ['2026-11-29','2026-11-29','2026-11-30'],
  ].map(([weekStart,from,to],i)=>({raceNumber:i+1,weekStart,from,to,
   lockStatus:'UNLOCKED',isPartialWeek:i===0||i===4})),
  challenges:[],potentialOpponents:[],
  bonuses:[],cap:null,hallOfFame:null,
  governance:{writeFlag:false,raceControlFlag:false,
   ownerOnly:member===OWNER&&admin==='SUPER_ADMIN',
   oneWeeklySlotPerSdr:true,constructorBonusOnly:true,
   noProductionOrTargetInflation:true,monthlyCapMustBeReviewed:true,
   disputesBlockFinalization:true},
  prohibited:{clientEmail:'LEAKED_CLIENT_EMAIL',callLogs:['PRIVATE_CALL_LOG']}
 };
}
function addedChallenge(x){
 const c={challengeId:'challenge-'+uuid(),weekStart:'2026-11-01',
  raceFrom:'2026-11-01',raceTo:'2026-11-07',
  challengerId:SDR,opponentId:ALT,challengerAtlId:ATL,
  opponentAtlId:'U0ATL000002',tlId:TL,
  invitationEvidence:'approved-challenge-invitation',
  decision:'ACCEPT',correctionPending:false,
  outcome:null,dispute:null};
 x.challenges.push(c);return c;
}
function env(input=fixture()){
 const calls=[];
 const e={LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED:'true',
  LYNX_CHAMPIONSHIP_CHALLENGE_WRITES_ENABLED:'true',
  LYNX_CHAMPIONSHIP_IDENTITY_ENABLED:'true',
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'z'.repeat(48),
  CHUCK_DATA_ENGINE:{fetch:async request=>{
   calls.push({url:request.url,method:request.method,
    headers:request.headers,body:await request.json()});
   return Response.json(input);
  }}};
 return {e,calls};
}
test('empty season has no fabricated production or bonus winners',()=>{
 const v=projectRaceControl(fixture(),me);
 assert.equal(v.seasonState,'OPEN');
 assert.equal(v.official,false);
 assert.equal(v.cap,null);
 assert.equal(v.hallOfFame,null);
 assert.equal(v.races.length,5);
 assert(!JSON.stringify(v).includes('LEAKED_CLIENT_EMAIL'));
 assert(!JSON.stringify(v).includes('PRIVATE_CALL_LOG'));
});
test('only authorized challenge participants see person-level challenge evidence',()=>{
 const x=fixture(),challenge=addedChallenge(x);
 assert.equal(projectRaceControl(x,me).challenges.length,1);
 const outside={publicId:'otp-U0SDR000003',slackMemberId:'U0SDR000003'};
 const y=fixture(outside.slackMemberId);
 y.challenges=[challenge];
 assert.throws(()=>projectRaceControl(y,outside));
});
test('signed tie must produce zero bonus with no invented winner',()=>{
 const x=fixture(),c=addedChallenge(x);
 c.outcome={winnerId:null,beneficiaryAtlId:null,constructorBonusPoints:0,
  challengerQbos:2,opponentQbos:2,resultEventId:'signed-outcome-long-enough'};
 const r=projectRaceControl(x,me);
 assert.equal(r.challenges[0].outcome.constructorBonusPoints,0);
 c.outcome.winnerId=SDR;
 assert.throws(()=>projectRaceControl(x,me));
});
test('winner attribution cannot be relabelled to wrong ATL',()=>{
 const x=fixture(),c=addedChallenge(x);
 c.outcome={winnerId:SDR,beneficiaryAtlId:'U0ATL000002',
  constructorBonusPoints:2,challengerQbos:3,opponentQbos:1,
  resultEventId:'verified-challenge-outcome'};
 assert.throws(()=>projectRaceControl(x,me));
});
test('bonus is never accepted when it exceeds the explicitly reviewed cap',()=>{
 const x=fixture();
 x.cap={perConstructorMonthlyPoints:2,approvedAtUtc:'2026-10-29T12:00:00Z'};
 x.bonuses=[{memberId:ATL,bonusPoints:4}];
 assert.throws(()=>projectRaceControl(x,me));
});
test('Hall of Fame rejects mismatched production/bonus/total or unknown winners',()=>{
 const x=fixture();x.seasonState='FINALIZED';x.official=true;
 x.hallOfFame={seasonMonth:'2026-11',finalizationEventId:'signed-final-season',
  signedProductionSha256:'a'.repeat(64),constructorBonusOnly:true,
  productionQboCountsUnchanged:true,sharedRanksPreserved:true,
  driverWinners:[{memberId:SDR,productionPoints:10}],
  constructorWinners:[{memberId:ATL,productionPoints:10,bonusPoints:2,totalPoints:12}],
  constructorStandings:[{memberId:ATL,productionPoints:10,bonusPoints:2,totalPoints:12}],
  monthlyCapPoints:2};
 assert.equal(projectRaceControl(x,me).official,true);
 x.hallOfFame.constructorStandings[0].totalPoints=14;
 assert.throws(()=>projectRaceControl(x,me));
});
test('legacy second Super Admin role is not permitted by browser projection',()=>{
 const x=fixture(SECOND,'COE_ATL','SUPER_ADMIN');
 assert.throws(()=>projectRaceControl(x,{
  publicId:'otp-'+SECOND,slackMemberId:SECOND}));
});
test('injected roles or prospect private fields never leave the strict reader',()=>{
 const x=fixture();const c=addedChallenge(x);
 c.privateProspectPhone='PRIVATE_PHONE_NUMBER';
 x.subject.role='CEO';
 assert.throws(()=>projectRaceControl(x,me));
 x.subject.role='SDR';
 const v=projectRaceControl(x,me);
 assert(!JSON.stringify(v).includes('PRIVATE_PHONE_NUMBER'));
});
test('all new read and write flags fail closed and avoid the service binding',async()=>{
 const {e,calls}=env();
 e.LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED='false';
 assert.equal((await readRaceControlFromChuck(e,me,'2026-11')).status,404);
 const p={requestId:uuid(),action:'INVITE',seasonMonth:'2026-11',
  weekStart:'2026-11-01',opponentId:ALT,
  evidenceRef:'verified-source-reference',reason:'Approved independent challenge invitation'};
 assert.equal((await writeRaceControlToChuck(e,me,p)).status,404);
 e.LYNX_CHAMPIONSHIP_RACE_CONTROL_ENABLED='true';
 e.LYNX_CHAMPIONSHIP_CHALLENGE_WRITES_ENABLED='false';
 assert.equal((await writeRaceControlToChuck(e,me,p)).status,404);
 assert.equal(calls.length,0);
});
test('CHUCK service receives only authenticated OTP member and month',async()=>{
 const {e,calls}=env();
 const response=await readRaceControlFromChuck(e,me,'2026-11');
 assert.equal(response.status,200);
 assert.deepEqual(Object.keys(calls[0].body).sort(),
  ['publicId','seasonMonth','slackMemberId']);
 assert.equal(calls[0].body.slackMemberId,SDR);
 assert.equal(calls[0].headers.get('x-chuck-insights-token'),'z'.repeat(48));
});
test('user-supplied actor, role or owner flag is rejected before service call',async()=>{
 const {e,calls}=env();
 const input={requestId:uuid(),action:'INVITE',seasonMonth:'2026-11',
  weekStart:'2026-11-01',opponentId:ALT,evidenceRef:'verified-reference-source',
  reason:'Verified historical challenge match',
  role:'SUPER_ADMIN'};
 const response=await writeRaceControlToChuck(e,me,input);
 assert.equal(response.status,400);
 assert.equal(calls.length,0);
});
test('write failures are sanitized even if backend includes a private record',async()=>{
 const {e}=env();
 e.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({
  ok:false,error:'LEAK_THIS_PRIVATE_CLIENT'
 },{status:403});
 const input={requestId:uuid(),action:'INVITE',seasonMonth:'2026-11',
  weekStart:'2026-11-01',opponentId:ALT,evidenceRef:'verified-reference-source',
  reason:'Verified cross team roster review'};
 const response=await writeRaceControlToChuck(e,me,input);
 assert.equal(response.status,403);
 assert(!JSON.stringify(response.body).includes('LEAK_THIS_PRIVATE_CLIENT'));
});
test('a signed response strips private source metadata before browser',async()=>{
 const {e,calls}=env();
 e.CHUCK_DATA_ENGINE.fetch=async req=>{
  calls.push({body:await req.json()});
  return Response.json({ok:true,status:'INVITED',applied:true,action:'INVITE',
   challengeId:'challenge-'+uuid(),privateSource:{clientEmail:'DO_NOT_RETURN'}});
 };
 const x={requestId:uuid(),action:'INVITE',seasonMonth:'2026-11',
  weekStart:'2026-11-01',opponentId:ALT,
  evidenceRef:'verified-reference-source',reason:'Verified future cross team challenge'};
 const response=await writeRaceControlToChuck(e,me,x);
 assert.equal(response.status,200);
 assert(!JSON.stringify(response.body).includes('DO_NOT_RETURN'));
 assert.equal(calls[0].body.slackMemberId,SDR);
});
