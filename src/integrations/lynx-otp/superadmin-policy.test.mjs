import test from 'node:test'
import assert from 'node:assert/strict'
import {SUPER_ADMIN_OWNER_SLACK_ID,SUPER_ADMIN_SECOND_SLACK_ID,APPROVED_SUPER_ADMIN_SLACK_IDS,
 isApprovedSuperAdminSlackIdentity} from './superadmin-policy.ts'

test('LYNX allows precisely two immutable explicitly approved identities',()=>{
 assert.deepEqual([...APPROVED_SUPER_ADMIN_SLACK_IDS],[SUPER_ADMIN_OWNER_SLACK_ID,SUPER_ADMIN_SECOND_SLACK_ID])
 assert.equal(Object.isFrozen(APPROVED_SUPER_ADMIN_SLACK_IDS),true)
 assert.equal(isApprovedSuperAdminSlackIdentity(SUPER_ADMIN_OWNER_SLACK_ID),true)
 assert.equal(isApprovedSuperAdminSlackIdentity(SUPER_ADMIN_SECOND_SLACK_ID),true)
 for(const id of ['U0B0000000X','',undefined,null,'Humayun','U0BGWJ4LFBM '])
  assert.equal(isApprovedSuperAdminSlackIdentity(id),false)
})
