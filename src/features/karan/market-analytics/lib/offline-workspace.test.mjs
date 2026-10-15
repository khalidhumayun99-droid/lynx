import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_LOCAL_REPORT_BYTES,WORKSPACE_MODE,WORKSPACE_STATUS,
  validateOfflineWorkspace,parseLocalWorkspace,
} from './offline-workspace.ts'
import {fictionalWorkspace} from './fictional-preview.ts'

const fresh=()=>structuredClone(fictionalWorkspace())
const filename='example.operator-workspace-report.json'
test('native LYNX fictional preview is bounded, internally consistent and explicitly blocked',()=>{
 const preview=fresh()
 assert.equal(preview.mode,WORKSPACE_MODE)
 assert.equal(preview.status,WORKSPACE_STATUS)
 assert.equal(preview.origin,'fictional_demo')
 assert.equal(preview.marketVerdict,'NOT_ESTABLISHED')
 assert.equal(preview.independentlyVerifiedSources,0)
 assert.equal(preview.summary.verifiedClaims,0)
 assert.equal(preview.sourceAccessApproved,false)
 assert.equal(preview.sourceCollectionEnabled,false)
 assert.equal(preview.productionReady,false)
 assert.equal(preview.publisherDownloadsExecuted,0)
 assert.equal(preview.paidModelCalls,0)
 assert.equal(preview.d1ProductionWrites,0)
 assert.equal(preview.summary.priorityP0+preview.summary.priorityP1+
  preview.summary.priorityP2,preview.tasks.length)
 assert.equal(preview.summary.manualActivityLogged,1)
 assert.ok(preview.blockers.length>0)
 assert.ok(preview.signals.every(s=>s.verifiedContradictions===0))
})
test('a local original 10N report can be displayed but is never authenticated',()=>{
 const payload=JSON.stringify(fresh())
 const parsed=parseLocalWorkspace(filename,payload)
 assert.equal(parsed.origin,'fictional_demo')
 assert.equal(parsed.summary.submittedSourceCards,3)
 assert.deepEqual(parsed.tasks.map(t=>t.taskId),fresh().tasks.map(t=>t.taskId))
 const operator=fresh()
 operator.origin='operator_supplied'
 assert.equal(validateOfflineWorkspace(operator).origin,'operator_supplied')
})
test('reject forged source approvals, fake positive verdicts, and background calls',()=>{
 const attacks=[
  r=>{r.publisherByteAuthentication=true},
  r=>{r.sourceAccessApproved=true},
  r=>{r.sourceCollectionEnabled=true},
  r=>{r.marketDirectionEstablished=true},
  r=>{r.decisionReady=true},
  r=>{r.productionReady=true},
  r=>{r.marketVerdict='GROWING'},
  r=>{r.publisherDownloadsExecuted=1},
  r=>{r.paidModelCalls=1},
  r=>{r.d1ProductionWrites=1},
  r=>{r.summary.verifiedClaims=1},
  r=>{r.summary.sourceApprovals=1},
  r=>{r.summary.publishableSignals=1},
  r=>{r.signals[0].independentPublishersVerified=1},
  r=>{r.signals[0].verifiedContradictions=1},
  r=>{r.tasks[0].factualVerificationEstablished=true},
  r=>{r.tasks[0].rightsApproved=true},
  r=>{r.tasks[0].declaredSources[0].verified=true},
 ]
 for(const attack of attacks){
  const report=fresh();attack(report)
  assert.throws(()=>validateOfflineWorkspace(report),TypeError,String(attack))
 }
})
test('reject invalid task counts, duplicated identities and invented human verification',()=>{
 const attacks=[
  r=>{r.summary.researchTasksDisplayed+=1},
  r=>{r.summary.priorityP0+=1},
  r=>{r.summary.manualActivityLogged+=1},
  r=>{r.tasks[1].taskId=r.tasks[0].taskId},
  r=>{r.tasks[1].priority='P2'},
  r=>{r.tasks[1].signal='unknown'},
  r=>{r.tasks[0].state='OPERATOR_ACTIVITY_LOGGED_UNVERIFIED'},
  r=>{r.tasks[3].activityOutcome='source_verified'},
  r=>{r.tasks[3].operatorCitationPointers=[{title:'Fictional',inspectedIndependently:true}]},
  r=>{r.signals[0].signal='unknown'},
  r=>{r.signals.push(structuredClone(r.signals[0]))},
  r=>{r.blockers=Array.from({length:33},()=> 'excessive blocker')},
 ]
 for(const change of attacks){
  const r=fresh();change(r)
  assert.throws(()=>validateOfflineWorkspace(r),TypeError,String(change))
 }
})
test('local JSON import is limited to safe 10N names and at most 512 KiB',()=>{
 const content=JSON.stringify(fresh())
 assert.equal(MAX_LOCAL_REPORT_BYTES,524288)
 for(const name of ['report.json','foo.operator-evidence-quality.json',
   '../secret.operator-workspace-report.json',
   'http://operator-workspace-report.json',
   'test.operator-workspace-report.json?token=secret']){
   assert.throws(()=>parseLocalWorkspace(name,content),TypeError,name)
 }
 assert.throws(()=>parseLocalWorkspace(filename,'{bad'),TypeError)
 assert.throws(()=>parseLocalWorkspace(filename,''),TypeError)
 assert.throws(()=>parseLocalWorkspace(filename,' '.repeat(MAX_LOCAL_REPORT_BYTES+1)),TypeError)
})
test('unsafe imported content remains inert strings; UI must render through React text nodes',()=>{
 const r=fresh()
 r.research.market='<img src=x onerror=alert(1)>'
 r.tasks[0].question='<script>alert("unsafe")</script>'
 assert.equal(validateOfflineWorkspace(r).tasks[0].question,r.tasks[0].question)
 // This is a data-validator test. JSX must render plain text, not innerHTML.
})
