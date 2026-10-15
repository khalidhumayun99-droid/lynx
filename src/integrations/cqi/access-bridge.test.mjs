import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../../worker.ts'
import { verifyAccessActor } from './access-verify.ts'

const ISSUER='https://test-pilot.cloudflareaccess.com'
const AUD='6b8b53621284aab428dbf3c987a4e332'
const EMAIL='pilot.user@example.com'
const SECRET='server-only-test-ingress-token-0123456789'
let privateKey,publicJwk
const encoder=new TextEncoder()
const b64=value=>Buffer.from(value).toString('base64url')

async function keyPair(){
  if(privateKey)return
  const pair=await crypto.subtle.generateKey({
    name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'
  },true,['sign','verify'])
  privateKey=pair.privateKey
  publicJwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),
    kid:'KID_TEST_PILOT',alg:'RS256',use:'sig'}
}
async function token(claims={},header={}){
  await keyPair()
  const now=Math.floor(Date.now()/1000)
  const first=b64(JSON.stringify({typ:'JWT',alg:'RS256',kid:'KID_TEST_PILOT',...header}))
  const second=b64(JSON.stringify({
    iss:ISSUER,aud:[AUD],iat:now,nbf:now-1,exp:now+900,email:EMAIL,...claims
  }))
  const encoded=first+'.'+second
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',
    privateKey,encoder.encode(encoded))
  return encoded+'.'+b64(signature)
}
function env(echo,overrides={}){
  return {
    CQI_SDR_ENABLED:'true',
    CQI_ACCESS_TEAM_DOMAIN:ISSUER,
    CQI_ACCESS_AUD:AUD,
    CQI_INGRESS_TOKEN:SECRET,
    CQI_ECHO:{fetch:echo},
    DOMAIN_ENGINE:{fetch:async()=>Response.json({service:'Domain Engine'})},
    ASSETS:{fetch:async()=>new Response('SIR and SDR assets unchanged')},
    ...overrides,
  }
}
function request(path, jwt, data, options={}){
  return new Request('https://lynx.example.com'+path,{
    method:'POST',
    headers:{
      'content-type':'application/json',
      ...(jwt?{'Cf-Access-Jwt-Assertion':jwt}:{}),
      ...options.headers,
    },
    body:JSON.stringify(data)
  })
}
const input={client_id:'DPI',question:'Can DPI machine Inconel?',
  actor:{team_id:'FORGED',user_id:'FORGED'},allowed_client_ids:['OTHER']}
const json=(r)=>r.json()
async function withJwks(fn,{ok=true,wrongKey=false}={}){
  await keyPair()
  const prior=globalThis.fetch
  const called=[]
  globalThis.fetch=async (url,init)=>{
    called.push({url:String(url),method:init?.method,body:init?.body})
    assert.equal(String(url),ISSUER+'/cdn-cgi/access/certs')
    if(!ok)return Response.json({error:'down'},{status:500})
    return Response.json({keys:[wrongKey?{...publicJwk,kid:'OTHER_KID'}:publicJwk]})
  }
  try{return await fn(called)}
  finally{globalThis.fetch=prior}
}

test('CQI-07 disabled by default preserves existing 404 and never fetches keys/ECHO',async()=>{
  let calls=0
  const res=await worker.fetch(request('/api/cqi/preview',null,input),
    env(async()=>{calls++;return Response.json({status:'ANSWERED'})},{CQI_SDR_ENABLED:undefined}))
  assert.equal(res.status,404)
  assert.equal(calls,0)
})

test('CQI-07 requires server config before accepting even valid Access credentials',async()=>{
  await withJwks(async called=>{
    const jwt=await token()
    const e=env(async()=>{throw Error('must not call')},{CQI_INGRESS_TOKEN:undefined})
    const res=await worker.fetch(request('/api/cqi/preview',jwt,input),e)
    assert.equal(res.status,503)
    assert.equal(called.length,0)
  })
})

test('forged identity header or missing JWT cannot reach ECHO',async()=>{
  await withJwks(async called=>{
    let contacted=0
    const e=env(async()=>{contacted++;return Response.json({status:'ANSWERED'})})
    const res=await worker.fetch(request('/api/cqi/preview',null,input,{
      headers:{'CF-Access-Authenticated-User-Email':EMAIL}
    }),e)
    assert.equal(res.status,403)
    assert.equal(contacted,0)
    assert.equal(called.length,0)
  })
})

