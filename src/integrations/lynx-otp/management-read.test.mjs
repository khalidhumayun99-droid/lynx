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

test('CAN-211 canonical management read still requires an explicit grant and no employee profile',async()=>{
 const queries=[]
 const canonicalDb={prepare(sql){
  queries.push(sql)
  return{bind(){return{async first(){return {permitted:1}}}}}
 }}
 assert.equal(await grantedManagementRead(canonicalDb,'person',true),true)
 assert.match(queries[0],/v_canonical_org_people_current/)
 assert.match(queries[0],/lynx_management_read_grants/)
 assert.match(queries[0],/i.role='management'/)
})
test('CAN-211 canonical management read fails closed when its view is missing',async()=>{
 const unavailable={prepare(sql){
  if(sql.includes('v_canonical_org_people_current'))throw Error('canonical migration missing')
 }}
 assert.equal(await grantedManagementRead(unavailable,'person',true),false)
})
