import test from 'node:test'
import assert from 'node:assert/strict'
import {summarizeSdr,buildInsightsOverview,normalizeApproval,normalizeMeetingOutcome,weeklyTrend} from './model.ts'

const people=[
 {id:'sdr-ava',name:'Ava Test',email:'AVA@EXAMPLE.test',atl:'ATL Example Alpha',active:true},
 {id:'sdr-raj',name:'Raj Test',email:'raj@example.test',atl:'ATL Example Beta',active:true},
]
const mk=(id,email,achievementDate,qbo='Meeting',extra={})=>({
 id,email,achievement_date:achievementDate,actual_date:achievementDate,
 qbo,record_type:qbo==='Meeting'?'Meeting':'NonMeeting',account:'Example Client',
 company_name:'Example Manufacturing',prospect_name:'Example Prospect',
 approved:'Yes',verdict:'Show',event:'',call_summary:'Fictional conversation summary',
 ...extra,
})
test('approval decisions distinguish approved rejected and unrecorded',()=>{
 assert.equal(normalizeApproval('Yes'),'approved')
 assert.equal(normalizeApproval('NO'),'rejected')
 assert.equal(normalizeApproval('Rejected'),'rejected')
 assert.equal(normalizeApproval(''),'unrecorded')
 assert.equal(normalizeApproval(null),'unrecorded')
})
test('cancelled and rescheduled are distinct from attendance; future results are not counted',()=>{
 assert.equal(normalizeMeetingOutcome('Cancelled',''),'cancelled')
 assert.equal(normalizeMeetingOutcome('No Show','Rescheduled'),'rescheduled')
 assert.equal(normalizeMeetingOutcome('No Show','', '2026-11-12','2026-11-10'),'unresolved')
 assert.equal(normalizeMeetingOutcome('No Show','', '2026-11-09','2026-11-10'),'no_show')
 assert.equal(normalizeMeetingOutcome('Show','', '2026-11-09','2026-11-10'),'show')
})
test('SDR profile deduplicates response ids and filters by achievement date and stable email',()=>{
 const records=[
  mk('101','ava@example.test','2026-11-04'),
  mk('101','ava@example.test','2026-11-04'),
  mk('102','AVA@EXAMPLE.TEST','2026-11-06','Meeting',{approved:'No',verdict:'Cancelled'}),
  mk('103','ava@example.test','2026-11-08','RFQ',{approved:null}),
  mk('104','ava@example.test','2026-10-30'),
  mk('105','raj@example.test','2026-11-05'),
 ]
 const s=summarizeSdr(people[0],records,'2026-11','2026-11-10')
 assert.equal(s.total,2);assert.equal(s.meetings,1);assert.equal(s.rfqs,1)
 assert.equal(s.approved,1);assert.equal(s.rejected,1);assert.equal(s.unrecorded,0)
 assert.equal(s.approvalRate,50);assert.equal(s.showRate,100)
 assert.deepEqual(s.responseIds,['103','102','101'])
})
test('meeting dates are shown from actual_date but QBO credit is based on achievement_date',()=>{
 const s=summarizeSdr(people[0],[mk('201','ava@example.test','2026-11-04','Meeting',{actual_date:'2026-12-02',verdict:'No Show',approved:'Yes'})],'2026-11','2026-11-10')
 assert.equal(s.total,1);assert.equal(s.meetings,1);assert.equal(s.showRate,null)
 assert.equal(s.scheduledFuture,1)
})
test('company overview never silently assigns unmapped email or invents target',()=>{
 const items=[
 mk('301','ava@example.test','2026-11-01'),
 mk('302','raj@example.test','2026-11-02','NDA'),
 mk('303','unmapped@example.test','2026-11-03'),
 ]
 const x=buildInsightsOverview(people,items,'2026-11','2026-11-10')
 assert.equal(x.totalQbo,3);assert.equal(x.unattributed,1);assert.equal(x.sdrs.length,2)
 assert.equal(x.sdrs[0].target,null);assert.equal(x.sdrs[0].paceToTarget,null)
 assert.equal(x.meetings,2);assert.equal(x.ndas,1)
})
test('weekly trend includes zero-activity weeks and only the specified achievement month',()=>{
 const x=weeklyTrend([mk('401','ava@example.test','2026-11-04'),mk('402','ava@example.test','2026-11-05'),mk('403','raj@example.test','2026-10-22')],'2026-11')
 assert.equal(x.reduce((sum,w)=>sum+w.count,0),2)
 assert.ok(x.some(w=>w.count===0))
 assert.deepEqual(x.map(w=>w.label),['01–07','08–14','15–21','22–28','29–30'])
})

test('meeting approval rate excludes NDA and RFQ rows even when those source fields have values',()=>{
 const records=[
  mk('501','ava@example.test','2026-11-01','Meeting',{approved:'Yes'}),
  mk('502','ava@example.test','2026-11-02','Meeting',{approved:'No'}),
  mk('503','ava@example.test','2026-11-03','RFQ',{approved:'No'}),
  mk('504','ava@example.test','2026-11-03','NDA',{approved:'Yes'}),
 ]
 const s=summarizeSdr(people[0],records,'2026-11','2026-11-10')
 assert.equal(s.total,3)
 assert.equal(s.approved,1)
 assert.equal(s.rejected,1)
 assert.equal(s.unrecorded,0)
 assert.equal(s.approvalRate,50)
})

test('QBO production and weekly trends exclude rejected and pending meetings',()=>{
 const records=[
  mk('601','ava@example.test','2026-11-02','Meeting',{approved:'Yes'}),
  mk('602','ava@example.test','2026-11-03','Meeting',{approved:'No'}),
  mk('603','ava@example.test','2026-11-04','Meeting',{approved:''}),
  mk('604','ava@example.test','2026-11-05','NDA')
 ]
 const result=buildInsightsOverview(people,records,'2026-11','2026-11-10')
 assert.equal(result.totalQbo,2)
 assert.equal(result.meetings,1)
 assert.equal(result.ndas,1)
 assert.equal(result.approved,1)
 assert.equal(result.rejected,1)
 assert.equal(result.unrecorded,1)
 assert.equal(weeklyTrend(records,'2026-11').reduce((n,w)=>n+w.count,0),2)
})
