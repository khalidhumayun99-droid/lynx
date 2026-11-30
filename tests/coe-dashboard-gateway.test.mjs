import {mergeAccountInsights,rankAccounts} from '../src/features/coe-dashboard/account-insights.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {handleCoeDashboard,isAccountDashboardResponse,hasCoeDashboardAccess} from '../src/integrations/coe-dashboard/gateway.ts'
test('dashboard rejects non-POST and missing/foreign origin and absent OTP',async()=>{
 const url='https://lynx.example/api/coe-dashboard'
 assert.equal((await handleCoeDashboard(new Request(url),{})).status,405)
 assert.equal((await handleCoeDashboard(new Request(url,{method:'POST'}),{})).status,403)
 assert.equal((await handleCoeDashboard(new Request(url,{method:'POST',headers:{Origin:'https://lynx.example'}}),{})).status,403)
})

test('gateway accepts only assigned-account analytics and rejects legacy or broader QBO fields',()=>{
 const v={ok:true,schema:'CHUCK_COE_DASHBOARD/v2',qboScope:'assigned-accounts-only',readOnly:true,days:[],members:[{id:1,accountQbos:2}],clients:[{id:4,accountQbos:2}],campaigns:[],totals:{accountQbos:2},accuracy:{selectedWorkbooks:0},definitions:{qbos:'assigned accounts only'}};
 assert.equal(isAccountDashboardResponse(v),true);
 assert.equal(isAccountDashboardResponse({...v,schema:'CHUCK_COE_DASHBOARD/v1'}),false);
 assert.equal(isAccountDashboardResponse({...v,totals:{...v.totals,totalQbos:100}}),false);
 assert.equal(isAccountDashboardResponse({...v,accuracy:{eligibleQbos:100}}),false);
 assert.equal(isAccountDashboardResponse({...v,members:[{accountQbos:2,traceableQbos:1}]}),false);
 assert.equal(isAccountDashboardResponse({...v,days:[{accountQbos:2}]}),false);
});

test('verified account research is separate from allowed portfolio QBO numbers',()=>{
 const v={ok:true,schema:'CHUCK_COE_DASHBOARD/v2',qboScope:'assigned-accounts-only',readOnly:true,days:[],members:[],clients:[],campaigns:[],totals:{accountQbos:0},accuracy:{selectedWorkbooks:1},definitions:{qbos:'assigned accounts only'},accountResearch:[{id:4,name:'A',sheets:1,contacts:9,newContacts:4,domains:3,newDomains:2}]};
 assert.equal(isAccountDashboardResponse(v),true);
 assert.equal(isAccountDashboardResponse({...v,accountResearch:[{...v.accountResearch[0],accountQbos:999}]}),false);
 assert.equal(isAccountDashboardResponse({...v,accountResearch:[v.accountResearch[0],v.accountResearch[0]]}),false);
 assert.equal(isAccountDashboardResponse({...v,accountResearch:[{...v.accountResearch[0],domains:-1}]}),false);
});

test('account insight merge keeps unassigned QBOs unavailable and ranks numerically',()=>{
 const r=[{id:1,name:'A',sheets:1,contacts:50,newContacts:30,domains:8,newDomains:4},{id:2,name:'B',sheets:2,contacts:100,newContacts:40,domains:12,newDomains:7}];
 const a=[{id:1,name:'A',accountOwnerId:1,accountOwnerName:'One',accountQbos:3},{id:3,name:'C',accountOwnerId:2,accountOwnerName:'Two',accountQbos:0}];
 const merged=mergeAccountInsights(r,a);
 assert.equal(merged.find(x=>x.id===2).accountQbos,null);
 assert.equal(merged.find(x=>x.id===3).contacts,0);
 assert.equal(merged.find(x=>x.id===1).contacts,50);
 assert.deepEqual(rankAccounts(merged,'contacts').map(x=>x.id),[2,1,3]);
 assert.deepEqual(rankAccounts(merged,'accountQbos').map(x=>x.id),[1,3,2]);
});

