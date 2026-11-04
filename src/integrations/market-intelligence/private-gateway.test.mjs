import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../../worker.ts'
import { authorizeWorkspaceActor, authorizeWorkspaceWriteRequest } from './authorization.ts'

const ISS='https://pilot-mi03.cloudflareaccess.com'
const AUD='e69d191b6ce74542822ce76221ae95b9'
const EMAIL='fictional.reviewer@example.invalid'
const READ_SECRET='server-only-mi03-read-secret-'.padEnd(56,'r')
const WRITE_SECRET='server-only-mi03-write-secret-'.padEnd(56,'w')
const encode=new TextEncoder()
const b64=s=>Buffer.from(s).toString('base64url')
let pair,jwk,readerId
async function init(){
 if(pair)return
 pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'MI03_TEST_KEY',alg:'RS256',use:'sig'}
 const h=await crypto.subtle.digest('SHA-256',encode.encode(EMAIL.toLowerCase()))
 readerId='U_'+Buffer.from(h).toString('hex').slice(0,32)
}
async function jwt(overrides={},header={}){
 await init()
 const now=Math.floor(Date.now()/1000)
 const h=b64(JSON.stringify({typ:'JWT',alg:'RS256',kid:jwk.kid,...header}))
 const p=b64(JSON.stringify({iss:ISS,aud:[AUD],iat:now,nbf:now-5,exp:now+900,
  email:EMAIL,...overrides}))
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,encode.encode(h+'.'+p))
 return h+'.'+p+'.'+b64(signature)
}
const PATH='/api/mi-private/'
const json=data=>Response.json(data)
const overviewMetricIds=['visible_cases','cases_draft','cases_investigating','cases_contacted','cases_advanced',
 'cases_disqualified','cases_closed','cases_review_pending','cases_review_in_review','cases_review_approved',
 'cases_review_rejected','human_reviews_completed','human_decisions','actions_recorded','reported_outcomes_unverified','verified_outcomes']
const overviewComputedAt='2026-10-29T12:00:00.000Z'
const overviewPeriod={start:'2026-10-01T00:00:00.000Z',end:overviewComputedAt}
const overviewReply={ok:true,schema:'CHUCK_MI10_WORKSPACE_OVERVIEW/v1',status:'current',
 scopeDescriptor:'client_private:bremer',period:overviewPeriod,
 metrics:overviewMetricIds.map(id=>({id,value:id==='verified_outcomes'?null:0,
  unit:id.startsWith('cases_')||id==='visible_cases'?'cases':'events',
  periodStart:overviewPeriod.start,periodEnd:overviewPeriod.end,sampleSize:0,denominator:null,
  sourceSets:['client_private:bremer'],permissionScope:'current_actor',lastComputedAt:overviewComputedAt,
  dataAsOf:null,basis:id==='visible_cases'||id.startsWith('cases_')?'current_snapshot':'recorded_at_in_period',
  state:id==='verified_outcomes'?'unavailable':'current',
  exclusions:id==='verified_outcomes'?['current_event_contract_does_not_support_independent_outcome_verification']:[],
  reliabilityNote:'Actor-scoped R2 records were revalidated during this request; this is not an atomic point-in-time snapshot.'})),
 sourceAvailability:{r2:'revalidated_per_request',indexedSearch:'not_used'},
 reconciliationState:'current',computedAt:overviewComputedAt}
