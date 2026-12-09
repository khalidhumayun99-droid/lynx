import test from 'node:test';
import assert from 'node:assert/strict';
import {parseActivityInput,readActivity,activityTotals,activityEditorGuard} from './campaign-activity.ts';
const input={date:'2026-12-09',expectedVersion:1,requestId:'11111111-1111-4111-8111-111111111111',callsMade:50,callsConnected:10,emailsSent:5,repliesReceived:8};
test('four counts only, safe integers, actual launch and no future dates',()=>{
 const parse=x=>parseActivityInput(x,'2026-12-01','2026-12-09');
 assert.deepEqual(parse(input),input);
 for(const patch of [{callsMade:-1},{callsConnected:51},{emailsSent:1.5},{date:'2026-12-10'},{date:'2026-11-30'},{extra:1},{callsMade:'50'},{expectedVersion:-1}])assert.equal(parse({...input,...patch}),null);
 assert.equal(parseActivityInput(input,null,'2026-12-09'),null);
});
test('same date replacement does not double count, replies can originate earlier',()=>{
 const day={callsMade:50,callsConnected:10,emailsSent:5,repliesReceived:8,updatedBy:10,updatedAtUtc:'2026-12-09T00:00:00Z',source:'ATL_MANUAL'};
 const rows=readActivity({'2026-12-09':day});
 assert.deepEqual(activityTotals({...rows,'2026-12-09':{...day,callsMade:60}}),{callsMade:60,callsConnected:10,emailsSent:5,repliesReceived:8});
 assert.throws(()=>readActivity({'2026-12-09':{...day,callsConnected:51}}));
 assert.deepEqual(readActivity(undefined),{});
 assert.match(activityEditorGuard(1,2).sql,/COUNT\(DISTINCT a.user_id\)=1/);
});
