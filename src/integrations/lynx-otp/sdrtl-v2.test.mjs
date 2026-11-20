import test from 'node:test'
import assert from 'node:assert/strict'
import {validateSdrtlCell,saveSdrtlCellV2,saveSdrtlPreferencesV2}
 from './sdrtl-v2.ts'

const valid=(kind='client',column='priority',value='HIGH')=>({
 kind,subjectId:kind==='sdr'?1004:2004,column,value,expectedVersion:0
})
test('only permanent allowlisted management fields may be changed inline',()=>{
 for(const t of [valid(),valid('client','risk_level','MEDIUM'),
  valid('client','outreach_mode','EMAIL_ONLY'),valid('sdr','account_capacity',2),
  valid('sdr','manager_notes','Manager requests closer review'),
  valid('sdr','risk_level','LOW')])assert.equal(validateSdrtlCell(t).ok,true)
 for(const t of [valid('client','strategy','Unsafe plan'),
  valid('client','next_action','Unwanted field'),valid('client','monthly_qbo_target',5),
  valid('sdr','monthly_call_target',99),valid('sdr','account_capacity',-1),
  valid('sdr','account_capacity',101),valid('client','risk_level','CRITICAL'),
  valid('sdr','risk_level','NEEDS_REVIEW'),
  {...valid(),reason:'user forced'}, {...valid(),confirmation:'APPLY'},
  valid('client','outreach_mode',null),valid('client','priority','INVALID')
 ])assert.equal(validateSdrtlCell(t).ok,false)
 const date={kind:'identity',subjectId:1045,column:'joining_date',value:'2026-08-19',expectedValue:null}
 assert.equal(validateSdrtlCell(date).ok,true)
 assert.equal(validateSdrtlCell({...date,value:'2026-02-30'}).ok,false)
})
test('signed actor and auto-generated audit are part of one D1 cell transaction',async()=>{
 const logs=[]
 const db={
  prepare(sql){
   const q={sql,bind(...args){logs.push({sql,args});return {
    async first(){return null}
   }}}
   return q
  },
  async batch(xs){
   assert.equal(xs.length,2)
   assert.match(xs[0].sql,/INSERT INTO "SDRTL-Client-Management"/)
   assert.match(xs[1].sql,/INSERT INTO admin_event_log_v1/)
   assert.match(xs[1].sql,/changes\(\)=1/)
   return [{meta:{changes:1}},{meta:{changes:1}}]
  }
 }
 const actor={userId:1002,memberId:'U0VERIFIED',isOwner:false}
 const result=await saveSdrtlCellV2(db,actor,valid())
 assert.equal(result.status,200)
 assert.equal(result.body.version,1)
 const audit=logs.find(x=>x.sql.includes('INSERT INTO admin_event_log_v1'))
 assert.ok(audit)
 assert.match(audit.args.join(' '),/Inline|inline/)
 assert.ok(audit.args.includes(1002))
 assert.ok(audit.args.includes('U0VERIFIED'))
})
test('column preferences reject unknown columns or hiding row identity',async()=>{
 const calls=[]
 const db={prepare(sql){return {bind(...args){
  calls.push({sql,args});return {
   async first(){return null},
   async run(){return {meta:{changes:1}}}
  }
 }}}}
 const actor={userId:1002,memberId:'U0VERIFIED',isOwner:false}
 const obj={view:'clients',columns:['client_name','priority','risk_level'],sort:{},
  groupBy:'ATL',expectedVersion:0}
 assert.equal((await saveSdrtlPreferencesV2(db,actor,obj)).status,200)
 for(const data of [
  {...obj,columns:['priority']},
  {...obj,columns:['client_name','strategy']},
  {...obj,columns:['client_name','client_name']},
  {...obj,sort:{field:'unknown',direction:'asc'}},
  {...obj,groupBy:'OWNER_PRIVILEGE'},
  {...obj,expectedVersion:-1}
 ]){
  assert.notEqual((await saveSdrtlPreferencesV2(db,actor,data)).status,200)
 }
})
