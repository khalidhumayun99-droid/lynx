import test from 'node:test'
import assert from 'node:assert/strict'
import {dueLevel,todayIST,sharingLabel,verificationLabel,exportSheetRows} from './api.ts'
test('null manual states stay unrecorded, never assumed not shared',()=>{
 assert.equal(sharingLabel(null),'Unrecorded')
 assert.equal(verificationLabel(null),'Unrecorded')
 assert.equal(sharingLabel('NOT_SHARED'),'Not shared')
})
test('due dates and India timezone',()=>{
 assert.equal(todayIST(new Date('2026-11-02T20:00:00Z')),'2026-11-03')
 assert.equal(dueLevel('2026-11-02','2026-11-03'),'overdue')
 assert.equal(dueLevel('2026-11-03','2026-11-03'),'today')
 assert.equal(dueLevel('2026-11-07','2026-11-03'),'soon')
 assert.equal(dueLevel('2026-11-17','2026-11-03'),'future')
 assert.equal(dueLevel(null),'none')
})
test('CSV export quotes user-supplied campaign names',()=>{
 const text=exportSheetRows([{workbook_name:'a.csv',client_name:'Pro-Con',campaign:'Grid,"equipment"',
   sir_name:'SIR A',atl_name:'ATL A',processed_at:'2026-11-02T10:00:00Z',total_leads:398,
   sdr_sharing_status:null,client_verification_status:null}])
 assert.match(text,/"Grid,""equipment"""/)
 assert.match(text,/"Unrecorded"/)
})
