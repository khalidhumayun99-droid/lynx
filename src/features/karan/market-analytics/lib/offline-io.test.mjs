import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {
 importOriginalResearchFile,exportOriginalEvidence,reviewFormForTask,
 MAX_EVIDENCE_FILE_BYTES,MAX_HUMAN_FILE_BYTES,
} from './offline-io.js';
import {createGuidedEvidenceCase,addGuidedEvidenceNote} from '../chuck-core/lynxGuidedEvidence.js';
import {
 openLynxHumanReview,inspectLynxHumanReview,recordLynxHumanReview,
} from '../chuck-core/lynxGuidedHumanReview.js';

const root=new URL('../',import.meta.url);
const file=name=>readFileSync(new URL(name,root));
const caseForm=()=>({
 origin:'fictional_demo',asOfDate:'2026-10-14',
 market:'Fictional industrial equipment',region:'United States',
 question:'Which competing fictional observations require original document research?',
 lookbackDays:90,signalTypes:['demand','risk'],
});
const note=()=>({
 publisher:'Fictional Industry Council',
 url:'https://council.example.org/research/fake-indicator',
 title:'Illustrative orders only',publishedOn:'2026-10-10',
 signalType:'demand',polarity:'context_only',
 note:'Illustrative research text only; no genuine production source exists or was verified.',
 rootGroup:'',sourceRole:'operator_note',indicatorId:'demand_indicator',
 unit:'qualitative',geography:'US',referenceYear:'',
 naicsVintage:'',naicsCode:'',methodologyId:'operator_notes',
 valueStatus:'not_applicable',value:'',
});
const notes={
 taskId:'',outcome:'manual_deferred',checkedOn:'2026-10-14',
 notes:'This original research question was deferred by the human operator.',
 limitations:'Publisher authenticity and redistribution terms remain independently unverified.',
 nextAction:'Check the original source methodology and permitted data terms manually.',
 citations:[],
};
const cite=(n)=>({
 url:'https://publisher'+n+'.example.org/original/figure-'+n,
 title:'Fictional publisher original data table '+n,
 section:'Table '+n+' and methodology notes',
 publisherLabel:'Fictional publisher '+n,
 publishedOn:null,
});
function originalDraft(){return addGuidedEvidenceNote(createGuidedEvidenceCase(caseForm()),note());}
function originalReview(){
 const draft=originalDraft();
 const fresh=openLynxHumanReview(draft);
 const id=inspectLynxHumanReview(fresh).workspace.tasks[0].taskId;
 return {id,review:recordLynxHumanReview(fresh,{...notes,taskId:id})};
}

test('original CHUCK 10K evidence exports and resumes without falsely verifying market direction',()=>{
 const draft=originalDraft();
 const json=exportOriginalEvidence(draft);
 assert.equal(JSON.parse(json).version,'chmi-offline-evidence-quality-input-v1');
 const resumed=importOriginalResearchFile('market.operator-evidence-quality.json',json);
 assert.deepEqual(resumed.draft,draft);
 assert.equal(resumed.review.reviews.length,0);
 const workspace=inspectLynxHumanReview(resumed.review).workspace;
 assert.equal(workspace.summary.submittedSourceCards,1);
 assert.equal(workspace.summary.verifiedClaims,0);
 assert.equal(workspace.marketVerdict,'NOT_ESTABLISHED');
 assert.equal(workspace.paidModelCalls,0);
 assert.equal(workspace.sourceCollectionEnabled,false);
});

test('original 10M human review resumes with its task ID and entered text intact',()=>{
 const {id,review}=originalReview();
 const saved=JSON.stringify(review);
 const resumed=importOriginalResearchFile('market.operator-human-review.json',saved);
 assert.deepEqual(resumed.review,review);
 const form=reviewFormForTask(id,resumed.review,resumed.draft.brief.asOf.slice(0,10));
 assert.equal(form.checkedOn,'2026-10-14');
 assert.equal(form.outcome,'manual_deferred');
 assert.equal(form.notes,notes.notes);
 assert.equal(form.nextAction,notes.nextAction);
 assert.deepEqual(form.citations,[]);
 const result=inspectLynxHumanReview(resumed.review).workspace;
 assert.equal(result.summary.manualActivityLogged,1);
 assert.equal(result.summary.verifiedClaims,0);
 assert.equal(result.sourceAccessApproved,false);
});

test('editing a historical case defaults a new review to its historical as-of day, not browser today',()=>{
 const draft=createGuidedEvidenceCase(caseForm());
 const research=openLynxHumanReview(draft);
 const tasks=inspectLynxHumanReview(research).workspace.tasks;
 const form=reviewFormForTask(tasks[0].taskId,research,draft.brief.asOf.slice(0,10));
 assert.equal(form.checkedOn,'2026-10-14');
 const logged=recordLynxHumanReview(research,{
  ...notes,taskId:form.taskId,checkedOn:form.checkedOn,
 });
 assert.equal(inspectLynxHumanReview(logged).workspace.summary.manualActivityLogged,1);
});

