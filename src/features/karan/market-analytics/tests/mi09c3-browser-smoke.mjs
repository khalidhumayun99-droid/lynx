import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',REFRESH='refresh_'+'1'.repeat(40),DISPATCH='dispatch_'+'2'.repeat(40),TIME='2026-10-29T02:04:00.000Z'
const current=dispatch=>({ok:true,schema:'CHUCK_MI09C2_REFRESH_STATUS/v1',status:'current',refreshId:REFRESH,revision:1,revisionHash:'3'.repeat(64),phase:'extraction_committed',batchId:'batch_'+'4'.repeat(40),batchRevision:8,graphJobId:null,graphCheckpoint:0,previousGraphHash:null,graphHash:null,affectedCases:[],selectedCases:[],caseCursor:0,assessmentJobs:[],publicationRefs:[],processingStatus:'review_required',verificationStatus:'unverified',reviewStatus:'pending',createdAt:TIME,updatedAt:TIME,dispatch})
const ticket={ok:true,schema:'CHUCK_MI09C2_DISPATCH_STATUS/v1',status:'queued',dispatchId:DISPATCH,refreshId:REFRESH,expectedRevision:1,revision:1,revisionHash:'5'.repeat(64),attempts:0,maxAttempts:4,retryAt:null,lastErrorCode:null,resultRevision:null,resultPhase:null,createdAt:TIME,updatedAt:TIME}
const browser=await chromium.launch({headless:true,channel:process.env.MI_BROWSER_CHANNEL??'chrome'})
try{
 const page=await browser.newPage(),requests=[],pauseBodies=[],errors=[];let dispatch=null,dropPause=true,rejectPause=false
 page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message))
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(errors.push('external request'),route.abort()))
 await page.route('**/api/mi-connected/*',async route=>{
  const name=new URL(route.request().url()).pathname.split('/').at(-1);requests.push(name)
  if(name==='csrf')return route.fulfill({json:{ok:true,csrfToken:'x'.repeat(64)}})
  if(name==='dispatch')dispatch={...ticket}
  if(name==='dispatch-pause'){if(rejectPause){rejectPause=false;dispatch={...ticket,status:'outcome_unknown',revision:4,attempts:1};return route.fulfill({status:409,json:{ok:false,code:'stale'}})}pauseBodies.push(route.request().postDataJSON());dispatch={...ticket,status:'paused',revision:2,lastErrorCode:'operator_request'};if(dropPause){dropPause=false;return route.abort('failed')}}
  if(name==='dispatch-resume')dispatch={...ticket,revision:3}
  if(name==='dispatch-reconcile')dispatch={...dispatch,revision:5,lastErrorCode:'operator_required'}
  return route.fulfill({json:current(dispatch)})
 })
 const connected=page.getByRole('region',{name:'Connected intelligence refresh',exact:true})
 await page.goto(BASE+'/MarketIntelligence/evidence',{waitUntil:'networkidle'});await connected.getByRole('button',{name:'Queue one approved checkpoint',exact:true}).waitFor();assert.deepEqual(requests,[])
 await page.getByLabel('Connected refresh ID').fill(REFRESH);await page.getByRole('button',{name:'Read connected refresh status'}).click();await connected.getByRole('button',{name:'Queue one approved checkpoint',exact:true}).click();await page.getByText('queued',{exact:true}).waitFor()
 await page.getByRole('button',{name:'Pause dispatch',exact:true}).click();await page.getByRole('button',{name:'Recover dispatch control'}).waitFor()
 await page.getByRole('button',{name:'Read connected refresh status'}).click();await page.getByText('paused',{exact:true}).waitFor();await page.getByRole('button',{name:'Recover dispatch control'}).click();await page.getByRole('button',{name:'Recover dispatch control'}).waitFor({state:'hidden'});assert.equal(pauseBodies.length,2);assert.deepEqual(pauseBodies[0],pauseBodies[1]);assert.equal(pauseBodies[0].expectedRevision,1)
 await page.getByRole('button',{name:'Resume dispatch',exact:true}).click();await page.getByText('queued',{exact:true}).waitFor()
 rejectPause=true;await page.getByRole('button',{name:'Pause dispatch',exact:true}).click();await page.getByText(/MI09C2_STALE/).waitFor();assert.equal(await page.getByRole('button',{name:'Recover dispatch control'}).count(),0,'definitively rejected control must not trap the UI')
 await page.getByRole('button',{name:'Read connected refresh status'}).click();await page.getByText('outcome_unknown',{exact:true}).waitFor();await page.getByRole('button',{name:'Reconcile dispatch',exact:true}).click();await page.getByText('operator_required',{exact:true}).waitFor()
 assert.equal(await page.getByText('Human verification — unverified / pending',{exact:true}).count(),1)
 const count=requests.length;await page.waitForTimeout(200);assert.equal(requests.length,count)
 await page.reload({waitUntil:'networkidle'});assert.equal(requests.length,count,'reload must not execute or poll')
 assert.deepEqual(errors,[]);console.log('MI09C3 Chromium PASS: no preload/poll, explicit dispatch, exact lost-control recovery, unknown outcome reconciliation, unverified status, no external request')
}finally{await browser.close()}
