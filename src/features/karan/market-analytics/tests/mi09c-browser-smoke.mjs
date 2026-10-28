import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173'
const SOURCE='cb_'+'1'.repeat(40),HASH='2'.repeat(64),BATCH='batch_'+'a'.repeat(40),JOB='job_'+'3'.repeat(40),WORK='4'.repeat(64)
const source={sourceId:SOURCE,sourceHash:HASH,sourceVersion:7}
const source2={sourceId:'cb_'+'8'.repeat(40),sourceHash:'9'.repeat(64),sourceVersion:8}
const preview={ok:true,schema:'CHUCK_MI09C_DISCOVERY_PREVIEW/v1',status:'ready',discoveryRevision:'5'.repeat(64),
 candidates:[source],candidateCount:1,scanned:1,nextCursor:null,quota:{remaining:25,utcDay:'2026-10-28'},previewToken:'p'.repeat(160)}
const item=(phase,reasonCode=null)=>({...source,phase,jobId:['pending','intent'].includes(phase)?null:JOB,
 workId:['pending','intent'].includes(phase)?null:WORK,jobRevision:['pending','intent'].includes(phase)?null:2,
 executionRevision:['pending','intent'].includes(phase)?null:2,reasonCode})
const status=(phase,revision,currentItem,cursor=0)=>({ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:'current',batchId:BATCH,
 revision,revisionHash:String(revision).repeat(64).slice(0,64),phase,cursor,total:1,counts:{[currentItem.phase]:1},items:[currentItem],
 quotaUtcDay:'2026-10-28',createdAt:'2026-10-28T01:00:00.000Z',updatedAt:`2026-10-28T01:0${Math.min(revision,9)}:00.000Z`})
const itemFor=(pin,phase)=>({...pin,phase,jobId:phase==='pending'?null:JOB,workId:phase==='pending'?null:WORK,
 jobRevision:phase==='pending'?null:2,executionRevision:phase==='pending'?null:2,reasonCode:null})
const twoStatus=(phase,revision,cursor,items,resultStatus='current')=>({ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:resultStatus,batchId:BATCH,
 revision,revisionHash:'b'.repeat(64),phase,cursor,total:2,counts:Object.fromEntries(items.map(x=>[x.phase,(items.filter(y=>y.phase===x.phase).length)])),items,
 quotaUtcDay:'2026-10-28',createdAt:'2026-10-28T01:00:00.000Z',updatedAt:'2026-10-28T01:09:00.000Z'})

