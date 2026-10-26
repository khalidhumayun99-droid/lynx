import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLocalSource,validateSharedInput,sharedRead,sharedWrite} from './external-private-api.ts'
const scope={visibility:'company_internal'},hash='a'.repeat(64)
const draft={brief:{cards:[{sourceId:'source_manual_entry_001',publisher:'Fictional publisher',url:'https://fictional.example/news',publishedAt:null,note:'PRIVATE LOCAL NOTE',title:'LOCAL TITLE',capturedAt:'2026-01-01T00:00:00Z'},{sourceId:'other',publisher:'Other',url:'https://other.example/',note:'DO NOT SEND'}]},annotations:[{private:'DO NOT SEND'}],reviews:[{notes:'DO NOT SEND'}]}
const submission={scope,idempotencyKey:'submit-fictional-001',consent:true,expectedRevision:0,draft:{url:'https://fictional.example/news',publisher:'Fictional publisher',publishedAt:null,collectedAt:'2026-10-23T00:00:00Z',eventAt:null,originUrl:'https://fictional.example/news',syndicatedFrom:null,reuseStatus:'permitted',rightsNote:'Fictional permission',retention:'excerpt',excerpt:'Fictional quoted text.',observations:[{observationId:'selected_001',claim:'Fictional quoted text.',assertionKind:'reported',modality:'unknown',polarity:'unknown',startOffset:0,endOffset:22}]}}
test('MI07 selecting one local record excludes notes, other cards, annotations and reviews',()=>{
 assert.deepEqual(selectLocalSource(draft,'source_manual_entry_001'),{url:'https://fictional.example/news',publisher:'Fictional publisher',publishedAt:null})
 assert.equal(selectLocalSource(draft,'missing'),null)
 assert(!JSON.stringify(selectLocalSource(draft,'source_manual_entry_001')).includes('PRIVATE'))
})
test('MI07 publication requires consent and exact selected fields; browser cannot claim roles or approval',()=>{
 assert.deepEqual(validateSharedInput('source-submit',submission),submission)
 for(const fields of [{consent:false},{actor:{userId:'admin'}},{draft:{...submission.draft,note:'private local note'}},{scope:{visibility:'company_internal',clientId:'bremer'}},{expectedRevision:1}])assert.equal(validateSharedInput('source-submit',{...submission,...fields}),null)
 assert.equal(validateSharedInput('source-submit',{...submission,draft:{...submission.draft,reuseStatus:'unknown'}}),null)
 assert.equal(validateSharedInput('source-submit',{...submission,draft:{...submission.draft,url:'javascript:alert(1)'}}),null)
 assert.equal(validateSharedInput('source-submit',{...submission,draft:{...submission.draft,observations:[{...submission.draft.observations[0],endOffset:999}]}}),null)
 assert.equal(validateSharedInput('source-submit',{...submission,draft:{...submission.draft,reuseStatus:['permitted']}}),null)
 assert.equal(validateSharedInput('source-review',{scope,sourceId:'src_'+'d'.repeat(40),expectedRevision:1,idempotencyKey:'review-fictional-001',decision:['approved'],reason:'Fictional review'}),null)
})
test('MI07 disabled reads never fetch; malformed and denied results expose no private body',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return new Response(JSON.stringify({ok:false,secret:'PRIVATE'}),{status:403})}
 assert.deepEqual(await sharedRead('sources',{scope},{fetchImpl}),{state:'disabled'})
 assert.equal(calls,0)
 assert.deepEqual(await sharedRead('sources',{scope},{enabled:true,fetchImpl}),{state:'unauthorized'})
 assert.deepEqual(await sharedRead('sources',{scope},{enabled:true,fetchImpl:async()=>new Response('{"ok":true,"status":"current","secret":"PRIVATE"}')}),{state:'error'})
 assert.equal((await sharedRead('source',{scope,sourceId:'src_dddddddddddddddddddddddddddddddddddddddd'},{enabled:true,fetchImpl:async()=>new Response(JSON.stringify({ok:true,status:'rights_revoked',sourceId:'src_dddddddddddddddddddddddddddddddddddddddd',secret:'PRIVATE'}))})).state,'stale')
})
test('MI07 write uses a bounded fresh challenge then exact body; authoritative receipt required',async()=>{
 const calls=[];const receipt={ok:true,status:'recorded',sourceId:'src_dddddddddddddddddddddddddddddddddddddddd',revision:1,revisionHash:hash,reviewStatus:'pending',recordedAt:'2026-10-23T00:00:00Z',signature:'b'.repeat(64)}
 const fetchImpl=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(url.endsWith('write-csrf')?{ok:true,csrfToken:'c'.repeat(64)}:{...receipt,sourceHash:hash}))}
 assert.equal((await sharedWrite('source-submit',submission,{fetchImpl})).state,'recorded')
 assert.equal(calls[0].url,'/api/mi-shared/write-csrf');assert.equal(calls[1].url,'/api/mi-shared/source-submit')
 assert.deepEqual(JSON.parse(calls[1].init.body),submission)
 assert.equal(calls[1].init.cache,'no-store');assert.equal(calls[1].init.credentials,'same-origin');assert.equal(calls[1].init.redirect,'error')
 assert.equal(calls[1].init.headers['x-mi-csrf-token'],'c'.repeat(64))
 assert.equal((await sharedWrite('source-submit',submission,{fetchImpl:async(url)=>new Response(JSON.stringify(url.endsWith('write-csrf')?{ok:true,csrfToken:'c'.repeat(64)}:{ok:true,status:'recorded'}))})).state,'error')
})
test('MI07 aborted challenge never sends a write; company-only case carries precise source pins',async()=>{
 const controller=new AbortController();let mutations=0
 const result=await sharedWrite('source-submit',submission,{signal:controller.signal,fetchImpl:async()=>{controller.abort();mutations++;return new Response(JSON.stringify({ok:true,csrfToken:'c'.repeat(64)}))}})
 assert.equal(result.state,'error');assert.equal(mutations,1)
 const body={scope,idempotencyKey:'fictional-case-01',question:'Fictional opportunity?',hypothesis:'Needs evidence',market:'Fictional market',application:'Unknown',sourceRefs:[{scope,sourceId:'src_dddddddddddddddddddddddddddddddddddddddd',revision:1,contentHash:hash}]}
 assert.deepEqual(validateSharedInput('case-create',body),body)
 assert.equal(validateSharedInput('case-create',{...body,clientId:'bremer'}),null)
})
test('MI07 catalog rights tombstones retain only opaque source ID; unavailable search cannot claim query results',async()=>{
 const sourceId='src_'+'d'.repeat(40)
 const data={ok:true,status:'current',coverage:'bounded_r2',indexStatus:'INDEX_UNAVAILABLE',hasMore:false,items:[{ok:true,status:'rights_revoked',sourceId,publisher:'MUST DROP TOMBSTONE PRIVATE METADATA'}]}
 const result=await sharedRead('sources',{scope},{enabled:true,fetchImpl:async()=>new Response(JSON.stringify(data))})
 assert.equal(result.state,'current');assert(!JSON.stringify(result).includes('MUST DROP'))
 assert.equal(validateSharedInput('workspace-search',{scope,query:'anything'}),null)
 assert.equal(validateSharedInput('sources',{scope,reviewStatus:'in_review'}),null)
})
test('MI07 malformed current source cannot reach the plain-text renderer; no guessed evidence or uncapped references',async()=>{
 const sourceId='src_'+'d'.repeat(40),source={schema:'CHUCK_EXTERNAL_SOURCE/v1',sourceId,revision:1,sourceHash:hash,observations:[null]}
 const r=await sharedRead('source',{scope,sourceId},{enabled:true,fetchImpl:async()=>new Response(JSON.stringify({ok:true,status:'current',sourceId,revision:1,revisionHash:hash,source,manifest:{},excerpt:''}))})
 assert.equal(r.state,'error')
 const body={scope,idempotencyKey:'fixture-001',question:'Fictional opportunity?',hypothesis:'Needs evidence',market:'Fictional market',application:'Unknown',sourceRefs:Array.from({length:6},()=>({scope,sourceId,revision:1,contentHash:hash}))}
 assert.equal(validateSharedInput('case-create',body),null)
})
test('MI07 false CSRF challenge cannot authorize a mutation and wrong revision receipts cannot claim success',async()=>{
 let calls=0
 const result=await sharedWrite('source-submit',submission,{fetchImpl:async()=>{calls++;return new Response(JSON.stringify({ok:false,csrfToken:'c'.repeat(64)}))}})
 assert.equal(result.state,'error');assert.equal(calls,1)
 const bad={ok:true,status:'recorded',sourceId:'src_'+'d'.repeat(40),revision:2,revisionHash:hash,sourceHash:hash,reviewStatus:'pending',recordedAt:'2026-10-23T00:00:00Z',signature:'b'.repeat(64)}
 assert.equal((await sharedWrite('source-submit',submission,{fetchImpl:async(url)=>new Response(JSON.stringify(url.endsWith('write-csrf')?{ok:true,csrfToken:'c'.repeat(64)}:bad))})).state,'error')
})
