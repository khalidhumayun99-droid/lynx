import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseQboDownloadColumns,DIRECT_QBO_COLUMNS,normalizeQboExportRow} from './qbo-export-model.ts'
import {handleQboExport,readScopedQboRows} from './qbo-export.ts'
import {QBO_EXPORT_QUERY} from './qbo-export-query.ts'
import {QBO_EXPORT_COLUMNS} from '../../features/exports/qbo-export-columns.ts'

test('direct route runs through Worker, not frontend; no additional binding',()=>{
 const worker=readFileSync(new URL('../../worker.ts',import.meta.url),'utf8')
 const config=readFileSync(new URL('../../../wrangler.jsonc',import.meta.url),'utf8')
 assert.match(worker,/return handleQboExport\(request,env\)/)
 assert.match(config,/"run_worker_first":\s*\[[^\]]*"\/exports"/)
 assert.ok(!worker.includes('/api/exports/qbo'))
})
test('disabled endpoint fails closed and never contacts D1',async()=>{
 const r=await handleQboExport(new Request('https://example.com/exports'),{injcoedb:{prepare(){throw Error('must not query')}}})
 assert.equal(r.status,404)
 assert.equal(r.headers.get('Cache-Control'),'private, no-store')
})
test('missing OTP session and non-GET requests cannot download',async()=>{
 const env={LYNX_QBO_EXPORTS_ENABLED:'true',injcoedb:{prepare(){throw Error('must not query')}}}
 assert.equal((await handleQboExport(new Request('https://example.com/exports'),env)).status,403)
 assert.equal((await handleQboExport(new Request('https://example.com/exports',{method:'POST'}),env)).status,405)
})
test('plain URL chooses approved columns; optional columns do not expand access',()=>{
 const u=s=>new URL('https://example.com/exports'+s)
 assert.deepEqual(parseQboDownloadColumns(u('')),DIRECT_QBO_COLUMNS)
 assert.deepEqual(parseQboDownloadColumns(u('?columns=sdr_name,qbo_type')),['response_id','sdr_name','qbo_type'])
 for(const q of ['?user_id=12','?columns=prospect_email','?columns=pm_notes','?columns=call_summary','?columns=followup_1','?columns=sdr_name&columns=account','?columns=slack_member_id'])assert.throws(()=>parseQboDownloadColumns(u(q)))
})
test('unknowns, cancellations, future meetings and nonmeeting activity retain distinct values',()=>{
 const raw={response_id:'M-1',qbo_type:'Meeting',achievement_date:'2026-06-30',scheduled_date:'2026-06-29',is_cancelled:1,is_no_show:1,activity_present:1,master_approval:'Yes',workflow_approval:'PENDING',attribution_basis:'CURRENT_EMAIL_CANDIDATE_ONLY',sdr_name:'Sam'}
 const row=normalizeQboExportRow(raw,'2026-11-30')
 assert.equal(row.meeting_outcome,'Cancelled')
 assert.equal(row.pm_prospect_showed,'Unknown')
 assert.equal(row.approval_discrepancy,'Yes')
 assert.equal(row.legacy_data_quality,'Legacy incomplete')
 assert.equal(normalizeQboExportRow({...raw,is_cancelled:0,is_no_show:1,scheduled_date:'2026-12-01'},'2026-11-30').meeting_outcome,'Unresolved')
 assert.equal(normalizeQboExportRow({...raw,qbo_type:'NDA',activity_present:0,master_approval:null},'2026-11-30').workflow_approval,'N/A')
 assert.equal(normalizeQboExportRow({...raw,qbo_type:'RFQ'},'2026-11-30').meeting_outcome,'N/A')
})
test('SQL is read-only, scoped, uses left activity join and archive guard',()=>{
 assert.match(QBO_EXPORT_QUERY,/LEFT JOIN qbo_activity a ON a.response_id=q.id/)
 assert.match(QBO_EXPORT_QUERY,/FROM actor t/)
 assert.match(QBO_EXPORT_QUERY,/l\.evidence_status IN \('CURRENT_SOURCE_ONLY','VERIFIED_EFFECTIVE_DATE'\)/)
 assert.match(QBO_EXPORT_QUERY,/ar.restored_at IS NULL/)
 assert.ok(!/\b(?:INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)\s+(?:INTO|TABLE|FROM|qbo)/i.test(QBO_EXPORT_QUERY))
})
test('pagination preserves authorized records and rejects duplicate IDs',async()=>{
 let calls=0
 const data=Array.from({length:251},(_,i)=>({response_id:'Q-'+String(i).padStart(4,'0'),qbo_type:i%2?'NDA':'RFQ',achievement_date:'2026-06-30',activity_present:0}))
 const db={prepare(sql){assert.equal(sql,QBO_EXPORT_QUERY);return {bind(actor,last,last2,limit){assert.equal(actor,123);assert.equal(last,last2);assert.equal(limit,250);return {async all(){calls++;return {success:true,results:data.filter(r=>last===null||r.response_id>last).slice(0,limit)}}}}}}}
 assert.equal((await readScopedQboRows(db,123,'2026-11-30')).length,251)
 assert.equal(calls,2)
 const duplicate={prepare(){return {bind(){return {async all(){return {results:[data[0],data[0]]}}}}}}}
 await assert.rejects(readScopedQboRows(duplicate,123,'2026-11-30'),/Duplicate/)
})