const REPLIES={
 meetings:{ok:true,status:'archived',clientId:'bremer',offset:0,hasMore:false,meetings:[]},
 meeting:{ok:true,status:'not_found'},
 connected:{ok:true,status:'missing',graphHash:null,sourceCount:0,coverage:null,processingStatus:null},
 assessments:{ok:true,status:'missing',items:[]},
 assessment:{ok:true,status:'not_found'},
 overview:overviewReply
}
async function env(downstream=()=>json(REPLIES.meetings),overrides={}){
 await init()
 return {
  MI_PRIVATE_ENABLED:'true',MI_ACCESS_TEAM_DOMAIN:ISS,MI_ACCESS_AUD:AUD,
  MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{
   [readerId]:{roles:['reader'],clientIds:['bremer']}}}),
  CHUCK_LYNX_READ_TOKEN:READ_SECRET,
  CHUCK_LYNX_WRITE_TOKEN:WRITE_SECRET,
  CHUCK_DATA_ENGINE:{fetch:downstream},
  DOMAIN_ENGINE:{fetch:()=>json({service:'Domain Engine'})},
  ASSETS:{fetch:()=>new Response('Existing SIR/SDR/Market Analytics assets unchanged')},
  ...overrides
 }
}
function req(route,j,data={},options={}){
 const method=options.method||'POST'
 return new Request('https://lynx.example.org'+PATH+route,{
  method,headers:{'content-type':'application/json',
   ...(j?{'Cf-Access-Jwt-Assertion':j}:{}),...options.headers},
  ...(method==='POST'?{body:JSON.stringify(data)}:{})
 })
}
async function withKeys(fn,opts={}){
 await init()
 const old=globalThis.fetch
 const calls=[]
 globalThis.fetch=async (url,init)=>{
  calls.push({url:String(url),method:init?.method})
  assert.equal(String(url),ISS+'/cdn-cgi/access/certs')
  if(opts.offline)return json({ok:false})
  return json({keys:opts.missingKey?[]:[jwk]})
 }
 try{return await fn(calls)}finally{globalThis.fetch=old}
}

test('MI-03 defaults OFF, no identity check or downstream when unconfigured',async()=>{
 let calls=0
 const e=await env(()=>{calls++;throw Error('Downstream not permitted')},{MI_PRIVATE_ENABLED:undefined})
 const res=await worker.fetch(req('meetings',await jwt()),e)
 assert.equal(res.status,404);assert.equal(calls,0)
 assert.equal(res.headers.get('cache-control'),'private, no-store')
})

test('MI-03 routes exact read operations using a server-only token, never actor fields',async()=>{
 await withKeys(async keys=>{
  const j=await jwt(),seen=[]
  const e=await env(async request=>{
   const route=new URL(request.url).pathname.split('/').at(-1)
   seen.push({route,headers:request.headers,data:await request.json()})
   return json(REPLIES[route])
  })
  for(const [route,payload] of [
   ['meetings',{offset:0}],['meeting',{meetingId:'cb_'+'1'.repeat(40),page:0}],
   ['connected',{}],['assessments',{}],['assessment',{assessmentId:'asm_'+'2'.repeat(40)}],
   ['overview',{}]
  ]){
   const r=await worker.fetch(req(route,j,{...payload,actor:'FORGED',roles:['admin']}),e)
   // A browser-supplied actor/role is always rejected, never forwarded.
   assert.equal(r.status,400)
   const ok=await worker.fetch(req(route,j,payload),e)
   assert.equal(ok.status,200,route)
   assert.equal(ok.headers.get('cache-control'),'private, no-store')
   assert.equal(ok.headers.get('access-control-allow-origin'),null)
   assert.equal((await ok.json()).ok,true)
  }
  assert.equal(seen.length,6)
  assert.equal(keys.length,12) // 6 denied browser-role attempts and 6 authorized reads
  for(const s of seen){
   assert.equal(s.headers.get('x-chuck-lynx-read-token'),READ_SECRET)
   assert.equal(s.headers.get('cf-access-jwt-assertion'),null)
   assert.equal(s.headers.get('authorization'),null)
   assert(!JSON.stringify(s.data).includes('FORGED'))
  }
 })
})

test('MI-10 overview denies expired identities and wrong scope before any aggregate read',async()=>{
 await withKeys(async()=>{
  let calls=0
  const e=await env(()=>{calls++;return json(overviewReply)})
  for(const j of [null,await jwt({exp:Math.floor(Date.now()/1000)-30})])
   assert.equal((await worker.fetch(req('overview',j),e)).status,403)
  const other=await env(()=>{calls++;return json(overviewReply)}, {
   MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[readerId]:{roles:['reader'],clientIds:['fictional-other']}}})
  })
  const denied=await worker.fetch(req('overview',await jwt()),other)
  assert.equal(denied.status,403);assert.equal(calls,0)
  assert.equal(denied.headers.get('cache-control'),'private, no-store')
  assert.equal(JSON.stringify(await denied.json()).includes('visible_cases'),false)
 })
})

