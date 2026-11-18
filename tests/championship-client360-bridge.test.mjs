import test from 'node:test';
import assert from 'node:assert/strict';
import {projectClient360,readClient360FromChuck}
 from '../src/integrations/lynx-otp/championship-client360.ts';

const COE='U0COE000001',COE2='U0COE000002';
const identity={publicId:'otp-'+COE,slackMemberId:COE};
const date=i=>'2026-11-'+String(i).padStart(2,'0');
const daily=(amount=0)=>Array.from({length:30},(_,i)=>({
 day:date(i+1),verifiedQbos:i===1?amount:0,
 cumulativeVerifiedQbos:i>=1?amount:0
}));
const mix=(meetings=0,nda=0,rfq=0)=>({Meeting:meetings,NDA:nda,RFQ:rfq});
function fixture(opts={}){
 const selected=opts.selected??null;
 const n=opts.points??0;
 return {
  ok:true,readOnly:true,schema:'CHUCK_CLIENT360/v1',
  month:'2026-11',timeZone:'America/Chicago',
  generatedAtUtc:'2026-11-18T14:00:00.000Z',
  subject:{memberId:COE,role:'COE',administrativeRole:'NONE'},
  visibility:'ACCOUNT_OWNER_SCOPED',
  selectedAccount:selected,
  accounts:[{account:'CLIENT_ALPHA',verifiedQbos:n,mix:mix(n),
   rawSourceRows:3,lastVerifiedDate:n?'2026-11-02':null,ownerLine:'COE',
   sourceCoverage:'RAW_SOURCE_ROWS_NOT_EQUIVALENT_TO_VERIFIED_AWARDS'}],
  summary:{verifiedQbos:n,mix:mix(n),status:n?'VERIFIED_ACCOUNT_LINKS':'NO_VERIFIED_LEDGER_AWARDS',
   authorizedAccountCount:1,signedLedgerReconciled:true},
  daily:daily(n),
  momentum:{status:'OBSERVED_CALENDAR_DAYS',last7:0,previous7:0,delta:0},
  contributors:n?[{memberId:'U0SDR000001',name:'Verified Driver',verifiedQbos:n}]:[],
  meetings:selected&&n?[{achievementDate:'2026-11-02',kind:'Meeting',
   company:'CLIENT_ALPHA',prospect:'Prospect Example',
   source:'VERIFIED_QBO_LEDGER',status:'APPROVED_QBO_NOT_ATTENDANCE_PROOF'}]:[],
  repeats:{status:'NO_EXACT_RECURRENCE_SIGNAL',candidates:[],
   automaticallyDuplicate:false},
  opportunity:selected?{
   status:'NO_VERIFIED_LINKAGE',verifiedLinkedOpportunities:0,
   meetingToNda:0,ndaToRfq:0,completeMeetingNdaRfq:0,
   conversionRate:null,unlinkedProgressionInferred:false,examples:[]
  }:{
   status:'SELECT_AUTHORIZED_ACCOUNT',verifiedLinkedOpportunities:null,
   meetingToNda:null,ndaToRfq:null,completeMeetingNdaRfq:null,
   conversionRate:null,unlinkedProgressionInferred:false,examples:[]
  },
  inactivity:selected?{
   status:'THRESHOLD_NOT_APPROVED',thresholdDays:null,
   daysSinceVerifiedQbo:null,lastVerifiedDate:null,alert:false
  }:{
   status:'SELECT_AUTHORIZED_ACCOUNT',thresholdDays:null,
   daysSinceVerifiedQbo:null,lastVerifiedDate:null,alert:false
  },
  sourceCoverage:{freshness:'FRESH',
   lastSuccessfulQfrRefresh:'2026-11-18T13:00:00Z',
   rawUnmatchedAliases:null,missingSignedSourceLinks:null,
   scopeExcludedAwards:null,sourceRowsNotAutomaticallyScored:true},
  issues:[],
  policy:{clientDetailsNeverPublic:true,accountScopesFromCurrentMapping:true,
   unmatchedAliasesNotGuessed:true,recurrenceNotDuplicateProof:true,
   noUnverifiedStageConversion:true,inactivityRequiresReviewedThreshold:true,
   contributorNamesAuthorizedClientScopeOnly:true},
  rawQboRows:[{phone:'SECRET_PHONE',prospect_email:'PRIVATE_PROSPECT_EMAIL'}],
  confidentialNotes:'SENSITIVE_PERSONAL_NOTE'
 };
}
function upstream(raw=fixture()){
 const sent=[];
 const env={LYNX_CHAMPIONSHIP_CLIENT360_ENABLED:'true',
  LYNX_CHAMPIONSHIP_IDENTITY_ENABLED:'true',
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'t'.repeat(48),
  CHUCK_DATA_ENGINE:{fetch:async request=>{
   sent.push({url:request.url,method:request.method,
    token:request.headers.get('x-chuck-insights-token'),
    input:await request.json()});
   return Response.json(raw);
  }}};
 return {env,sent};
}
test('valid empty signed ledger projects a truthful zero and scoped account',()=>{
 const projected=projectClient360(fixture(),identity);
 assert.equal(projected.ok,true);
 assert.equal(projected.readOnly,true);
 assert.equal(projected.summary.verifiedQbos,0);
 assert.equal(projected.accounts[0].rawSourceRows,3);
 assert.equal(projected.summary.status,'NO_VERIFIED_LEDGER_AWARDS');
 assert.equal(projected.opportunity.conversionRate,null);
 assert.equal(projected.inactivity.alert,false);
 assert(!JSON.stringify(projected).includes('SECRET_PHONE'));
 assert(!JSON.stringify(projected).includes('PRIVATE_PROSPECT_EMAIL'));
 assert(!JSON.stringify(projected).includes('SENSITIVE_PERSONAL_NOTE'));
});
test('selected authorized client exposes only allowlisted signed meeting facts',()=>{
 const x=projectClient360(fixture({selected:'CLIENT_ALPHA',points:1}),identity);
 assert.equal(x.selectedAccount,'CLIENT_ALPHA');
 assert.equal(x.summary.verifiedQbos,1);
 assert.equal(x.meetings[0].status,'APPROVED_QBO_NOT_ATTENDANCE_PROOF');
 assert.equal(x.daily[1].verifiedQbos,1);
 assert.equal(x.contributors[0].verifiedQbos,1);
 assert(!JSON.stringify(x).includes('PRIVATE_PROSPECT_EMAIL'));
});
test('cross-role spoof and subject mismatch cannot access private clients',()=>{
 const wrong=fixture();wrong.subject.memberId=COE2;
 assert.throws(()=>projectClient360(wrong,identity));
 const sdr=fixture();sdr.subject.role='SDR';
 assert.throws(()=>projectClient360(sdr,identity));
 const global=fixture();global.visibility='AUTHORIZED_ADMIN_GLOBAL';
 assert.throws(()=>projectClient360(global,identity));
});
test('unscoped account view cannot return any individual meeting details',()=>{
 const leaking=fixture({points:1});
 leaking.meetings.push({achievementDate:date(2),kind:'Meeting',
  prospect:'Confidential',company:'CLIENT_ALPHA',
  source:'VERIFIED_QBO_LEDGER',status:'APPROVED_QBO_NOT_ATTENDANCE_PROOF'});
 assert.throws(()=>projectClient360(leaking,identity));
});
test('unrequested account or nonmember data rejected by allowlisted projection',()=>{
 const b=fixture();b.selectedAccount='CLIENT_BETA';
 assert.throws(()=>projectClient360(b,identity));
 const c=fixture();c.accounts.push({...c.accounts[0],account:'CLIENT_ALPHA'});
 assert.throws(()=>projectClient360(c,identity));
});
test('monthly account totals must reconcile with signed daily points',()=>{
 const x=fixture({selected:'CLIENT_ALPHA',points:1});
 x.daily[1].verifiedQbos=2;
 assert.throws(()=>projectClient360(x,identity));
 const y=fixture();y.summary.verifiedQbos=1;y.summary.mix.Meeting=1;
 assert.throws(()=>projectClient360(y,identity));
});
test('no verified source link may be described as a conversion rate',()=>{
 const x=fixture({selected:'CLIENT_ALPHA'});
 x.opportunity.conversionRate=0.5;
 assert.throws(()=>projectClient360(x,identity));
 const y=fixture({selected:'CLIENT_ALPHA'});
 y.opportunity.meetingToNda=1;
 assert.throws(()=>projectClient360(y,identity));
});
test('approved inactivity threshold cannot be fabricated',()=>{
 const x=fixture({selected:'CLIENT_ALPHA'});
 x.inactivity.status='APPROVED_INACTIVITY_TRIGGERED';
 x.inactivity.alert=true;x.inactivity.thresholdDays=14;
 x.inactivity.daysSinceVerifiedQbo=3;
 assert.throws(()=>projectClient360(x,identity));
});
test('unknown matching prospect names are masked instead of forwarded',()=>{
 const x=fixture({selected:'CLIENT_ALPHA'});
 x.repeats.candidates=[{kind:'PROSPECT_EMAIL_EXACT',
  label:'Prospect group 1',recordCount:2,
  classification:'REVIEW_REQUIRED_NOT_AUTOMATIC_DUPLICATE_OR_REPEAT_PITCH'}];
 x.repeats.status='REVIEW_CANDIDATES';
 const r=projectClient360(x,identity);
 assert.equal(r.repeats.candidates[0].label,'Prospect group 1');
 assert(!JSON.stringify(r).includes('prospect_email'));
});
test('feature flags deny traffic without contacting CHUCK',async()=>{
 const {env,sent}=upstream();
 env.LYNX_CHAMPIONSHIP_CLIENT360_ENABLED='false';
 assert.equal((await readClient360FromChuck(env,identity,{month:'2026-11'})).status,404);
 env.LYNX_CHAMPIONSHIP_CLIENT360_ENABLED='true';
 env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED='false';
 assert.equal((await readClient360FromChuck(env,identity,{month:'2026-11'})).status,404);
 assert.equal(sent.length,0);
});
test('OTP service-bound request contains only trusted session identity/month',async()=>{
 const {env,sent}=upstream();
 const r=await readClient360FromChuck(env,identity,{month:'2026-11'});
 assert.equal(r.status,200);
 assert.deepEqual(Object.keys(sent[0].input).sort(),['month','publicId','slackMemberId']);
 assert.equal(sent[0].method,'POST');
 assert.equal(sent[0].input.slackMemberId,COE);
 assert.equal(sent[0].token,'t'.repeat(48));
});
test('target-specific CHUCK denial does not expose forbidden client names',async()=>{
 const {env}=upstream();
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({
  error:'SECRET_CLIENT_BETA',account:'CLIENT_BETA',ok:false
 },{status:403});
 const r=await readClient360FromChuck(env,identity,{
  month:'2026-11',account:'CLIENT_BETA'});
 assert.equal(r.status,403);
 assert(!JSON.stringify(r.body).includes('CLIENT_BETA'));
 assert(!JSON.stringify(r.body).includes('SECRET_CLIENT_BETA'));
});
test('bad month or spoofed target denied before the service binding',async()=>{
 const {env,sent}=upstream();
 const r=await readClient360FromChuck(env,identity,{month:'2026-13'});
 assert.equal(r.status,400);assert.equal(sent.length,0);
 const r2=await readClient360FromChuck(env,{...identity,slackMemberId:'spoof'},{
  month:'2026-11'});
 assert.equal(r2.status,400);assert.equal(sent.length,0);
});
