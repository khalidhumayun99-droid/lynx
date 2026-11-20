import test from 'node:test'
import assert from 'node:assert/strict'
import {validateSdrtlPlan,authorizeSdrtl,saveSdrtlPlan} from './sdrtl-management.ts'
import {handleSdrtlQbo} from './sdrtl-qbo-delegated.ts'
import {QBO_ADMIN_COLUMNS} from '../admin-control/qbo-field-contract.ts'
import {issueFullAdminIntent,readFullAdminIntent} from './admin-full-intent.ts'

function validPlan(kind='sdr'){
 return {
  kind,subjectId:kind==='sdr'?1004:2004,periodMonth:'2026-11',
  expectedVersion:0,reason:'Manager approved monthly plan',confirmation:'APPLY',
  values:kind==='sdr'?{
   account_capacity:2,monthly_qbo_target:15,monthly_call_target:1200,
   attention_level:'NEEDS_REVIEW',attention_reason:'Review client workload',
   review_due_date:'2026-11-27'
  }:{
   monthly_qbo_target:8,criticality:'HIGH',strategy:'Prioritize qualified prospects',
   next_action:'Review campaign outreach',review_due_date:'2026-11-27'
  }
 }
}
test('SDRTL monthly plans reject unknown fields and unsafe business input',()=>{
 assert.equal(validateSdrtlPlan(validPlan()).ok,true)
 assert.equal(validateSdrtlPlan(validPlan('client')).ok,true)
 assert.equal(validateSdrtlPlan({...validPlan(), confirmation:'YES'}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),periodMonth:'2026-13'}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),subjectId:0}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),reason:'short'}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,account_capacity:-1}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,account_capacity:1.5}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,monthly_qbo_target:10001}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,unexpected:'value'}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,attention_level:'SUPERADMIN'}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan(),values:{...validPlan().values,review_due_date:'bad'}}).ok,false)
 assert.equal(validateSdrtlPlan({...validPlan('client'),values:{...validPlan('client').values,criticality:'UNVERIFIED'}}).ok,false)
})

function authDb(user){
 let sql=''
 return {get sql(){return sql},prepare(s){
  sql=s
  return {bind(...binds){
   return {async first(){
    if(!s.includes('FROM lynx_otp_identities i JOIN user_registry u'))return null
    return binds[0]==='otp'&&binds[1]==='verified-member'?user:null
   }}
  }}
 }}
}
test('Pranil privilege is numeric-identity bound and fails closed',async()=>{
 const person={user_id:1002,primary_role_code:'TL',operational_team:'SDR',operational_active:1}
 const db=authDb(person)
 const good=await authorizeSdrtl(db,'otp','verified-member',false)
 assert.deepEqual(good,{userId:1002,memberId:'verified-member',isOwner:false})
 assert.equal(await authorizeSdrtl(db,'forged','verified-member',false),null)
 assert.equal(await authorizeSdrtl(db,'otp','wrong-member',false),null)
 assert.equal(await authorizeSdrtl(authDb({...person,user_id:1999}),'otp','verified-member',false),null)
 assert.equal(await authorizeSdrtl(authDb({...person,primary_role_code:'ATL'}),'otp','verified-member',false),null)
 assert.equal(await authorizeSdrtl(authDb({...person,operational_active:0}),'otp','verified-member',false),null)
 assert.equal(await authorizeSdrtl(authDb({...person,user_id:1999}),'otp','verified-member',true).then(x=>x?.isOwner),true)
})
test('SDRTL plan writer batches one versioned mutation and one append-only audit',async()=>{
 const statements=[]
 const db={
  prepare(sql){
   const stmt={sql,params:[],bind(...params){this.params=params;return this},
    async first(){return null}}
   statements.push(stmt);return stmt
  },
  async batch(batch){
   assert.equal(batch.length,2)
   assert.match(batch[0].sql,/INSERT INTO "SDRTL-SDR-Settings"/)
   assert.match(batch[1].sql,/INSERT INTO admin_event_log_v1/)
   assert.match(batch[1].sql,/changes\(\)=1/)
   assert.match(batch[1].sql,/LYNX_SDRTL/)
   return [{meta:{changes:1}},{meta:{changes:1}}]
  }
 }
 const r=await saveSdrtlPlan(db,{userId:1002,memberId:'U-VERIFIED',isOwner:false},validPlan())
 assert.equal(r.status,200)
 assert.equal(r.body.version,1)
 assert.ok(statements.some(s=>s.sql.includes('SELECT * FROM "SDRTL-SDR-Settings"')))
})

test('separate SDR TL QBO release gate never implicitly enables edits or archives',async()=>{
 const db={prepare(sql){return {bind(){return this},async all(){
  if(sql.startsWith("PRAGMA table_info('qbo_records')"))
   return {results:QBO_ADMIN_COLUMNS.map(name=>({name}))}
  return {results:[]}
 }}}}
 const actor={publicId:'verified',sessionHash:'hash',slackMemberId:'U-TEST',createdMs:1_800_000_000_000}
 const url='https://lynx.test/api/lynx-auth/sdrtl/qbo/capabilities'
 const result=await handleSdrtlQbo(db,new Request(url),actor,'test-secret'.repeat(4),
  false,actor.createdMs+5_000)
 assert.equal(result.status,200)
 assert.equal(result.body.canEdit,false)
 assert.equal(result.body.canArchive,false)
 assert.equal(result.body.canRestore,false)
 assert.equal(result.body.enabled,false)
 const noWrite=await handleSdrtlQbo(db,new Request(
  'https://lynx.test/api/lynx-auth/sdrtl/qbo/archive',{method:'POST'}),actor,
  'test-secret'.repeat(4),false,actor.createdMs+5_000)
 assert.equal(noWrite.status,403)
})

test('signed Add SDR intent retains validated fields and rejects spoofed sessions',async()=>{
 const ctx={publicId:'verified-pranil',sessionHash:'active-session'}
 const input={
  kind:'person.create',key:'U0ABCDEFGHI',expectedUpdatedAt:null,
  patch:{name:'New SDR',email:'new.sdr@insidejobsales.com',
   joining_date:'2026-11-20',manager_member_id:'U0AVCMSH4G7'},
  reason:'SDR onboarding through verified organization directory'
 }
 const secret='a'.repeat(48),now=1800000000000
 const token=await issueFullAdminIntent(secret,ctx,input,now)
 const verified=await readFullAdminIntent(secret,ctx,token,now+1000)
 assert.deepEqual(verified?.input,input)
 assert.equal(await readFullAdminIntent(secret,{...ctx,sessionHash:'forged'},token,now+1000),null)
 assert.equal(await readFullAdminIntent(secret,ctx,token,now+180001),null)
})
