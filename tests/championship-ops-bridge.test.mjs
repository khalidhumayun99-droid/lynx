import test from 'node:test';
import assert from 'node:assert/strict';
import {projectOpsControl,readOpsFromChuck,writeOpsToChuck}
 from '../src/integrations/lynx-otp/championship-ops-control.ts';
const ATL='U0ATL000001',ATL2='U0ATL000002',COE='U0COE000001';
const OWNER='U0AVDCE4CNB',SECOND='U0BGWJ4LFBM';
const UUID=()=>crypto.randomUUID();
const session={publicId:'otp-'+ATL,slackMemberId:ATL};
function fixture(id=ATL,role='ATL',adminRole='NONE'){
 const admin=adminRole!=='NONE';
 const scope={kind:'ATL',ref:ATL,label:'Own ATL cluster',
  ownerOptions:[{memberId:ATL,name:'Verified ATL'}]};
 return {
  ok:true,readOnly:true,schema:'CHUCK_OPS_CONTROL/v1',month:'2026-11',
  timeZone:'America/Chicago',generatedAtUtc:'2026-11-18T14:00:00Z',
  subject:{memberId:id,role,administrativeRole:adminRole},
  visibility:admin?'AUTHORIZED_ADMIN_GLOBAL':'ATL_CURRENT_SCOPE',
  sourceIntegrity:{historicalAttribution:admin?'ADMIN_READ_SCOPE':'OWN_ATL_SCOPE',
   noInferredEmployeeJudgment:true,individualSagiLogsExcluded:true,
   sourceAvailability:{
    manager:{status:'STEP07_NOT_RELEASED',verifiedQbos:null,
     target:null,sagi:null,atlComparison:[],diagnostics:[]},
    client:{status:'STEP08_NOT_RELEASED',verifiedQbos:null,authorizedAccounts:null,
     issues:[]}
   }
  },
  operations:{writeEnabled:adminRole!=='ADMIN',
   scopeCount:1,scopes:[scope],cases:[],queueMayRequirePagination:false,
   counts:{detected:0,reviewed:0,assigned:0,actioned:0,resolved:0,open:0,overdue:0}},
  policy:{actionQueueAppendOnly:true,allTransitionsHaveEvidence:true,
   noAutomaticCaseCreation:true,adminReadOnly:adminRole==='ADMIN',
   noEmployeeRoleOrQboMutation:true,missingSourceNotZeroPerformance:true},
  privateFields:{clientEmail:'secret@example.invalid',callRecording:'PRIVATE_CALL_AUDIO'}
 };
}
function addDetected(x){
 const c={caseId:'ops-'+UUID(),eventId:'ops-event-'+UUID(),stage:'DETECTED',
  scopeKind:'ATL',scopeRef:ATL,category:'COACHING_PLAN',priority:'MEDIUM',
  observation:'Review this evidence before designing a coaching intervention.',
  sourceEvidenceRef:'signed-source-proof-202611',
  stepEvidenceRef:'signed-source-proof-202611',afterEvidenceRef:null,
  ownerMemberId:null,dueOn:null,createdAtUtc:'2026-11-18T14:00:00Z',
  updatedAtUtc:'2026-11-18T14:00:00Z',history:[]};
 c.history=[{eventId:c.eventId,stage:c.stage,actorMemberId:ATL,
  priority:c.priority,observation:c.observation,
  stepEvidenceRef:c.stepEvidenceRef,afterEvidenceRef:null,
  ownerMemberId:null,dueOn:null,atUtc:c.createdAtUtc}];
 x.operations.cases.push(c);
 x.operations.counts.detected++;
 x.operations.counts.open++;
 return c;
}
function upstream(raw=fixture()){
 const sent=[];
 const env={
  LYNX_CHAMPIONSHIP_OPS_ENABLED:'true',
  LYNX_CHAMPIONSHIP_IDENTITY_ENABLED:'true',
  LYNX_CHAMPIONSHIP_OPS_WRITES_ENABLED:'true',
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'x'.repeat(48),
  CHUCK_DATA_ENGINE:{fetch:async req=>{
   sent.push({url:req.url,method:req.method,headers:req.headers,
    input:await req.json()});
   return Response.json(raw);
  }}
 };
 return {env,sent};
}
test('empty Team Principal scope keeps Step07 and Step08 unverified',()=>{
 const out=projectOpsControl(fixture(),session);
 assert.equal(out.schema,'CHUCK_OPS_CONTROL/v1');
 assert.equal(out.operations.counts.open,0);
 assert.equal(out.sourceIntegrity.sourceAvailability.manager.verifiedQbos,null);
 assert.equal(out.sourceIntegrity.sourceAvailability.client.verifiedQbos,null);
 assert(!JSON.stringify(out).includes('secret@example.invalid'));
 assert(!JSON.stringify(out).includes('PRIVATE_CALL_AUDIO'));
});
test('one audited Detected case preserves only approved case fields',()=>{
 const x=fixture();const c=addDetected(x);
 const out=projectOpsControl(x,session);
 assert.equal(out.operations.counts.open,1);
 assert.equal(out.operations.cases[0].caseId,c.caseId);
 assert.equal(out.operations.cases[0].history.length,1);
 assert.deepEqual(out.operations.scopes[0].ownerOptions,
  [{memberId:ATL,name:'Verified ATL'}]);
});
test('private issue from outside account/ATL scope causes projection failure',()=>{
 const x=fixture();const c=addDetected(x);
 c.scopeRef=ATL2;
 assert.throws(()=>projectOpsControl(x,session));
});
test('a fabricated completed case without five evidence events is rejected',()=>{
 const x=fixture();const c=addDetected(x);
 c.stage='RESOLVED';x.operations.counts.detected=0;x.operations.counts.resolved=1;
 assert.throws(()=>projectOpsControl(x,session));
});
test('browser role spoof, mismatched member, global scope escalation are rejected',()=>{
 const a=fixture();a.subject.role='SDR';
 assert.throws(()=>projectOpsControl(a,session));
 const b=fixture();b.subject.memberId=ATL2;
 assert.throws(()=>projectOpsControl(b,session));
 const c=fixture();c.visibility='AUTHORIZED_ADMIN_GLOBAL';
 assert.throws(()=>projectOpsControl(c,session));
});
test('ordinary Admin cannot receive a write-enabled Operations Control',()=>{
 const a=fixture(ATL,'ATL','ADMIN');a.operations.writeEnabled=true;
 assert.throws(()=>projectOpsControl(a,session));
});
test('second legacy Super Admin is not allowed COO write capability',()=>{
 const id={publicId:'otp-'+SECOND,slackMemberId:SECOND};
 const a=fixture(SECOND,'COE_ATL','SUPER_ADMIN');
 a.operations.writeEnabled=true;
 assert.throws(()=>projectOpsControl(a,id));
});
test('unverified call-to-QBO conversion or individual call details are not exposed',()=>{
 const x=fixture();x.sourceIntegrity.sourceAvailability.manager={
  status:'VERIFIED_SCOPED_CHAMPIONSHIP_EVIDENCE',verifiedQbos:3,
  productiveDays:2,target:null,
  sagi:{status:'VERIFIED_MAPPED_CALLS',outboundCalls:11,
   unknownDispositionCalls:1,individualCallLogsExposed:false,conversionRate:null,
   callLogDetails:[{prospectPhone:'SECRET_PHONE'}]},
  atlComparison:[],diagnostics:[]};
 const y=projectOpsControl(x,session);
 assert.equal(y.sourceIntegrity.sourceAvailability.manager.sagi.conversionRate,null);
 assert(!JSON.stringify(y).includes('SECRET_PHONE'));
 x.sourceIntegrity.sourceAvailability.manager.sagi.conversionRate=0.27;
 assert.throws(()=>projectOpsControl(x,session));
});
test('flags reject both reads and writes without contacting CHUCK',async()=>{
 const {env,sent}=upstream();
 env.LYNX_CHAMPIONSHIP_OPS_ENABLED='false';
 assert.equal((await readOpsFromChuck(env,session,'2026-11')).status,404);
 assert.equal((await writeOpsToChuck(env,session,{
  requestId:UUID(),stage:'DETECTED',observation:'Reviewed evidence sufficient for issue.',
  evidenceRef:'source-evidence-reference'})).status,404);
 assert.equal(sent.length,0);
 env.LYNX_CHAMPIONSHIP_OPS_ENABLED='true';
 env.LYNX_CHAMPIONSHIP_OPS_WRITES_ENABLED='false';
 assert.equal((await writeOpsToChuck(env,session,{
  requestId:UUID(),stage:'DETECTED',observation:'Reviewed evidence sufficient for issue.',
  evidenceRef:'source-evidence-reference'})).status,404);
 assert.equal(sent.length,0);
});
test('LYNX sends only verified OTP session identity, month and internal service token',async()=>{
 const {env,sent}=upstream();
 const r=await readOpsFromChuck(env,session,'2026-11');
 assert.equal(r.status,200);
 assert.equal(sent.length,1);
 assert.deepEqual(Object.keys(sent[0].input).sort(),['month','publicId','slackMemberId']);
 assert.equal(sent[0].input.slackMemberId,ATL);
 assert.equal(sent[0].headers.get('x-chuck-insights-token'),'x'.repeat(48));
});
test('forged actor/role/approval or invalid month never reach Worker binding',async()=>{
 const {env,sent}=upstream();
 assert.equal((await readOpsFromChuck(env,session,'2026-15')).status,400);
 const r=await writeOpsToChuck(env,session,{
  requestId:UUID(),stage:'DETECTED',role:'SUPER_ADMIN',
  observation:'Evidence recorded in source, no personnel judgment.',
  evidenceRef:'signed-source-proof-202611'});
 assert.equal(r.status,400);
 assert.equal(sent.length,0);
});
test('CHUCK action 403, 409 and 503 errors are sanitized',async()=>{
 const {env}=upstream();
 const payload={requestId:UUID(),stage:'DETECTED',
  observation:'Review a verified activity issue before intervention.',
  evidenceRef:'approved-source-note-202611'};
 for(const status of [403,409,503]){
  env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({
   ok:false,error:'PRIVATE_CUSTOMER_CONTACT_EXPOSED'
  },{status});
  const r=await writeOpsToChuck(env,session,payload);
  assert.equal(r.status,status);
  assert(!JSON.stringify(r.body).includes('PRIVATE_CUSTOMER_CONTACT_EXPOSED'));
 }
});
test('successful CHUCK transition is allowlisted, no internal source body escapes',async()=>{
 const {env,sent}=upstream();
 const id='ops-'+UUID(),eventId='ops-event-'+UUID();
 env.CHUCK_DATA_ENGINE.fetch=async req=>{
  sent.push({input:await req.json()});
  return Response.json({ok:true,applied:true,status:'DETECTED',stage:'DETECTED',
   caseId:id,eventId,privateSource:'SECRET_PHONE'});
 };
 const r=await writeOpsToChuck(env,session,{
  requestId:UUID(),stage:'DETECTED',
  scopeKind:'ATL',scopeRef:ATL,category:'COACHING_PLAN',priority:'HIGH',
  observation:'Reviewed approved target pace before follow-through.',
  evidenceRef:'reviewed-source-record-202611'});
 assert.equal(r.status,200);
 assert.equal(r.body.caseId,id);
 assert(!JSON.stringify(r.body).includes('SECRET_PHONE'));
 assert.deepEqual(Object.keys(sent[0].input).sort(),
  ['category','evidenceRef','observation','priority','publicId','requestId',
   'scopeKind','scopeRef','slackMemberId','stage']);
});