import {presetRange,comparisonRange,periodDays,delta,scopeComparable} from '../src/features/coe-dashboard/executive-metrics.ts'
test('executive date presets compare elapsed calendar periods and preserve custom dates',()=>{
 assert.deepEqual(presetRange('month','2026-11-30'),['2026-11-01','2026-11-30'])
 assert.deepEqual(presetRange('lastMonth','2026-11-30'),['2026-10-01','2026-10-31'])
 assert.deepEqual(comparisonRange('auto','month',['2026-11-01','2026-11-30'],['','']),['2026-10-01','2026-10-30'])
 assert.deepEqual(comparisonRange('auto','month',['2026-03-01','2026-03-31'],['','']),['2026-02-01','2026-02-28'])
 assert.deepEqual(comparisonRange('previous','lastWeek',['2026-11-22','2026-11-28'],['','']),['2026-11-15','2026-11-21'])
 assert.equal(periodDays(['2026-11-22','2026-11-28']),7)
 assert.deepEqual(delta(6,0),{absolute:6,percent:null})
 assert.equal(scopeComparable({periodWorkbooks:31,periodWorkbooksWithVerifiedClient:31},{periodWorkbooks:34,periodWorkbooksWithVerifiedClient:4},true,false),false)
})
test('gateway validates trend buckets and nested comparison without allowing broader QBO fields',()=>{
 const b={start:'2026-11-22',end:'2026-11-22',sheets:1,contacts:4,newContacts:3,domains:3,newDomains:2,accounts:1,linkedWorkbooks:1,accountQbos:2}
 const v={ok:true,schema:'CHUCK_COE_DASHBOARD/v2',qboScope:'assigned-accounts-only',readOnly:true,start:b.start,end:b.end,days:[],members:[],clients:[],campaigns:[],totals:{accountQbos:2},accuracy:{selectedWorkbooks:1},trends:{daily:[b],weekly:[b],monthly:[b]}}
 assert.equal(isAccountDashboardResponse(v),true)
 assert.equal(isAccountDashboardResponse({...v,comparison:v}),true)
 assert.equal(isAccountDashboardResponse({...v,comparison:{...v,comparison:v}}),false)
 assert.equal(isAccountDashboardResponse({...v,comparison:{...v,totals:{totalQbos:999}}}),false)
 assert.equal(isAccountDashboardResponse({...v,trends:{...v.trends,weekly:[{...b,accountQbos:-1}]}}),false)
 assert.equal(isAccountDashboardResponse({...v,trends:{...v.trends,weekly:[{...b,allQbos:999}]}}),false)
})

import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
test('COE gateway verifies current COE team or Admin access and session before calling CHUCK',async()=>{
 const db=new DatabaseSync(':memory:'),now=Date.now(),token='A'.repeat(43),hash=createHash('sha256').update(token).digest('hex')
 try{
  db.exec("CREATE TABLE lynx_otp_sessions(token_hash TEXT,public_id TEXT,revoked_ms INTEGER,created_ms INTEGER,idle_expires_ms INTEGER,absolute_expires_ms INTEGER);CREATE TABLE lynx_otp_identities(public_id TEXT,slack_member_id TEXT,display_name TEXT,role TEXT,active INTEGER,verified_at_utc TEXT,verified_by TEXT);CREATE TABLE lynx_otp_access_grants(public_id TEXT,permission TEXT,revoked_at_utc TEXT);CREATE TABLE org_people(member_id TEXT,active INTEGER,role TEXT,team TEXT);CREATE TABLE user_registry(slack_member_id TEXT,user_id INTEGER,operational_active INTEGER,primary_role_code TEXT,operational_team TEXT)")
  db.prepare("INSERT INTO lynx_otp_sessions VALUES(?,'employee',NULL,?,?,?)").run(hash,now-1000,now+60000,now+120000)
  db.exec("INSERT INTO lynx_otp_identities VALUES('employee','U_TEST','Synthetic Admin','management',1,'2026-11-01','verified');INSERT INTO lynx_otp_access_grants VALUES('employee','lynx.admin',NULL);INSERT INTO org_people VALUES('U_TEST',1,'SDR','SDR');INSERT INTO user_registry VALUES('U_TEST',1,1,'SDR','SDR')")
  let upstream=0
  const b={start:'2026-11-22',end:'2026-11-22',sheets:1,contacts:4,newContacts:3,domains:3,newDomains:2,accounts:1,linkedWorkbooks:1,accountQbos:2}
  const payload={ok:true,schema:'CHUCK_COE_DASHBOARD/v2',qboScope:'assigned-accounts-only',readOnly:true,start:b.start,end:b.end,filters:{ownerId:null,clientId:null},days:[],members:[],clients:[],campaigns:[],totals:{accountQbos:2},accuracy:{selectedWorkbooks:1},trends:{daily:[b],weekly:[b],monthly:[b]}}
  const env={LYNX_SLACK_OTP_ENABLED:'true',LYNX_OTP_HASH_SECRET:'test-secret-'.repeat(4),LYNX_OTP_DISPATCH_TOKEN:'test-dispatch-'.repeat(4),LYNX_OTP_RATE_LIMITER:{limit:async()=>({success:true})},CHUCK_OTP_DELIVERY:{fetch:async()=>new Response(null,{status:200})},CHUCK_INSIGHTS_INTERNAL_TOKEN:'test-insights-'.repeat(4),CHUCK_DATA_ENGINE:{fetch:async r=>{upstream++;const p=await r.json();assert.equal(p.sessionHash,hash);assert.equal(p.executive,true);return Response.json(payload)}},injcoedb:{prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)??null}}}}}}}
  const request=()=>new Request('https://lynx.example/api/coe-dashboard',{method:'POST',headers:{Origin:'https://lynx.example','Content-Type':'application/json',Cookie:'__Host-lynx-otp='+token},body:JSON.stringify({start:b.start,end:b.end,ownerId:null,clientId:null})})
  assert.equal(await hasCoeDashboardAccess(env,hash,now),true)
  assert.equal((await handleCoeDashboard(request(),env)).status,200)
  assert.equal(upstream,1)
  db.exec("UPDATE lynx_otp_access_grants SET revoked_at_utc='revoked'")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE lynx_otp_access_grants SET revoked_at_utc=NULL,permission='lynx.read_all'")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE lynx_otp_access_grants SET permission='lynx.admin';UPDATE user_registry SET operational_active=0")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE user_registry SET operational_active=1;UPDATE org_people SET active=0")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE org_people SET active=1;UPDATE lynx_otp_identities SET verified_by=''")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE lynx_otp_identities SET verified_by='verified';UPDATE lynx_otp_sessions SET revoked_ms=1")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  assert.equal(upstream,1)
  db.exec("UPDATE lynx_otp_sessions SET revoked_ms=NULL;DELETE FROM lynx_otp_access_grants")
  for(const role of ['COE','COE_ATL','COE_TL']){
   db.prepare("UPDATE org_people SET role=?,team='COE'").run(role)
   db.prepare("UPDATE user_registry SET primary_role_code=?,operational_team='COE'").run(role)
   assert.equal(await hasCoeDashboardAccess(env,hash,now),true)
   assert.equal((await handleCoeDashboard(request(),env)).status,200)
  }
  assert.equal(upstream,4)
  db.exec("UPDATE user_registry SET operational_active=0")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE user_registry SET operational_active=1;UPDATE org_people SET active=0")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE org_people SET active=1;UPDATE lynx_otp_identities SET verified_by=''")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE lynx_otp_identities SET verified_by='verified';UPDATE lynx_otp_sessions SET revoked_ms=1")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE lynx_otp_sessions SET revoked_ms=NULL;UPDATE org_people SET role='SDR',team='SDR';UPDATE user_registry SET primary_role_code='SDR',operational_team='SDR'")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  db.exec("UPDATE org_people SET role='COE';UPDATE user_registry SET primary_role_code='COE'")
  assert.equal((await handleCoeDashboard(request(),env)).status,403)
  assert.equal(upstream,4)
 }finally{db.close()}
})

