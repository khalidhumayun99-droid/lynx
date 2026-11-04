import test from 'node:test';
import assert from 'node:assert/strict';
import {handleWorkspaceRefresh} from './workspace-refresh-gateway.ts';

const ISS='https://mi09b.cloudflareaccess.com',AUD='abcdef1234567890abcdef1234567890',EMAIL='fictional.reviewer@example.invalid';
const READ='fictional-mi09b-read-secret-'.padEnd(48,'r'),WRITE='fictional-mi09b-write-secret-'.padEnd(48,'w');
const encode=new TextEncoder(),b64=value=>Buffer.from(value).toString('base64url');let pair,jwk,userId;
async function init(){if(pair)return;pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI09B_KEY',alg:'RS256',use:'sig'};const h=await crypto.subtle.digest('SHA-256',encode.encode(EMAIL));userId='U_'+Buffer.from(h).toString('hex').slice(0,32)}
async function jwt(){await init();const now=Math.floor(Date.now()/1000),h=b64(JSON.stringify({typ:'JWT',alg:'RS256',kid:jwk.kid})),p=b64(JSON.stringify({iss:ISS,aud:[AUD],iat:now,nbf:now-5,exp:now+900,email:EMAIL})),s=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,encode.encode(h+'.'+p));return h+'.'+p+'.'+b64(s)}
async function environment(fetch,overrides={}){await init();return {MI_PRIVATE_ENABLED:'true',MI_WORKSPACE_WRITE_ENABLED:'true',MI_WORKSPACE_REFRESH_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[userId]:{roles:['reviewer'],clientIds:['bremer']}}}),CHUCK_LYNX_READ_TOKEN:READ,CHUCK_LYNX_WRITE_TOKEN:WRITE,CHUCK_DATA_ENGINE:{fetch},...overrides}}
async function withKey(fn){await init();const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({keys:[jwk]});try{return await fn()}finally{globalThis.fetch=old}}
const req=async(name,body={},headers={},method='POST')=>new Request('https://lynx.example.org/api/mi-refresh/'+name,{method,headers:{...(method==='POST'?{'content-type':'application/json'}:{}),'Cf-Access-Jwt-Assertion':await jwt(),...headers},body:method==='POST'?JSON.stringify(body):undefined});
const meetingId='cb_'+'1'.repeat(40),jobId='job_'+'2'.repeat(40),hash='3'.repeat(64);

test('MI09B LYNX refresh defaults off and makes zero backend calls',async()=>{
 let calls=0,e=await environment(async()=>{calls++;throw Error('called')},{MI_WORKSPACE_REFRESH_ENABLED:undefined});
 assert.equal((await handleWorkspaceRefresh(await req('preview',{meetingId,expectedSourceHash:hash,sourceVersion:1}),e)).status,404);assert.equal(calls,0);
});

