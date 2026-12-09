import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineLayout,timelineTone,timelineStatus,timelineConnector,NODE_WIDTH} from './campaign-timeline-model.ts';
const task=(code,date,status='PENDING')=>({record_id:code,payload:{taskCode:code},due_date:date,status,owner_user_id:1});
const detail=(tasks,workflow={})=>({campaign:{due_date:'2027-01-03',payload:{}},tasks,workflow});
test('timeline uses actual elapsed calendar days across the year boundary and packs collisions',()=>{
 const d=detail([task('PLAN-01','2026-12-24'),task('PLAN-02','2026-12-25'),task('LIST-01','2026-12-27'),task('CONTENT-01','2026-12-29'),task('CONTENT-02','2026-12-29'),task('LAUNCH-01','2027-01-03'),task('REVIEW-02','2027-01-24')]);
 const l=timelineLayout(d,'2026-12-09',1000,1),n=code=>l.nodes.find(t=>t.task.record_id===code);
 assert.equal(l.lanes.length,5);assert.equal(l.nodes.length,7);
 assert.ok(Math.abs((n('REVIEW-02').x-n('PLAN-01').x)/l.scale-31)<1e-8);
 assert.ok(Math.abs((n('LIST-01').x-n('PLAN-01').x)/l.scale-3)<1e-8);
 assert.equal(n('CONTENT-01').x,n('CONTENT-02').x);assert.notEqual(n('CONTENT-01').track,n('CONTENT-02').track);
 assert.notEqual(n('PLAN-01').track,n('PLAN-02').track);
 assert.ok(l.axisWidth>=n('REVIEW-02').x+NODE_WIDTH);
 assert.equal(l.currentX,null);
 assert.ok(l.launchX!==null);
 assert.ok(timelineConnector(n('PLAN-01'),n('CONTENT-01')).startsWith('M '));
});
test('undated and ambiguous checkpoints remain visible without false validation',()=>{
 const a=task('PLAN-01',null,'COMPLETED'),b={...a,record_id:'duplicate'};
 const l=timelineLayout(detail([a,b]),'2026-12-09',600,1);
 assert.equal(l.lanes[0].issues.length,2);assert.equal(l.lanes[0].validated,0);
 assert.equal(l.nodes[0].x,l.undatedX);assert.notEqual(l.nodes[0].track,l.nodes[1].track);
 assert.equal(timelineTone(detail([a]),a,'2026-12-09'),'evidence');
 assert.equal(timelineTone(detail([a],{'PLAN-01':{validated:true}}),a,'2026-12-09'),'complete');
});
test('status precedence preserves blocked and overdue truth',()=>{
 const t=task('LIST-01','2026-12-01','BLOCKED');
 assert.equal(timelineTone(detail([t]),t,'2026-12-09'),'blocked');
 assert.equal(timelineTone(detail([t]),{...t,status:'IN_PROGRESS'},'2026-12-09'),'overdue');
 assert.equal(timelineStatus(detail([t]),{...t,status:'PENDING',due_date:'2026-12-24'},'2026-12-09'),'Pending');
});