import {sortRanking,nextRanking,qboDistribution} from '../src/features/coe-dashboard/ranking.ts'
test('local rankings are numeric, stable, immutable and leave unavailable values last in both directions',()=>{
 const input=[{name:'A',n:1200},{name:'B',n:20},{name:'C',n:null},{name:'D',n:0},{name:'E',n:-5},{name:'F',n:20},{name:'G',n:NaN}]
 assert.deepEqual(sortRanking(input,r=>r.n,'desc',r=>r.name).map(r=>r.name),['A','B','F','D','E','C','G'])
 assert.deepEqual(sortRanking(input,r=>r.n,'asc',r=>r.name).map(r=>r.name),['E','D','B','F','A','C','G'])
 assert.deepEqual(input.map(r=>r.name),['A','B','C','D','E','F','G'])
 assert.deepEqual(nextRanking({column:3,direction:'desc'},3),{column:3,direction:'asc'})
 assert.deepEqual(nextRanking({column:3,direction:'asc'},8),{column:8,direction:'desc'})
 assert.deepEqual(rankAccounts(mergeAccountInsights([{id:1,name:'Missing',sheets:1,contacts:3,newContacts:1,domains:1,newDomains:1}],[{id:2,name:'Zero',accountOwnerId:1,accountOwnerName:'One',accountQbos:0},{id:3,name:'Ten',accountOwnerId:2,accountOwnerName:'Two',accountQbos:10}]),'accountQbos','asc').map(r=>r.id),[2,3,1])
})
test('QBO distribution groups only existing assigned account rows and handles zero or missing baseline',()=>{
 const account=(id,owner,count)=>({id,accountOwnerId:owner,accountOwnerName:'Owner '+owner,accountQbos:count})
 const now=[account(1,1,10),account(2,1,5),account(3,2,5),account(4,3,0)]
 const before=[account(1,1,4),account(2,1,6),account(3,2,0)]
 const rows=qboDistribution(now,before)
 assert.deepEqual(rows.map(r=>[r.id,r.current,r.previous,r.change,r.growth,r.share]),[[1,15,10,5,50,75],[2,5,0,5,null,25],[3,0,null,null,null,0]])
 assert.equal(rows.reduce((n,r)=>n+r.current,0),20)
 assert.ok(qboDistribution(now).every(r=>r.previous===null&&r.change===null&&r.growth===null))
 assert.equal(qboDistribution([account(1,1,0)])[0].share,null)
})
