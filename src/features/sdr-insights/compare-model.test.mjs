import test from 'node:test'
import assert from 'node:assert/strict'
import {rollingWindow,previousWindow,dateRange,workingDays,priorMonthMatchedWorkdays,
 summarizeComparison,summarizeCrossClusterDaily,forecastMonth,groupPace,clientContributors} from './compare-model.ts'
const q=(id,achievement_date,qbo='Meeting',extra={})=>({
 id,achievement_date,qbo,record_type:qbo==='Meeting'?'Meeting':'NonMeeting',
 email:'ava@sample.invalid',account:'Client Alpha',atl:'ATL Alpha',
 team_lead:'TL North',approved:qbo==='Meeting'?'Yes':null,
 verdict:qbo==='Meeting'?'Show':null,...extra,
})
const recent=dateRange('2026-11-01','2026-11-10')
const previous=dateRange('2026-10-22','2026-10-31')
test('ten-day windows include chosen end and never overlap preceding ten days',()=>{
 assert.deepEqual(rollingWindow('2026-11-10',10),recent)
 assert.deepEqual(previousWindow(recent),previous)
 assert.equal(workingDays(recent),7)
 assert.equal(workingDays(previous),7)
})
test('custom dates validate range and form equivalent preceding window',()=>{
 assert.deepEqual(previousWindow(dateRange('2026-10-06','2026-10-20')),{start:'2026-09-21',end:'2026-10-05'})
 assert.throws(()=>dateRange('2026-11-10','2026-11-01'),/start/i)
 assert.throws(()=>dateRange('2026-02-30','2026-03-01'),/invalid/i)
 assert.throws(()=>rollingWindow('2026-11-10',0),/days/i)
})
test('prior-month comparison matches first seven working days, not whole month',()=>{
 assert.deepEqual(priorMonthMatchedWorkdays('2026-11-10'),{
  start:'2026-10-01',end:'2026-10-09',matchedWorkdays:7
 })
})
test('filters ATL and client activity, deduplicates response IDs, never guesses unmapped owner',()=>{
 const rows=[
  q('1','2026-11-01'),q('1','2026-11-01'),
  q('2','2026-11-03','RFQ'),q('3','2026-10-24'),
  q('4','2026-10-26'),q('5','2026-11-04','Meeting',{atl:'ATL Beta'}),
  q('6','2026-11-05','Meeting',{atl:null}),
  q('7','2026-11-10','NDA',{account:'Client Beta'})
 ]
 const s=summarizeComparison(rows,{entity:'atl',value:'ATL Alpha',current:recent,prior:previous})
 assert.equal(s.current.total,3);assert.equal(s.current.meetings,1)
 assert.equal(s.current.ndas,1);assert.equal(s.current.rfqs,1)
 assert.equal(s.prior.total,2);assert.equal(s.change.percent,50)
 const c=summarizeComparison(rows,{entity:'client',value:'Client Beta',current:recent,prior:previous})
 assert.equal(c.current.total,1);assert.equal(c.change.percent,null)
 assert.equal(c.change.direction,'new')
})
test('QBO pace excludes rejected and pending meetings but preserves approval indicators',()=>{
 const rows=[
  q('eligible','2026-11-02'),
  q('rejected','2026-11-03','Meeting',{approved:'No'}),
  q('pending','2026-11-04','Meeting',{approved:''}),
  q('nda','2026-11-05','NDA'),
  q('rfq','2026-11-06','RFQ')
 ]
 const value=summarizeComparison(rows,{entity:'organization',current:recent,prior:previous})
 assert.equal(value.current.total,3)
 assert.equal(value.current.meetings,1)
 assert.equal(value.current.ndas,1)
 assert.equal(value.current.rfqs,1)
 assert.equal(value.current.meetingRejected,1)
 assert.equal(value.current.meetingApprovalUnrecorded,1)
 assert.deepEqual(groupPace(rows,recent,'week').map(x=>x.qbos),[0,3,0])
 assert.equal(clientContributors(rows,recent,previous).items[0].total,3)
})
test('meeting decision and attendance rates exclude NDA/RFQ and reschedules',()=>{
 const rows=[
  q('a','2026-11-02'),
  q('b','2026-11-04','Meeting',{approved:'No',verdict:'No Show'}),
  q('c','2026-11-05','Meeting',{approved:'',verdict:'No Show',event:'Rescheduled'}),
  q('d','2026-11-07','RFQ',{approved:'No'})
 ]
 const s=summarizeComparison(rows,{entity:'organization',current:recent,prior:previous})
 assert.equal(s.current.total,2);assert.equal(s.current.meetingApproved,1)
 assert.equal(s.current.meetingRejected,1);assert.equal(s.current.meetingApprovalUnrecorded,1)
 assert.equal(s.current.approvalRate,50);assert.equal(s.current.showRate,50)
})
test('November forecast uses 7 elapsed, 21 total working days and never invents target',()=>{
 const p=forecastMonth({asOf:'2026-11-10',month:'2026-11',monthToDateQbos:63,sourceFresh:true})
 assert.equal(p.elapsedWorkingDays,7);assert.equal(p.totalWorkingDays,21)
 assert.equal(p.dailyPace,9);assert.equal(p.remainingWorkingDays,14)
 assert.equal(p.projectedTotal,189);assert.equal(p.reason,null)
})
test('stale or insufficient data is explicitly not forecast',()=>{
 const stale=forecastMonth({asOf:'2026-11-10',month:'2026-11',monthToDateQbos:63,sourceFresh:false})
 assert.equal(stale.projectedTotal,null);assert.match(stale.reason,/stale/i)
 const first=forecastMonth({asOf:'2026-11-02',month:'2026-11',monthToDateQbos:2,sourceFresh:true})
 assert.equal(first.projectedTotal,null);assert.match(first.reason,/insufficient/i)
})
test('daily and weekly pace excludes activity outside the selected range',()=>{
 const rows=[q('a','2026-11-02'),q('b','2026-11-04'),q('c','2026-10-25')]
 const daily=groupPace(rows,dateRange('2026-11-01','2026-11-05'),'day')
 assert.deepEqual(daily.map(d=>[d.key,d.qbos]),[
  ['2026-11-01',0],['2026-11-02',1],['2026-11-03',0],['2026-11-04',1],['2026-11-05',0]
 ])
 const weekly=groupPace(rows,recent,'week')
 assert.deepEqual(weekly.map(d=>[d.key,d.qbos]),[
  ['2026-10-26',0],['2026-11-02',2],['2026-11-09',0]
 ])
})
test('top clients show share and prior counts without claiming unknown ownership',()=>{
 const rows=[
  q('a','2026-11-01','Meeting',{account:'Client One'}),
  q('b','2026-11-02','NDA',{account:'Client One'}),
  q('c','2026-11-03','RFQ',{account:'Client Two'}),
  q('d','2026-10-25','Meeting',{account:'Client One'}),
  q('e','2026-11-03','Meeting',{account:null})
 ]
 const r=clientContributors(rows,recent,previous)
 assert.deepEqual(r.items.map(c=>[c.client,c.total,c.prior,c.sharePercent,c.changePercent]),[
  ['Client One',2,1,50,100],['Client Two',1,0,25,null]
 ])
 assert.equal(r.unattributed,1)
})

test('cross-cluster metrics use anonymous CHUCK daily totals, never rows or client identities',()=>{
 const daily=[
  {atl:'ATL South',date:'2026-10-25',eligibleQbos:1,meetings:0,ndas:0,rfqs:1},
  {atl:'ATL South',date:'2026-11-05',eligibleQbos:1,meetings:1,ndas:0,rfqs:0},
  {atl:'ATL South',date:'2026-11-06',eligibleQbos:1,meetings:0,ndas:1,rfqs:0},
  {atl:'ATL North',date:'2026-11-07',eligibleQbos:8,meetings:8,ndas:0,rfqs:0},
 ]
 const result=summarizeCrossClusterDaily(daily,'ATL South',recent,previous)
 assert.equal(result.current.total,2)
 assert.equal(result.prior.total,1)
 assert.equal(result.current.meetings,1)
 assert.equal(result.current.ndas,1)
 assert.equal(result.change.percent,100)
 assert.equal(result.current.pacePerWorkingDay,0.29)
 assert.equal(result.current.showRate,null)
 assert.equal(result.current.approvalRate,null)
})
