// BUILD_10U: browser-memory-only import/export and safe review form restoration.
// Uses the PINNED original CHUCK 10K-10R validators; this is not a new trust model.
import {openLynxHumanReview} from '../chuck-core/lynxGuidedHumanReview.js';
import {inspectGuidedEvidenceCase} from '../chuck-core/lynxGuidedEvidence.js';

export const MAX_EVIDENCE_FILE_BYTES=64*1024;
export const MAX_HUMAN_FILE_BYTES=256*1024;
const INPUT_NAME=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,90}\.operator-(evidence-quality|human-review)\.json$/;
const VERSIONS=Object.freeze({
 'evidence-quality':'chmi-offline-evidence-quality-input-v1',
 'human-review':'chmi-offline-human-research-review-input-v1',
});
const bytes=s=>new TextEncoder().encode(s).byteLength;
function fail(message){throw new TypeError('CHUCK local research file: '+message);}
function fileKind(filename){
 if(typeof filename!=='string')fail('invalid filename');
 const match=INPUT_NAME.exec(filename);
 if(!match)fail('choose an original *.operator-evidence-quality.json or *.operator-human-review.json');
 return match[1];
}
export function importOriginalResearchFile(filename,content){
 const kind=fileKind(filename),limit=kind==='evidence-quality'?
  MAX_EVIDENCE_FILE_BYTES:MAX_HUMAN_FILE_BYTES;
 if(typeof content!=='string'||content.length===0||bytes(content)>limit)
  fail('empty or oversized local research input');
 let original;
 try{original=JSON.parse(content);}
 catch{fail('invalid JSON syntax');}
 if(!original||original.version!==VERSIONS[kind])
  fail('filename does not match original CHUCK input contract');
 // Authoritative 10M factory validates original 10K and/or 10M input,
 // rejects forged approval metadata, and rebuilds all task lineage.
 const review=openLynxHumanReview(original);
 return {draft:review.evidence,review};
}
export function exportOriginalEvidence(draft){
 inspectGuidedEvidenceCase(draft);
 const content=JSON.stringify(draft,null,2);
 if(bytes(content)>MAX_EVIDENCE_FILE_BYTES)
  fail('original 10K evidence file exceeds 64 KiB; no truncated export');
 return content;
}
export function reviewFormForTask(taskId,review,asOfDate){
 if(typeof taskId!=='string'||!review||!Array.isArray(review.reviews)||
  typeof asOfDate!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(asOfDate))
  fail('invalid task selection');
 const old=review.reviews.find(r=>r.taskId===taskId);
 if(!old)return {
  taskId,outcome:'manual_deferred',checkedOn:asOfDate,
  notes:'',limitations:'',nextAction:'',citations:[],
 };
 return {
  taskId,outcome:old.outcome,checkedOn:old.checkedAt.slice(0,10),
  notes:old.notes,limitations:old.limitations,nextAction:old.nextAction,
  citations:old.citations.map(c=>({
   url:c.url,title:c.title,section:c.section,publisherLabel:c.publisherLabel,
   publishedOn:c.publishedOn??'',
  })),
 };
}
