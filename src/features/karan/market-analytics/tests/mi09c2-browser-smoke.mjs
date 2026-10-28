import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',REFRESH='refresh_'+'1'.repeat(40),BATCH='batch_'+'2'.repeat(40),CASE='case_'+'3'.repeat(40)
const casePin={caseId:CASE,revision:2,revisionHash:'4'.repeat(64),profileId:null,previousAssessmentId:null,previousAssessmentHash:null,reasonCodes:['source_revision_changed','connected_graph_changed']}
const status=(phase,revision,extra={})=>({ok:true,schema:'CHUCK_MI09C2_REFRESH_STATUS/v1',status:'current',refreshId:REFRESH,revision,revisionHash:String(revision).repeat(64).slice(0,64),phase,batchId:BATCH,batchRevision:9,graphJobId:phase==='extraction_committed'?null:'cg_'+'5'.repeat(40),graphCheckpoint:phase==='extraction_committed'?0:1,previousGraphHash:null,graphHash:['graph_committed','invalidation_committed','case_batch_ready','case_batch_running'].includes(phase)?'6'.repeat(64):null,affectedCases:['case_batch_ready','case_batch_running'].includes(phase)?[casePin]:[],selectedCases:phase==='case_batch_running'?[casePin]:[],caseCursor:0,assessmentJobs:[],publicationRefs:[],processingStatus:'review_required',verificationStatus:'unverified',reviewStatus:'pending',createdAt:'2026-10-29T02:04:00.000Z',updatedAt:'2026-10-29T02:09:00.000Z',...extra})

const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
try{
 const page=await browser.newPage(),requests=[],errors=[],advanceBodies=[];let abortAdvance=true
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15_000)
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(errors.push('external '+route.request().url()),route.abort()))
 await page.route('**/api/mi-connected/*',async route=>{const name=new URL(route.request().url()).pathname.split('/').at(-1);requests.push(name);let body
  if(name==='csrf')body={ok:true,csrfToken:'x'.repeat(64)}
  else if(name==='start')body=status('extraction_committed',1)
  else if(name==='status')body=status('case_batch_ready',6)
  else if(name==='select')body=status('case_batch_running',7)
  else if(name==='advance'){advanceBodies.push(route.request().postDataJSON());if(abortAdvance){abortAdvance=false;return route.abort('failed')}body={...status('case_batch_running',8),status:'replayed',recordedAt:'2026-10-29T02:10:00.000Z'}}
  else return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({ok:false,code:'disabled'})})
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})
 })
 await page.goto(BASE+'/MarketIntelligence/evidence',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Connected refresh — 9C-2'}).waitFor();assert.deepEqual(requests,[])
 await page.getByLabel('Completed 9C-1 batch reference').fill(BATCH);await page.getByRole('button',{name:'Start connected refresh'}).click();await page.getByText('extraction_committed',{exact:true}).waitFor();assert.deepEqual(requests,['csrf','start'])
 const count=requests.length;await page.waitForTimeout(250);assert.equal(requests.length,count,'background refresh request ran')
 await page.getByLabel('Connected refresh ID').fill(REFRESH);await page.getByRole('button',{name:'Read connected refresh status'}).click();await page.getByText('case_batch_ready',{exact:true}).waitFor()
 await page.getByText(/Affected case 1/).click();await page.getByRole('button',{name:'Confirm selected cases (1)'}).click();await page.getByText('case_batch_running',{exact:true}).waitFor()
 assert.equal(await page.getByText('Processed — not yet',{exact:true}).count(),1);assert.equal(await page.getByText('Human verification — unverified / pending',{exact:true}).count(),1)
 await page.getByRole('button',{name:'Advance one connected checkpoint'}).click();await page.getByRole('button',{name:'Recover connected command'}).waitFor()
 const pending=await page.evaluate(()=>Object.fromEntries(Object.entries(sessionStorage)));assert.ok(pending[`mi09c2:command:${REFRESH}`]);assert(!JSON.stringify(pending).includes('SECRET'))
 await page.getByRole('button',{name:'Recover connected command'}).click();await page.getByText(/Original connected command receipt recovered/).waitFor();assert.equal(advanceBodies.length,2);assert.deepEqual(advanceBodies[1],advanceBodies[0])
 assert.deepEqual(errors,[]);console.log('MI09C2 Chromium passed: zero preload, explicit start/read/select/advance, stable recovery, separate verification state')
}finally{await browser.close()}
