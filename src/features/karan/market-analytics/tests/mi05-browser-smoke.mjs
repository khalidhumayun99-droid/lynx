#!/usr/bin/env node
// Step 5 uses *only synthetic* private API projections. No live credentials,
// production request, external company details, or real-user screenshots.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const BASE=process.env.MI_BROWSER_BASE_URL??'http://127.0.0.1:4173',HASH='b'.repeat(64),MID='cb_'+'a'.repeat(40),AID='asm_'+'a'.repeat(40)
const UNIT='1792080555.790929',SOURCE='https://slack.com/archives/CFAKE/p1792080555790929'
const browser=await chromium.launch({headless:true,...(process.env.MI_BROWSER_CHANNEL?{channel:process.env.MI_BROWSER_CHANNEL}:{})})
const view={id:MID,title:'Fictional supplier introduction',meetingType:'PROSPECT_INTRODUCTION',date:'2026-09-04',sourceHash:HASH,sourceVersion:2,messageCount:2,sourceUrl:'https://circleback.ai/meetings/fictional'}
const replies={
 meetings:{ok:true,status:'archived',clientId:'bremer',offset:0,hasMore:false,meetings:[view]},
 meeting:{ok:true,status:'current',clientId:'bremer',page:0,pageSize:10,hasMore:false,totalMessages:2,meeting:view,messages:[{
   unitId:UNIT,version:1,contentHash:HASH,kind:'circleback_note',text:'Fictional summary excerpt',truncated:true,sourceUrl:SOURCE
  }],intelligence:{status:'current',coverage:{source_line_count:20,accounted_line_count:20,unclassified_line_count:3},totals:{observations:1,cases:0,actions:0,entities:0},truncated:{observations:false,cases:false,actions:false,entities:false}}},
 'evidence-page':{ok:true,status:'current',meetingId:MID,sourceHash:HASH,sourceVersion:2,unitId:UNIT,unitVersion:1,contentHash:HASH,sourceUrl:SOURCE,chunk:'Fictional full archived note',startOffset:0,endOffset:28,totalChars:28,hasMore:false,nextCursor:null},
 'intelligence-page':{ok:true,status:'current',meetingId:MID,sourceHash:HASH,sourceVersion:2,kind:'observations',offset:0,total:1,hasMore:false,nextOffset:null,items:[{id:'observation-1',predicate:'buyer_requirement',kind:'statement',modality:'conditional',polarity:'unknown',verification:'unverified',reviewStatus:'pending',value:'Fictional requirement subject to drawings',evidence:{text:'Fictional statement of interest, not qualification',unitId:UNIT,lineNumber:2,messagePage:0,sourceUrl:SOURCE}}]},
 connected:{ok:true,status:'current',graphHash:HASH,sourceCount:1,processingStatus:'review_required',coverage:{claims:7,edges:8,unclassified_segments:3}},
 assessments:{ok:true,status:'current',graphHash:HASH,reportHash:HASH,rulebookVersion:'1.1.0',assessmentCount:1,offset:0,pageSize:20,hasMore:false,nextOffset:null,truncated:false,items:[{id:AID,title:'Fictional evidence gap',kind:'risk',status:'candidate_for_review',tier:'review',priority:40,approval:'pending_human_review',caseCount:1,reviewCount:0}]},
 assessment:{ok:true,status:'current',reportHash:HASH,graphHash:HASH,assessment:{id:AID,title:'Fictional evidence gap',summary:'Follow up only with source inspection.',kind:'risk',status:'candidate_for_review',approval:'pending_human_review',priority:{tier:'review',points:40},ruleId:'FICT_R1',ruleVersion:'1.1.0',warnings:['pending_source_review'],dependencies:[{code:'supplier_verification',state:'unknown'}],nextAction:'Ask an authorized reviewer to verify sources',evidence:{source_record_ids:[MID],reference_ids:['claim-fake'],locators:[{record_id:MID,source_hash:HASH,source_version:2,unit_id:UNIT,start_offset:0,end_offset:8,line_number:2}]}},review:{status:'pending',eventCount:0,events:[]}}
}
const calls=[]
async function setup(page,{deny=false}={}){
 await page.route('**/api/mi-private/*',async route=>{
  const req=route.request(),kind=new URL(req.url()).pathname.split('/').at(-1)
  calls.push({kind,method:req.method(),body:req.postDataJSON()})
  if(deny)return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({ok:false,error:'Access denied'})})
  const requested=req.postDataJSON()
  const reply=kind==='intelligence-page'&&requested.kind==='cases'
   ? {...replies['intelligence-page'],kind:'cases',items:[],total:0}
   : replies[kind]
  if(!reply)throw Error('Unexpected private route '+kind)
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(reply)})
 })
 page.on('pageerror',err=>{throw err})
}
try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900}})
 const page=await desktop.newPage()
 page.setDefaultTimeout(15000)
 await setup(page)
 await page.goto(BASE+'/MarketIntelligence/internal',{waitUntil:'networkidle'})
 assert.equal(calls.length,0,'Opening page must not load private meetings')
 await page.getByRole('heading',{name:'Private data not loaded'}).waitFor()
 await page.getByRole('button',{name:'Load archived Bremer meetings'}).click()
 await page.getByRole('button',{name:/Read archived evidence/}).first().click()
 await page.getByRole('heading',{name:'Fictional supplier introduction'}).waitFor()
 assert.equal(calls.map(x=>x.kind).join(','),'meetings,meeting')
 assert(!JSON.stringify(calls).includes('CHUCK_LYNX_READ_TOKEN'))
 await page.getByRole('button',{name:'Read full archived note in 8,000-character pages'}).click()
 await page.getByText('Complete retrieved note').waitFor()
 await page.getByRole('button',{name:'Load observations from verified archived evidence'}).click()
 await page.getByText('Fictional requirement subject to drawings').waitFor()
 await page.getByRole('button',{name:'Business cases & fit'}).click()
 await page.getByRole('button',{name:'Load cases from verified archived evidence'}).click()
 await page.getByText(/No business cases extracted/i).waitFor()
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'What It Means to Us'}).click()
 await page.locator('[data-intelligence-view="implications"]').waitFor()
 assert.equal(await page.getByText('Fictional supplier introduction').count(),0,'Old private meeting must be unmounted')
 await page.getByRole('button',{name:'Load published graph and assessments'}).click()
 await page.getByRole('button',{name:/Fictional evidence gap/}).click()
 await page.getByRole('button',{name:'Read assessment detail'}).click()
 await page.getByText('Follow up only with source inspection.').waitFor()
 await page.getByText(/human review only/i).first().waitFor()
 await page.getByRole('link',{name:'Open verified meeting and source note'}).click()
 await page.locator('[data-intelligence-view="internal"]').waitFor()
 const evidenceLink=new URL(page.url())
 assert(evidenceLink.pathname.endsWith('/internal'))
 assert.equal(evidenceLink.searchParams.get('sourceHash'),HASH,'Source link must pin the exact source hash')
 assert.equal(evidenceLink.searchParams.get('sourceVersion'),'2','Source link must pin its original revision')
 assert.equal(await page.getByText('Fictional supplier introduction').count(),0,'Links may not auto-fetch')
 await page.getByRole('button',{name:'Open referenced meeting'}).click()
 await page.getByRole('heading',{name:'Fictional supplier introduction'}).waitFor()
 // A citation pinned to an older revision must fail closed even if the meeting ID still exists.
 const staleLink=new URLSearchParams({meetingId:MID,unitId:UNIT,sourceHash:'d'.repeat(64),sourceVersion:'2'})
 await page.goto(BASE+'/MarketIntelligence/internal?'+staleLink.toString(),{waitUntil:'networkidle'})
 await page.getByRole('button',{name:'Open referenced meeting'}).click()
 await page.getByText(/Source revision differs from the evidence cited/i).waitFor()
 assert.equal(await page.getByRole('heading',{name:'Fictional supplier introduction'}).count(),0,'Stale assessment citation must not display newer meeting evidence')
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'External Intelligence'}).click()
 await page.locator('[data-intelligence-view="external"]').waitFor()
 await page.getByRole('navigation',{name:'Intelligence sections'}).getByRole('link',{name:'Internal Intelligence'}).click()
 await page.locator('[data-intelligence-view="internal"]').waitFor()
 await page.getByRole('heading',{name:'Private data not loaded'}).waitFor()
 assert.equal(await page.getByText('Fictional supplier introduction').count(),0)
 await desktop.close()
 const locked=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const mobile=await locked.newPage()
 await setup(mobile,{deny:true})
 await mobile.goto(BASE+'/MarketIntelligence/internal',{waitUntil:'networkidle'})
 await mobile.getByRole('button',{name:'Load archived Bremer meetings'}).click()
 await mobile.getByText(/Access denied\./).waitFor()
 assert.equal(await mobile.getByText('Fictional supplier introduction').count(),0)
 const size=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}))
 assert(size.s<=size.w+2,JSON.stringify(size))
 await locked.close()
 console.log('MI-05 offline Chromium: private read consent, original notes, full chunk, findings, strategic report, sources, reset and denial passed')
}finally{await browser.close()}