test('MI-03 denies missing, forged, expired or wrong-audience JWTs before CHUCK',async()=>{
 await withKeys(async()=>{
  let calls=0
  const e=await env(()=>{calls++;return json(REPLIES.meetings)})
  const valid=await jwt(),invalid=[null,await jwt({aud:['other-audience']}),
    await jwt({exp:Math.floor(Date.now()/1000)-30}),
    await jwt({iss:'https://other.cloudflareaccess.com'}),
    valid.slice(0,-3)+'AAA']
  for(const j of invalid){
   const res=await worker.fetch(req('meetings',j),e)
   assert.equal(res.status,403)
  }
  assert.equal(calls,0)
 })
})

test('MI-03 denies missing authorization policy, actor mismatch and disallowed client',async()=>{
 await withKeys(async()=>{
  const j=await jwt();let calls=0
  const forbidden=[
   {MI_ACCESS_POLICY_JSON:undefined},
   {MI_ACCESS_POLICY_JSON:'{"version":"mi-03/v1","actors":{}}'},
   {MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{
    [readerId]:{roles:['reader'],clientIds:['other']}}})},
   {MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{
    [readerId]:{roles:['writer'],clientIds:['bremer']}}})},
   {MI_ACCESS_AUD:'other-audience-value-00000000000'}
  ]
  for(const overrides of forbidden){
   const e=await env(()=>{calls++;return json(REPLIES.meetings)},overrides)
   const res=await worker.fetch(req('meetings',j),e)
   assert.notEqual(res.status,200)
  }
  assert.equal(calls,0)
 })
})

test('MI-03 rejects cross-origin, invalid bodies, foreign client, method changes and unknown routes',async()=>{
 await withKeys(async()=>{
  const j=await jwt();let calls=0
  const e=await env(()=>{calls++;return json(REPLIES.meetings)})
  const checks=[
   ['meetings',{}, {headers:{Origin:'https://attacker.test'}},403],
   ['meetings',{clientId:'bremer'},{},400],
   ['meetings',{offset:1},{},400],
   ['meeting',{meetingId:'../secrets'},{},400],
   ['assessment',{assessmentId:'../../admin'},{},400],
   ['connected',{unexpected:'true'},{},400],
   ['meetings',{}, {method:'GET'},405],
   ['admin',{}, {},404],
   ['mutate',{}, {},404],
  ]
  for(const [route,body,options,want] of checks){
   const r=await worker.fetch(req(route,j,body,options),e)
   assert.equal(r.status,want,route)
  }
  assert.equal(calls,0)
 })
})

test('MI-03 fails closed when binding, read token or Access keys are unavailable',async()=>{
 await withKeys(async()=>{
  const j=await jwt()
  for(const overrides of [{CHUCK_DATA_ENGINE:undefined},
   {CHUCK_LYNX_READ_TOKEN:undefined},
   {CHUCK_LYNX_READ_TOKEN:WRITE_SECRET}]){
   const e=await env(()=>json(REPLIES.meetings),overrides)
   const r=await worker.fetch(req('meetings',j),e)
   if(overrides.CHUCK_LYNX_READ_TOKEN===WRITE_SECRET)continue // cannot detect wrong configured secret without downstream check
   assert.equal(r.status,503)
  }
 })
 await withKeys(async()=>{
  let calls=0
  const e=await env(()=>{calls++;return json(REPLIES.meetings)})
  assert.equal((await worker.fetch(req('meetings',await jwt()),e)).status,403)
  assert.equal(calls,0)
 },{offline:true})
})

test('MI-03 does not echo upstream private fields, headers or body on failures',async()=>{
 await withKeys(async()=>{
  const j=await jwt()
  const leaked='PRIVATE_SECRET_SHOULD_NOT_REACH_BROWSER'
  const e=await env(()=>Response.json({...REPLIES.meetings,private_token:leaked},{headers:{'x-private':leaked}}))
  const r=await worker.fetch(req('meetings',j),e)
  assert.equal(r.status,200)
  assert.equal(r.headers.get('x-private'),null)
  assert(!JSON.stringify(await r.json()).includes(leaked))
  const bad=await env(()=>Response.json({ok:false,status:'unavailable',private_token:leaked},{status:503}))
  const response=await worker.fetch(req('meetings',j),bad)
  assert.equal(response.status,503)
  assert(!JSON.stringify(await response.json()).includes(leaked))
 })
})

