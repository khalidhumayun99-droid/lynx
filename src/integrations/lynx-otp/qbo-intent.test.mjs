import test from 'node:test'
import assert from 'node:assert/strict'
import {issueQboIntent,readQboIntent} from './qbo-intent.ts'

const secret='qbo-test-signing-secret-not-for-production'
const context={publicId:'employee-123',sessionHash:'session-A'}
const now=Date.parse('2026-11-14T00:00:00Z')
const payload={id:'A123',expectedUpdatedAt:'2026-11-13T17:00:00Z',
 patch:{prospect_name:'Verified Name'},reason:'Correct identity after verified call'}

test('signed preview binds exact employee, OTP session, action, version, reason and patch',async()=>{
 const ticket=await issueQboIntent(secret,context,'edit',payload.id,
  payload.expectedUpdatedAt,payload,now)
 const verified=await readQboIntent(secret,context,ticket,'edit',payload,now+1000)
 assert.equal(verified?.id,payload.id)
 assert.equal(verified?.version,payload.expectedUpdatedAt)
 assert.match(verified?.requestId||'',/^[a-f0-9]{32}$/)
 assert.equal(await readQboIntent(secret,{...context,publicId:'another-user'},
  ticket,'edit',payload,now+1000),null)
 assert.equal(await readQboIntent(secret,{...context,sessionHash:'session-B'},
  ticket,'edit',payload,now+1000),null)
 assert.equal(await readQboIntent(secret,context,ticket,'archive',payload,now+1000),null)
 assert.equal(await readQboIntent(secret,context,ticket,'edit',{
  ...payload,patch:{prospect_name:'Unreviewed'}},now+1000),null)
 assert.equal(await readQboIntent(secret,context,ticket,'edit',{
  ...payload,reason:'Different audit reason'},now+1000),null)
 assert.equal(await readQboIntent(secret,context,ticket,'edit',payload,now+180000),null)
 assert.equal(await readQboIntent(secret,context,ticket+'.modified','edit',payload,now+1000),null)
})

test('archive and restore have distinct action and version integrity',async()=>{
 for(const action of ['archive','restore']){
  const data=action==='archive'?
   {id:'Q100',expectedUpdatedAt:'2026-11-13T17:00:00Z',reason:'Duplicated legacy meeting'}:
   {id:'Q100',archivedAt:'2026-11-13T18:00:00Z',reason:'Restore after source review'}
  const version=action==='archive'?data.expectedUpdatedAt:data.archivedAt
  const ticket=await issueQboIntent(secret,context,action,'Q100',version,data,now)
  const verified=await readQboIntent(secret,context,ticket,action,data,now+15000)
  assert.equal(verified?.version,version)
  assert.equal(await readQboIntent(secret,context,ticket,action,
   {...data,reason:'Unapproved changed reason'},now+15000),null)
 }
})
