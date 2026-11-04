// Fictional local-only MI07 acceptance. Every API is intercepted; publishers blocked.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createGuidedEvidenceCase,addGuidedEvidenceNote} from '../chuck-core/lynxGuidedEvidence.js'
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',ID='src_'+'a'.repeat(40),HASH='b'.repeat(64),scope={visibility:'company_internal'}
let local=createGuidedEvidenceCase({origin:'fictional_demo',asOfDate:'2026-10-23',market:'Fictional casting',region:'United States',question:'Which fictional signals need independent review?',lookbackDays:90,signalTypes:['demand']})
const note=(n)=>({publisher:'Fictional publisher '+n,url:'https://fictional.example.org/source-'+n,title:'Fictional source '+n,publishedOn:'2026-10-20',signalType:'demand',polarity:'context_only',note:'PRIVATE LOCAL OPERATOR NOTE '+n+' must never leave the editor.',rootGroup:'',sourceRole:'operator_note',indicatorId:'context_observation',unit:'qualitative',geography:'US',referenceYear:'',naicsVintage:'',naicsCode:'',methodologyId:'operator_notes',valueStatus:'not_applicable',value:''})
local=addGuidedEvidenceNote(local,note(1));local=addGuidedEvidenceNote(local,note(2))
const receipt={ok:true,status:'recorded',sourceId:ID,revision:1,revisionHash:HASH,sourceHash:HASH,reviewStatus:'pending',recordedAt:'2026-10-23T00:00:00Z',signature:'c'.repeat(64)}
const source={schema:'CHUCK_EXTERNAL_SOURCE/v1',sourceId:ID,revision:1,sourceHash:HASH,scope,url:'https://fictional.example.org/approved',publisher:'Fictional PRIVATE loaded publisher',publishedAt:null,collectedAt:'2026-10-23T00:00:00Z',lineage:{originUrl:'https://fictional.example.org/original',retrievedVia:'manual',syndicatedFrom:null},contentRef:{domain:'external',recordId:ID,revision:1,contentHash:HASH},rights:{reuseStatus:'permitted',note:'Fictional reuse permission'},reviewStatus:'approved',observations:[{observationId:'selected_001',caseRefs:[],claim:'Fictional private loaded claim',assertionKind:'reported',modality:'unknown',polarity:'unknown',verificationStatus:'unverified',evidenceRefs:[{recordRef:{domain:'external',recordId:ID,revision:1,contentHash:HASH},unitId:'excerpt',unitVersion:1,evidenceId:'fictional-span',startOffset:0,endOffset:10}]}]}
const manifest={schema:'CHUCK_EXTERNAL_MANIFEST/mi-07/v1',scope,sourceId:ID,revision:1,submitterId:'U_'+'d'.repeat(32),originGroupId:'origin_fictional',retention:'excerpt',availability:'current',eventAt:null,review:{decision:'approved',actorId:'U_'+'e'.repeat(32),reason:'Fictional review',recordedAt:'2026-10-23T00:00:00Z'},history:[],recordedAt:'2026-10-23T00:00:00Z'}
const envelope={ok:true,status:'current',sourceId:ID,revision:1,revisionHash:HASH,source,manifest,excerpt:'Fictional private loaded quotation'}
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
try{
 const page=await browser.newPage({viewport:{width:1280,height:880}}),requests=[],errors=[]
 let failedSave=true,deny=false,failReview=true
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
 await page.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():(errors.push('External request '+route.request().url()),route.abort()))
 await page.route('**/api/mi-shared/*',async route=>{
  const path=new URL(route.request().url()).pathname.split('/').at(-1),body=route.request().postDataJSON();requests.push({path,body,method:route.request().method()})
  const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)})
  if(deny)return send({ok:false,private:'MUST NOT DISPLAY'},403)
  if(path==='write-csrf')return send({ok:true,csrfToken:'f'.repeat(64)})
  if(path==='source-submit'){if(failedSave){failedSave=false;return send({ok:false},503)}return send({...receipt,revision:body.expectedRevision+1})}
  if(path==='sources')return send({ok:true,status:'current',coverage:'bounded_r2',indexStatus:'INDEX_UNAVAILABLE',items:[{sourceId:ID,revision:1,revisionHash:HASH,publisher:source.publisher,url:source.url,reviewStatus:'approved',availability:'current',originGroupId:manifest.originGroupId,collectedAt:source.collectedAt,publishedAt:null,retention:'excerpt'}],hasMore:false,nextCursor:null})
  if(path==='source')return send(envelope)
  if(path==='source-history')return send({ok:true,status:'current',sourceId:ID,items:[envelope],coverage:'bounded_r2',indexStatus:'INDEX_UNAVAILABLE'})
  if(path==='source-review'){if(failReview){failReview=false;return send({ok:false},503)}return send({...receipt,revision:2,reviewStatus:'approved'})}
  if(path==='case-create')return send({ok:true,status:'recorded',caseId:'case_'+'9'.repeat(40),revision:1,revisionHash:HASH})
  throw Error('Unexpected API '+path)
 })
 await page.goto(BASE+'/MarketIntelligence/external',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Shared external evidence library'}).waitFor()
 assert.equal(requests.length,0,'External route must not preload shared APIs')
 await page.getByRole('tab',{name:'Build research'}).click()
 await page.getByLabel('Select original CHUCK 10K or 10M JSON').setInputFiles({name:'market.operator-evidence-quality.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(local))})
 await page.getByLabel('Existing local source record').selectOption(local.brief.cards[0].sourceId)
 await page.getByLabel('Reuse rights').selectOption('permitted');await page.getByLabel('Retained content').selectOption('excerpt')
 await page.getByLabel('Allowed selected quotation').fill('Fictional selected quotation only.')
 await page.getByText('Include this deliberately selected observation',{exact:true}).click()
 await page.getByLabel('Selected observation claim').fill('Fictional selected claim only.')
 await page.getByRole('button',{name:'Preview selected publication'}).click()
 assert.equal(requests.length,0,'Preview is entirely local')
 const preview=await page.getByLabel('Selected publication preview').innerText()
 assert(!preview.includes('PRIVATE LOCAL'));assert(!preview.includes('source-2'));assert(!preview.includes('Fictional source 1'))
 assert(await page.getByRole('button',{name:'Save selected source'}).isDisabled())
 await page.getByLabel('Consent to store selected source').check()
 await page.getByRole('button',{name:'Save selected source'}).click()
 await page.getByText(/Could not verify the save/).waitFor()
 assert.equal(await page.getByLabel('Allowed selected quotation').inputValue(),'Fictional selected quotation only.')
 await page.getByRole('button',{name:'Save selected source'}).click()
 await page.getByText(/Authoritative server receipt/).waitFor()
 const saves=requests.filter(x=>x.path==='source-submit')
 assert.equal(saves.length,2);assert.deepEqual(saves[0].body,saves[1].body,'Uncertain save must retry exact key, time and selection')
 assert(!JSON.stringify(saves).includes('PRIVATE LOCAL'));assert(saves.every(x=>x.body.scope.visibility==='company_internal'&&!('actor'in x.body)))
 assert.equal(requests.find(x=>x.path==='write-csrf').method,'POST');assert.equal(requests.find(x=>x.path==='write-csrf').body.operation,'source.submit')
 await page.getByRole('button',{name:'Load shared external library'}).click();await page.getByRole('button',{name:'Load source '+ID,exact:true}).click()
 await page.getByRole('heading',{name:'Current shared source · '+ID+' · revision 1',exact:true}).waitFor()
 assert.equal(await page.getByText('Evidence: excerpt v1 [0, 10)',{exact:true}).count(),1,'Lineage shows precise original evidence unit and offsets')
 await page.getByRole('button',{name:'Load source revision history'}).click();await page.getByRole('heading',{name:'Immutable source revision history'}).waitFor()
 await page.getByLabel('Source review reason').fill('Fictional separate rights review')
 await page.getByRole('button',{name:'Record source review'}).click();await page.getByRole('button',{name:'Retry exact pending submission'}).waitFor()
 assert.equal(await page.getByLabel('Current shared source').count(),0,'Failed review must clear loaded source and sibling history')
 assert.equal(await page.getByText(source.publisher,{exact:true}).count(),0)
 await page.getByRole('button',{name:'Retry exact pending submission'}).click();await page.getByText(/Exact pending submission was recorded/).waitFor()
 const reviews=requests.filter(x=>x.path==='source-review');assert.deepEqual(reviews[0].body,reviews[1].body)
 await page.getByRole('button',{name:'Load shared external library'}).click();await page.getByRole('button',{name:'Load source '+ID,exact:true}).click()
 await page.getByLabel('Shared case question').fill('Can fictional external evidence support further research?')
 await page.getByRole('button',{name:'Create no-client research case'}).click();await page.getByText(/Company internal case recorded/).waitFor()
 const created=requests.find(x=>x.path==='case-create').body
 assert.deepEqual(created.scope,scope);assert.deepEqual(created.sourceRefs,[{scope,sourceId:ID,revision:1,contentHash:HASH}]);assert(!JSON.stringify(created).includes('bremer'))
 await page.getByRole('button',{name:'Load shared external library'}).click();await page.getByRole('button',{name:'Load source '+ID,exact:true}).click()
 await page.getByRole('button',{name:'Prepare new source revision'}).click()
 const editor=page.getByLabel('Edit shared source revision')
 await editor.getByLabel('Allowed selected quotation').fill('Fictional revised selected quotation.')
 await editor.getByRole('button',{name:'Preview selected publication'}).click();await editor.getByLabel('Consent to store selected source').check()
 await editor.getByRole('button',{name:'Save selected source'}).click();await page.getByText(/New immutable revision saved/).waitFor()
 const revisionSave=requests.filter(x=>x.path==='source-submit').at(-1).body
 assert.equal(revisionSave.sourceId,ID);assert.equal(revisionSave.expectedRevision,1);assert(!('reviewStatus'in revisionSave));assert.equal(revisionSave.draft.excerpt,'Fictional revised selected quotation.')
 await page.getByRole('button',{name:'Load shared external library'}).click();await page.getByRole('button',{name:'Load source '+ID,exact:true}).click()
 deny=true
 await page.getByRole('button',{name:'Load source revision history'}).click();await page.getByText(/Access expired or your current role/).waitFor()
 assert.equal(await page.getByLabel('Current shared source').count(),0);assert.equal(await page.getByLabel('Shared source revision history').count(),0)
 assert.equal(await page.getByText('Fictional private loaded quotation',{exact:true}).count(),0)
 const beforeReviewNavigation=requests.length
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'Evidence & Review',exact:true}).click()
 assert.equal(await page.getByRole('button',{name:'Load shared external library'}).count(),1,'Evidence & Review exposes explicit shared source lineage access')
 assert.equal(requests.length,beforeReviewNavigation,'Review navigation must not preload shared data')
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'External Intelligence',exact:true}).click()
 assert.equal(await page.getByLabel('Allowed selected quotation').inputValue(),'Fictional selected quotation only.','Unsaved local editing survives section navigation')
 await page.setViewportSize({width:390,height:844})
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Mobile must not overflow')
 const storage=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie}))
 assert(!JSON.stringify(storage).includes('Fictional'));assert.deepEqual(errors,[])
 console.log('MI07 Chromium passed: explicit source selection, no local notes/upload without consent, exact submit/review retries, rights/history, company-only case, expiry cache clearing, preserved draft, mobile, no private persistence or external requests')
}finally{await browser.close()}
