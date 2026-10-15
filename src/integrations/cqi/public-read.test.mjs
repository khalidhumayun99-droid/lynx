import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../../worker.ts'
import {allowedPublicClients} from './public-read.ts'

const TOKEN='synthetic-public-reader-ingress-secret-only-on-worker-0123456789'
const PUBLIC_PATH='/api/cqi/public/answer'
const STATUS_PATH='/api/cqi/public/status'
const INPUT={client_id:'DPI',question:'What does DPI manufacture?'}
function env(bridge,extra={}){
  return {
    ASSETS:{fetch:async()=>new Response('SIR/SDR existing assets')},
    DOMAIN_ENGINE:{fetch:async()=>Response.json({service:'Domain Engine unchanged'})},
    CQI_PUBLIC_READ_ENABLED:'true',
    CQI_PUBLIC_CLIENTS_JSON:'["DPI"]',
    CQI_PUBLIC_RATE_LIMITER:{limit:async ({key})=>{
      assert.equal(key,'cqi-public-answers:DPI')
      return {success:true}
    }},
    CQI_INGRESS_TOKEN:TOKEN,
    CQI_ECHO:{fetch:bridge},
    ...extra,
  }
}
function req(path=PUBLIC_PATH,body=INPUT,options={}){
  return new Request('https://lynx.example.com'+path,{
    method:options.method||'POST',
    headers:{'Content-Type':'application/json',...options.headers},
    ...(options.method==='GET'?{}:{body:JSON.stringify(body)})
  })
}
function echoResult(payload,overrides={}){
  return {
    contract_version:'0.1.0',
    client_id:'DPI',
    request_id:payload.request_id,
    status:'ANSWERED',
    answer_payload:{text:'Synthetic public-approved DPI capability answer.'},
    matched_fact_ids:['INTERNAL_FACT_ID_DO_NOT_EXPOSE'],
    approval_version:2,verified_at:'2026-10-14T12:00:00Z',
    sensitivity:'PUBLIC',expires_at:null,
    client_name:'DPI Inc.',
    provenance_refs:['internal://do-not-publish','https://example.invalid/top-secret'],
    confirmation_token:'DO_NOT_EXPOSE_ANY_CONFIRMATION',
    question_id:'INTERNAL_QUESTION_ID_DO_NOT_EXPOSE',
    ...overrides
  }
}
async function callWithEcho(check,overrides={},requested=req()){
  const calls=[]
  const e=env(async r=>{
    const payload=await r.json()
    calls.push({request:r,payload})
    return Response.json(echoResult(payload,overrides))
  })
  return check(await worker.fetch(requested,e),calls)
}

test('public endpoint is OFF by default, protected /preview /submit stay inaccessible',async()=>{
  let calls=0
  const cfg=env(async()=>{calls++;throw Error('ECHO must not be called')},
    {CQI_PUBLIC_READ_ENABLED:undefined,CQI_SDR_ENABLED:undefined})
  for(const path of [PUBLIC_PATH,STATUS_PATH,'/api/cqi/preview','/api/cqi/submit']){
    const r=await worker.fetch(req(path),cfg)
    assert.equal(r.status,404,path)
  }
  assert.equal(calls,0)
  assert.deepEqual(allowedPublicClients(cfg),[])
})

test('public read accepts only explicitly configured tenant list and separate valid ingress',async()=>{
  let calls=0
  const bridge=async()=>{calls++;throw Error('unexpected upstream')}
  for(const overrides of [
    {CQI_PUBLIC_CLIENTS_JSON:undefined},{CQI_PUBLIC_CLIENTS_JSON:'["DPI","DPI"]'},
    {CQI_PUBLIC_CLIENTS_JSON:'["DPI","../OTHER"]'},
    {CQI_PUBLIC_CLIENTS_JSON:'["DPI","OTHER"}'},
    {CQI_PUBLIC_CLIENTS_JSON:'[]'},
    {CQI_INGRESS_TOKEN:'weak'},
    {CQI_PUBLIC_RATE_LIMITER:undefined},
    {CQI_ECHO:undefined}
  ]){
    const config=env(bridge,overrides)
    const r=await worker.fetch(req(),config)
    assert.equal(r.status,404)
    assert.deepEqual(allowedPublicClients(config),[])
  }
  assert.equal(calls,0)
})

