// Fictional-only race regressions. Every API call is intercepted locally.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',A='case_'+'a'.repeat(40),B='case_'+'b'.repeat(40),HASH='c'.repeat(64)
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
const deferred=()=>{let release;const promise=new Promise(r=>release=r);return {promise,release}}
const aDetail=deferred(),submission=deferred(),calls=[],errors=[]
let revoke=false
const record=(id)=>({schema:'CHUCK_INTELLIGENCE_CASE/v1',caseId:id,revision:1,scope:{visibility:'client_private',clientId:'bremer'},domain:'internal',ownerId:'U_'+'d'.repeat(32),
 question:id===A?'First fictional sensitive question':'Second fictional sensitive question',hypothesis:'Requires review',market:'Fictional parts',application:'Unknown',lifecycle:'investigating',reviewStatus:'pending',verificationStatus:'unverified',processingStatus:'review_required',
 demand:{state:'unknown',evidenceRefs:[]},fit:{state:'unknown',evidenceRefs:[]},accessibility:{state:'unknown',evidenceRefs:[]},companyRoles:[],evidenceRefs:[],observationRefs:[],blockers:[],nextQuestions:[],eventRefs:[],history:[],updatedAt:'2020-01-01T00:00:00Z'})
try{
 const page=await browser.newPage();page.setDefaultTimeout(15000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():(errors.push('External request'),r.abort()))
 await page.route('**/api/mi-private/*',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname.split('/').at(-1),body=req.method()==='POST'?req.postDataJSON():{}
  calls.push({path,body});let data
  if(path==='cases')data={ok:true,status:'current',items:[A,B].map(id=>({caseId:id,status:'current',question:record(id).question,lifecycle:'investigating',reviewStatus:'pending',revision:1,updatedAt:'2020-01-01T00:00:00Z'})),hasMore:false,nextCursor:null}
  else if(path==='case'){
   if(body.caseId===A)await aDetail.promise
   data={ok:true,status:'current',caseId:body.caseId,revision:1,revisionHash:HASH,case:record(body.caseId),eventsCount:0}
  }else if(path==='case-events')data=revoke?{ok:true,status:'stale'}:{ok:true,status:'current',caseId:body.caseId,revision:1,total:0,offset:0,hasMore:false,nextOffset:null,events:[]}
  else if(path==='write-csrf')data={ok:true,csrfToken:'e'.repeat(64)}
  else if(path==='case-create'){await submission.promise;data={ok:true,status:'recorded',caseId:A,revision:1,revisionHash:HASH}}
  else throw Error('Unexpected route '+path)
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)})
 })
 await page.goto(BASE+'/MarketIntelligence/implications',{waitUntil:'networkidle'})
 await page.getByRole('button',{name:'Load authorized case directory'}).click()
 const firstRequest=page.waitForRequest(r=>r.url().endsWith('/case')&&r.postDataJSON().caseId===A)
 await page.getByRole('button',{name:/First fictional sensitive question/}).click();await firstRequest
 await page.getByRole('button',{name:/Second fictional sensitive question/}).click()
 await page.getByRole('region',{name:'Record human feedback'}).waitFor()
 aDetail.release();await page.waitForLoadState('networkidle')
 assert.equal(await page.getByRole('heading',{name:'Case detail · '+B.slice(0,16)+'…'}).count(),1)
 const caseSection=page.getByRole('region',{name:'Intelligence cases and human outcomes'})
 assert.equal(await caseSection.getByText('First fictional sensitive question',{exact:true}).count(),0,'An aborted case response must not render under another case ID')
 revoke=true
 await page.getByRole('button',{name:'Refresh selected case and history'}).click()
 await caseSection.getByText('The source or assessment changed. Refresh the selected record before reviewing.',{exact:true}).first().waitFor()
 assert.equal(await caseSection.getByText(/Second fictional sensitive question/).count(),0,'Stale history invalidates a successful detail and cached directory')
 assert.equal(await page.getByRole('region',{name:'Record human feedback'}).count(),0,'No mutation form remains for a known stale case')
 const nav=page.getByRole('navigation',{name:'Intelligence sections'})
 await nav.getByRole('link',{name:'External Intelligence'}).click()
 await nav.getByRole('link',{name:'What It Means to Us'}).click()
 await page.getByLabel('Case question').fill('Third fictional pending question')
 const pending=page.waitForRequest(r=>r.url().endsWith('/case-create'))
 await page.getByRole('button',{name:'Create research case'}).click();await pending
 await nav.getByRole('link',{name:'External Intelligence'}).click()
 const readCount=calls.filter(c=>['case','case-events'].includes(c.path)).length
 const response=page.waitForResponse(r=>r.url().endsWith('/case-create'))
 submission.release();await response;await page.waitForLoadState('networkidle')
 assert.equal(calls.filter(c=>['case','case-events'].includes(c.path)).length,readCount,'An unmounted submission cannot trigger private follow-up reads')
 assert.equal(await page.getByRole('heading',{name:/Case detail/}).count(),0)
 assert.deepEqual(errors,[])
 console.log('MI-06 Chromium races: delayed case switch, mixed stale/current invalidation and navigation during submission passed')
}finally{aDetail.release();submission.release();await browser.close()}