test('original 10M citation pointers are restored as editable, still unverified strings',()=>{
 const draft=originalDraft();
 const fresh=openLynxHumanReview(draft);
 const id=inspectLynxHumanReview(fresh).workspace.tasks[0].taskId;
 const updated=recordLynxHumanReview(fresh,{
  ...notes,taskId:id,outcome:'manual_conflict_noted',citations:[cite(1),cite(2)],
 });
 const resumed=importOriginalResearchFile('market.operator-human-review.json',JSON.stringify(updated));
 const fields=reviewFormForTask(id,resumed.review,'2026-10-14');
 assert.equal(fields.outcome,'manual_conflict_noted');
 assert.equal(fields.citations.length,2);
 assert.equal(fields.citations[0].publishedOn,'');
 assert.equal(fields.citations[1].url,cite(2).url);
 assert.equal(inspectLynxHumanReview(resumed.review).workspace.summary.verifiedClaims,0);
});

test('invalid filenames, type spoofing and malicious or oversized JSON fail closed',()=>{
 const original=originalDraft(),quality=exportOriginalEvidence(original);
 for(const name of ['../market.operator-evidence-quality.json',
  '.market.operator-evidence-quality.json','market.operator-workspace-report.json',
  'market.operator-human-review.json.exe','market.json']){
  assert.throws(()=>importOriginalResearchFile(name,quality),TypeError,name);
 }
 assert.throws(()=>importOriginalResearchFile('market.operator-human-review.json',quality),TypeError);
 assert.throws(()=>importOriginalResearchFile('market.operator-evidence-quality.json','{oops'),TypeError);
 assert.throws(()=>importOriginalResearchFile('market.operator-evidence-quality.json',''),TypeError);
 assert.throws(()=>importOriginalResearchFile('market.operator-evidence-quality.json',
  quality+' '.repeat(MAX_EVIDENCE_FILE_BYTES)),TypeError);
 const {review}=originalReview();
 assert.throws(()=>importOriginalResearchFile('market.operator-human-review.json',
  JSON.stringify(review)+' '.repeat(MAX_HUMAN_FILE_BYTES)),TypeError);
 const forged={...original,sourceApproved:true};
 assert.throws(()=>importOriginalResearchFile('market.operator-evidence-quality.json',
  JSON.stringify(forged)),TypeError);
 assert.throws(()=>exportOriginalEvidence(forged),TypeError);
});

test('all nine LYNX research modules match exact accepted CHUCK 10R source blob IDs',()=>{
 const accepted={
  contracts:'8cbdcb676e6daba1cb49389c3c71f86d58db6cde',
  taxonomy:'be94fda2ed3b73042996b39ebb0a6de915195c77',
  offlineMarketBrief:'0a775b4777d29f7f3402cc4db0540e7dbf8389fd',
  offlineEvidenceQuality:'082fdaa1cf258ce2c361e612dcea7bce7b1225ce',
  offlineEvidenceGapQueue:'6df7b540ef5f665fac51f37b0aac71c4753d9a35',
  offlineHumanResearchReview:'b87c6746b11e7cc9e317bfa921d326b8932d2a2c',
  offlineResearchWorkspace:'325a99d24fc120a2e9a17ab5ec100738007344ca',
  lynxGuidedEvidence:'3243cce9ef5bcc0f9c6a86cd450a85d825332e36',
  lynxGuidedHumanReview:'e807428b4fe277342090d6d54e51b23dda6e3e09',
 };
 for(const [name,sha] of Object.entries(accepted)){
  const src=file('chuck-core/'+name+'.js');
  const blob=createHash('sha1').update('blob '+src.byteLength+'\0')
   .update(src).digest('hex');
  assert.equal(blob,sha,'unexpected CHUCK source divergence: '+name);
 }
});

test('native resume, export and review UI remains source-only without private network side effects',()=>{
 const ui=file('components/native-offline-research.tsx').toString('utf8');
 const adapter=file('lib/offline-entry.ts').toString('utf8');
 const helper=file('lib/offline-io.js').toString('utf8');
 assert.match(ui,/Resume saved 10K \/ 10M research/);
 assert.match(ui,/restoreTaskForm/);
 assert.match(ui,/Discard case and start another/);
 assert.match(ui,/Download original 10K evidence/);
 assert.match(ui,/Download original 10M JSON/);
 assert.match(adapter,/validateOfflineWorkspace/);
 for(const source of [ui,adapter,helper]){
  assert.doesNotMatch(source,/\bfetch\s*\(/);
  assert.doesNotMatch(source,/\blocalStorage\b|\bsessionStorage\b/);
  assert.doesNotMatch(source,/MI_API_TOKEN|CQI_INGRESS_TOKEN/);
 }
});
