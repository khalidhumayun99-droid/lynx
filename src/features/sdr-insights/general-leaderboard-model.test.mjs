import test from 'node:test'
import assert from 'node:assert/strict'
import {buildGeneralClientReport,clientDailyTrend,measuredPace} from './general-leaderboard-model.ts'

const q=(id,date,kind='Meeting',other={})=>({
 id,achievement_date:date,booked_date:date,record_type:kind==='Meeting'?'Meeting':'NonMeeting',
 qbo:kind,approved:kind==='Meeting'?'Yes':null,
 account:'Example Client A',email:'example@sample.invalid',...other
})
const snapshot={
 asOf:'2026-11-17T06:00:00Z',source:'TEST',demo:false,
 people:[],privacy:{scope:'atl',ownAtl:'Test ATL',crossClusterAggregatesOnly:true},
 dataQuality:{forecastReady:true},
 records:[
  q('a','2026-11-02'),q('b','2026-11-08','NDA'),
  q('c','2026-11-04','RFQ',{account:'Example Client B'}),
  q('d','2026-11-05','Meeting',{approved:'No'}),
  q('e','2026-11-05','Meeting',{approved:null}),
  q('f','2026-10-25','Meeting'),
  q('g','2026-11-07','Meeting',{account:null}),
  q('a','2026-11-02')
 ]
}
test('private client rankings use only eligible unique QBOs and actual scoped records',()=>{
 const r=buildGeneralClientReport(snapshot)
 assert.equal(r.allQbos,4)
 assert.equal(r.unattributed,1)
 assert.equal(r.rows.length,2)
 assert.deepEqual(r.rows.map(v=>[v.rank,v.client,v.total]),[
  [1,'Example Client A',2],[2,'Example Client B',1]
 ])
 assert.equal(r.rows[0].meetings,1)
 assert.equal(r.rows[0].ndas,1)
 assert.equal(r.rows[0].rfqs,0)
 assert.equal(r.rows[0].priorQbos,1)
 assert.equal(r.rows[0].projectedMonthEnd!==null,true)
 assert.equal(r.scope,'atl')
})
test('client QBO timeline does not count rejected meetings',()=>{
 const trend=clientDailyTrend(snapshot,'Example Client A')
 assert(trend.length===14)
 assert.equal(trend.find(x=>x.key==='2026-11-05').qbos,0)
 assert.equal(trend.find(x=>x.key==='2026-11-08').qbos,1)
})
test('per-person working-day pace and forecast are gated by readiness',()=>{
 assert.deepEqual(measuredPace(6,3,20,true),{pacePerDay:2,projectedMonthEnd:40})
 assert.deepEqual(measuredPace(6,3,20,false),{pacePerDay:2,projectedMonthEnd:null})
 assert.deepEqual(measuredPace(3,0,20,true),{pacePerDay:null,projectedMonthEnd:null})
 assert.deepEqual(measuredPace(3,2,20,true),{pacePerDay:1.5,projectedMonthEnd:null})
})
