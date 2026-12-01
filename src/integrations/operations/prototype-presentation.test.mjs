import test from 'node:test'
import assert from 'node:assert/strict'
import {stageProgress,nextStep,percentage,monthSeries,clockLabel,weekAgenda} from '../../features/prototype/presentation.ts'
test('stage progress distinguishes unrecorded, complete, blocked and open without asserting a campaign is live',()=>{
 const tasks=[{record_id:'a',stage:'Planning',status:'COMPLETED',due_date:'2026-12-01'},{record_id:'b',stage:'Prospect List',status:'BLOCKED',due_date:'2026-12-02'},{record_id:'c',stage:'Content',status:'PENDING',due_date:null}]
 const stages=stageProgress(tasks)
 assert.deepEqual(stages.map(s=>s.state),['complete','blocked','open','not recorded','not recorded','not recorded'])
 assert.equal(nextStep(tasks).record_id,'b')
 assert.equal(nextStep(tasks.filter(t=>t.status==='COMPLETED')),undefined)
 assert.equal(percentage(0,0),null);assert.equal(percentage(3,4),75)
})
test('monthly chart preserves empty months, sums source counts and includes partial boundary months',()=>{
 const r=monthSeries('2026-09-21','2026-12-01',[{month:'2026-09',qbos:3,approved_meetings:1,ndas:1,rfqs:1},{month:'2026-09',qbos:2,approved_meetings:2,ndas:0,rfqs:0},{month:'2026-12',qbos:1,approved_meetings:0,ndas:0,rfqs:1}])
 assert.deepEqual(r.map(x=>x.qbos),[5,0,0,1])
 assert.deepEqual(r.map(x=>x.approved_meetings),[3,0,0,0])
 assert.equal(clockLabel('00:00'),'12:00 AM');assert.equal(clockLabel('12:00'),'12:00 PM');assert.equal(clockLabel('16:05'),'4:05 PM');assert.equal(clockLabel(null),'Time not recorded')
 const days=weekAgenda('2026-12-29',[{next_due:'2027-01-01'},{next_due:null}])
 assert.equal(days.length,7);assert.equal(days[3].items.length,1);assert.equal(days[6].date,'2027-01-04')
})
