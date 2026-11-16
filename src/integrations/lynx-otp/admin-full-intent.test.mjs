import test from 'node:test'
import assert from 'node:assert/strict'
import {issueFullAdminIntent,readFullAdminIntent} from './admin-full-intent.ts'
const secret='full-admin-development-test-secret-'.repeat(2)
const ctx={publicId:'e-test',sessionHash:'sessionABC'}
const t=Date.parse('2026-11-14T00:00:00Z')
const input={kind:'person.update',key:'U012345678A',expectedUpdatedAt:'2026-11-13T22:00:00Z',
 patch:{role:'ATL',manager_member_id:'U012345678B'},
 reason:'Verified promotion and hierarchy update'}
test('full administrator requires a signed, short-lived intent for the same OTP session',async()=>{
 const ticket=await issueFullAdminIntent(secret,ctx,input,t)
 const found=await readFullAdminIntent(secret,ctx,ticket,t+1000)
 assert.deepEqual(found?.input,input)
 assert.match(found?.requestId||'',/^[0-9a-f]{32}$/)
 assert.equal(await readFullAdminIntent(secret,{...ctx,sessionHash:'other'},ticket,t+1000),null)
 assert.equal(await readFullAdminIntent(secret,{...ctx,publicId:'other'},ticket,t+1000),null)
 assert.equal(await readFullAdminIntent(secret,ctx,ticket,t+180000),null)
 assert.equal(await readFullAdminIntent(secret,ctx,ticket.slice(0,-1)+'z',t+1000),null)
})

test('second-role assignment is signed and bound to the same OTP identity',async()=>{
 const roleChange={kind:'person.access',key:'U0BGWJ4LFBM',
  patch:{access_role:'SUPER_ADMIN'},expectedUpdatedAt:null,
  reason:'Verified second Super Admin entitlement'}
 const ticket=await issueFullAdminIntent(secret,ctx,roleChange,t)
 const accepted=await readFullAdminIntent(secret,ctx,ticket,t+2000)
 assert.deepEqual(accepted?.input,roleChange)
 assert.equal(await readFullAdminIntent(secret,{...ctx,sessionHash:'other'},ticket,t+2000),null)
 assert.equal(await readFullAdminIntent(secret,ctx,ticket,t+180000),null)
})