test('valid signed Access user reaches ECHO with server-derived stable scope and no secrets returned',async()=>{
  await withJwks(async called=>{
    const jwt=await token()
    const envelope=[]
    const e=env(async r=>{
      assert.equal(r.headers.get('X-CQI-Ingress-Token'),SECRET)
      assert.equal(r.headers.get('Cf-Access-Jwt-Assertion'),null)
      assert.equal(new URL(r.url).pathname,'/v1/conversation/preview')
      const downstream=await r.json()
      envelope.push(downstream)
      assert.equal(downstream.actor.team_id,'T_LYNX')
      assert.equal(downstream.actor.channel_id,'C_SDR_CHAT')
      assert.match(downstream.actor.user_id,/^U_[a-f0-9]{32}$/)
      assert.match(downstream.actor.thread_ts,/^thread_[a-f0-9]{32}$/)
      assert.notEqual(downstream.actor.user_id,'FORGED')
      assert.deepEqual(downstream.client_context,{client_id:'DPI'})
      assert.deepEqual(downstream.message,{text:input.question})
      assert.equal(downstream.allowed_client_ids,undefined)
      return Response.json({
        contract_version:'0.1.0',request_id:downstream.request_id,
        client_id:'DPI',client_name:'DPI Inc.',status:'ANSWERED',
        answer_payload:{text:'Source-verified mock approved answer',secret:'DO_NOT_FORWARD'},
        approval_version:2,verified_at:'2026-10-14T00:00:00Z',sensitivity:'INTERNAL',
        provenance_refs:['https://example.com/source'],matched_fact_ids:['answer-1'],
        extra_private_token:'DO_NOT_FORWARD'
      })
    })
    const result=await worker.fetch(request('/api/cqi/preview',jwt,input),e)
    assert.equal(result.status,200)
    const body=await result.json()
    assert.equal(body.status,'ANSWERED')
    assert.equal(body.answer_payload.text,'Source-verified mock approved answer')
    assert.equal(body.answer_payload.secret,undefined)
    assert.equal(body.extra_private_token,undefined)
    assert.equal(body.approval_version,2)
    assert.equal(body.sensitivity,'INTERNAL')
    assert.deepEqual(body.provenance_refs,['https://example.com/source'])
    assert.equal(result.headers.get('cache-control'),'no-store, private')
    assert.equal(envelope.length,1)
    assert.equal(called.length,1)
  })
})

test('confirmation binds to same verified identity and opaque token; no browser actor trusted',async()=>{
  await withJwks(async()=>{
    const jwt=await token()
    const actors=[]
    const e=env(async r=>{
      const x=await r.json()
      actors.push(x.actor)
      return Response.json({
        contract_version:'0.1.0',request_id:x.request_id,client_id:'DPI',
        status:x.confirmation_token?'HANDOFF':'PREVIEW_REQUIRED',
        ...(x.confirmation_token
          ? {question_id:'q-1',handoff_status:'SAVED_AWAITING_REVIEW_ROUTING'}
          : {question:'Synthetic unknown?',confirmation_token:'opaque-signed-token',
             confirmation_expires_at:'2026-10-15T12:00:00Z'})
      })
    })
    const p=await worker.fetch(request('/api/cqi/preview',jwt,input),e)
    assert.equal((await p.json()).status,'PREVIEW_REQUIRED')
    const s=await worker.fetch(request('/api/cqi/submit',jwt,{
      ...input,confirmation_token:'opaque-signed-token',event_key:'event-123'
    }),e)
    const body=await s.json()
    assert.equal(body.status,'HANDOFF')
    assert.equal(body.handoff_status,'SAVED_AWAITING_REVIEW_ROUTING')
    assert.equal(actors.length,2)
    assert.deepEqual(actors[0],actors[1],'same JWT principal maps to same HMAC actor')
  })
})