test('MI-03 workspace writes fail closed without writer privilege, origin and CSRF',async()=>{
 await withKeys(async()=>{
  const j=await jwt();const base=await env()
  const allowed=await authorizeWorkspaceActor(req('meetings',j),base,'read',
   {visibility:'client_private',clientId:'bremer'})
  assert.equal(allowed?.policyVersion,'mi-03/v1')
  assert.deepEqual(allowed?.clientIds,['bremer'])
  assert.equal(await authorizeWorkspaceWriteRequest(req('mutate',j,{x:1}),base),false)
  const writer=await env(undefined,{MI_WORKSPACE_WRITE_ENABLED:'true',
   MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{
    [readerId]:{roles:['writer'],clientIds:['bremer']}}})})
  assert.equal(await authorizeWorkspaceWriteRequest(req('mutate',j,{},
   {headers:{Origin:'https://attacker.test','x-mi-csrf-token':'z',Cookie:'__Host-mi-csrf=z'}}),writer),false)
  assert.equal(await authorizeWorkspaceWriteRequest(req('mutate',j,{},
   {headers:{Origin:'https://lynx.example.org','x-mi-csrf-token':'z',Cookie:'__Host-mi-csrf=wrong'}}),writer),false)
  assert.equal((await worker.fetch(req('mutate',j,{},
   {headers:{Origin:'https://lynx.example.org','x-mi-csrf-token':'z',Cookie:'__Host-mi-csrf=z'}}),writer)).status,404)
 })
})

test('MI-03 preserves Domain Engine, offline page, CQI and untouched API 404',async()=>{
 const e=await env()
 assert.equal((await (await worker.fetch(new Request('https://lynx.example.org/api/domain-intel'),e)).json()).service,'Domain Engine')
 assert.equal((await worker.fetch(new Request('https://lynx.example.org/MarketIntelligence'),e)).status,200)
 assert.equal((await worker.fetch(new Request('https://lynx.example.org/api/elsewhere'),e)).status,404)
 assert.equal((await worker.fetch(new Request('https://lynx.example.org/api/cqi/preview'),e)).status,404)
})
test('MI-05: bounded source and intelligence pages preserve pins, never proxy arbitrary URLs',async()=>{
 await withKeys(async()=>{
  const j=await jwt(),id='cb_'+'a'.repeat(40),hash='c'.repeat(64),unit='1792080555.790929';
  const seen=[];
  const reply={
   'evidence-page':{ok:true,status:'current',meetingId:id,sourceHash:hash,
    sourceVersion:2,unitId:unit,unitVersion:1,contentHash:hash,
    sourceUrl:'https://slack.com/archives/CFAKE/p1792080555790929',
    chunk:'original note',startOffset:0,endOffset:13,totalChars:13,
    nextCursor:null,hasMore:false,privateSecret:'never pass this'},
   'intelligence-page':{ok:true,status:'current',meetingId:id,
    sourceHash:hash,sourceVersion:2,kind:'observations',offset:0,total:1,
    hasMore:false,nextOffset:null,items:[{id:'obs1',predicate:'buyer_requirement',
     value:'Needs supplier audit',evidence:null,serverPrivate:'hidden'}]}
  };
  const e=await env(async req=>{
   const route=new URL(req.url).pathname.split('/').at(-1);
   seen.push({route,body:await req.json()});
   return json(reply[route]);
  });
  for(const [route,body] of [
   ['evidence-page',{meetingId:id,sourceHash:hash,sourceVersion:2,unitId:unit,cursor:0}],
   ['intelligence-page',{meetingId:id,sourceHash:hash,sourceVersion:2,kind:'observations',offset:0}]
  ]){
   const r=await worker.fetch(req(route,j,body),e);
   assert.equal(r.status,200,route);
   const data=await r.json();
   assert.equal(data.status,'current');
   assert(!JSON.stringify(data).includes('never pass this'));
   assert(!JSON.stringify(data).includes('serverPrivate'));
  }
  assert.deepEqual(seen.map(x=>x.route),['evidence-page','intelligence-page']);
  const denied=[
   ['evidence-page',{meetingId:id,sourceHash:hash,sourceVersion:2,unitId:unit,cursor:1}],
   ['evidence-page',{meetingId:id,sourceHash:'bad',sourceVersion:2,unitId:unit,cursor:0}],
   ['intelligence-page',{meetingId:id,sourceHash:hash,sourceVersion:2,kind:'admin',offset:0}],
   ['intelligence-page',{meetingId:id,sourceHash:hash,sourceVersion:2,kind:'observations',offset:1}],
   ['assessments',{offset:19}],
  ];
  for(const [route,body] of denied)
   assert.equal((await worker.fetch(req(route,j,body),e)).status,400,route);
  assert.equal(seen.length,2);
 });
});

