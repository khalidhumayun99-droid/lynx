import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createGuidedEvidenceCase, addGuidedEvidenceNote} from '../chuck-core/lynxGuidedEvidence.js'
import {createOfflineHumanResearchDraft} from '../chuck-core/offlineHumanResearchReview.js'
import {openLynxHumanReview,recordLynxHumanReview,inspectLynxHumanReview,removeLynxHumanReview} from '../chuck-core/lynxGuidedHumanReview.js'
import {inspectGuidedEvidenceCase} from '../chuck-core/lynxGuidedEvidence.js'

const mkCase=()=>({origin:'fictional_demo',asOfDate:'2026-10-14',
 market:'Fictional precision manufacturing',region:'United States',
 question:'Which research checks remain for the fictional automotive supply chain?',
 lookbackDays:60,signalTypes:['demand','risk']})
const mkNote=()=>({publisher:'Fictional Source Registry',
 url:'https://source.example.org/research/fake-one',title:'Fictional industrial orders',
 publishedOn:'2026-10-10',signalType:'demand',polarity:'context_only',
 note:'Fictional context only: this is not evidence of a real market trend.',
 rootGroup:'',sourceRole:'operator_note',indicatorId:'context_observation',
 unit:'qualitative',geography:'US',referenceYear:'',naicsVintage:'',naicsCode:'',
 methodologyId:'operator_notes',valueStatus:'not_applicable',value:''})
const mkReview=(taskId)=>({taskId,outcome:'manual_deferred',checkedOn:'2026-10-14',
 notes:'Operator deferred the sample until publisher identity could be checked.',
 limitations:'The source remains fictional and neither authenticity nor reuse rights is established.',
 nextAction:'Locate the original publication and independently establish the measurement scope.',
 citations:[]})

test('pinned CHUCK 10Q builds a research case, adds unverified notes and no market verdict',()=>{
 const draft=createGuidedEvidenceCase(mkCase())
 assert.equal(draft.brief.cards.length,0)
 const withNote=addGuidedEvidenceNote(draft,mkNote())
 const report=inspectGuidedEvidenceCase(withNote)
 assert.equal(draft.brief.cards.length,0)
 assert.equal(withNote.brief.cards.length,1)
 assert.equal(report.summary.submittedSourceCards,1)
 assert.equal(report.summary.verifiedClaims,0)
 assert.equal(report.marketVerdict,'NOT_ESTABLISHED')
 assert.equal(report.sourceCollectionEnabled,false)
 assert.equal(report.paidModelCalls,0)
 assert.ok(report.tasks.length>0)
})

test('pinned CHUCK 10R lets operator log and remove activity but never factually resolves it',()=>{
 const draft=createGuidedEvidenceCase(mkCase())
 const review=openLynxHumanReview(createOfflineHumanResearchDraft(draft))
 const task=inspectLynxHumanReview(review).workspace.tasks[0]
 const saved=recordLynxHumanReview(review,mkReview(task.taskId))
 const report=inspectLynxHumanReview(saved).workspace
 assert.equal(report.summary.manualActivityLogged,1)
 assert.equal(report.summary.verifiedClaims,0)
 assert.equal(report.sourceAccessApproved,false)
 assert.equal(report.marketVerdict,'NOT_ESTABLISHED')
 const erased=removeLynxHumanReview(saved,task.taskId)
 assert.equal(inspectLynxHumanReview(erased).workspace.summary.manualActivityLogged,0)
})

test('original CHUCK validation rejects unsafe source URL, forged fields and fake human inspections',()=>{
 const draft=createGuidedEvidenceCase(mkCase())
 assert.throws(()=>addGuidedEvidenceNote(draft,{...mkNote(),url:'http://localhost/admin'}),TypeError)
 assert.throws(()=>addGuidedEvidenceNote(draft,{...mkNote(),sourceApproved:true}),TypeError)
 const review=openLynxHumanReview(createOfflineHumanResearchDraft(draft))
 const task=inspectLynxHumanReview(review).workspace.tasks[0]
 assert.throws(()=>recordLynxHumanReview(review,{...mkReview(task.taskId),outcome:'manual_document_checked'}),TypeError)
 assert.throws(()=>recordLynxHumanReview(review,{...mkReview(task.taskId),citations:[{
 url:'https://fake.example.org/file',title:'Fake primary',
 section:'Table A',publisherLabel:'Fake publisher',publishedOn:'2026-10-10',
 }]}),TypeError)
})

test('native market analytics editor remains strictly offline and wired to pinned 10K-10R source',()=>{
 const base=new URL('../',import.meta.url)
 const editor=readFileSync(new URL('components/native-offline-research.tsx',base),'utf8')
 const adapter=readFileSync(new URL('lib/offline-entry.ts',base),'utf8')
 const workspace=readFileSync(new URL('workspace.tsx',base),'utf8')
 assert.match(workspace,/NativeOfflineResearch/)
 assert.match(editor,/Build research/)
 assert.match(editor,/Download original 10M JSON/)
 assert.match(adapter,/validateOfflineWorkspace/)
 assert.match(adapter,/recordLynxHumanReview/)
 for(const file of [editor,adapter]){
  assert.doesNotMatch(file,/\bfetch\s*\(/)
  assert.doesNotMatch(file,/localStorage|sessionStorage/)
  assert.doesNotMatch(file,/MI_API_TOKEN|CQI_INGRESS_TOKEN/)
  assert.doesNotMatch(file,/VITE_CQI_SDR_ENABLED/)
 }
})
