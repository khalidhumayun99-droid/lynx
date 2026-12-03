import test from 'node:test'
import assert from 'node:assert/strict'
import {sumLabels,cohort,clientStats,health,trendSeries,campaignProgress,accountMembership,accountScopeIds,accountDistribution,emptyAccountScope,deliveryOutlook} from '../../features/prototype/story-pm-model.ts'
const d=()=>({ok:true,from:'2026-11-02',to:'2026-11-06',today:'2026-11-06',prior_from:'2026-10-26',prior_to:'2026-10-30',trend_from:'2026-06-01',clients:[{client_id:2001,client_name:'One'},{client_id:2002,client_name:'Two'}],assignments:[],qbos:[{client_id:2001,month:'2026-11',qbos:4,approved_meetings:2,ndas:1,rfqs:1}],prior_qbos:[{client_id:2001,month:'2026-10',qbos:10,approved_meetings:10,ndas:0,rfqs:0}],bookings:[{client_id:2001,booked:8,approved:4,rejected:2}],prior_bookings:[],outcomes:[{client_id:2001,outcome:'Show',n:3},{client_id:2001,outcome:'No Show',n:1},{client_id:2001,outcome:'Cancelled',n:3},{client_id:2001,outcome:'Pending / other',n:1},{client_id:2001,outcome:'Rescheduled',n:2}],prior_outcomes:[],trend:[],campaigns:[{client_id:2001,campaign_id:'A',status:'LIVE'},{client_id:2002,campaign_id:'B',status:'DRAFT'}],tasks:[{client_id:2001,campaign_id:'A',status:'BLOCKED',due_date:'2026-11-05'},{client_id:2001,campaign_id:'A',status:'COMPLETED',due_date:'2026-11-01'},{client_id:2001,campaign_id:'A',status:'CANCELLED',due_date:'2026-11-01'},{client_id:2002,campaign_id:'A',status:'PENDING',due_date:'2026-11-01'}],targets:[{client_id:2001,target_qbos:20,actual:4,version:1},{client_id:2002,target_qbos:null,actual:0,version:0}],target_month:'2026-11',evidence:[],meetings:[],meeting_truncated:false,evidence_truncated:false,excluded_qbos:1})
test('production, booked and scheduled cohorts remain distinct',()=>{
 const s=clientStats(d(),[2001])
 assert.equal(s.current.qbos,4);assert.equal(s.current.booked,8);assert.equal(s.current.pending,2)
 assert.equal(s.current.approvalRate,67);assert.equal(s.current.scheduled,10);assert.equal(s.current.cancellationRate,30);assert.equal(s.current.showRate,75)
 assert.equal(s.current.other,3);assert.equal(s.pace,.8);assert.equal(s.priorPace,2)
 assert.equal(s.change,-60);assert.equal(s.targetActual,4);assert.equal(s.achievement,20)
 assert.equal(s.overdue,1);assert.equal(s.blocked,1);assert.equal(health(s).status,'At risk')
})
test('portfolio target coverage is explicit; zero denominators and zero prior baseline stay unknown',()=>{
 const s=clientStats(d(),[2001,2002]);assert.equal(s.target,null);assert.equal(s.targetCoverage,1)
 const empty=clientStats(d(),[2002]);assert.equal(empty.current.qbos,0);assert.equal(empty.current.approvalRate,null);assert.equal(empty.current.cancellationRate,null);assert.equal(empty.current.showRate,null);assert.equal(empty.change,null)
 const c=cohort([],[],[]);assert.equal(c.approvalRate,null)
})
test('small rate denominators do not trigger health rate alerts; no future/cancelled task inference',()=>{
 const a=d();a.from=a.to='2026-11-06';a.prior_from=a.prior_to='2026-11-05';a.bookings=[{client_id:2001,booked:1,approved:0,rejected:1}];a.outcomes=[{client_id:2001,outcome:'Cancelled',n:1}];a.tasks=[];a.targets=null
 assert.equal(health(clientStats(a,[2001])).status,'Insufficient data')
 const p=campaignProgress(d(),d().campaigns[0]);assert.equal(p.tasks.length,3);assert.equal(p.done,1);assert.equal(p.overdue,1)
})
test('trend fills missing months without inventing attribution',()=>{
 const a=d();a.trend=[{client_id:2001,month:'2026-10',qbos:6,approved_meetings:5,ndas:1,rfqs:0},{client_id:2002,month:'2026-10',qbos:20,approved_meetings:20,ndas:0,rfqs:0}]
 const t=trendSeries(a,2001);assert.equal(t.length,6);assert.equal(t[0].month,'2026-06');assert.equal(t[4].qbos,6);assert.equal(t[5].qbos,0)
})

test('account scope uses canonical current ownership and unique typed hierarchy; shared clients are deduplicated',()=>{
 const a=d()
 a.people=[{user_id:10,role:'ATL'},{user_id:11,role:'ATL'},{user_id:20,role:'TL'},{user_id:21,role:'TL'},{user_id:30,role:'APM'},{user_id:40,role:'COE'}]
 a.assignments=[{client_id:2001,user_id:10,responsibility:'ATL'},{client_id:2001,user_id:11,responsibility:'ATL'},{client_id:2001,user_id:10,responsibility:'ATL'},{client_id:2001,user_id:30,responsibility:'APM'},{client_id:2002,user_id:40,responsibility:'COE'},{client_id:2002,user_id:999,responsibility:'ATL'}]
 a.lines=[{user_id:10,manager_user_id:20,relation_scope:'ATL_TL'},{user_id:11,manager_user_id:20,relation_scope:'ATL_TL'},{user_id:11,manager_user_id:21,relation_scope:'ATL_TL'}]
 assert.deepEqual(accountMembership(a,2001),{atl:[10,11],tl:[20],apm:[30],coe:[]})
 assert.deepEqual(accountScopeIds(a,{...emptyAccountScope(),atl:'10',tl:'20'}),[2001])
 assert.deepEqual(accountScopeIds(a,{...emptyAccountScope(),atl:'unassigned'}),[2002])
 assert.deepEqual(accountScopeIds(a,{...emptyAccountScope(),clients:[2002],atl:'10'}),[])
 assert.deepEqual(accountScopeIds(a,{...emptyAccountScope(),coe:'40'}),[2002])
 assert.deepEqual(accountScopeIds(a,{...emptyAccountScope(),campaign:'LIVE'}),[2001])
 const dist=accountDistribution(a,[2001,2001,2002]);assert.equal(dist.productive,1);assert.equal(dist.zero,1);assert.equal(dist.coverage,50);assert.equal(dist.unassigned,1);assert.equal(dist.concentration,100)
 assert.equal(deliveryOutlook(clientStats(a,[2002])),'No target');a.targets=null;assert.equal(deliveryOutlook(clientStats(a,[2002])),'Not assessed')
})

test('monthly category totals preserve unavailable evidence',()=>{
 const x=[{name:'A',n:3},{name:'A',n:null},{name:'B',n:2}]
 assert.deepEqual(sumLabels(x,r=>r.name,r=>r.n),[{label:'B',value:2},{label:'A',value:null}])
})
