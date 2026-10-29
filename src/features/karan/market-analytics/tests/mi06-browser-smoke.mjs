#!/usr/bin/env node
// Completely fictional MI-06 end-to-end acceptance; never call production APIs.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',CASE='case_'+'a'.repeat(40),HASH='b'.repeat(64),EVENT='event_'+'c'.repeat(40)
const csrf='e'.repeat(64),received=[]
let revision=1,blocked=false,failFirstEvent=true
const recorded=[],violations=[]
const caseRecord=()=>({schema:'CHUCK_INTELLIGENCE_CASE/v1',caseId:CASE,revision,scope:{visibility:'client_private',clientId:'bremer'},domain:'internal',ownerId:'U_'+'d'.repeat(32),
 question:'Fictional supplier evidence?',hypothesis:'Requires evidence review',market:'Fictional parts',application:'Unknown',lifecycle:'investigating',reviewStatus:'pending',verificationStatus:'unverified',processingStatus:'review_required',
 demand:{state:'unknown',evidenceRefs:[]},fit:{state:'unknown',evidenceRefs:[]},accessibility:{state:'unknown',evidenceRefs:[]},companyRoles:[],evidenceRefs:[],observationRefs:[],blockers:[],nextQuestions:[],eventRefs:[],history:[],updatedAt:'2026-10-23T00:00:00Z'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:880}})
 page.setDefaultTimeout(15000)
 page.on('pageerror',e=>violations.push(e.message))
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(violations.push('External URL '+route.request().url()),route.abort()))
 await page.route('**/api/mi-private/*',async route=>{
  const r=route.request(),path=new URL(r.url()).pathname.split('/').at(-1)
  received.push({route:path,method:r.method(),body:r.method()==='POST'?r.postDataJSON():null})
  if(path==='write-csrf')return route.fulfill({status:blocked?403:200,contentType:'application/json',body:JSON.stringify(blocked?{ok:false}:{ok:true,csrfToken:csrf}),headers:blocked?{}:{'set-cookie':`__Host-mi-csrf=${csrf}; Secure; SameSite=Strict; Path=/`}})
  if(path==='cases')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,status:'current',items:[],hasMore:false,nextCursor:null})})
  if(path==='case-create')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,status:'recorded',caseId:CASE,revision:1,revisionHash:HASH})})
  if(path==='event-record'||path==='review-record'){
   if(path==='event-record'&&failFirstEvent){failFirstEvent=false;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false})})}
   const input=r.postDataJSON();revision++
   const eventId='event_'+String(revision).padStart(40,'0')
   recorded.push({schema:path==='review-record'?'CHUCK_CASE_REVIEW/v1':'CHUCK_CASE_EVENT/v1',eventId,category:path==='review-record'?'review':input.category,
    ...(path==='review-record'?{status:input.status}:{code:input.code}),reason:input.reason,verificationStatus:'unverified',reviewStatus:'pending',
    actor:{subjectId:'U_'+'d'.repeat(32),identityProvider:'cloudflare_access'},caseRef:{domain:'workspace',recordId:CASE,revision:revision-1,contentHash:HASH},
    recordedAt:'2026-10-23T00:00:00Z',occurredAt:input.occurredAt,sourceRefs:[],assessmentRefs:[],evidenceRefs:[]})
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,status:'recorded',caseId:CASE,revision,revisionHash:HASH,eventId,eventHash:HASH,category:path==='review-record'?'review':input.category,verificationStatus:'unverified'})})
  }
  if(path==='case')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,status:'current',caseId:CASE,revision,revisionHash:HASH,
   case:{...caseRecord(),eventRefs:recorded.map(e=>({domain:'workspace',recordId:e.eventId,revision:1,contentHash:HASH}))},eventsCount:revision-1})})
  if(path==='case-events')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,status:'current',caseId:CASE,revision,total:revision-1,hasMore:false,offset:0,nextOffset:null,
   events:recorded})})
  throw Error('Unexpected MI06 browser request '+path)
 })
 await page.goto(BASE+'/MarketIntelligence/implications',{waitUntil:'networkidle'})
 assert.equal(received.length,0,'Opening a view must never load cases or mint CSRF')
 await page.getByRole('button',{name:'Load authorized case directory'}).click()
 await page.getByRole('heading',{name:'Create a new intelligence case'}).waitFor()
 await page.getByLabel('Case question').fill('Fictional supplier evidence?')
 await page.getByRole('button',{name:'Create research case'}).click()
 await page.getByRole('heading',{name:/Case detail/}).waitFor()
 assert(received.some(x=>x.route==='case-create'))
 assert(received.filter(x=>x.route==='write-csrf').length===1)
 assert(!JSON.stringify(received).includes('CHUCK_LYNX_WRITE_TOKEN'))
 const submission=received.find(x=>x.route==='case-create').body
 assert(!Object.hasOwn(submission,'actor'));assert(!Object.hasOwn(submission,'roles'))
 await page.getByLabel('Feedback type').selectOption('outcome')
 await page.getByLabel('Feedback reason').fill('Reported interest; no purchase confirmed')
 await page.getByRole('button',{name:'Record outcome'}).click()
 await page.getByText(/Could not verify the write/).waitFor()
 await page.getByRole('button',{name:'Record outcome'}).click()
 await page.getByRole('listitem').filter({hasText:'Reported interest; no purchase confirmed'}).waitFor()
 assert(received.some(x=>x.route==='event-record'))
 assert.equal(received.find(x=>x.route==='event-record').body.verificationStatus,undefined,'Browser may not declare verified')
 assert.deepEqual(received.filter(x=>x.route==='event-record').map(x=>x.body)[0],received.filter(x=>x.route==='event-record').map(x=>x.body)[1],'Retry preserves exact occurrence time and idempotency key')
 for(const [kind,reason] of [['decision','Fictional decision requires drawings'],['action','Fictional follow-up requested'],['review','Fictional review of source gaps']]){
  await page.getByLabel('Feedback type').selectOption(kind)
  await page.getByLabel('Feedback reason').fill(reason)
  await page.getByRole('button',{name:'Record '+kind,exact:true}).click()
  await page.getByRole('listitem').filter({hasText:reason}).waitFor()
 }
 assert.deepEqual(recorded.map(e=>e.category),['outcome','decision','action','review'])
 assert(recorded.every(e=>e.verificationStatus==='unverified'))
 const shots=new URL('./_browser-artifacts/',import.meta.url);await mkdir(shots,{recursive:true})
 await page.screenshot({path:fileURLToPath(new URL('mi06-fictional-desktop.png',shots)),fullPage:true})
 await page.setViewportSize({width:390,height:844})
 assert(await page.getByRole('button',{name:'Refresh selected case and history'}).isVisible())
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Mobile must not overflow')
 await page.screenshot({path:fileURLToPath(new URL('mi06-fictional-mobile.png',shots)),fullPage:true})
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'External Intelligence'}).click()
 await page.locator('[data-intelligence-view="external"]').waitFor()
 assert.equal(await page.getByText('Reported interest; no purchase confirmed').count(),0,'Human event history unmounted after navigation')
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'What It Means to Us'}).click()
 await page.locator('[data-intelligence-view="implications"]').waitFor()
 blocked=true
 await page.getByLabel('Case question').fill('Second fictional case question')
 await page.getByRole('button',{name:'Create research case'}).click()
 await page.getByText(/current Access role cannot create cases/i).waitFor()
 assert.equal(received.filter(x=>x.route==='case-create').length,1,'A blocked CSRF challenge must not submit')
 assert.deepEqual(violations,[])
 console.log('MI-06 Chromium: explicit case, exact retry, decision/action/outcome/review, unverified reporting, mobile, route cleanup and denial passed')
}finally{await browser.close()}
