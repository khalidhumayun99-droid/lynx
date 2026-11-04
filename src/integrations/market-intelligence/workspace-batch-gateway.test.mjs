import test from 'node:test';import assert from 'node:assert/strict';
import {handleWorkspaceBatch} from './workspace-batch-gateway.ts';
const ISS='https://mi09c1.cloudflareaccess.com',AUD='abcdef1234567890abcdef1234567890',EMAIL='fictional.reviewer@example.invalid';
const READ='fictional-mi09b-read-secret-'.padEnd(48,'r'),WRITE='fictional-mi09b-write-secret-'.padEnd(48,'w');
const enc=new TextEncoder(),b64=x=>Buffer.from(x).toString('base64url');let pair,jwk,userId;
async function init(){if(pair)return;pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI09C_KEY',alg:'RS256',use:'sig'};userId='U_'+Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode(EMAIL))).toString('hex').slice(0,32)}
async function jwt(){await init();const now=Math.floor(Date.now()/1000),h=b64(JSON.stringify({typ:'JWT',alg:'RS256',kid:jwk.kid})),p=b64(JSON.stringify({iss:ISS,aud:[AUD],iat:now,nbf:now-5,exp:now+900,email:EMAIL})),s=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,enc.encode(h+'.'+p));return h+'.'+p+'.'+b64(s)}
async function environment(fetch,overrides={}){await init();return {MI_PRIVATE_ENABLED:'true',MI_WORKSPACE_WRITE_ENABLED:'true',MI_WORKSPACE_REFRESH_ENABLED:'true',MI09C_SELECTIVE_BATCH_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[userId]:{roles:['reviewer'],clientIds:['bremer']}}}),CHUCK_LYNX_READ_TOKEN:READ,CHUCK_LYNX_WRITE_TOKEN:WRITE,CHUCK_DATA_ENGINE:{fetch},...overrides}}
async function withKey(fn){await init();const previous=globalThis.fetch;globalThis.fetch=async()=>Response.json({keys:[jwk]});try{return await fn()}finally{globalThis.fetch=previous}}
const req=async(name,body={},headers={},method='POST')=>new Request('https://lynx.example.org/api/mi-batch/'+name,{method,headers:{...(method==='POST'?{'content-type':'application/json'}:{}),'Cf-Access-Jwt-Assertion':await jwt(),...headers},body:method==='POST'?JSON.stringify(body):undefined});
const source={sourceId:'cb_'+'1'.repeat(40),sourceHash:'2'.repeat(64),sourceVersion:7};
const receipt=()=>({schema:'CHUCK_MI09C_BATCH_PREVIEW_RECEIPT/v1',actorId:userId,scopeKey:'client_private:bremer',discoveryRevision:'3'.repeat(64),candidates:[source],parserExtractorVersion:'ci-deterministic-1.0.0',processorRulebookVersion:'1.0.0',permissionPolicyRevision:'mi-03-v1',quotaUtcDay:'2026-10-26',quotaRevision:0,quotaPolicyVersion:'mi09-pilot-001',quotaRemaining:25,issuedAt:'2026-10-26T12:00:00.000Z',expiresAt:'2026-10-26T12:10:00.000Z',signature:'4'.repeat(64)});
const preview=()=>({ok:true,schema:'CHUCK_MI09C_DISCOVERY_PREVIEW/v1',status:'ready',discoveryRevision:'3'.repeat(64),candidates:[source],candidateCount:1,scanned:1,nextCursor:null,quota:{utcDay:'2026-10-26',revision:0,policyVersion:'mi09-pilot-001',used:0,limit:25,remaining:25},receipt:receipt(),secret:'PRIVATE'});
const status=()=>({ok:true,schema:'CHUCK_MI09C_BATCH_STATUS/v1',status:'current',batchId:'batch_'+'a'.repeat(40),revision:1,revisionHash:'5'.repeat(64),phase:'ready',cursor:0,total:1,discoveryRevision:'3'.repeat(64),quotaUtcDay:'2026-10-26',counts:{pending:1},items:[{...source,phase:'pending',jobId:null,workId:null,jobRevision:null,executionRevision:null,reasonCode:null}],createdAt:'2026-10-26T12:00:00.000Z',updatedAt:'2026-10-26T12:00:00.000Z',rawClientNote:'PRIVATE'});
test('MI09C1 LYNX gateway defaults off with zero CHUCK calls',async()=>{let n=0;const env=await environment(async()=>{n++;throw Error('called')},{MI09C_SELECTIVE_BATCH_ENABLED:undefined});assert.equal((await handleWorkspaceBatch(await req('preview',{expectedDiscoveryRevision:null,limit:5,cursor:null}),env)).status,404);assert.equal(n,0)});
test('preview encrypts CHUCK receipt, projects safe metadata, rejects scope and actor forgery',async()=>withKey(async()=>{
 const calls=[];const env=await environment(async r=>{calls.push({url:r.url,headers:r.headers,body:await r.json()});return Response.json(preview())});
 const body={expectedDiscoveryRevision:null,limit:5,cursor:null};let r=await handleWorkspaceBatch(await req('preview',body),env);
 assert.equal(r.status,200);const value=await r.json();assert.equal(value.candidateCount,1);assert.ok(value.previewToken.length>100);
 assert(!JSON.stringify(value).includes('PRIVATE'));assert(!JSON.stringify(value).includes(userId));assert(!Buffer.from(value.previewToken,'base64url').toString('utf8').includes(userId));
 assert.deepEqual(calls[0].body,body);assert.match(calls[0].url,/workspace\/batch-preview$/);assert.equal(calls[0].headers.get('x-mi-actor-role'),'reviewer');
 assert.equal((await handleWorkspaceBatch(await req('preview',{...body,actor:userId}),env)).status,400);
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({...preview(),receipt:{...receipt(),actorId:'U_'+'f'.repeat(32)}});
 assert.equal((await handleWorkspaceBatch(await req('preview',body),env)).status,503);
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({...preview(),receipt:{...receipt(),unknownSecret:'PRIVATE'}});
 assert.equal((await handleWorkspaceBatch(await req('preview',body),env)).status,503);
}));
test('start decrypts the same-origin token only after explicit authenticated CSRF',async()=>withKey(async()=>{
 const calls=[];const env=await environment(async r=>{const name=r.url.split('/').at(-1);calls.push({name,body:await r.json()});return Response.json(name==='batch-preview'?preview():status())});
 const p=await (await handleWorkspaceBatch(await req('preview',{expectedDiscoveryRevision:null,limit:5,cursor:null}),env)).json();
 const input={previewToken:p.previewToken,selectedSources:[source],idempotencyKey:'mi09c-start-001'};
 assert.equal((await handleWorkspaceBatch(await req('start',input),env)).status,403);
 const minted=await handleWorkspaceBatch(await req('csrf',{}, {Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin'},'GET'),env);
 assert.equal(minted.status,200);const {csrfToken}=await minted.json(),cookie=minted.headers.get('set-cookie').split(';')[0];
 const headers={Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin','x-mi-csrf-token':csrfToken,Cookie:cookie};
 assert.equal((await handleWorkspaceBatch(await req('start',{...input,actor:'forged'},headers),env)).status,400);
 const started=await handleWorkspaceBatch(await req('start',input,headers),env);assert.equal(started.status,200);
 const body=await started.json();assert.equal(body.phase,'ready');assert(!JSON.stringify(body).includes('PRIVATE'));assert.equal(calls.length,2);
 assert.equal(calls[1].body.previewToken.actorId,userId);assert.equal(calls[1].body.previewToken.signature,receipt().signature);
}));

test('batch status safely projects an executing claim and never leaks its private processing receipt',async()=>withKey(async()=>{
 const running={...status(),phase:'running',revision:4,items:[{...source,phase:'executing',jobId:'job_'+'6'.repeat(40),workId:'7'.repeat(64),jobRevision:1,executionRevision:1,sourcePreview:{signature:'SECRET'},reasonCode:null}],counts:{executing:1}};
 const e=await environment(async()=>Response.json(running));
 const response=await handleWorkspaceBatch(await req('status',{batchId:running.batchId}),e);
 assert.equal(response.status,200);const body=await response.json();assert.equal(body.phase,'running');assert.equal(body.items[0].phase,'executing');assert(!JSON.stringify(body).includes('SECRET'));
}));

test('gateway rejects private text hidden in metadata, cursors, reasons, and replay timestamps',async()=>withKey(async()=>{
 const privateText='FICTIONAL PRIVATE SOURCE EVIDENCE';
 for(const forged of [
  {...status(),quotaUtcDay:privateText,createdAt:privateText,updatedAt:privateText},
  {...preview(),nextCursor:privateText},
  {...status(),items:[{...status().items[0],reasonCode:'private_source_evidence'}]},
  {...status(),status:'replayed',items:undefined,recordedAt:privateText}
 ]){
  const e=await environment(async()=>Response.json(forged));
  const name=forged.schema==='CHUCK_MI09C_DISCOVERY_PREVIEW/v1'?'preview':'status';
  const input=name==='preview'?{expectedDiscoveryRevision:null,limit:5,cursor:null}:{batchId:status().batchId};
  const response=await handleWorkspaceBatch(await req(name,input),e);
  assert.equal(response.status,503);assert(!JSON.stringify(await response.json()).includes(privateText));
 }
}));

test('reconcile is an explicit reviewer CSRF mutation and forwards only the bounded command',async()=>withKey(async()=>{
 const blocked={...status(),phase:'blocked',revision:5,counts:{needs_operator:1},items:[{...source,phase:'needs_operator',
  jobId:'job_'+'6'.repeat(40),workId:'7'.repeat(64),jobRevision:1,executionRevision:1,reasonCode:'operator_review'}]};
 const calls=[];const e=await environment(async r=>{calls.push({url:r.url,body:await r.json(),token:r.headers.get('x-chuck-lynx-write-token')});return Response.json(blocked)});
 const input={batchId:blocked.batchId,expectedBatchRevision:blocked.revision,idempotencyKey:'reconcile-explicit-001'};
 assert.equal((await handleWorkspaceBatch(await req('reconcile',input),e)).status,403);
 const minted=await handleWorkspaceBatch(await req('csrf',{}, {Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin'},'GET'),e);
 const {csrfToken}=await minted.json(),cookie=minted.headers.get('set-cookie').split(';')[0];
 const response=await handleWorkspaceBatch(await req('reconcile',input,{Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin','x-mi-csrf-token':csrfToken,Cookie:cookie}),e);
 assert.equal(response.status,200);const value=await response.json();assert.equal(value.phase,'blocked');assert.equal(value.items[0].phase,'needs_operator');
 assert.deepEqual(calls[0].body,input);assert.match(calls[0].url,/workspace\/batch-reconcile$/);assert.equal(calls[0].token,WRITE);
 const reader=await environment(async()=>{throw Error('MUST_NOT_CALL')},{MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[userId]:{roles:['reader'],clientIds:['bremer']}}})});
 assert.equal((await handleWorkspaceBatch(await req('reconcile',input),reader)).status,403);
}));

test('chunked request overflow is cancelled at the byte cap before JSON parsing',async()=>withKey(async()=>{
 let cancelled=false,pulls=0,calls=0;const body=new ReadableStream({pull(controller){
  if(pulls++<100)controller.enqueue(enc.encode('x'.repeat(7000)));else controller.close();
 },cancel(){cancelled=true}});
 const request=new Request('https://lynx.example.org/api/mi-batch/preview',{method:'POST',headers:{'content-type':'application/json','Cf-Access-Jwt-Assertion':await jwt()},body,duplex:'half'});
 const e=await environment(async()=>{calls++;throw Error('MUST_NOT_CALL')});
 const response=await handleWorkspaceBatch(request,e);
 assert.equal(response.status,413);assert.equal(cancelled,true);assert.equal(calls,0);
}));

test('chunked CHUCK response overflow is cancelled and mapped to a safe bad-gateway response',async()=>withKey(async()=>{
 let cancelled=false,pulls=0;const e=await environment(async()=>new Response(new ReadableStream({pull(controller){
  if(pulls++<6)controller.enqueue(enc.encode('x'.repeat(7000)));else controller.close();
 },cancel(){cancelled=true}}),{headers:{'content-type':'application/json'}}));
 const response=await handleWorkspaceBatch(await req('status',{batchId:'batch_'+'a'.repeat(40)}),e);
 assert.equal(response.status,502);assert.equal(cancelled,true);
 const value=await response.json();assert.deepEqual(value,{ok:false,error:'Workspace unavailable',code:'unavailable'});
}));