test('MI09C generic dispatch stays dark by default and exposes only signed status fields when enabled',async()=>withKey(async()=>{
 let calls=0,seen;const dispatchId='dispatch_'+'f'.repeat(40),payload={ok:true,schema:'CHUCK_MI09_APPROVED_DISPATCH_STATUS/v1',
  status:'queued',dispatchId,target:'manual_refresh',targetId:jobId,revision:1,attempts:0,maxAttempts:4,retryAt:null,lastErrorCode:null,
  targetPhase:null,targetRevision:null,targetCursor:null,updatedAt:'2026-10-29T12:00:00.000Z',privateSourceText:'MUST_NOT_LEAK'};
 const fetch=async request=>{calls++;seen={url:request.url,body:await request.json()};return Response.json(payload)};
 const disabled=await environment(fetch),input={target:'manual_refresh',jobId,expectedJobRevision:1,expectedExecutionRevision:1,idempotencyKey:'dispatch-ui-manual-001'};
 const dark=await handleWorkspaceRefresh(await req('approved-dispatch',input),disabled)
 assert.equal(dark.status,404);assert.equal(calls,0)
 const enabled=await environment(fetch,{MI09C_QUEUE_DISPATCH_ENABLED:'true'})
 const challenge=await handleWorkspaceRefresh(await req('csrf',{}, {Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin'},'GET'),enabled)
 const {csrfToken}=await challenge.json(),cookie=challenge.headers.get('set-cookie').split(';')[0]
 const queued=await handleWorkspaceRefresh(await req('approved-dispatch',input,{Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin','x-mi-csrf-token':csrfToken,Cookie:cookie}),enabled)
 assert.equal(queued.status,200);assert.deepEqual(seen.body,input);assert.match(seen.url,/workspace\/refresh-approved-dispatch$/)
 const returned=await queued.json();assert.equal(returned.dispatchId,dispatchId);assert.equal(Object.hasOwn(returned,'privateSourceText'),false)
 const read=await handleWorkspaceRefresh(await req('approved-dispatch-status',{dispatchId}),enabled)
 assert.equal(read.status,200);assert.equal((await read.json()).targetPhase,null);assert.equal(calls,2)
}))

test('MI09B preview requires a signed reviewer and forwards only server identity',async()=>withKey(async()=>{
 let seen;const e=await environment(async request=>{seen={headers:request.headers,body:await request.json(),url:request.url};return Response.json({ok:true,schema:'CHUCK_MI09B_REFRESH_PREVIEW/v1',status:'ready',source:{meetingId,sourceHash:hash,sourceVersion:1},processor:{schema:'CHUCK_MI09_PROCESSOR_DESCRIPTOR/v1',parserExtractorVersion:'ci-deterministic-1.0.0',rulebookVersion:'1.0.0'},quota:{schema:'CHUCK_MI09_QUOTA_PREVIEW/v1',scopeKey:'client_private:bremer',operation:'extract',utcDay:'2026-10-27',revision:0,used:0,limit:25,remaining:25,policyVersion:'mi09-pilot-001'},estimatedChangedRevisions:1,wouldReuseOutput:false,receipt:{schema:'CHUCK_MI09B_PREVIEW_RECEIPT/v1',actorId:userId,scopeKey:'client_private:bremer',sourceId:meetingId,expectedSourceHash:hash,sourceVersion:1,parserExtractorVersion:'ci-deterministic-1.0.0',processorRulebookVersion:'1.0.0',permissionPolicyRevision:'mi-03-v1',quotaUtcDay:'2026-10-27',quotaRevision:0,quotaPolicyVersion:'mi09-pilot-001',estimatedChangedRevisions:1,wouldReuseOutput:false,issuedAt:'2026-10-27T00:00:00.000Z',expiresAt:'2026-10-27T00:10:00.000Z',signature:'4'.repeat(64)},private:'LEAK'})});
 const response=await handleWorkspaceRefresh(await req('preview',{meetingId,expectedSourceHash:hash,sourceVersion:1}),e);assert.equal(response.status,200);const data=await response.json();
 assert.deepEqual(seen.body,{meetingId,expectedSourceHash:hash,sourceVersion:1});assert.match(seen.url,/workspace\/refresh-preview$/);assert.equal(seen.headers.get('x-chuck-lynx-write-token'),WRITE);assert.equal(seen.headers.get('x-mi-actor-role'),'reviewer');assert(!JSON.stringify(data).includes('LEAK'));
}));

test('MI09B mutations require same-origin CSRF and strict allowlists',async()=>withKey(async()=>{
 let calls=0;const e=await environment(async()=>{calls++;return Response.json({ok:true,schema:'CHUCK_MI09B_REFRESH_STATUS/v1',status:'current',jobId,workId:hash,sourceId:meetingId,sourceHash:hash,sourceVersion:1,job:{revision:2,revisionHash:hash,state:'running',progress:{changedMeetingRevisions:0,externalFetches:0,retryCount:0},createdAt:'2026-10-27T00:00:00.000Z',updatedAt:'2026-10-27T00:01:00.000Z'},executionRevision:2,executionRevisionHash:hash,phase:'running',attempt:1,reasonCode:null,nextAction:'advance',retryAt:null,output:null,usage:{r2Reads:1,r2Writes:1,d1RowsRead:1,d1RowsWritten:0,cpuMilliseconds:1},lease:{status:'active',revision:1,activeJobId:jobId},updatedAt:'2026-10-27T00:01:00.000Z'})});
 const body={jobId,expectedJobRevision:1,expectedExecutionRevision:1,idempotencyKey:'advance-fictional-001'};
 assert.equal((await handleWorkspaceRefresh(await req('advance',body),e)).status,403);assert.equal(calls,0);
 const minted=await handleWorkspaceRefresh(await req('csrf',{}, {Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin'},'GET'),e);assert.equal(minted.status,200);const {csrfToken}=await minted.json(),cookie=minted.headers.get('set-cookie').split(';')[0];
 assert.equal((await handleWorkspaceRefresh(await req('advance',{...body,actor:'forged'},{Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin','x-mi-csrf-token':csrfToken,Cookie:cookie}),e)).status,400);
 const ok=await handleWorkspaceRefresh(await req('advance',body,{Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin','x-mi-csrf-token':csrfToken,Cookie:cookie}),e);assert.equal(ok.status,200);assert.equal(calls,1);
}));

test('MI09B oversized chunked request is cancelled before the Data Engine call',async()=>withKey(async()=>{
 let calls=0,cancelled=false,reads=0
 const body=new ReadableStream({
  pull(controller){reads++;controller.enqueue(new Uint8Array(12000).fill(32))},
  cancel(){cancelled=true}
 },{highWaterMark:0})
 const request=new Request('https://lynx.example.org/api/mi-refresh/preview',{
  method:'POST',headers:{'content-type':'application/json','Cf-Access-Jwt-Assertion':await jwt()},
  body,duplex:'half'
 })
 const response=await handleWorkspaceRefresh(request,await environment(async()=>{calls++;return Response.json({})}))
 assert.equal(response.status,413);assert.equal(cancelled,true);assert.equal(calls,0);assert.equal(reads,2)
}))

test('MI09B oversized chunked upstream response is cancelled and never returned',async()=>withKey(async()=>{
 let cancelled=false,reads=0
 const upstream=new Response(new ReadableStream({
  pull(controller){reads++;controller.enqueue(new Uint8Array(300000).fill(32))},
  cancel(){cancelled=true}
 },{highWaterMark:0}),{status:200,headers:{'content-type':'application/json'}})
 const response=await handleWorkspaceRefresh(await req('preview',{meetingId,expectedSourceHash:hash,sourceVersion:1}),
  await environment(async()=>upstream))
 assert.equal(response.status,502);assert.equal(cancelled,true);assert.equal(reads,2)
 assert.deepEqual(await response.json(),{ok:false,error:'Workspace unavailable',code:'unavailable'})
}))
