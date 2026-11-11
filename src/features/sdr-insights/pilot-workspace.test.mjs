import test from 'node:test'
import assert from 'node:assert/strict'
import {demoSnapshot} from './demo.ts'
import {resolvePilotCode,scopedSampleSnapshot,sampleClusterDaily} from './pilot-workspace.ts'

test('four exact pilot codes select intended Admin/TL or ATL cluster',()=>{
 assert.deepEqual(resolvePilotCode('ADMIN@CHUCK'),{role:'admin',label:'Admin / TL'})
 assert.deepEqual(resolvePilotCode('KP@CHUCK'),{role:'atl',atl:'Karan P'})
 assert.deepEqual(resolvePilotCode('KH@CHUCK'),{role:'atl',atl:'Karan H'})
 assert.deepEqual(resolvePilotCode('BED@CHUCK'),{role:'atl',atl:'Bedavyas'})
 for(const value of ['','BAD@CHUCK','KP@CHUCK ','kp@chuck','UNKNOWN'])assert.equal(resolvePilotCode(value),null)
})
test('admin pilot sees only fictional sample but all three sample clusters',()=>{
 const scope=resolvePilotCode('ADMIN@CHUCK')
 const snapshot=scopedSampleSnapshot(demoSnapshot,scope)
 assert.equal(snapshot.demo,true)
 assert.equal(snapshot.source,'FICTIONAL SAMPLE / NOT CHUCK D1')
 assert.equal(snapshot.privacy?.scope,'admin')
 assert.deepEqual([...new Set(snapshot.people.map(x=>x.atl))].sort(),['Bedavyas','Karan H','Karan P'].sort())
 assert.equal(snapshot.records.length,demoSnapshot.records.length)
})
test('ATL pilot retains only own fictional SDR/records; competitor gets aggregated counts only',()=>{
 const sample=demoSnapshot
 const precomputed=sampleClusterDaily(sample)
 assert(precomputed.some(r=>r.atl==='Karan P'))
 assert(precomputed.some(r=>r.atl==='Karan H'))
 assert(precomputed.some(r=>r.atl==='Bedavyas'))
 for(const atl of ['Karan P','Karan H','Bedavyas']){
  const scope={role:'atl',atl}
  const scoped=scopedSampleSnapshot(sample,scope)
  assert.equal(scoped.privacy?.scope,'atl')
  assert.equal(scoped.privacy?.crossClusterAggregatesOnly,true)
  assert.equal(scoped.privacy?.ownAtl,atl)
  assert(scoped.people.length>0)
  assert(scoped.records.length>0)
  assert(scoped.records.every(r=>r.atl===atl))
  assert(scoped.people.every(p=>p.atl===atl))
  const foreign=sample.people.filter(p=>p.atl!==atl)
  for(const person of foreign){
   assert(!scoped.records.some(r=>r.email===person.email))
   assert(!scoped.people.some(p=>p.email===person.email))
  }
  assert((scoped.crossClusterDaily||[]).some(x=>x.atl!==atl))
  for(const aggregated of scoped.crossClusterDaily||[]){
   assert.deepEqual(Object.keys(aggregated).sort(),
    ['atl','date','eligibleQbos','meetings','ndas','rfqs'].sort())
  }
 }
})
test('public pilot codes must never be applied to a production CHUCK snapshot',()=>{
 const scope=resolvePilotCode('KP@CHUCK')
 assert.throws(()=>scopedSampleSnapshot({...demoSnapshot,demo:false,source:'CHUCK_DATA_DB'},scope),/live CHUCK/)
})
test('unauthenticated sample entry remains available without entering a password',()=>{
 assert.equal(scopedSampleSnapshot(demoSnapshot,null),demoSnapshot)
})