test('anonymous PUBLIC-only answer calls ECHO /preview, not /ask, /submit or D1',async()=>{
  await callWithEcho(async(response,calls)=>{
    assert.equal(response.status,200)
    const data=await response.json()
    assert.equal(data.status,'ANSWERED')
    assert.equal(data.sensitivity,'PUBLIC')
    assert.equal(data.approval_version,2)
    assert.equal(data.answer_payload.text,'Synthetic public-approved DPI capability answer.')
    assert.deepEqual(data.provenance_refs,[])
    const asText=JSON.stringify(data)
    for(const word of ['INTERNAL_FACT_ID','DO_NOT_EXPOSE','internal://','question_id',
       'confirmation_token','CQI_INGRESS_TOKEN','secret-only-on-worker'])
      assert.ok(!asText.includes(word),'private field leaked: '+word)
    assert.equal(response.headers.get('cache-control'),'no-store, private')
    assert.equal(calls.length,1)
    const r=calls[0].request,p=calls[0].payload
    assert.equal(new URL(r.url).pathname,'/v1/conversation/preview')
    assert.equal(r.headers.get('X-CQI-Ingress-Token'),TOKEN)
    assert.equal(r.headers.get('Cf-Access-Jwt-Assertion'),null)
    assert.deepEqual(p.actor, {
      team_id:'T_LYNX_PUBLIC',user_id:'U_PUBLIC_READ',
      channel_id:'C_PUBLIC_READ',thread_ts:p.actor.thread_ts
    })
    assert.match(p.actor.thread_ts,/^read-[0-9a-f-]{36}$/)
    assert.deepEqual(p.client_context,{client_id:'DPI'})
    assert.deepEqual(p.message,{text:INPUT.question})
    assert.equal(p.actor.allowed_visibilities,undefined)
    assert.equal(p.actor.allowed_client_ids,undefined)
    assert.equal(p.confirmed,undefined)
    assert.equal(p.idempotency_key,undefined)
    assert.equal(p.confirmation_token,undefined)
  })
})

test('public endpoint never releases INTERNAL fact even if ECHO returned ANSWERED',async()=>{
  for(const unsafe of [
    {sensitivity:'INTERNAL'},
    {approval_version:0},
    {approval_version:null},
    {verified_at:null},
    {verified_at:'invalid-date'},
    {expires_at:'2020-01-01T00:00:00Z'},
    {answer_payload:{text:' '}},
    {answer_payload:{text:'X'.repeat(3001)}},
    {matched_fact_ids:[]},
  ]){
    await callWithEcho(async(response,calls)=>{
      assert.equal(response.status,503)
      const data=await response.json()
      assert.equal(data.status,'UNAVAILABLE')
      assert.ok(!JSON.stringify(data).includes('Synthetic public-approved'))
      assert.equal(calls.length,1)
    },unsafe)
  }
})

test('internal alias and unknown question are indistinguishable and expose no review token',async()=>{
  for(const sourceStatus of ['ACCESS_DENIED','PREVIEW_REQUIRED','ALREADY_PENDING','APPROVAL_REQUIRED','CLARIFICATION_REQUIRED']){
    await callWithEcho(async(response,calls)=>{
      assert.equal(response.status,200)
      const body=await response.json()
      assert.equal(body.status,'NO_APPROVED_ANSWER')
      assert.deepEqual(Object.keys(body).sort(),['message','status'])
      assert.ok(!JSON.stringify(body).includes('DO_NOT_EXPOSE'))
      assert.equal(calls.length,1)
    },{
      status:sourceStatus,answer_payload:{text:'INTERNAL_DO_NOT_EXPOSE'},
      confirmation_token:'DO_NOT_EXPOSE',question_id:'DO_NOT_EXPOSE'
    })
  }
})

test('public requests cannot select unauthorized clients or insert privilege fields',async()=>{
  let calls=0
  const e=env(async()=>{calls++;throw Error('Unauthorized request escaped')})
  const attempts=[
    {...INPUT,client_id:'OTHER'},
    {...INPUT,client_id:'dPi'},
    {...INPUT,client_id:'DPI',actor:{allowed_visibilities:['INTERNAL']}},
    {...INPUT,client_id:'DPI',confirmed:true},
    {...INPUT,client_id:'DPI',idempotency_key:'forged'},
    {...INPUT,client_id:'DPI',source:'private'},
    {...INPUT,client_id:'DPI',question:''},
    {...INPUT,client_id:'DPI',question:'A'.repeat(601)}
  ]
  for(const data of attempts){
    const r=await worker.fetch(req(PUBLIC_PATH,data),e)
    assert.equal(r.status,400)
  }
  assert.equal(calls,0)
})

