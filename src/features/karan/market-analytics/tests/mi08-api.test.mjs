import assert from 'node:assert/strict'
import {test} from 'node:test'
import {assessmentRead,assessmentWrite} from '../lib/assessment-private-api.ts'
const scope={visibility:'company_internal'},caseId='case_'+'a'.repeat(40),hash='b'.repeat(64)
test('MI08 reads require explicit enablement and reject unknown caller fields',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return Response.json({ok:true,status:'current',items:[]})}
 assert.deepEqual(await assessmentRead('cases',{scope},{fetchImpl}),{state:'disabled'})
 assert.deepEqual(await assessmentRead('cases',{scope,actor:'spoof'},{enabled:true,fetchImpl}),{state:'error'})
 assert.equal(calls,0)
})
test('MI08 read failures contain no loaded content and requests are private',async()=>{
 let options
 const result=await assessmentRead('case',{scope,caseId},{enabled:true,fetchImpl:async(_url,opts)=>{options=opts;return Response.json({ok:true,status:'stale',question:'SECRET'})}})
 assert.deepEqual(result,{state:'stale'});assert.equal(options.cache,'no-store');assert.equal(options.credentials,'same-origin');assert.equal(options.method,'POST')
})
test('MI08 preview has no CSRF write and persistent run uses explicit scoped CSRF',async()=>{
 const calls=[];const fetchImpl=async(url,options)=>{calls.push({url,options,body:JSON.parse(options.body)});return Response.json(url.endsWith('write-csrf')?{ok:true,csrfToken:'a'.repeat(64)}:{ok:true,status:url.endsWith('assessment-preview')?'current':'recorded',jobId:'job_'+'a'.repeat(40),revision:1,revisionHash:hash})}
 const input={scope,caseId,expectedCaseRevision:1,expectedCaseHash:hash}
 assert.equal((await assessmentRead('assessment-preview',input,{enabled:true,fetchImpl})).state,'current');assert.equal(calls.length,1)
 assert.equal((await assessmentWrite('assessment-start',{...input,idempotencyKey:'fictional-job-key'},{fetchImpl})).state,'recorded')
 assert.equal(calls[1].url,'/api/mi-assessment/write-csrf');assert.equal(calls[1].body.operation,'assessment.run');assert.deepEqual(calls[1].body.scope,scope);assert.equal(calls[2].options.headers['x-mi-csrf-token'],'a'.repeat(64))
})
test('MI08 stream bound rejects oversized response and explicit disabled response',async()=>{
 assert.deepEqual(await assessmentRead('cases',{scope},{enabled:true,fetchImpl:async()=>Response.json({ok:true,status:'current',items:[],unexpected:'x'.repeat(512001)})}),{state:'error'})
 assert.deepEqual(await assessmentRead('cases',{scope},{enabled:true,fetchImpl:async()=>Response.json({ok:false,status:'disabled'}, {status:404})}),{state:'disabled'})
})
import {evidenceChoices} from '../lib/assessment-evidence-options.ts'
test('MI08 picker preserves actual CI observation IDs, source pins and typed values',()=>{
 const record={schema:'CHUCK_INTELLIGENCE/v1',source:{record_id:'cb_'+'c'.repeat(40),source_version:3,source_hash:hash},observations:[{id:'obs_ci_actual',predicate:'reported_requirement',value:{numericValue:0,unit:'kg',period:'month'}}]}
 const choice=evidenceChoices([{domain:'internal',scope:{visibility:'client_private',clientId:'bremer'},record,units:[],originGroupId:null}])[0]
 assert.equal(choice.selector.observationId,'obs_ci_actual');assert.equal(choice.selector.source.revision,3);assert.equal(choice.selector.source.recordId,record.source.record_id);assert(choice.label.includes('reported_requirement'));assert(choice.label.includes('"numericValue":0'))
})

test('MI08 incomplete job returns no embedded partial or cached result',async()=>{
 assert.deepEqual(await assessmentRead('assessment-read',{scope,caseId},{enabled:true,fetchImpl:async()=>Response.json({ok:true,status:'incomplete',assessment:{private:'must discard'}})}),{state:'incomplete'})
})
