import test from 'node:test'
import assert from 'node:assert/strict'
import {QBO_RECORD_STORAGE_COLUMNS} from '../admin-control/qbo-field-contract.ts'
import {applyQboEdit,archiveQbo,restoreQbo,listArchivedQbo} from './qbo-record-write.ts'
const NOW=Date.parse('2026-11-13T17:00:00.000Z')
const actor={publicId:'emp_test',slackMemberId:'U012345678A',otpCreatedMs:NOW-30000}
const version='2026-11-13T16:00:00.000Z'
function fixture({archivedSnapshot=null,recordPresent=true}={}){
 const canonical=Object.fromEntries(QBO_RECORD_STORAGE_COLUMNS.map(col=>[col,null]))
 Object.assign(canonical,{id:'A12',record_type:'Meeting',qbo:'Meeting',account:'Client B',
  prospect_name:'Previous Prospect',refresh_run_id:'CHUCK_SLACK',updated_at:version,
  is_approved:1,is_show:0,is_no_show:0,is_cancelled:0,is_rescheduled:0,is_confirmed:0,
  workflow_delivery_json:'{"status":"sent"}',workflow_nonmeeting_events_json:'[]',
  call_recording_file_id:'FABC12345',workflow_qfr_source_schedule_json:'{"source":"QFR"}'})
 const queries=[],batches=[]
 const db={prepare(sql){
  const q={sql,args:[],bind(...args){q.args=args;return q},
   async first(){
    queries.push({sql,args:q.args})
    if(sql.includes('FROM qbo_admin_action_audit WHERE request_id='))return null
    if(sql.includes('FROM qbo_admin_archives WHERE record_id='))return archivedSnapshot?
     {snapshot_json:JSON.stringify(archivedSnapshot),archived_at:version,restored_at:null}:null
    if(sql.includes('FROM qbo_records WHERE id='))return recordPresent&&q.args[0]==='A12'?canonical:null
    throw Error('Unsupported first SQL: '+sql)
   },
   async all(){
    queries.push({sql,args:q.args})
    if(sql.includes('sqlite_master'))return {results:[
     'qbo_admin_field_overrides','qbo_admin_archives','qbo_admin_action_audit',
     'trg_qbo_admin_prevent_archived_reimport',
     ...Array.from({length:6},(_,i)=>String(i+1).padStart(2,'0'))
       .flatMap(n=>['insert','update'].map(ev=>'trg_qbo_admin_override_'+ev+'_grp_'+n))
    ].map(name=>({name}))}
    if(sql.includes('FROM qbo_admin_archives WHERE restored_at IS NULL'))return {results:[]}
    throw Error('Unsupported all SQL: '+sql)
   }}
  return q
 },async batch(statements){batches.push(statements);return statements.map(()=>({meta:{changes:1}}))}
 }
 return {db,queries,batches,canonical}
}
const edit={
 id:'A12',expectedUpdatedAt:version,requestId:'edit_req_12345678901234567890',
 reason:'Correct prospect identity after review',confirmation:'APPLY',
 patch:{prospect_name:'New Prospect'}
}
const archive={
 id:'A12',expectedUpdatedAt:version,requestId:'archive_req_123456789012345',
 reason:'Duplicate record confirmed by team',confirmation:'ARCHIVE'
}
test('bad request and expired OTP fail without reading or writing D1',async()=>{
 const f=fixture()
 assert.equal((await applyQboEdit(f.db,{...edit,confirmation:'MAYBE'},actor,NOW)).status,400)
 assert.equal((await applyQboEdit(f.db,edit,{...actor,otpCreatedMs:NOW-700000},NOW)).status,403)
 assert.equal((await archiveQbo(f.db,archive,{...actor,otpCreatedMs:NOW-700000},NOW)).status,403)
 assert.equal(f.queries.length,0)
 assert.equal(f.batches.length,0)
})
test('normal edit includes only allowlisted columns and a guarded audit INSERT in one atomic batch',async()=>{
 const f=fixture()
 const response=await applyQboEdit(f.db,edit,actor,NOW)
 assert.equal(response.status,200)
 assert.equal(response.body.applied,true)
 assert.equal(f.batches.length,1)
 const statements=f.batches[0]
 assert.equal(statements.length,3)
 assert.match(statements[0].sql,/INSERT INTO qbo_admin_field_overrides/)
 assert.match(statements[1].sql,/UPDATE qbo_records SET prospect_name=\?,updated_at=\? WHERE id=\? AND updated_at IS \?/)
 assert.equal(statements[1].args.at(-1),version)
 assert.match(statements[2].sql,/qbo_admin_action_audit/)
 assert.match(statements[2].sql,/guard\)\s+VALUES\s*\(\?,\?,\?,\?,\?,\?,\?,\?,\?,changes\(\)\)/)
 assert(!statements.some(s=>/DELETE FROM qbo_records/.test(s.sql)))
})
test('advanced QBO edit requires an explicit reporting-impact confirmation',async()=>{
 const f=fixture()
 const input={...edit,patch:{is_approved:0}}
 assert.equal((await applyQboEdit(f.db,input,actor,NOW)).status,400)
 assert.equal(f.batches.length,0)
 assert.equal((await applyQboEdit(f.db,{
  ...input,advancedConfirmation:'ACCEPT_REPORTING_IMPACT'
 },actor,NOW)).status,200)
 assert.equal(f.batches.length,1)
})
test('archive snapshots full existing record and deletes only matching version with guarded audit',async()=>{
 const f=fixture()
 const res=await archiveQbo(f.db,archive,actor,NOW)
 assert.equal(res.status,200)
 assert.equal(res.body.reversible,true)
 const q=f.batches[0]
 assert.equal(q.length,3)
 assert.match(q[0].sql,/qbo_admin_archives/)
 assert.equal(JSON.parse(q[0].args[1]).id,'A12')
 assert.equal(Object.keys(JSON.parse(q[0].args[1])).length,69)
 assert.equal(JSON.parse(q[0].args[1]).call_recording_file_id,'FABC12345')
 assert.equal(JSON.parse(q[0].args[1]).workflow_qfr_source_schedule_json,'{"source":"QFR"}')
 assert.match(q[1].sql,/DELETE FROM qbo_records WHERE id=\? AND updated_at IS \?/)
 assert.equal(q[1].args[1],version)
 assert.match(q[2].sql,/guard\)\s+VALUES\s*\(.+changes\(\)/)
})
test('restore preserves approved workflow columns from complete archive snapshots',async()=>{
 const snapshot={...fixture().canonical,client_id:2002,client_identity_account_key:'client b',client_identity_evidence:'BACKFILL_CURRENT_ACCOUNT_KEY_ONLY'}
 const f=fixture({archivedSnapshot:snapshot,recordPresent:false})
 const result=await restoreQbo(f.db,{
  id:'A12',archivedAt:version,requestId:'restore_req_12345678901234567',
  reason:'Restore confirmed after source review',confirmation:'RESTORE'
 },actor,NOW)
 assert.equal(result.status,200)
 const q=f.batches[0]
 assert.equal(q.length,3)
 assert.match(q[1].sql,/workflow_qfr_source_schedule_json/)
 for(const field of ['client_id','client_identity_account_key','client_identity_evidence'])assert.ok(q[1].sql.includes(field))
 assert.match(q[1].sql,/call_recording_file_id/)
 assert.match(q[1].sql,/workflow_delivery_json/)
 assert.match(q[2].sql,/qbo_admin_action_audit/)
})
test('restore accepts an older snapshot without invented new workflow fields',async()=>{
 const snapshot=fixture().canonical
 delete snapshot.workflow_qfr_source_schedule_json
 delete snapshot.client_id
 delete snapshot.client_identity_account_key
 delete snapshot.client_identity_evidence
 const f=fixture({archivedSnapshot:snapshot,recordPresent:false})
 const result=await restoreQbo(f.db,{
  id:'A12',archivedAt:version,requestId:'restore_old_12345678901234567',
  reason:'Restore historical archive with known defaults',confirmation:'RESTORE'
 },actor,NOW)
 assert.equal(result.status,200)
 assert.doesNotMatch(f.batches[0][1].sql,/workflow_qfr_source_schedule_json|client_identity_|\bclient_id\b/)
 assert.match(f.batches[0][1].sql,/workflow_delivery_json/)
})
test('stale edit is refused before constructing a batch',async()=>{
 const f=fixture()
 const res=await applyQboEdit(f.db,{...edit,expectedUpdatedAt:'stale'},actor,NOW)
 assert.equal(res.status,409)
 assert.equal(f.batches.length,0)
})
test('restore requires an exact archive timestamp and never accepts browser SQL columns',async()=>{
 const f=fixture()
 const res=await restoreQbo(f.db,{
  id:'A12',archivedAt:version,requestId:'restore_req_12345678901234567',
  reason:'Restore reviewed duplicate meeting',confirmation:'RESTORE',sql:'DROP TABLE'
 },actor,NOW)
 assert.equal(res.status,400)
 assert.equal(f.batches.length,0)
})
test('archived list reads only bounded fields and does not mutate records',async()=>{
 const f=fixture()
 const res=await listArchivedQbo(f.db,0)
 assert.equal(res.status,200)
 assert.equal(res.body.readOnly,true)
 assert.equal(f.batches.length,0)
})
