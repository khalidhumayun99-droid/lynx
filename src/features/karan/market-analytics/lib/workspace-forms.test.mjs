import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCaseWrite,csrfRequestHeaders} from './workspace-forms.ts';
const hash='c'.repeat(64),caseId='case_'+'a'.repeat(40);
const base={question:'Can we serve the buyer request?',hypothesis:'Not yet verified',market:'Aerospace',application:'Machining',idempotencyKey:'submit-2026-01'};
test('MI-06: browser never includes roles, actor, approvals, source payloads or guessed IDs',()=>{
 assert.deepEqual(validateCaseWrite('case-create',base),base);
 for(const extra of [{actor:'admin'},{roles:['writer']},{reviewStatus:'approved'},{sourceText:'secret'}]){
  assert.equal(validateCaseWrite('case-create',{...base,...extra}),null);
 }
});
test('MI-06: category and code cannot be swapped; occurrence and reason mandatory',()=>{
 const req={caseId,expectedRevision:1,category:'decision',code:'defer',reason:'Need certification evidence',occurredAt:'2026-10-23T00:00:00.000Z',idempotencyKey:'submission-33'};
 assert.deepEqual(validateCaseWrite('event-record',req),req);
 assert.equal(validateCaseWrite('event-record',{...req,category:'outcome'}),null);
 assert.equal(validateCaseWrite('event-record',{...req,reason:''}),null);
 assert.equal(validateCaseWrite('event-record',{...req,verificationStatus:'verified'}),null);
});
test('MI-06: reviewer decision and case action remain separate routes',()=>{
 const x={caseId,expectedRevision:2,status:'in_review',reason:'Need drawings',idempotencyKey:'review-987'};
 assert.deepEqual(validateCaseWrite('review-record',x),x);
 assert.equal(validateCaseWrite('event-record',x),null);
 assert.equal(validateCaseWrite('review-record',{...x,status:'qualified'}),null);
});
test('MI-06: nonce header uses exact double-submit token and rejects invalid characters',()=>{
 assert.deepEqual(csrfRequestHeaders('a'.repeat(32)),{'content-type':'application/json','x-mi-csrf-token':'a'.repeat(32)});
 assert.equal(csrfRequestHeaders('cookie=evil'),null);
});
test('MI-06: report pin must be a valid hash + native assessment ID',()=>{
 assert.deepEqual(validateCaseWrite('case-create',{...base,assessmentId:'asm_'+'b'.repeat(40),expectedReportHash:hash}).assessmentId,'asm_'+'b'.repeat(40));
 assert.equal(validateCaseWrite('case-create',{...base,assessmentId:'asm_'+'b'.repeat(40)}),null);
});

test('MI-06: prototype names, array enums and impossible dates are rejected without throwing',()=>{
 const event={caseId,expectedRevision:1,category:'decision',code:'defer',reason:'Fictional test reason',occurredAt:'2020-01-01T00:00:00Z',idempotencyKey:'strict-001'};
 for(const fields of [{category:'constructor'},{category:'__proto__'},{code:['defer']},{caseId:[caseId]},{occurredAt:'2026-02-30T00:00:00Z'}])
  assert.equal(validateCaseWrite('event-record',{...event,...fields}),null);
 assert.equal(validateCaseWrite('case-create',{...base,assessmentId:['asm_'+'b'.repeat(40)],expectedReportHash:hash}),null);
});