test('legacy labels use the recorded booking date without inventing achievement dates',()=>{
 const raw={response_id:'L-1',qbo_type:'NDA',achievement_date:null,booked_date:'2026-06-30',scheduled_date:'2026-07-02',activity_present:0,attribution_basis:'CURRENT_EMAIL_CANDIDATE_ONLY',sdr_name:'Sam'}
 const row=normalizeQboExportRow(raw,'2026-11-30')
 assert.equal(row.achievement_date,null)
 assert.equal(row.booked_date,'2026-06-30')
 assert.equal(row.scheduled_date,'2026-07-02')
 assert.equal(row.legacy_data_quality,'Legacy incomplete; achievement date unrecorded (booking date used)')
 assert.equal(row.meeting_outcome,'N/A')
 assert.equal(normalizeQboExportRow({...raw,booked_date:null,scheduled_date:'2026-06-29'},'2026-11-30').legacy_data_quality,'Legacy incomplete; achievement date unrecorded (scheduled date used)')
})

test('native field form shares the same canonical allowlist and required Response ID',()=>{
 const u=s=>new URL('https://example.com/exports'+s)
 assert.deepEqual(parseQboDownloadColumns(u('?download=1&field=qbo_type&field=sdr_name')),['response_id','sdr_name','qbo_type'])
 assert.deepEqual(parseQboDownloadColumns(u('?download=1')),['response_id'])
 for(const q of ['?download=2','?download=1&download=1','?field=sdr_name','?download=1&columns=sdr_name','?download=1&field=pm_notes','?download=1&field=sdr_name&field=sdr_name','?download=1&actor=7'])assert.throws(()=>parseQboDownloadColumns(u(q)))
})

test('authenticated SDR TL sees only approved checkbox fields; submit downloads selected CSV',async()=>{
 const expires=Date.now()+600000
 let qboReads=0
 let allowTl=true
 let active=true
 const env={
  LYNX_QBO_EXPORTS_ENABLED:'true',LYNX_SLACK_OTP_ENABLED:'true',
  LYNX_OTP_HASH_SECRET:'x'.repeat(40),LYNX_OTP_DISPATCH_TOKEN:'x'.repeat(40),
  LYNX_OTP_RATE_LIMITER:{limit:async()=>({success:true})},CHUCK_OTP_DELIVERY:{fetch:async()=>new Response()},
  injcoedb:{prepare(sql){return {bind(...values){return {
   async first(){
    assert.match(sql,/SELECT s\.\*,i\.slack_member_id/)
    return active?{role:allowTl?'tl':'sdr',idle_expires_ms:expires,absolute_expires_ms:expires}:null
   },
   async all(){
    if(sql.startsWith('SELECT DISTINCT u.user_id')){
     assert.match(sql,/p\.role='TL' AND p\.team='SDR'/)
     return {results:allowTl?[{user_id:1}]:[]}
    }
    assert.equal(sql,QBO_EXPORT_QUERY)
    assert.equal(values[0],1)
    qboReads++
    return {success:true,results:[{response_id:'Q-1',qbo_type:'NDA',sdr_name:'Example SDR'}]}
   }
  }}}}}
 }
 const request=(q='')=>new Request('https://example.com/exports'+q,{headers:{Cookie:'__Host-lynx-otp='+'a'.repeat(43)}})
 const page=await handleQboExport(request(),env)
 assert.equal(page.status,200)
 assert.match(page.headers.get('Content-Type'),/^text\/html/)
 assert.equal(page.headers.get('Cache-Control'),'private, no-store')
 assert.equal(page.headers.get('Content-Disposition'),null)
 assert.match(page.headers.get('Content-Security-Policy'),/form-action 'self'/)
 const html=await page.text()
 assert.match(html,/<form method="get" action="\/exports">/)
 assert.match(html,/Response ID \(required\)/)
 assert.match(html,/Download CSV/)
 const offered=[...html.matchAll(/name="field" value="([^"]+)"/g)].map(m=>m[1])
 assert.deepEqual(offered,DIRECT_QBO_COLUMNS.filter(id=>id!=='response_id'))
 const checked=[...html.matchAll(/name="field" value="([^"]+)" data-standard="true" checked/g)].map(m=>m[1])
 assert.deepEqual(checked,QBO_EXPORT_COLUMNS.filter(c=>c.standard&&!c.required&&DIRECT_QBO_COLUMNS.includes(c.id)).map(c=>c.id))
 assert.equal(qboReads,0,'selector must not read QBO rows')
 const download=await handleQboExport(request('?download=1&field=qbo_type&field=sdr_name'),env)
 assert.equal(download.status,200)
 assert.match(download.headers.get('Content-Disposition'),/^attachment;/)
 assert.equal((await download.text()).replace(/^\uFEFF/,''),'"Response ID","SDR Name","QBO Type"\r\n"Q-1","Example SDR","NDA"\r\n')
 assert.equal(qboReads,1)
 const direct=await handleQboExport(request('?columns=qbo_type'),env)
 assert.equal(direct.status,200)
 assert.match(await direct.text(),/"Response ID","QBO Type"/)
 allowTl=false
 for(const suffix of ['', '?download=1&field=qbo_type'])assert.equal((await handleQboExport(request(suffix),env)).status,403)
 allowTl=true;active=false
 assert.equal((await handleQboExport(request(),env)).status,403)
 assert.equal(qboReads,2)
})
