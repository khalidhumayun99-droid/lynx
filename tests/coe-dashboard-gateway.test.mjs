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
