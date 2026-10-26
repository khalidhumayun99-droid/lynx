import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker.ts';
const ISS='https://mi08-fictional.cloudflareaccess.com',AUD='fictional-mi08-audience-12345678';
const read='fictional-mi08-read-'.padEnd(48,'r'),write='fictional-mi08-write-'.padEnd(48,'w');
const scope={visibility:'company_internal'},enc=new TextEncoder();
let pair,jwk,id;
async function jwt(overrides={}){
 if(!pair){pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI08',alg:'RS256'};id='U_'+Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode('mi08-fictional@example.invalid'))).toString('hex').slice(0,32);}
 const now=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:'RS256',kid:'MI08'})).toString('base64url'),p=Buffer.from(JSON.stringify({iss:ISS,aud:AUD,email:'mi08-fictional@example.invalid',iat:now,exp:now+600,...overrides})).toString('base64url');
 return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,enc.encode(h+'.'+p))).toString('base64url');
}
function req(route,token,body={scope},headers={}){return new Request('https://lynx.example.invalid/api/mi-assessment/'+route,{method:'POST',headers:{'content-type':'application/json','Origin':'https://lynx.example.invalid','Cf-Access-Jwt-Assertion':token,...headers},body:JSON.stringify(body)});}
async function setup(permissions=['read','assessment.run'],scopeKey='company_internal'){
 const token=await jwt(),calls=[];
 const env={MI_ASSESSMENT_ENABLED:'true',MI_ASSESSMENT_WRITE_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,
 MI_ASSESSMENT_POLICY_JSON:JSON.stringify({version:'mi-08/v1',actors:{[id]:{grants:[{scopeKey,permissions}]}}}),CHUCK_LYNX_READ_TOKEN:read,CHUCK_LYNX_WRITE_TOKEN:write,
 CHUCK_DATA_ENGINE:{fetch:async request=>{calls.push({headers:request.headers,body:await request.json(),url:request.url});return Response.json({ok:true,status:'current',rulebook:{version:'mi08/rules/v1',hash:'a'.repeat(64),rules:[{ruleId:'MI08.D01',description:'Fictional test rule',privateSecret:'PRIVATE LEAK'}],approvalStatus:'draft',privateSecret:'PRIVATE LEAK'},privateSecret:'PRIVATE LEAK'});}},DOMAIN_ENGINE:{fetch:()=>new Response('legacy health')},ASSETS:{fetch:()=>new Response('assets')}};
 return {token,env,calls};
}
async function keys(fn){const old=globalThis.fetch;globalThis.fetch=async url=>{assert.equal(String(url),ISS+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]});};try{return await fn();}finally{globalThis.fetch=old;}}
test('MI08: default disabled and exact routes preserve Domain Engine',async()=>{
 const {token,env,calls}=await setup();delete env.MI_ASSESSMENT_ENABLED;
 assert.equal((await worker.fetch(req('rulebook',token),env)).status,404);assert.equal(calls.length,0);
 assert.equal(await(await worker.fetch(new Request('https://lynx.example.invalid/api/health'),env)).text(),'legacy health');
});
test('MI08: distinct versioned policy, no legacy role or scope implication',async()=>keys(async()=>{
 const {token,env,calls}=await setup(['read'],'client_private:bremer');
 assert.equal((await worker.fetch(req('rulebook',token),env)).status,403);
 const policy=JSON.parse(env.MI_ASSESSMENT_POLICY_JSON);policy.version='mi-07/v1';env.MI_ASSESSMENT_POLICY_JSON=JSON.stringify(policy);
 assert.equal((await worker.fetch(req('rulebook',token,{scope:{visibility:'client_private',clientId:'bremer'}}),env)).status,403);assert.equal(calls.length,0);
}));
test('MI08: Access expiry/audience and forged browser metadata denied',async()=>keys(async()=>{
 const {token,env,calls}=await setup();
 for(const bad of [await jwt({exp:1}),await jwt({aud:'wrong-audience'})])assert.equal((await worker.fetch(req('rulebook',bad),env)).status,403);
 for(const field of ['actor','policy','rulebook','verificationStatus','assessmentGrants'])assert.equal((await worker.fetch(req('rulebook',token,{scope,[field]:'forged'}),env)).status,400);
 assert.equal(calls.length,0);
}));
test('MI08: strict response projection and minimal trusted binding headers',async()=>keys(async()=>{
 const {token,env,calls}=await setup();const response=await worker.fetch(req('rulebook',token),env);
 assert.equal(response.status,200);assert(!JSON.stringify(await response.json()).includes('PRIVATE LEAK'));assert.equal(response.headers.get('cache-control'),'private, no-store');
 assert.equal(calls.length,1);const h=calls[0].headers;
 assert.equal(h.get('x-chuck-lynx-read-token'),read);assert.equal(h.get('x-mi-policy-version'),'mi-08/v1');assert.equal(h.get('x-mi-actor-subject'),id);
 assert.deepEqual(JSON.parse(h.get('x-mi-assessment-grants')),[{scopeKey:'company_internal',permissions:['read','assessment.run']}]);
 assert.equal(h.get('cookie'),null);assert.equal(h.get('Cf-Access-Jwt-Assertion'),null);assert(!JSON.stringify(calls[0]).includes('fictional@example.invalid'));
}));
test('MI08: granular permissions and actor-bound signed CSRF before writes',async()=>keys(async()=>{
 const {token,env,calls}=await setup();const body={scope,caseId:'case_'+'a'.repeat(40),expectedCaseRevision:1,expectedCaseHash:'a'.repeat(64),idempotencyKey:'fictional-assessment-01'};
 assert.equal((await worker.fetch(req('assessment-start',token,body),env)).status,403);
 assert.equal((await worker.fetch(req('write-csrf',token,{scope,operation:'context.review'}),env)).status,403);
 const minted=await worker.fetch(req('write-csrf',token,{scope,operation:'assessment.run'}),env);assert.equal(minted.status,200);const {csrfToken}=await minted.json();assert(minted.headers.get('set-cookie').includes('Secure; SameSite=Strict'));
 assert.equal((await worker.fetch(req('assessment-start',token,body,{'x-mi-csrf-token':'forged',cookie:'__Host-mi-csrf=forged'}),env)).status,403);
 env.CHUCK_DATA_ENGINE.fetch=async request=>{calls.push({headers:request.headers});return Response.json({ok:true,status:'recorded',jobId:'job_'+'b'.repeat(40),revision:1,revisionHash:'b'.repeat(64)});};
 assert.equal((await worker.fetch(req('assessment-start',token,body,{'x-mi-csrf-token':csrfToken,cookie:'__Host-mi-csrf='+csrfToken}),env)).status,200);
 assert.equal(calls[0].headers.get('x-chuck-lynx-write-token'),write);assert.equal(calls[0].headers.get('x-chuck-lynx-read-token'),null);
 env.CHUCK_LYNX_WRITE_TOKEN=read;assert.equal((await worker.fetch(req('assessment-start',token,body,{'x-mi-csrf-token':csrfToken,cookie:'__Host-mi-csrf='+csrfToken}),env)).status,503);
}));
test('MI08: noncurrent derived results and history never carry private bodies',async()=>keys(async()=>{
 const {token,env}=await setup();
 for(const status of ['stale','not_found','rights_revoked','unauthorized','content_changed']){
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({ok:true,status,caseId:'case_'+'a'.repeat(40),assessment:{private:'PRIVATE LEAK'},graph:{private:'PRIVATE LEAK'},items:[{private:'PRIVATE LEAK'}],unknowns:['PRIVATE LEAK'],sourceCount:3});
 const response=await worker.fetch(req('assessment-read',token,{scope,caseId:'case_'+'a'.repeat(40)}),env);assert.equal(response.status,200);assert(!JSON.stringify(await response.json()).includes('PRIVATE LEAK'));
 }
}));
test('MI08: foreign origin, missing read grant and duplicate grants fail before downstream',async()=>keys(async()=>{
 const {token,env,calls}=await setup(['assessment.run']);
 assert.equal((await worker.fetch(req('write-csrf',token,{scope,operation:'assessment.run'}),env)).status,403);
 assert.equal((await worker.fetch(req('rulebook',token,{scope},{Origin:'https://foreign.example.invalid'}),env)).status,403);
 const p=JSON.parse(env.MI_ASSESSMENT_POLICY_JSON);p.actors[id].grants.push(p.actors[id].grants[0]);env.MI_ASSESSMENT_POLICY_JSON=JSON.stringify(p);
 assert.equal((await worker.fetch(req('rulebook',token),env)).status,403);assert.equal(calls.length,0);
}));
test('MI08: chunked oversized bodies cancelled before privileged calls',async()=>keys(async()=>{
 const {token,env,calls}=await setup();let cancelled=false;const body=new ReadableStream({pull(c){c.enqueue(enc.encode('x'.repeat(4096)));},cancel(){cancelled=true;}});
 const request=new Request('https://lynx.example.invalid/api/mi-assessment/assessment-start',{method:'POST',duplex:'half',headers:{'content-type':'application/json',Origin:'https://lynx.example.invalid','Cf-Access-Jwt-Assertion':token},body});
 assert.equal((await worker.fetch(request,env)).status,413);assert.equal(cancelled,true);assert.equal(calls.length,0);
}));
test('MI08: oversized chunked upstream response is cancelled and never returned',async()=>keys(async()=>{
 const {token,env}=await setup();let cancelled=false;
 env.CHUCK_DATA_ENGINE.fetch=async()=>new Response(new ReadableStream({pull(c){c.enqueue(enc.encode('x'.repeat(4096)));},cancel(){cancelled=true;}}));
 const r=await worker.fetch(req('rulebook',token),env);assert.equal(r.status,503);assert.equal(cancelled,true);assert.equal((await r.json()).error,'Assessment workspace unavailable');
}));
test('MI08: absent write flag, foreign fetch metadata and unknown routes call no binding',async()=>keys(async()=>{
 const {token,env,calls}=await setup();delete env.MI_ASSESSMENT_WRITE_ENABLED;
 assert.equal((await worker.fetch(req('write-csrf',token,{scope,operation:'assessment.run'}),env)).status,404);
 assert.equal((await worker.fetch(req('rulebook',token,{scope},{'Sec-Fetch-Site':'cross-site'}),env)).status,403);
 assert.equal((await worker.fetch(req('rulebook/extra',token),env)).status,404);assert.equal(calls.length,0);
}));
