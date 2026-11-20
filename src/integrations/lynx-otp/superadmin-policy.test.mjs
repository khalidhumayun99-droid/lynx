import test from 'node:test'
import assert from 'node:assert/strict'
import {SUPER_ADMIN_OWNER_SLACK_ID,APPROVED_SUPER_ADMIN_SLACK_IDS,
 isApprovedSuperAdminSlackIdentity} from './superadmin-policy.ts'

test('LYNX Super Admin allowlist is exactly one immutable verified owner',()=>{
 assert.deepEqual([...APPROVED_SUPER_ADMIN_SLACK_IDS],[SUPER_ADMIN_OWNER_SLACK_ID])
 assert.equal(Object.isFrozen(APPROVED_SUPER_ADMIN_SLACK_IDS),true)
 assert.equal(isApprovedSuperAdminSlackIdentity(SUPER_ADMIN_OWNER_SLACK_ID),true)
 for(const id of ['U0BGWJ4LFBM','U0B0000000X','',undefined,null])
  assert.equal(isApprovedSuperAdminSlackIdentity(id),false)
})