const CASE_ID='case_'+'a'.repeat(40),EVENT_ID='event_'+'b'.repeat(40),REV_HASH='c'.repeat(64);
const createInput={question:'Can Fictional Gearworks meet the requirement?',hypothesis:'Requires evidence review',market:'Fictional parts',application:'Unknown',idempotencyKey:'security-create'};
async function workspaceEnv(roles,downstream){
 await init();return env(downstream,{MI_WORKSPACE_WRITE_ENABLED:'true',
  MI_ACCESS_POLICY_JSON:JSON.stringify({version:'mi-03/v1',actors:{[readerId]:{roles,clientIds:['bremer']}}})});
}
async function challenge(e,j){
 const response=await worker.fetch(req('write-csrf',j,{}, {method:'GET'}),e);
 const data=await response.json();
 return {response,token:data.csrfToken,cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
const nonceHeaders=c=>({Origin:'https://lynx.example.org','Sec-Fetch-Site':'same-origin',Cookie:c.cookie,'x-mi-csrf-token':c.token});

test('MI-06 signed writer creates through the real Worker with only server-derived actor headers',async()=>{
 await withKeys(async()=>{
  const j=await jwt(),seen=[];
  const e=await workspaceEnv(['reader','writer'],async request=>{
   seen.push({url:request.url,headers:request.headers,body:await request.json()});
   return json({ok:true,status:'recorded',caseId:CASE_ID,revision:1,revisionHash:REV_HASH,secret:'hidden'});
  });
  const c=await challenge(e,j);assert.equal(c.response.status,200);
  assert.match(c.response.headers.get('set-cookie'),/Secure;.*SameSite=Strict;.*Path=\/;.*Max-Age=600/);
  const result=await worker.fetch(req('case-create',j,createInput,{headers:nonceHeaders(c)}),e);
  assert.equal(result.status,200);assert.equal(seen.length,1);
  assert.equal(new URL(seen[0].url).pathname,'/v1/lynx/bremer/workspace/case-create');
  assert.deepEqual(seen[0].body,createInput);
  assert.equal(seen[0].headers.get('x-mi-actor-subject'),readerId);
  assert.equal(seen[0].headers.get('x-mi-actor-role'),'writer');
  assert.equal(seen[0].headers.get('x-chuck-lynx-write-token'),WRITE_SECRET);
  for(const name of ['Cookie','Cf-Access-Jwt-Assertion','Authorization','x-chuck-lynx-read-token'])assert.equal(seen[0].headers.get(name),null);
  const body=JSON.stringify(await result.json());assert(!body.includes('hidden'));assert(!body.includes(WRITE_SECRET));
 });
});

test('MI-06 reviewer can review but cannot create cases, reader cannot mint CSRF',async()=>{
 await withKeys(async()=>{
  const j=await jwt(),seen=[];
  const e=await workspaceEnv(['reviewer'],async request=>{seen.push(request);return json({ok:true,status:'recorded',caseId:CASE_ID,revision:2,revisionHash:REV_HASH,eventId:EVENT_ID,eventHash:REV_HASH,category:'review',verificationStatus:'unverified'});});
  const c=await challenge(e,j);assert.equal(c.response.status,200);
  const review={caseId:CASE_ID,expectedRevision:1,status:'approved',reason:'Fictional review only',idempotencyKey:'security-review'};
  assert.equal((await worker.fetch(req('review-record',j,review,{headers:nonceHeaders(c)}),e)).status,200);
  assert.equal(seen[0].headers.get('x-mi-actor-role'),'reviewer');
  assert.equal((await worker.fetch(req('case-create',j,createInput,{headers:nonceHeaders(c)}),e)).status,403);
  assert.equal(seen.length,1);
  assert.equal((await challenge(await workspaceEnv(['reader']),j)).response.status,403);
  const writer=await workspaceEnv(['writer']);const w=await challenge(writer,j);
  assert.equal((await worker.fetch(req('review-record',j,review,{headers:nonceHeaders(w)}),writer)).status,403);
 });
});

test('MI-06 invalid JWT, expired or forged CSRF, duplicate cookies, cross-origin and actor injection never reach CHUCK',async()=>{
 await withKeys(async()=>{
  let n=0;const j=await jwt(),e=await workspaceEnv(['reader','writer'],()=>{n++;throw Error('must not forward');});
  const c=await challenge(e,j),h=nonceHeaders(c);
  for(const headers of [
   {...h,Origin:'https://attacker.invalid'}, {...h,Origin:''}, {...h,'Sec-Fetch-Site':'cross-site'},
   {...h,Cookie:c.cookie+'; '+c.cookie}, {...h,'x-mi-csrf-token':'f'.repeat(64),Cookie:'__Host-mi-csrf='+'f'.repeat(64)},
   {...h,'x-mi-csrf-token':c.token.slice(0,-1)+(c.token.endsWith('0')?'1':'0')}
  ])assert.equal((await worker.fetch(req('case-create',j,createInput,{headers}),e)).status,403);
  assert.equal((await worker.fetch(req('case-create',await jwt({exp:1}),createInput,{headers:h}),e)).status,403);
  assert.equal((await worker.fetch(req('case-create',j,{...createInput,actor:'forged'},{headers:h}),e)).status,400);
  const oldNow=Date.now;Date.now=()=>oldNow()+601_000;
  try{assert.equal((await worker.fetch(req('case-create',await jwt(),createInput,{headers:h}),e)).status,403);}finally{Date.now=oldNow;}
  assert.equal(n,0);
 });
});

test('MI-06 read routes retain read-only credential and project case history without server extras',async()=>{
 await withKeys(async()=>{
  const seen=[],j=await jwt();
  const replies={cases:{ok:true,status:'current',items:[{caseId:CASE_ID,status:'stale',secret:'hidden'}],hasMore:false,nextCursor:null},
   case:{ok:true,status:'stale'},'case-events':{ok:true,status:'current',caseId:CASE_ID,revision:2,total:1,offset:0,hasMore:false,nextOffset:null,
    events:[{schema:'CHUCK_CASE_EVENT/v1',eventId:EVENT_ID,category:'outcome',code:'order_placed',reason:'Fictional report',verificationStatus:'unverified',reviewStatus:'pending',
     caseRef:{domain:'workspace',recordId:CASE_ID,revision:1,contentHash:REV_HASH},actor:{subjectId:readerId,identityProvider:'cloudflare_access',secret:'hidden'},
     occurredAt:'2020-01-01T00:00:00Z',recordedAt:'2020-01-01T00:00:00Z',sourceRefs:[],assessmentRefs:[],evidenceRefs:[],idempotencyKey:'test-key',secret:'hidden'}]}};
  const e=await workspaceEnv(['reader'],async request=>{const route=new URL(request.url).pathname.split('/').at(-1);seen.push(request);return json(replies[route]);});
  for(const [route,body] of [['cases',{}],['case',{caseId:CASE_ID}],['case-events',{caseId:CASE_ID,offset:0}]]){
   const r=await worker.fetch(req(route,j,body),e);assert.equal(r.status,200,route);
   assert(!JSON.stringify(await r.json()).includes('hidden'));
  }
  for(const request of seen){assert.equal(request.headers.get('x-chuck-lynx-read-token'),READ_SECRET);assert.equal(request.headers.get('x-chuck-lynx-write-token'),null);assert.equal(request.headers.get('x-mi-actor-subject'),readerId);}
  assert.equal((await worker.fetch(req('cases',j,{clientId:'other'}),e)).status,400);
  assert.equal((await worker.fetch(req('case-events',j,{caseId:CASE_ID,offset:1}),e)).status,400);
 });
});