test('invalid Access JWT signature, audience, issuer, expiry, email or header fail closed',async()=>{
  const variants=[
    token({aud:'wrong-audience'}),token({iss:'https://wrong.cloudflareaccess.com'}),
    token({exp:Math.floor(Date.now()/1000)-10}),token({email:undefined}),
    token({iat:Math.floor(Date.now()/1000)+360}),
    token({nbf:Math.floor(Date.now()/1000)+360}),
    token({}, {alg:'none'}),
    token({}, {jku:'https://attacker.example/jwks'}),
  ]
  const vals=await Promise.all(variants)
  const valid=await token()
  vals.push(valid.slice(0,-2)+'AA')
  let called=0
  await withJwks(async()=>{
    const e=env(async()=>{called++;throw Error('must not call ECHO')})
    for(const jwt of vals){
      const result=await worker.fetch(request('/api/cqi/preview',jwt,input),e)
      assert.equal(result.status,403,'must deny malformed or forged JWT')
    }
  })
  assert.equal(called,0)
})

test('JWKS fetch errors and mismatched kid deny without ECHO calls',async()=>{
  const jwt=await token()
  for(const cfg of [{ok:false},{wrongKey:true}]){
    await withJwks(async()=>{
      const r=await worker.fetch(request('/api/cqi/preview',jwt,input),env(async()=>{
        throw Error('Unverified principal used')
      }))
      assert.equal(r.status,403)
    },cfg)
  }
})

test('cross-site JSON submit, malformed payload and extra APIs are blocked',async()=>{
  await withJwks(async()=>{
    const jwt=await token()
    let calls=0
    const e=env(async()=>{calls++;return Response.json({status:'ANSWERED'})})
    const cross=await worker.fetch(request('/api/cqi/submit',jwt,{
      ...input,confirmation_token:'abc',event_key:'e1'
    },{headers:{Origin:'https://attacker.example'}}),e)
    assert.equal(cross.status,403)
    const invalid=await worker.fetch(request('/api/cqi/preview',jwt,{
      ...input,client_id:'../../CHUCK'
    }),e)
    assert.equal(invalid.status,400)
    const noConfirmation=await worker.fetch(request('/api/cqi/submit',jwt,input),e)
    assert.equal(noConfirmation.status,400)
    const other=await worker.fetch(request('/api/cqi/ask',jwt,input),e)
    assert.equal(other.status,404)
    assert.equal(calls,0)
  })
})

test('upstream response mismatch and unauthorized client status never leak fake answers',async()=>{
  await withJwks(async()=>{
    const jwt=await token()
    let n=0
    const e=env(async r=>{
      n++
      const req=await r.json()
      return Response.json({
        contract_version:'0.1.0',
        request_id:n===1?'wrong-request':req.request_id,
        client_id:n===2?'OTHER':'DPI',
        status:n===3?'ACCESS_DENIED':'ANSWERED',
        answer_payload:{text:'Should be discarded'}
      })
    })
    for(const expected of [503,503,200]){
      const response=await worker.fetch(request('/api/cqi/preview',jwt,input),e)
      assert.equal(response.status,expected)
      const body=await response.json()
      if(expected===200)assert.equal(body.status,'ACCESS_DENIED')
      else assert.equal(body.status,'UNAVAILABLE')
      assert.ok(!JSON.stringify(body).includes('Should be discarded'))
    }
    assert.equal(n,3)
  })
})

test('original Domain Engine, SIR assets and private diagnostic routing remain intact',async()=>{
  const e=env(async()=>{throw Error('Unexpected ECHO request')})
  const domain=await worker.fetch(new Request('https://lynx.example.com/api/domain-intel'),e)
  assert.deepEqual(await domain.json(),{service:'Domain Engine'})
  const assets=await worker.fetch(new Request('https://lynx.example.com/sir'),e)
  assert.equal(await assets.text(),'SIR and SDR assets unchanged')
  const diagnostic=await worker.fetch(new Request('https://lynx.example.com/api/cqi/diagnostics/ready'),e)
  assert.equal(diagnostic.status,404)
})

test('Access principal policy key is deterministic and never contains the email',async()=>{
  await withJwks(async()=>{
    const jwt=await token()
    const e={CQI_ACCESS_TEAM_DOMAIN:ISSUER,CQI_ACCESS_AUD:AUD}
    const p=await verifyAccessActor(request('/api/cqi/preview',jwt,input),e)
    assert.ok(p)
    assert.equal(p.teamId,'T_LYNX')
    assert.equal(p.policyKey,'T_LYNX:'+p.userId)
    assert.ok(!JSON.stringify(p).includes(EMAIL))
    const other=await verifyAccessActor(
      request('/api/cqi/preview',await token({email:'different@example.com'}),input),e)
    assert.notEqual(other.policyKey,p.policyKey)
  })
})
