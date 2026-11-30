import test from 'node:test'
import assert from 'node:assert/strict'
import {QBO_EXPORT_PATH,QBO_EXPORT_ALLOWED_ROLES,QBO_LEGACY_BEFORE,isQboExportRole,qboLegacyDataQuality} from '../../features/exports/qbo-export-policy.ts'
import {DEFAULT_QBO_COLUMNS,buildSelectedQboCsv} from '../../features/exports/qbo-export-columns.ts'

test('direct route and TL-only UI role contract',()=>{
 assert.equal(QBO_EXPORT_PATH,'/exports')
 assert.deepEqual(QBO_EXPORT_ALLOWED_ROLES,['tl'])
 assert.equal(isQboExportRole('tl'),true)
 for(const role of ['sdr','atl','coe_tl','coe_atl','pm','apm','management','admin','super_admin','TL',null,undefined])assert.equal(isQboExportRole(role),false)
})
test('legacy threshold labels incomplete records without rejecting them',()=>{
 assert.equal(QBO_LEGACY_BEFORE,'2026-07-01')
 assert.equal(qboLegacyDataQuality('2026-06-30',true),'Legacy incomplete')
 assert.equal(qboLegacyDataQuality('2026-07-01',true),'Incomplete')
 assert.equal(qboLegacyDataQuality('2026-06-30',false),'No flagged gaps')
 assert.equal(qboLegacyDataQuality('2026-11-30',true),'Incomplete')
 for(const value of [null,'','2026-02-30','not-a-date'])assert.equal(qboLegacyDataQuality(value,true),'Incomplete; achievement date unrecorded')
})
test('CSV retains authorized incomplete historical records with honest unknown values',()=>{
 assert.ok(DEFAULT_QBO_COLUMNS.includes('legacy_data_quality'))
 const rows=[
  {response_id:'Q-1',sdr_name:'Unresolved',qbo_type:'Meeting',master_approval:'Unrecorded',meeting_outcome:'Unresolved',legacy_data_quality:qboLegacyDataQuality('2026-06-12',true)},
  {response_id:'Q-2',qbo_type:'NDA',meeting_outcome:'N/A',legacy_data_quality:qboLegacyDataQuality('2026-06-20',false)},
  {response_id:'Q-3',qbo_type:'RFQ',meeting_outcome:'N/A',legacy_data_quality:qboLegacyDataQuality('2026-07-01',false)}
 ]
 const csv=buildSelectedQboCsv(rows,['qbo_type','meeting_outcome','legacy_data_quality'])
 assert.ok(csv.includes('"Q-1","Meeting","Unresolved","Legacy incomplete"'))
 assert.ok(csv.includes('"Q-2","NDA","N/A","No flagged gaps"'))
 assert.ok(csv.includes('"Q-3","RFQ","N/A","No flagged gaps"'))
 assert.equal(csv.split('\r\n').length,5)
})
