import test from 'node:test'
import assert from 'node:assert/strict'
import {
 asMeetingList, asMeetingDetail, asEvidencePage, asIntelligencePage,
 asAssessmentList, asAssessmentDetail, asConnectedSummary,
 safeSourceLink, reviewPriorityLabel, caseScreeningLabel,
} from './private-records.ts'
const hash='c'.repeat(64),MID='cb_'+'a'.repeat(40),AID='asm_'+'b'.repeat(40)
const source={meetingId:MID,sourceHash:hash,sourceVersion:2}
const m={id:MID,title:'Fictional test meeting',meetingType:'PROSPECT_INTRODUCTION',date:'2026-09-04',sourceVersion:2,sourceHash:hash,sourceUrl:'https://circleback.ai/meetings/fictional',messageCount:1}
test('MI-05 list only accepts Bremer and exact meeting IDs, does not imply completion from offset',()=>{
 const list={ok:true,status:'archived',clientId:'bremer',offset:0,hasMore:true,meetings:[m]}
 assert.equal(asMeetingList(list).meetings.length,1)
 assert.equal(asMeetingList({...list,clientId:'other'}),null)
 assert.equal(asMeetingList({...list,meetings:[{...m,id:'../other'}]}),null)
 assert.equal(asMeetingList({...list,hasMore:false}).hasMore,false)
})
test('MI-05 original summary notes not fabricated transcript and truncated note remains explicit',()=>{
 const payload={ok:true,status:'current',clientId:'bremer',meeting:m,page:0,pageSize:10,hasMore:false,totalMessages:1,messages:[{
  unitId:'1792080555.790929',kind:'circleback_note',version:1,contentHash:hash,
  text:'Original summary note',truncated:true,sourceUrl:'https://slack.com/archives/C0ABC/p123'}],
  intelligence:{status:'not_processed',observations:[],cases:[],actions:[],entities:[],coverage:null}}
 const d=asMeetingDetail(payload,MID)
 assert(d)
 assert.equal(d.messages[0].truncated,true)
 assert.equal(d.intelligence.status,'not_processed')
 assert.equal(asMeetingDetail({...payload,meeting:{...m,sourceHash:'invalid'}},MID),null)
 assert.equal(asMeetingDetail({...payload,meeting:{...m,id:'cb_'+'0'.repeat(40)}},MID),null)
})
test('MI-05 full note chunk is pinned and continuity checked; changes fail closed',()=>{
 const x={ok:true,status:'current',...source,unitId:'1792080555.790929',unitVersion:1,
  contentHash:hash,chunk:'original',startOffset:0,endOffset:8,totalChars:8,hasMore:false,
  nextCursor:null,sourceUrl:'https://slack.com/archives/C0ABC/p123'}
 assert.equal(asEvidencePage(x,source,x.unitId,0).chunk,'original')
 assert.equal(asEvidencePage({...x,sourceVersion:3},source,x.unitId,0),null)
 assert.equal(asEvidencePage({...x,startOffset:1,endOffset:9},source,x.unitId,0),null)
 assert.equal(asEvidencePage({...x,hasMore:true,nextCursor:8},source,x.unitId,0),null)
})
test('MI-05 observations paginate exactly and unknown requirements remain unknown',()=>{
 const x={ok:true,status:'current',...source,kind:'observations',offset:0,total:1,
  hasMore:false,nextOffset:null,items:[{id:'o1',predicate:'buyer_requirement',value:'Potential quote',
   polarity:'unknown',modality:'conditional',verification:'unverified',reviewStatus:'pending',
   evidence:{text:'Only if drawings arrive',unitId:'1792080555.790929',messagePage:0,lineNumber:2,
   sourceUrl:'https://slack.com/archives/C0ABC/p123'}}]}
 assert.equal(asIntelligencePage(x,source,'observations',0).items.length,1)
 assert.equal(asIntelligencePage({...x,nextOffset:15},source,'observations',0),null)
 assert.equal(asIntelligencePage({...x,sourceHash:'f'.repeat(64)},source,'observations',0),null)
 assert.match(caseScreeningLabel({status:'current',total:0}),/No business cases/i)
 assert.match(caseScreeningLabel({status:'not_processed'}),/not processed/i)
})
test('MI-05 strategic assessment review priority is NOT a win probability',()=>{
 assert.match(reviewPriorityLabel('review_first',95),/Review first/i)
 assert.doesNotMatch(reviewPriorityLabel('review_first',95),/probability|likelihood|win/i)
 assert.match(reviewPriorityLabel('low_information',12),/low information/i)
 const list={ok:true,status:'current',graphHash:hash,reportHash:hash,rulebookVersion:'1.1.0',
  assessmentCount:21,offset:20,pageSize:20,hasMore:false,nextOffset:null,truncated:false,
  items:[{id:AID,kind:'risk',title:'Review fictional capability gap',status:'candidate_for_review',tier:'review_first',priority:95,approval:'pending_human_review',caseCount:1,reviewCount:0}]}
 assert(asAssessmentList(list))
 assert.equal(asAssessmentList({...list,assessmentCount:1}),null)
 assert.equal(asAssessmentList({...list,hasMore:true,nextOffset:null}),null)
})
test('MI-05 assessment locators stay tied to original source record and hash',()=>{
 const a={id:AID,title:'Fictional mismatch',summary:'Check source evidence',kind:'risk',status:'blocked',
 approval:'pending_human_review',priority:{tier:'review',points:42},ruleId:'rule-1',ruleVersion:'1.1.0',
 warnings:['incomplete_extraction'],nextAction:'Human inspection required',dependencies:[],
 evidence:{source_record_ids:[MID],reference_ids:['c1'],locators:[{
  record_id:MID,source_hash:hash,source_version:2,unit_id:'1792080555.790929',
  start_offset:0,end_offset:8,line_number:1}]}}
 const x={ok:true,status:'current',reportHash:hash,graphHash:hash,assessment:a,review:{status:'pending',eventCount:0,events:[]}}
 assert.equal(asAssessmentDetail(x,AID).assessment.evidence.locators[0].record_id,MID)
 assert.equal(asAssessmentDetail({...x,assessment:{...a,evidence:{...a.evidence,locators:[{...a.evidence.locators[0],source_hash:'invalid_hash'}]}}},AID),null)
 assert.equal(asAssessmentDetail({...x,assessment:{...a,id:'asm_'+'0'.repeat(40)}},AID),null)
})
test('MI-05 graph endpoint is metadata only, and source URLs are strict HTTPS allowlist',()=>{
 assert.equal(asConnectedSummary({ok:true,status:'current',graphHash:hash,sourceCount:1,
  coverage:{entity_nodes:3,claims:7,edges:8,unclassified_segments:3},processingStatus:'review_required'}).sourceCount,1)
 assert.equal(safeSourceLink('https://slack.com/archives/C0ABC/p123'),'https://slack.com/archives/C0ABC/p123')
 assert.equal(safeSourceLink('javascript:alert(1)'),null)
 assert.equal(safeSourceLink('https://attacker.example/test'),null)
 assert.equal(safeSourceLink('https://slack.com.evil.example/path'),null)
})