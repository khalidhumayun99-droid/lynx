import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker.ts';
const ISS='https://mi07-fictional.cloudflareaccess.com',AUD='fictional-mi07-audience-12345678';
const read='fictional-read-'.padEnd(48,'r'),write='fictional-write-'.padEnd(48,'w');
const scope={visibility:'company_internal'},enc=new TextEncoder();
let pair,jwk,id;
async function jwt(overrides={}){
 if(!pair){pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI07',alg:'RS256'};
 id='U_'+Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode('fictional@example.invalid'))).toString('hex').slice(0,32);}
 const now=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:'RS256',kid:'MI07'})).toString('base64url'),p=Buffer.from(JSON.stringify({iss:ISS,aud:AUD,email:'fictional@example.invalid',iat:now,exp:now+600,...overrides})).toString('base64url');
 return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,enc.encode(h+'.'+p))).toString('base64url');
}
function req(route,token,body={scope},headers={}){return new Request('https://lynx.example.invalid/api/mi-shared/'+route,{method:'POST',headers:{'content-type':'application/json','Origin':'https://lynx.example.invalid','Cf-Access-Jwt-Assertion':token,...headers},body:JSON.stringify(body)});}
async function setup(permissions=['read','source.submit'],scopeKey='company_internal'){
 const token=await jwt(),calls=[];
 const env={MI_SHARED_ENABLED:'true',MI_SHARED_WRITE_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,
 MI_SHARED_POLICY_JSON:JSON.stringify({version:'mi-07/v1',actors:{[id]:{grants:[{scopeKey,permissions}]}}}),
 CHUCK_LYNX_READ_TOKEN:read,CHUCK_LYNX_WRITE_TOKEN:write,
 CHUCK_DATA_ENGINE:{fetch:async request=>{calls.push({headers:request.headers,body:await request.json(),url:request.url});return Response.json({ok:true,status:'current',items:[],hasMore:false,nextCursor:null,coverage:'bounded_r2',indexStatus:'INDEX_UNAVAILABLE',serverSecret:'must-not-leak'});}},
 DOMAIN_ENGINE:{fetch:()=>new Response('legacy health')},ASSETS:{fetch:()=>new Response('assets')}};
 return {token,env,calls};
}
async function keys(fn){const old=globalThis.fetch;globalThis.fetch=async url=>{assert.equal(String(url),ISS+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]});};try{return await fn();}finally{globalThis.fetch=old;}}
test('MI07 routes are disabled by default and never affect legacy health',async()=>{
 const {token,env,calls}=await setup();delete env.MI_SHARED_ENABLED;
 assert.equal((await worker.fetch(req('sources',token),env)).status,404);assert.equal(calls.length,0);
 assert.equal(await (await worker.fetch(new Request('https://lynx.example.invalid/api/health'),env)).text(),'legacy health');
});
test('company read requires explicit company permission, independently of Bremer rights',async()=>keys(async()=>{
 const {token,env,calls}=await setup(['read'],'client_private:bremer');
 assert.equal((await worker.fetch(req('sources',token),env)).status,403);assert.equal(calls.length,0);
}));
test('verified actor grants cross binding; browser identity and unapproved fields do not',async()=>keys(async()=>{
 const {token,env,calls}=await setup();
 const forged=await worker.fetch(req('sources',token,{scope,actor:'U_fake'}),env);assert.equal(forged.status,400);
 const response=await worker.fetch(req('sources',token),env);assert.equal(response.status,200);
 const value=await response.json();assert(!JSON.stringify(value).includes('must-not-leak'));
 assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(calls.length,1);
 assert.equal(calls[0].headers.get('x-chuck-lynx-read-token'),read);
 assert.equal(calls[0].headers.get('Cf-Access-Jwt-Assertion'),null);
 assert.equal(calls[0].headers.get('cookie'),null);
 assert.equal(JSON.parse(calls[0].headers.get('x-mi-grants'))[0].scopeKey,'company_internal');
}));
test('expiry, wrong audience, missing policy, cross-origin and reader mint attempts fail closed',async()=>keys(async()=>{
 const {env,calls}=await setup(['read']);
 for(const token of [await jwt({exp:1}),await jwt({aud:'wrong-audience'})])assert.equal((await worker.fetch(req('sources',token),env)).status,403);
 const token=await jwt();assert.equal((await worker.fetch(req('write-csrf',token,{scope,operation:'source.submit'}),env)).status,403);
 assert.equal((await worker.fetch(req('sources',token,{scope},{Origin:'https://other.example.invalid'}),env)).status,403);
 delete env.MI_SHARED_POLICY_JSON;assert.equal((await worker.fetch(req('sources',token),env)).status,403);assert.equal(calls.length,0);
}));
test('new mutation permission needs signed actor-bound CSRF and independent write credential',async()=>keys(async()=>{
 const {token,env,calls}=await setup();
 const input={scope,consent:true,idempotencyKey:'fictional-save-001',expectedRevision:0,draft:{}};
 assert.equal((await worker.fetch(req('source-submit',token,input),env)).status,403);
 const minted=await worker.fetch(req('write-csrf',token,{scope,operation:'source.submit'}),env);assert.equal(minted.status,200);
 const {csrfToken}=await minted.json();assert.match(csrfToken,/^[A-Za-z0-9_-]+$/);
 assert(minted.headers.get('set-cookie').includes('Secure; SameSite=Strict'));
 env.CHUCK_LYNX_WRITE_TOKEN=read;
 assert.equal((await worker.fetch(req('source-submit',token,input,{'x-mi-csrf-token':csrfToken,Cookie:'__Host-mi-csrf='+csrfToken}),env)).status,503);
 assert.equal(calls.length,0);
}));
test('unapproved search returns honest index unavailable and never calls D1',async()=>keys(async()=>{
 const {token,env,calls}=await setup();
 const response=await worker.fetch(req('workspace-search',token),env);assert.equal(response.status,200);
 assert.equal((await response.json()).status,'INDEX_UNAVAILABLE');assert.equal(calls.length,0);
}));
test('noncurrent upstream source responses cannot carry cached private bodies through the gateway',async()=>keys(async()=>{
 const {token,env}=await setup();
 env.CHUCK_DATA_ENGINE.fetch=async()=>Response.json({ok:true,status:'rights_revoked',sourceId:'src_'+'a'.repeat(40),excerpt:'PRIVATE SUPPRESSED EXCERPT',source:{scope,publisher:'PRIVATE SUPPRESSED PUBLISHER'},items:[{publisher:'PRIVATE SUPPRESSED HISTORY'}]});
 const response=await worker.fetch(req('source',token,{scope,sourceId:'src_'+'a'.repeat(40)}),env);
 assert.equal(response.status,200);const data=await response.json();assert.equal(data.status,'rights_revoked');assert(!JSON.stringify(data).includes('PRIVATE SUPPRESSED'));
}));
test('oversized chunked input is cancelled before privileged downstream calls',async()=>keys(async()=>{
 const {token,env,calls}=await setup();let cancelled=false;
 const body=new ReadableStream({pull(c){c.enqueue(enc.encode('x'.repeat(4096)));},cancel(){cancelled=true;}});
 const request=new Request('https://lynx.example.invalid/api/mi-shared/source-submit',{method:'POST',duplex:'half',headers:{'content-type':'application/json',Origin:'https://lynx.example.invalid','Cf-Access-Jwt-Assertion':token},body});
 assert.equal((await worker.fetch(request,env)).status,413);assert.equal(cancelled,true);assert.equal(calls.length,0);
}));
