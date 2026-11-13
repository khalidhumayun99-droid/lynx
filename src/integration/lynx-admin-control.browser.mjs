import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const origin='http://127.0.0.1:4173'
const browser=await chromium.launch({headless:true})
try{
 const page=await browser.newPage()
 const snapshot={
  ok:true,operatorId:'slack:U0A00000001',role:'admin',readOnly:true,source:'injcoedb',
  accounts:[
   {account:'Client Alpha',coe_member_id:'U0A00000002',apm_member_id:null,
    pm_member_id:null,atl_member_id:'U0B0T2WAKDF',atl_name:'Sample ATL',
    sagi_workspace_label:'SAGI_ALPHA',active:1,updated_at:'2026-11-11T12:00:00Z'},
   {account:'Client Beta',coe_member_id:null,apm_member_id:null,pm_member_id:null,
    atl_member_id:null,atl_name:null,sagi_workspace_label:null,
    active:0,updated_at:'2026-11-12T12:00:00Z'}
  ],
  people:[{member_id:'U0A00000002',name:'Employee One',email:'employee@example.test',
   role:'SDR',team:'SDR',manager_member_id:'U0B0T2WAKDF',active:1,updated_at:null}],
  sdrs:[{sdr_member_id:'U0A00000002',sdr_name:'Employee One',sdr_email:'employee@example.test',
   atl_member_id:'U0B0T2WAKDF',atl_name:'Sample ATL',tl_member_id:null,
   tl_name:'Sample TL',active:1,updated_at:null}],
  stats:{totalAccounts:2,totalPeople:1,totalSdrMappings:1,activeAccounts:1,
   unmappedAccounts:1,unmappedSdrs:0,auditEvents:0,mappingHistoryEvents:1,
   auditAvailable:true,mappingHistoryAvailable:true,
   accountListTruncated:false,peopleListTruncated:false,sdrListTruncated:false}
 }
 const audit={ok:true,readOnly:true,auditAvailable:true,mappingHistoryAvailable:true,
  auditCount:0,mappingHistoryCount:1,historyTruncated:false,
  events:[{eventId:'c1',operatorId:'U0A00000003',entity:'account',key:'Client Alpha',
   action:'assign',before:{atl_name:'Original ATL'},after:{atl_name:'Sample ATL'},
   reason:null,at:'2026-11-13T10:00:00Z',source:'mapping_audit_log'}]
 }
 await page.route('**/api/lynx-auth/admin/control/snapshot',async r=>{
  await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(snapshot)})
 })
 await page.route('**/api/lynx-auth/admin/control/audit',async r=>{
  await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(audit)})
 })
 await page.goto(origin+'/AdminControl',{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'Admin Control',exact:true}).waitFor()
 await page.getByText('Client Alpha').waitFor()
 assert.equal(await page.getByLabel('Private operator password').count(),0,
  'Old separate password field must be gone')
 assert.equal(await page.getByRole('button',{name:/Add Account/i}).count(),0,
  'Mapping write controls must remain disabled')
 assert.equal(await page.getByRole('button',{name:/Change owner/i}).count(),0,
  'Mapping reassignment controls must remain disabled')
 await page.getByRole('tab',{name:'SDR Assignments'}).click()
 await page.getByText('Employee One').waitFor()
 await page.getByRole('tab',{name:'Organization'}).click()
 await page.getByText('employee@example.test').waitFor()
 await page.getByRole('tab',{name:'Change History'}).click()
 await page.getByText('Historical mapping audit').waitFor()
 await page.getByText('Original ATL').waitFor()
 assert.equal(await page.getByText('Admin Control audit').count(),0,
  'Legacy mapping events must not falsely appear in the new admin audit ledger')
 console.log('PASS Admin Control: no password, real data sections, legacy audit and no write controls')
}finally{await browser.close()}
