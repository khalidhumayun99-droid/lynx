import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
const base = 'http://127.0.0.1:4173'
const account = { account_id:'acct_sample_a', client_name:'Sample A', sir_name:'SIR Example', atl_name:'ATL Example',
  next_delivery_due_date:null,delivery_schedule_note:null,record_version:1 }
let sheet = { workbook_id:'8f5b2486-ea85-46e8-8d33-64a876c87118',
  workbook_name:'Sample A_2026_November_1_Industry.csv', processed_at:'2026-11-02T16:00:00Z',
  total_leads:398,account_id:'acct_sample_a',client_name:'Sample A',sir_name:'SIR Example',atl_name:'ATL Example',
  campaign:'Industry',year:2026,month:'November',week:1,mapping_status:'MATCHED',
  sdr_sharing_status:null,sdr_shared_date:null,shared_to_atl_name:null,
  client_verification_status:null,client_shared_date:null,client_response_date:null,
  client_followup_due_date:null,campaign_focus:null,priority_notes:null,manager_notes:null,record_version:0 }
await page.route('**/api/operations/**', async route => {
  const req = route.request(), url = new URL(req.url())
  const json = obj => route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(obj)})
  if(req.method()==='PATCH' && url.pathname.includes('/sheets/')){
    const body=JSON.parse(req.postData() || '{}')
    assert.equal(body.expectedVersion,sheet.record_version)
    sheet={...sheet,...body,record_version:sheet.record_version+1}
    return json({ok:true,record_version:sheet.record_version})
  }
  if(req.method()==='PATCH' && url.pathname.includes('/accounts/')){
    const body=JSON.parse(req.postData() || '{}')
    assert.equal(body.expectedVersion,account.record_version)
    Object.assign(account,body,{record_version:account.record_version+1})
    return json({ok:true,record_version:account.record_version})
  }
  if(url.pathname==='/api/operations/accounts')return json({ok:true,accounts:[account]})
  if(url.pathname==='/api/operations/summary')return json({ok:true,today:'2026-11-02',
    cleaned_today:1,total_leads_today:398,shared:sheet.sdr_sharing_status==='SHARED'?1:0,
    not_shared:sheet.sdr_sharing_status==='NOT_SHARED'?1:0,unrecorded:sheet.sdr_sharing_status===null?1:0,awaiting_reply:0,scan_truncated:false})
  if(url.pathname==='/api/operations/sheets')return json({ok:true,total:1,sheets:[sheet],scan_truncated:false})
  return route.fulfill({status:404,body:'Not found'})
})
try {
  await page.goto(base+'/',{waitUntil:'domcontentloaded'})
  await page.getByRole('button',{name:/OPERATIONS HUB/i}).click()
  assert.ok(page.url().endsWith('/COEOps'))
  await page.getByRole('heading',{name:'Operations Hub'}).waitFor()
  // A shared direct link must load the complete dashboard, not the retired shell.
  await page.goto(base+'/COEOps',{waitUntil:'domcontentloaded'})
  await page.getByRole('heading',{name:'Operations Hub'}).waitFor()
  await page.getByText('398',{exact:true}).first().waitFor()
  await page.getByRole('button',{name:'All sheets'}).click()
  await page.getByRole('button',{name:/Update Sample A/i}).click()
  await page.getByRole('dialog',{name:'Sample A'}).waitFor()
  await page.getByRole('combobox',{name:'Shared with ATL'}).selectOption('SHARED')
  await page.getByRole('combobox',{name:'Verification status'}).selectOption('AWAITING_REPLY')
  await page.getByRole('button',{name:'Save changes'}).click()
  await page.getByRole('dialog',{name:'Sample A'}).waitFor({state:'hidden'})
  assert.equal(sheet.sdr_sharing_status,'SHARED')
  assert.equal(sheet.client_verification_status,'AWAITING_REPLY')
  await page.getByRole('button',{name:'Accounts & due dates'}).click()
  await page.getByRole('button',{name:'Set date'}).click()
  await page.getByRole('dialog',{name:/Sample A · Next delivery/}).waitFor()
  await page.getByRole('textbox',{name:'Delivery notes'}).fill('Weekly delivery plan')
  await page.getByRole('button',{name:'Save changes'}).click()
  await page.getByRole('dialog',{name:/Sample A · Next delivery/}).waitFor({state:'hidden'})
  assert.equal(account.delivery_schedule_note,'Weekly delivery plan')
  await page.screenshot({path:'operations/tests/operations-preview.png',fullPage:true})
  assert.deepEqual(errors,[])
} finally { await browser.close() }
