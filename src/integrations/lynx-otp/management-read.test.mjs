import test from 'node:test'
import assert from 'node:assert/strict'
import {grantedManagementRead} from './gateway.ts'

// Regression contract: the management overlay is an explicit read grant.
// In particular an unmapped Slack identity NEVER grants access by itself.
function db({granted=false,recordExists=false,active=true,role='management',revoked=false}={}){
 return {
  prepare(sql){
   assert.match(sql,/lynx_management_read_grants/)
   assert.match(sql,/NOT EXISTS \(SELECT 1 FROM org_people/)
   assert.match(sql,/i.role='management'/)
   return {bind(id){
    assert.equal(id,'person')
    return {async first(){
     return granted&&!recordExists&&active&&role==='management'&&!revoked?{permitted:1}:null
    }}
   }}
  }
 }
}
test('unmapped management identity without explicit grant cannot view',async()=>{
 assert.equal(await grantedManagementRead(db({granted:false}), 'person'),false)
})
test('explicitly authorized active management identity can read',async()=>{
 assert.equal(await grantedManagementRead(db({granted:true}), 'person'),true)
})
test('ordinary organizational record removes temporary management access',async()=>{
 assert.equal(await grantedManagementRead(db({granted:true,recordExists:true}), 'person'),false)
})
test('revoked and inactive identities cannot read',async()=>{
 assert.equal(await grantedManagementRead(db({granted:true,revoked:true}), 'person'),false)
 assert.equal(await grantedManagementRead(db({granted:true,active:false}), 'person'),false)
})
test('database failure denies access',async()=>{
 assert.equal(await grantedManagementRead({prepare(){throw Error('db unavailable')}},'person'),false)
})
