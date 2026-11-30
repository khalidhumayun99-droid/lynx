import test from 'node:test'
import assert from 'node:assert/strict'
import {ALL_QBO_COLUMNS,DEFAULT_QBO_COLUMNS,REQUIRED_QBO_COLUMNS,QBO_EXPORT_COLUMNS,resolveQboExportColumns,buildSelectedQboCsv} from '../../features/exports/qbo-export-columns.ts'

test('standard selection and required Response ID',()=>{
 assert.deepEqual(resolveQboExportColumns(undefined),DEFAULT_QBO_COLUMNS)
 assert.deepEqual(REQUIRED_QBO_COLUMNS,['response_id'])
 assert.deepEqual(resolveQboExportColumns([]),['response_id'])
 assert.deepEqual(resolveQboExportColumns(['meeting_outcome','sdr_name']),['response_id','sdr_name','meeting_outcome'])
})
test('all available fields are unique, public DTO keys',()=>{
 assert.equal(new Set(ALL_QBO_COLUMNS).size,QBO_EXPORT_COLUMNS.length)
 assert.deepEqual(resolveQboExportColumns(ALL_QBO_COLUMNS),ALL_QBO_COLUMNS)
 for(const forbidden of ['slack_member_id','user_id','member_id','workflow_sdr_member_id','prospect_email','prospect_phone','call_recording','journey_events_json','__proto__','constructor','q.email','*','id; DROP TABLE qbo_records']) {
  assert.throws(()=>resolveQboExportColumns([forbidden]),/Invalid export columns/)
 }
 for(const malformed of [null,'sdr_name',{},[1],['sdr_name','sdr_name']])assert.throws(()=>resolveQboExportColumns(malformed))
})
test('selected CSV preserves all three QBO categories, one row per authorized ID',()=>{
 const rows=[
  {response_id:'M-1',qbo_type:'Meeting',meeting_outcome:'Cancelled',company:'Acme, Inc.',sdr_name:'Sam'},
  {response_id:'N-1',qbo_type:'NDA',meeting_outcome:'N/A',company:'Beta',sdr_name:'Sam'},
  {response_id:'R-1',qbo_type:'RFQ',meeting_outcome:'N/A',company:'Gamma',sdr_name:'Sam'}
 ]
 const csv=buildSelectedQboCsv(rows,['meeting_outcome','qbo_type'])
 assert.equal(csv,'\uFEFF"Response ID","QBO Type","Meeting Outcome"\r\n"M-1","Meeting","Cancelled"\r\n"N-1","NDA","N/A"\r\n"R-1","RFQ","N/A"\r\n')
 assert.equal(buildSelectedQboCsv(rows,[]).split('\r\n').length,5)
 assert.throws(()=>buildSelectedQboCsv([rows[0],rows[0]],[]),/duplicate/)
 assert.throws(()=>buildSelectedQboCsv([{response_id:''}],[]),/Missing/)
})
test('formula injection and accidental structured/Slack identity data are not serialized',()=>{
 const csv=buildSelectedQboCsv([{response_id:'M-1',company:'=HYPERLINK("https://example.com")',sdr_name:'  +1',pm_notes:'Owner U1234567890',call_summary:'{"member_id":"U1234567890"}',prospect_email:'private@example.com'}],['company','sdr_name','pm_notes','call_summary'])
 assert.ok(csv.includes("'=HYPERLINK"))
 assert.ok(csv.includes("'  +1"))
 assert.ok(csv.includes('[Redacted employee identifier]'))
 assert.ok(csv.includes('[Redacted structured value]'))
 assert.ok(!csv.includes('U1234567890'))
 assert.ok(!csv.includes('private@example.com'))
 assert.throws(()=>buildSelectedQboCsv([{response_id:'M-1',pm_notes:{member_id:'123'}}],['pm_notes']),/Non-scalar/)
 assert.ok(buildSelectedQboCsv([{response_id:'M-1',company:'Acme, "Inc."'}],['company']).includes('"Acme, ""Inc."""'))
})
test('zero matches still downloads selected headers',()=>{
 assert.equal(buildSelectedQboCsv([],['sdr_name']),'\uFEFF"Response ID","SDR Name"\r\n')
})
