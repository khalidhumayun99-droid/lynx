import test from 'node:test'
import assert from 'node:assert/strict'
import {comparisonPair,expandDaily,recordDaily,plotSeries,matchedComparison,sumLabels,countLabels,sumDaily} from '../../features/story-g2/analytics-model.ts'
const r={from:'2026-12-01',to:'2026-12-03'}
test('calendar-month comparisons never extend the current month into future days',()=>{
 assert.deepEqual(comparisonPair('month',r,'2026-12-03'),{current:r,previous:{from:'2026-11-01',to:'2026-11-30'}})
 assert.deepEqual(comparisonPair('last',r,'2027-01-02'),{current:{from:'2026-12-01',to:'2026-12-31'},previous:{from:'2026-11-01',to:'2026-11-30'}})
 assert.deepEqual(comparisonPair('month',r,'2024-03-01').previous,{from:'2024-02-01',to:'2024-02-29'})
 assert.deepEqual(comparisonPair('selected',r,'2026-12-03').previous,{from:'2026-11-28',to:'2026-11-30'})
 assert.equal(comparisonPair('selected',{...r,to:'2026-12-04'},'2026-12-03'),null)
})
test('only verified sparse daily totals can be expanded to zero days',()=>{
 const a=expandDaily([{day:r.from,total:2},{day:r.to,total:3}],r)
 assert.deepEqual(a.map(x=>x.value),[2,0,3])
 assert.equal(sumDaily(a),5)
 for(const x of [null,{},[{day:r.from,total:null}],[{day:r.from,total:-1}],[{day:r.from,total:2},{day:r.from,total:3}],[{day:'2026-12-04',total:4}]])assert.equal(expandDaily(x,r),null)
 assert.deepEqual(recordDaily([{date:r.from},{date:r.to},{date:'2026-12-04'}],r,x=>x.date),[{day:r.from,value:1},{day:'2026-12-02',value:0},{day:r.to,value:1}])
})
test('matched periods use equal elapsed days and retain actual chart lengths',()=>{
 const a=expandDaily([{day:r.from,total:2},{day:r.to,total:3}],r)
 const b=expandDaily([{day:'2026-11-01',total:4},{day:'2026-11-04',total:90}],{from:'2026-11-01',to:'2026-11-30'})
 assert.deepEqual(matchedComparison(a,b),{elapsed:3,current:5,previous:4,change:25})
 assert.equal(matchedComparison(a,expandDaily([],r)).change,null)
 assert.deepEqual(plotSeries(a,true).map(p=>p.value),[0,2,2,5]);assert.deepEqual(plotSeries(a,false).map(p=>p.value),[2,0,3]);assert.equal(plotSeries(a,true).at(-1).day,r.to)
})
test('categories preserve missing values rather than implying zero',()=>{
 const x=[{name:'A',n:3},{name:'A',n:null},{name:'B',n:2}]
 assert.deepEqual(sumLabels(x,r=>r.name,r=>r.n),[{label:'B',value:2},{label:'A',value:null}])
 assert.deepEqual(countLabels([{v:null},{v:'Approved'}],r=>r.v),[{label:'Approved',value:1},{label:'Not recorded',value:1}])
})
