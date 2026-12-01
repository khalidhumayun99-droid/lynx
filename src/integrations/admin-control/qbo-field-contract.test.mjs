import test from 'node:test'
import assert from 'node:assert/strict'
import {
 QBO_ADMIN_COLUMNS,QBO_WORKFLOW_STORAGE_COLUMNS,QBO_RECORD_STORAGE_COLUMNS,
 QBO_FIELD_SPECS,qboField,validateQboSchemaColumns,
 validateQboPatch,qboDeletionPolicy
} from './qbo-field-contract.ts'
const row={
 id:'A17',record_type:'Meeting',qbo:'Meeting',email:'sdr@example.test',
 account:'Bremer',prospect_name:'Example Prospect',prospect_email:'prospect@example.test',
 call_summary:'Original summary',achievement_date:'2026-11-13',
 month_key:'2026-11',week_start:'2026-11-08',booked_date:'2026-11-13',
 actual_date:'2026-11-19',is_approved:1,is_show:0,is_no_show:0,
 is_cancelled:0,is_rescheduled:0,is_confirmed:1,
 sdr_rating:4,tl_rating:3,rating_gap:1,refresh_run_id:'CHUCK_SLACK',
 updated_at:'2026-11-13T14:00:00.000Z'
}
test('schema registry matches 51 official QBO columns exactly once',()=>{
 assert.equal(QBO_ADMIN_COLUMNS.length,51)
 assert.equal(new Set(QBO_ADMIN_COLUMNS).size,51)
 assert.equal(QBO_FIELD_SPECS.length,51)
 assert.deepEqual(validateQboSchemaColumns(QBO_ADMIN_COLUMNS),{ok:true,missing:[],extra:[]})
 assert.equal(QBO_WORKFLOW_STORAGE_COLUMNS.length,18)
 assert.equal(QBO_RECORD_STORAGE_COLUMNS.length,69)
 assert.equal(new Set(QBO_RECORD_STORAGE_COLUMNS).size,69)
 assert.deepEqual(validateQboSchemaColumns(QBO_RECORD_STORAGE_COLUMNS),{ok:true,missing:[],extra:[]})
 const identityFields=["client_id","client_identity_account_key","client_identity_evidence"]
 assert.deepEqual(validateQboSchemaColumns(QBO_RECORD_STORAGE_COLUMNS.filter(c=>!identityFields.includes(c))),{ok:true,missing:[],extra:[]})
 for(const field of identityFields){assert.equal(qboField(field),undefined);assert.equal(validateQboPatch({[field]:2002},row).ok,false)}
 assert.deepEqual(validateQboSchemaColumns([...QBO_RECORD_STORAGE_COLUMNS,'surprise_new_field']).extra,['surprise_new_field'])
 assert.deepEqual(validateQboSchemaColumns(QBO_RECORD_STORAGE_COLUMNS.filter(x=>x!=='id')).missing,['id'])
 assert.deepEqual(validateQboSchemaColumns([...QBO_ADMIN_COLUMNS.slice(1),'new_column']).missing,['record_type'])
 assert.equal(QBO_FIELD_SPECS.filter(x=>x.mode==='system').length,3)
 assert.equal(QBO_FIELD_SPECS.filter(x=>x.mode!=='system').length,48)
})
test('text edit produces before/after for audit and no SQL',()=>{
 const changed=validateQboPatch({prospect_name:'Corrected name',call_summary:'Updated meeting note'},row)
 assert.equal(changed.ok,true)
 assert.deepEqual(changed.before,{prospect_name:'Example Prospect',call_summary:'Original summary'})
 assert.deepEqual(changed.after,{prospect_name:'Corrected name',call_summary:'Updated meeting note'})
 assert.equal(changed.advancedFields.length,0)
})
test('record id, sync origin, timestamps and unknown injected columns are never patchable',()=>{
 for(const patch of [
  {id:'A18'},
  {refresh_run_id:'QFR'},
  {updated_at:'2026-11-13T15:00:00Z'},
  {rawSql:'DELETE FROM qbo_records'},
  {'__proto__.polluted':'1'}
 ]){
  const v=validateQboPatch(patch,row)
  assert.equal(v.ok,false)
 }
 assert.equal(qboField('id').mode,'system')
 assert.equal(qboField('refresh_run_id').mode,'system')
})
test('field values require strict types, date formats and allowed categorical values',()=>{
 for(const patch of [
  {is_approved:2},{is_approved:'1'},{sdr_rating:Infinity},
  {lead_days:1.3},{achievement_date:'2026-02-30'},
  {record_type:'NDA'},{qbo:'Other'},{call_summary:{inject:true}},
  {prospect_name:null},{prospect_name:'Example Prospect'}
 ]){
  const v=validateQboPatch(patch,row)
  // Null prospect name may be accepted as nullable; no-change must be rejected.
  if('prospect_name' in patch&&(patch.prospect_name===null||patch.prospect_name===row.prospect_name)){
   if(patch.prospect_name===null)assert.equal(v.ok,true)
   else assert.equal(v.ok,false)
  }else assert.equal(v.ok,false)
 }
})
test('Meeting and NonMeeting require consistent classification',()=>{
 assert.equal(validateQboPatch({record_type:'NonMeeting'},row).ok,false)
 assert.equal(validateQboPatch({qbo:'RFQ'},row).ok,false)
 const changed=validateQboPatch({record_type:'NonMeeting',qbo:'RFQ'},row)
 assert.equal(changed.ok,true)
 assert.deepEqual(changed.advancedFields,['record_type','qbo'])
})
test('mutually exclusive meeting status flags cannot be set together',()=>{
 assert.equal(validateQboPatch({is_show:1,is_no_show:1},row).ok,false)
 const changed=validateQboPatch({is_show:1},row)
 assert.equal(changed.ok,true)
 assert(changed.warnings.length>0)
})
test('corrections to dates and ratings carry reconciliation warnings',()=>{
 const changed=validateQboPatch({achievement_date:'2026-11-12',tl_rating:5},row)
 assert.equal(changed.ok,true)
 assert(changed.warnings.some(x=>x.includes('month_key')))
 assert(changed.warnings.some(x=>x.includes('rating_gap')))
})
test('archiving is reversible, permanent purge requires separate approval',()=>{
 const archive=qboDeletionPolicy('archive')
 assert.equal(archive.reversible,true)
 assert.equal(archive.permittedWithSeparateGrant,true)
 assert(archive.guard.includes('tombstone'))
 const restore=qboDeletionPolicy('restore')
 assert.equal(restore.reversible,true)
 const purge=qboDeletionPolicy('permanent-purge')
 assert.equal(purge.reversible,false)
 assert.equal(purge.permittedWithSeparateGrant,false)
})
