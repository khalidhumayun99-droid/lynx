import test from 'node:test'
import assert from 'node:assert/strict'
import {applyMoves,proposeBalance,globalLoad,metrics,performanceTotals,retainedHistory,validCalls} from '../../src/features/prototype/call-allocation-model.ts'
const plan=()=>({ok:true,role:'TL',version:1,standard:350,canEdit:true,canSetDefault:true,warnings:[],clusters:[{id:11,name:'A',override:null,incoming:0,outgoing:0},{id:12,name:'B',override:350,incoming:0,outgoing:0}],people:[{id:21,name:'SDR',home:11,capacity:350,override:null,outsideAssigned:50,external:[]}],accounts:[{id:31,name:'A1',cluster:11,target:100,alloc:{'21':200},editable:true,version:1},{id:32,name:'A2',cluster:11,target:150,alloc:{},editable:true,version:1},{id:33,name:'B1',cluster:12,target:100,alloc:{},editable:true,version:1}]})
test('atomic transfer preserves SDR global workload including external assignments',()=>{
 const p=plan(),rows=applyMoves(p,[{from:31,to:33,sdr:21,calls:75}])
 assert.equal(rows[0].alloc['21'],125);assert.equal(rows[1].alloc['21'],75);assert.equal(globalLoad(p,21),250)
 assert.throws(()=>applyMoves(p,[{from:31,to:33,sdr:21,calls:201}]))
})
test('balance uses same-cluster surplus before unused capacity, never increases global workload past capacity',()=>{
 const p=plan(),moves=proposeBalance(p,11)
 assert.deepEqual(moves,[{from:31,to:32,sdr:21,calls:100},{from:null,to:32,sdr:21,calls:50}])
 assert.equal(metrics(p,11).short,150)
})
test('unknown performance is not fabricated and show rate uses decided outcomes',()=>{
 const x=performanceTotals([{sdrId:21,clientId:31,booked:7,approved:5,nda:2,rfq:1,shows:1,noShows:4,calls:null}]);assert.equal(x.showRate,20);assert.equal(x.calls,null)
})
test('history retains multiple same-day changes and drops only records older than 30 days',()=>{
 const now='2026-12-10T00:00:00Z'
 const out=JSON.parse(retainedHistory([{at:'2026-11-09T00:00:00Z',v:1},{at:'2026-12-09T00:00:00Z',v:2}],{at:now,v:3},now))
 assert.deepEqual(out.map(x=>x.v),[2,3]);assert.equal(validCalls({'21':25}),true);assert.equal(validCalls({'001':25}),false);assert.equal(validCalls({'21':-1}),false)
})
