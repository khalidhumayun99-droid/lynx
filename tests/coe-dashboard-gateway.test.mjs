import {mergeAccountInsights,rankAccounts} from '../src/features/coe-dashboard/account-insights.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {handleCoeDashboard,isAccountDashboardResponse} from '../src/integrations/coe-dashboard/gateway.ts'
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