test('public endpoint refuses cross-site origin and unsafe methods',async()=>{
  let calls=0
  const e=env(async()=>{calls++;throw Error('must not call')})
  const cross=await worker.fetch(req(PUBLIC_PATH,INPUT,{headers:{
    Origin:'https://evil.example'
  }}),e)
  assert.equal(cross.status,403)
  const site=await worker.fetch(req(PUBLIC_PATH,INPUT,{headers:{
    'Sec-Fetch-Site':'cross-site'
  }}),e)
  assert.equal(site.status,403)
  const noPost=await worker.fetch(req(PUBLIC_PATH,INPUT,{method:'GET'}),e)
  assert.equal(noPost.status,405)
  const noBody=await worker.fetch(req(PUBLIC_PATH,INPUT,{method:'POST',headers:{
    'Content-Type':'text/plain'
  }}),e)
  assert.equal(noBody.status,415)
  assert.equal(calls,0)
})

test('public quota limits before ECHO call and failures fail closed',async()=>{
  let calls=0,rateCalls=0
  const bridge=async()=>{calls++;throw Error('ECHO must not be reached')}
  const exceeded=env(bridge,{CQI_PUBLIC_RATE_LIMITER:{limit:async ({key})=>{
    rateCalls++
    assert.equal(key,'cqi-public-answers:DPI')
    return {success:false}
  }}})
  const denial=await worker.fetch(req(),exceeded)
  assert.equal(denial.status,429)
  assert.deepEqual(await denial.json(),{
    status:'RATE_LIMITED',
    message:'The public question limit was reached. Please try again shortly.'
  })
  assert.equal(rateCalls,1)
  assert.equal(calls,0)
  const broken=env(bridge,{CQI_PUBLIC_RATE_LIMITER:{
    limit:async()=>{throw Error('Rate limit unavailable')}
  }})
  const unavailable=await worker.fetch(req(),broken)
  assert.equal(unavailable.status,503)
  assert.equal(calls,0)
})

test('status route lists only configured public tenants and never touches ECHO',async()=>{
  const e=env(async()=>{throw Error('status cannot fetch knowledge')})
  const r=await worker.fetch(req(STATUS_PATH,null,{method:'GET'}),e)
  assert.equal(r.status,200)
  assert.deepEqual(await r.json(),{status:'ACTIVE',clients:['DPI']})
  assert.equal(r.headers.get('cache-control'),'no-store, private')
  const denied=await worker.fetch(req(STATUS_PATH,null,{method:'POST'}),e)
  assert.equal(denied.status,405)
})

test('legacy SIR/Domain Engine and operator diagnostic are unchanged',async()=>{
  const e=env(async()=>{throw Error('unrelated route should not fetch ECHO')})
  const sir=await worker.fetch(new Request('https://lynx.example.com/sir'),e)
  assert.equal(await sir.text(),'SIR/SDR existing assets')
  const domain=await worker.fetch(new Request('https://lynx.example.com/api/domain-intel'),e)
  assert.deepEqual(await domain.json(),{service:'Domain Engine unchanged'})
  const unsupported=await worker.fetch(new Request('https://lynx.example.com/api/cqi/fake'),e)
  assert.equal(unsupported.status,404)
  const diagnostics=await worker.fetch(new Request('https://lynx.example.com/api/cqi/diagnostics/ready'),e)
  assert.equal(diagnostics.status,404)
})

test('ECHO errors and malformed payload fail safely without leaking any answer',async()=>{
  for(const responseGen of [
    ()=>new Response('bad gateway',{status:502}),
    ()=>Response.json({contract_version:'0.1.0',request_id:'wrong',client_id:'DPI',
      status:'ANSWERED',answer_payload:{text:'LEAK'}}),
    ()=>Response.json({contract_version:'0.1.0',request_id:'wrong',client_id:'OTHER',
      status:'ANSWERED',answer_payload:{text:'LEAK'}}),
    ()=>Response.json({status:'ANSWERED',answer_payload:{text:'LEAK'}}),
    ()=>new Response('not JSON',{status:200})
  ]){
    const r=await worker.fetch(req(),env(async()=>responseGen()))
    assert.equal(r.status,503)
    assert.ok(!JSON.stringify(await r.json()).includes('LEAK'))
  }
})
