import test from 'node:test'
import assert from 'node:assert/strict'
import {handleMarketIntelligenceRequest} from './private-gateway.ts'

const ISS='https://mi09a.cloudflareaccess.com',AUD='1234567890abcdef1234567890abcdef',EMAIL='fictional.reader@example.invalid'
const READ='fictional-mi09a-read-secret-'.padEnd(48,'r'),WRITE='fictional-mi09a-write-secret-'.padEnd(48,'w')
const encode=new TextEncoder(),b64=value=>Buffer.from(value).toString('base64url')
let pair,jwk,userId
async function init(){if(pair)return;pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI09A_KEY',alg:'RS256',use:'sig'};const h=await crypto.subtle.digest('SHA-256',encode.encode(EMAIL));userId='U_'+Buffer.from(h).toString('hex').slice(0,32)}
async function jwt(){await init();const now=Math.floor(Date.now()/1000),header=b64(JSON.stringify({typ:'JWT',alg:'RS256',kid:jwk.kid})),payload=b64(JSON.stringify({iss:ISS,aud:[AUD],iat:now,nbf:now-5,exp:now+900,email:EMAIL})),signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,encode.encode(header+'.'+payload));return header+'.'+payload+'.'+b64(signature)}
const request=(body,j)=>new Request('https://lynx.example.org/api/mi-private/workspace-job-status',{method:'POST',headers:{'content-type':'application/json','Cf-Access-Jwt-Assertion':j},body:JSON.stringify(body)})
async function environment(fetch,overrides={}){await init();return {MI_PRIVATE_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[userId]:{roles:['reader'],clientIds:['bremer']}}}),CHUCK_LYNX_READ_TOKEN:READ,CHUCK_LYNX_WRITE_TOKEN:WRITE,CHUCK_DATA_ENGINE:{fetch},...overrides}}
async function withKey(fn){await init();const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({keys:[jwk]});try{return await fn()}finally{globalThis.fetch=old}}
const jobId='job_'+'1'.repeat(40),hash='2'.repeat(64)

test('MI09A LYNX route defaults off and never contacts CHUCK',async()=>{
 let calls=0;const e=await environment(async()=>{calls++;throw Error('not allowed')},{MI_PRIVATE_ENABLED:undefined});
 const response=await handleMarketIntelligenceRequest(request({jobId},await jwt()),e);
 assert.equal(response.status,404);assert.equal(calls,0)
})

test('MI09A LYNX authenticates exact job IDs and forwards only server identity',async()=>withKey(async()=>{
 let seen;const e=await environment(async downstream=>{seen={url:downstream.url,headers:downstream.headers,body:await downstream.json()};return Response.json({
  ok:true,schema:'CHUCK_MI09_JOB_STATUS/v1',status:'current',jobId,workId:hash,scopeKey:'client_private:bremer',operation:'capture',sourceVersion:1,
  revision:2,revisionHash:hash,state:'running',progress:{changedMeetingRevisions:1,externalFetches:0,retryCount:0},createdAt:'2026-10-26T00:00:00.000Z',updatedAt:'2026-10-26T00:01:00.000Z',
  rawContent:'private client text',sourceUrl:'https://private.invalid',unknown:{secret:true}
 })});
 const response=await handleMarketIntelligenceRequest(request({jobId},await jwt()),e);assert.equal(response.status,200);const body=await response.json();
 assert.deepEqual(seen.body,{jobId});assert.match(seen.url,/\/v1\/lynx\/bremer\/workspace\/job-status$/);
 assert.equal(seen.headers.get('x-chuck-lynx-read-token'),READ);assert.match(seen.headers.get('x-mi-actor-subject'),/^U_[a-f0-9]{32}$/);assert.equal(seen.headers.get('cf-access-jwt-assertion'),null);
 assert.deepEqual(Object.keys(body).sort(),['createdAt','jobId','ok','operation','progress','revision','revisionHash','schema','scopeKey','sourceVersion','state','status','updatedAt','workId']);
 assert.equal(JSON.stringify(body).includes('private client'),false);assert.deepEqual(body.progress,{changedMeetingRevisions:1,externalFetches:0,retryCount:0})
}))

test('MI09A LYNX rejects malformed IDs and unsafe downstream shapes',async()=>withKey(async()=>{
 let calls=0;const valid=await jwt(),e=await environment(async()=>{calls++;return Response.json({ok:true,status:'current',jobId,progress:{rawContent:'leak'}})});
 assert.equal((await handleMarketIntelligenceRequest(request({jobId:'../../secret'},valid),e)).status,400);
 assert.equal(calls,0);
 assert.equal((await handleMarketIntelligenceRequest(request({jobId},valid),e)).status,503);
 assert.equal(calls,1)
}))

test('MI09A LYNX not-found projection cannot forward nested backend fields',async()=>withKey(async()=>{
 const e=await environment(async()=>Response.json({ok:true,schema:'CHUCK_MI09_JOB_STATUS/v1',status:'not_found',jobId,progress:{rawContent:'private text'},sourceUrl:'https://private.invalid'}));
 const response=await handleMarketIntelligenceRequest(request({jobId},await jwt()),e);assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{ok:true,schema:'CHUCK_MI09_JOB_STATUS/v1',status:'not_found',jobId})
}))

