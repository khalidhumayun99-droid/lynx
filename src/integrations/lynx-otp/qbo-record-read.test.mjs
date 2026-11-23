import test from 'node:test'
import assert from 'node:assert/strict'
import {QBO_ADMIN_COLUMNS} from '../admin-control/qbo-field-contract.ts'
import {
 listQboForAdmin,getQboForAdmin,previewQboForAdmin,
 previewArchiveQboForAdmin,verifiedQboSchema
} from './qbo-record-read.ts'
const base=Object.fromEntries(QBO_ADMIN_COLUMNS.map(x=>[x,null]))
const record={...base,
 id:'A123',record_type:'Meeting',qbo:'Meeting',email:'sdr@example.test',
 account:'Bremer',company_name:'Example Manufacturer',
 prospect_name:'Example Prospect',prospect_email:'prospect@example.test',
 call_summary:'Original call summary',is_approved:1,is_show:0,is_no_show:0,
 is_cancelled:0,is_rescheduled:0,is_confirmed:1,refresh_run_id:'CHUCK_SLACK',
 updated_at:'2026-11-13T10:00:00.000Z',achievement_date:'2026-11-13'
}
const noWrites=(sql)=>assert(!/\b(INSERT|UPDATE|DELETE|DROP|ALTER|REPLACE)\b/i.test(sql))
function dbMock(){
 const queries=[]
 const db={prepare(sql){
  noWrites(sql)
  queries.push(sql)
  return {bind(...args){return {
    async first(){
     if(sql.includes('SELECT CASE WHEN workflow_submission_id'))return {n:1}
     if(sql.includes('FROM qbo_records WHERE id='))return args[0]==='A123'?record:null
     throw Error('unexpected query '+sql)
    },
    async all(){
     if(sql.includes('FROM qbo_records'))return {success:true,results:[record]}
     throw Error('unexpected query '+sql)
    }
   }},async all(){
    if(sql.startsWith('PRAGMA'))return {success:true,results:QBO_ADMIN_COLUMNS.map(name=>({name}))}
    throw Error('unexpected all '+sql)
   }}
 }}
 return {db,queries}
}
test('QBO read lists bounded records and does not expose arbitrary SQL',async()=>{
 const {db,queries}=dbMock()
 const found=await listQboForAdmin(db,{query:'Bremer',limit:25})
 assert.equal(found.status,200)
 assert.equal(found.body.records.length,1)
 assert.equal(found.body.records[0].id,'A123')
 assert.equal(found.body.records[0].source,'CHUCK_SLACK')
 assert.equal(await listQboForAdmin(db,{query:'x'}).then(x=>x.status),400)
 assert(queries.every(x=>/^\s*SELECT /i.test(x)))
})
test('QBO detail returns all 51 fields and source; reject invalid/unknown IDs',async()=>{
 const {db,queries}=dbMock()
 const detail=await getQboForAdmin(db,'A123')
 assert.equal(detail.status,200)
 assert.equal(detail.body.fields.length,51)
 assert.equal(detail.body.record.call_summary,'Original call summary')
 assert.equal((await getQboForAdmin(db,"';DROP TABLE qbo_records--")).status,400)
 assert.equal((await getQboForAdmin(db,'Unknown123')).status,404)
 assert(queries.every(x=>/^\s*SELECT /i.test(x)))
})
test('edits validate field values and exact current record version',async()=>{
 const {db,queries}=dbMock()
 const body={id:'A123',expectedUpdatedAt:record.updated_at,
  patch:{prospect_name:'Corrected Prospect'},reason:'Correction verified by administrator'}
 const v=await previewQboForAdmin(db,body)
 assert.equal(v.status,200)
 assert.deepEqual(v.body.before,{prospect_name:'Example Prospect'})
 assert.deepEqual(v.body.after,{prospect_name:'Corrected Prospect'})
 assert.equal(v.body.commitAvailable,false)
 assert.equal((await previewQboForAdmin(db,{...body,reason:'short'})).status,400)
 assert.equal((await previewQboForAdmin(db,{...body,expectedUpdatedAt:'old'})).status,409)
 assert.equal((await previewQboForAdmin(db,{...body,patch:{id:'A222'}})).status,400)
 assert(queries.every(x=>/^\s*SELECT /i.test(x)))
})
test('archive impact resolves only canonical submission evidence; no deletion',async()=>{
 const {db,queries}=dbMock()
 const v=await previewArchiveQboForAdmin(db,{
  id:'A123',expectedUpdatedAt:record.updated_at,reason:'Correcting duplicate meeting record'
 })
 assert.equal(v.status,200)
 assert.equal(v.body.linkedIntakeSubmissions,1)
 assert.equal(v.body.linkedSubmissionEvidence,1)
 assert.equal(v.body.reversible,true)
 assert.equal(v.body.applied,false)
 assert.equal((await previewArchiveQboForAdmin(db,{
  id:'A123',expectedUpdatedAt:record.updated_at,reason:'short'
 })).status,400)
 assert(queries.every(x=>/^\s*SELECT /i.test(x)))
 assert(!queries.some(x=>x.includes('qbo_intake_submissions')))
})
test('full field registry is checked against live D1 before returning record details',async()=>{
 const {db}=dbMock()
 assert.deepEqual(await verifiedQboSchema(db),{ok:true,missing:[],extra:[]})
 const invalid={prepare(sql){return {all:async()=>({success:true,results:[{name:'id'}]})}}}
 const result=await verifiedQboSchema(invalid)
 assert.equal(result.ok,false)
 assert(result.missing.length>0)
})
