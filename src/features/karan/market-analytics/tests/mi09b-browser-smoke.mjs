import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',MID='cb_'+'1'.repeat(40),JOB='job_'+'2'.repeat(40),HASH='3'.repeat(64)
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
try{
 const page=await browser.newPage(),requests=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(errors.push('external '+route.request().url()),route.abort()))
 await page.route('**/api/mi-refresh/*',route=>{const name=new URL(route.request().url()).pathname.split('/').at(-1);requests.push(name);const common={ok:true,schema:'CHUCK_MI09B_REFRESH_STATUS/v1',status:'current',jobId:JOB,sourceId:MID,sourceHash:HASH,sourceVersion:1,job:{revision:2,revisionHash:HASH,state:'running',progress:{changedMeetingRevisions:0,externalFetches:0,retryCount:0},createdAt:'2026-10-27T00:00:00.000Z',updatedAt:'2026-10-27T00:01:00.000Z'},executionRevision:2,executionRevisionHash:HASH,phase:'running',nextAction:'advance',updatedAt:'2026-10-27T00:01:00.000Z'};const data=name==='csrf'?{ok:true,csrfToken:'a'.repeat(64)}:name==='preview'?{ok:true,status:'ready',previewToken:'p'.repeat(120),source:{meetingId:MID,sourceHash:HASH,sourceVersion:1},quota:{remaining:24},wouldReuseOutput:false}:common;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)})})
 await page.goto(BASE+'/MarketIntelligence/evidence',{waitUntil:'networkidle'});await page.getByRole('heading',{name:'Manual archived-source refresh'}).waitFor();assert.equal(requests.length,0)
 await page.getByLabel('Meeting ID').fill(MID);await page.getByLabel('Expected source SHA-256').fill(HASH);await page.getByRole('button',{name:'Preview exact source'}).click();await page.getByText(/Preview ready/).waitFor();assert.deepEqual(requests,['preview'])
 await page.getByRole('button',{name:'Start approved refresh'}).click();await page.waitForTimeout(200);assert.equal(await page.getByLabel('Job ID').inputValue(),JOB);assert.deepEqual(requests.slice(-2),['csrf','start']);assert.equal(requests.filter(x=>x==='advance').length,0)
 await page.getByRole('button',{name:'Load status'}).click();await page.getByText('running',{exact:true}).first().waitFor();await page.getByRole('button',{name:'Advance once'}).click();await page.waitForTimeout(200);assert.deepEqual(requests.slice(-2),['csrf','advance'])
 assert.equal(await page.getByText('PRIVATE RAW SOURCE').count(),0);assert.deepEqual(errors,[])
 console.log('MI09B Chromium passed: zero preload, explicit preview/start/status/advance, CSRF mutations, no auto-advance or raw rendering')
}finally{await browser.close()}
