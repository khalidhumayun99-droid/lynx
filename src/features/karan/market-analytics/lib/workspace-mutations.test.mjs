import test from 'node:test';
import assert from 'node:assert/strict';
import {submitWorkspaceMutation} from './workspace-mutations.ts';
const caseId='case_'+'a'.repeat(40),hash='b'.repeat(64),token='t'.repeat(64);
const req={question:'Is there sufficient qualification evidence?',hypothesis:'Review required',market:'Precision metalworking',application:'Unknown',idempotencyKey:'click-001'};
test('MI-06: explicit write requests obtain a CSRF nonce and never submit actor or JWT',async()=>{
 const calls=[];
 const response=async(url,opt)=>{
  calls.push({url,opt});
  return String(url).endsWith('write-csrf')?Response.json({ok:true,csrfToken:token}):Response.json({ok:true,status:'recorded',caseId,revision:1,revisionHash:hash});
 };
 const result=await submitWorkspaceMutation('case-create',req,response);
 assert.equal(result.state,'recorded');assert.equal(calls.length,2);
 assert.equal(calls[0].opt.method,'GET');assert.equal(calls[1].opt.method,'POST');
 assert.equal(calls[1].opt.headers['x-mi-csrf-token'],token);
 assert.equal(calls[1].opt.credentials,'same-origin');
 assert.deepEqual(JSON.parse(calls[1].opt.body),req);
});
test('MI-06: source conflict and disabled write gate are distinct',async()=>{
 const stale=await submitWorkspaceMutation('case-create',req,async url=>String(url).endsWith('write-csrf')?Response.json({ok:true,csrfToken:token}):Response.json({ok:false},{status:409}));
 assert.equal(stale.state,'stale');
 const off=await submitWorkspaceMutation('case-create',req,async()=>Response.json({ok:false},{status:404}));
 assert.equal(off.state,'disabled');
});
test('MI-06: malicious or fabricated browser actor never reaches network',async()=>{
 let n=0;const result=await submitWorkspaceMutation('case-create',{...req,actor:'admin'},async()=>{n++;return Response.json({})});
 assert.equal(result.state,'error');assert.equal(n,0);
});