let pauseSeenResolve,pauseReleaseResolve
const pauseSeen=new Promise(resolve=>pauseSeenResolve=resolve),pauseRelease=new Promise(resolve=>pauseReleaseResolve=resolve)
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
try{
 const page=await browser.newPage(),requests=[],errors=[];let recoveryMode=false,recoveryLost=false;const recoveryAdvanceBodies=[]
 page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(15_000)
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(errors.push('external '+route.request().url()),route.abort()))
 await page.route('**/api/mi-batch/*',async route=>{
  const name=new URL(route.request().url()).pathname.split('/').at(-1);requests.push(name)
  let body
  if(recoveryMode){
   if(name==='csrf')body={ok:true,csrfToken:'x'.repeat(64)}
   else if(name==='status')body=recoveryLost?
    twoStatus('ready',5,1,[itemFor(source,'completed'),itemFor(source2,'pending')]):
    twoStatus('ready',1,0,[itemFor(source,'pending'),itemFor(source2,'pending')])
   else if(name==='advance'){
    recoveryAdvanceBodies.push(route.request().postDataJSON())
    if(recoveryAdvanceBodies.length===1){recoveryLost=true;return route.abort('failed')}
    body=recoveryAdvanceBodies.length===2?
     twoStatus('ready',5,1,[itemFor(source,'completed'),itemFor(source2,'pending')],'replayed'):
     twoStatus('completed',9,2,[itemFor(source,'completed'),itemFor(source2,'completed')])
   }else return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({ok:false,code:'disabled'})})
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})
  }
  if(name==='csrf')body={ok:true,csrfToken:'x'.repeat(64)}
  else if(name==='preview')body=preview
  else if(name==='start')body=status('ready',1,item('pending'))
  else if(name==='pause'){pauseSeenResolve();await pauseRelease;body=status('paused',2,item('pending'))}
  else if(name==='resume')body=status('ready',3,item('pending'))
  else if(name==='advance')body=status('blocked',4,item('needs_operator','operator_review'))
  else if(name==='reconcile')body=status('completed',5,item('completed'),1)
  else if(name==='status')body=status('ready',3,item('pending'))
  else return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({ok:false,code:'disabled'})})
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})
 })

 await page.goto(BASE+'/MarketIntelligence/evidence',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Selective batch — 9C-1'}).waitFor();assert.deepEqual(requests,[])
 await page.getByRole('button',{name:'Discover & preview'}).click();await page.getByText(/Changed archived sources: 1/).waitFor()
 assert.deepEqual(requests,['preview'])
 await page.getByText(/Approved archived revision 1/).click();await page.getByRole('button',{name:'Start selected (1)'}).click()
 await page.getByText('ready',{exact:true}).first().waitFor();assert.deepEqual(requests.slice(-2),['csrf','start'])

 const pauseClick=page.getByRole('button',{name:'Pause batch'}).click();await pauseSeen
 const pending=await page.evaluate(()=>Object.fromEntries(Object.entries(sessionStorage)))
 assert.deepEqual(Object.keys(pending).sort(),[`mi09c1:command:${BATCH}`,`mi09c1:pause:${BATCH}`].sort());assert.match(pending[`mi09c1:pause:${BATCH}`],/^mi09c-[a-f0-9]{32}$/)
 assert(!JSON.stringify(pending).includes('previewToken'));assert(!JSON.stringify(pending).includes('PRIVATE'))
 pauseReleaseResolve();await pauseClick;await page.getByText('paused',{exact:true}).first().waitFor()
 await page.getByRole('button',{name:'Resume batch'}).click();await page.getByText('ready',{exact:true}).first().waitFor()
 await page.getByRole('button',{name:'Advance one source'}).click();await page.getByText('blocked',{exact:true}).first().waitFor()
 assert.equal(requests.filter(name=>name==='advance').length,1)
 await page.getByRole('button',{name:'Reconcile observed outcome'}).click();await page.getByText('completed',{exact:true}).first().waitFor()
 assert.equal(requests.filter(name=>name==='reconcile').length,1)
 const requestCount=requests.length;await page.waitForTimeout(250);assert.equal(requests.length,requestCount,'a background request ran after completion')
 assert.equal(await page.getByText('PRIVATE RAW SOURCE').count(),0);assert.deepEqual(errors,[])

 recoveryMode=true;const recoveryPage=page;recoveryPage.setDefaultTimeout(15_000)
 await recoveryPage.goto(BASE+'/MarketIntelligence/evidence',{waitUntil:'networkidle'})
 await recoveryPage.getByLabel('Batch ID').fill(BATCH);await recoveryPage.getByRole('button',{name:'Read current status'}).click()
 await recoveryPage.getByText('0 / 2',{exact:true}).waitFor();await recoveryPage.getByRole('button',{name:'Advance one source'}).click()
 await recoveryPage.getByRole('button',{name:'Recover previous command receipt'}).waitFor()
 await recoveryPage.getByRole('button',{name:'Read current status'}).click();await recoveryPage.getByText('1 / 2',{exact:true}).waitFor()
 await recoveryPage.reload({waitUntil:'networkidle'});await recoveryPage.getByLabel('Batch ID').fill(BATCH)
 await recoveryPage.getByRole('button',{name:'Read current status'}).click();await recoveryPage.getByText('1 / 2',{exact:true}).waitFor()
 await recoveryPage.getByRole('button',{name:'Recover previous command receipt'}).click()
 await recoveryPage.getByText(/Original command receipt recovered/).waitFor()
 assert.equal(recoveryAdvanceBodies[0].expectedBatchRevision,1);assert.deepEqual(recoveryAdvanceBodies[1],recoveryAdvanceBodies[0])
 await recoveryPage.getByRole('button',{name:'Read current status'}).click();await recoveryPage.getByText('1 / 2',{exact:true}).waitFor()
 await recoveryPage.getByRole('button',{name:'Advance one source'}).click();await recoveryPage.getByText('2 / 2',{exact:true}).waitFor()
 assert.equal(recoveryAdvanceBodies[2].expectedBatchRevision,5);assert.notEqual(recoveryAdvanceBodies[2].idempotencyKey,recoveryAdvanceBodies[0].idempotencyKey)
 await recoveryPage.close();assert.deepEqual(errors,[])
 console.log('MI09C1 Chromium passed: zero preload, explicit discover/start/pause/resume/one advance/reconcile, safe pending storage, no automatic processing')
}finally{await browser.close()}
