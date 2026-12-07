import test from 'node:test'
import assert from 'node:assert/strict'
import {buildClientCanvas,layoutDates,snapshotTasks,taskOverdue,CANVAS_LIMIT} from '../../features/prototype/story-client-canvas-model.ts'
const d=()=>({from:'2026-12-01',to:'2026-12-04',meeting_from:'2026-12-04',meeting_to:'2026-12-04',evidence_truncated:false,meeting_truncated:false,
 evidence:[{response_id:101,client_id:2002,company:'Prospect',qbo:'Meeting',booked_date:'2026-11-27',achievement_date:'2026-12-02',eligible:1,approval:'Approved'},{response_id:102,client_id:2002,company:'Pending',qbo:'Meeting',achievement_date:'2026-12-03',eligible:0},{response_id:201,client_id:2003,company:'Other client',qbo:'Meeting',achievement_date:'2026-12-03',eligible:1}],
 meetings:[{client_id:2002,response_id:101,date_ct:'2026-12-04',time_ct:'10:00',company:'Prospect',pm:'PM name',approval:'Approved',outcome:'Pending / other'},{client_id:2002,response_id:103,date_ct:'2026-12-05',company:'Outside meeting period'}],
 campaigns:[{client_id:2002,campaign_id:'2002-01-12-2026',title:'Current campaign',status:'DRAFT',created_at:'2026-12-01T10:00:00Z',due_date:'2026-12-21',owner:'Campaign owner'},{client_id:2002,campaign_id:'old',title:'Old open campaign',status:'LIVE',created_at:'2026-11-01',due_date:null},{client_id:2002,campaign_id:'closed',status:'CLOSED',created_at:'2026-11-01'},{client_id:2002,campaign_id:'archive',status:'ARCHIVED',created_at:'2026-12-02'}],
 tasks:[{client_id:2002,campaign_id:'2002-01-12-2026',record_id:'one',title:'Research',owner:'COE name',status:'COMPLETED',due_date:'2026-11-24',stage:'Research'},{client_id:2002,campaign_id:'2002-01-12-2026',record_id:'two',title:'Approve',owner:null,status:'PENDING',due_date:'2026-12-01'},{client_id:2003,campaign_id:'2002-01-12-2026',record_id:'other',title:'Other client task',owner:'Other owner',status:'PENDING'}],
 workbooks:[{client_id:2002,workbook_id:1,processed_at:'2026-12-04T20:00:00Z',workbook_name:'Workbook',total_rows:200},{client_id:2003,workbook_id:2,processed_at:'2026-12-03',workbook_name:'Other workbook'}]})
test('canvas projects only scoped real evidence and preserves distinct date semantics',()=>{
 const a=buildClientCanvas(d(),2002);assert.equal(a.total,5)
 assert.equal(a.events.find(e=>e.id==='meeting:101').dateLabel,'Scheduled date (CT)')
 assert.equal(a.events.find(e=>e.id==='qbo:101').date,'2026-12-02')
 assert.equal(a.events.find(e=>e.id==='campaign:old').date,null)
 assert.equal(a.events.find(e=>e.kind==='research').dateLabel,'Processed date (UTC)')
 assert.ok(!a.events.some(e=>/Other client|Outside meeting period|Pending$/.test(e.title)))
 const tasks=snapshotTasks(d(),2002,'2002-01-12-2026');assert.equal(tasks.length,2);assert.equal(tasks[0].owner,'COE name');assert.equal(tasks[1].owner,'Unassigned')
 assert.equal(taskOverdue({status:'COMPLETED',due_date:'2026-11-24'},'2026-12-04'),false)
 assert.equal(taskOverdue({status:'PENDING',due_date:'2026-12-01'},'2026-12-04'),true)
})
test('layout orders dates and separates same-date cards, with explicit bounded result coverage',()=>{
 const a=d();a.evidence=Array.from({length:100},(_,i)=>({client_id:2002,response_id:i+1000,company:'Recorded prospect '+i,qbo:'Meeting',eligible:1,approval:'Approved',achievement_date:'2026-12-03'}));a.workbooks=null;a.meeting_truncated=true;a.evidence_truncated=true
 const b=buildClientCanvas(a,2002);assert.equal(b.events.length,CANVAS_LIMIT);assert.equal(b.truncated,true);assert.equal(b.warnings.length,3)
 const l=layoutDates([{date:'2026-12-02'},{date:'2026-12-01'},{date:'2026-12-02'},{date:null}],236,142,112)
 assert.deepEqual(l.days,['2026-12-01','2026-12-02',null]);assert.equal(l.points[0].x,l.points[2].x);assert.ok(l.points[2].y-l.points[0].y>=142)
})
