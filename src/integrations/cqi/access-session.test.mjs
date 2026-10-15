import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../../worker.ts'
import {checkSdrSession} from './session-client.ts'

const ISS='https://test-pilot.cloudflareaccess.com'
const AUD='6b8b53621284aab428dbf3c987a4e332'
const b64=data=>Buffer.from(data).toString('base64url')
let key,jwk
async function validToken(){
  if(!key){
    const pair=await crypto.subtle.generateKey({
      name:'RSASSA-PKCS1-v1_5',
      modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'
    },true,['sign','verify'])
    key=pair.privateKey
    jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),
      kid:'TEST_SESSION_KEY',alg:'RS256',use:'sig'}
  }
  const now=Math.floor(Date.now()/1000)
  const signing=b64(JSON.stringify({alg:'RS256',kid:'TEST_SESSION_KEY'}))+'.'+
    b64(JSON.stringify({iss:ISS,aud:[AUD],exp:now+600,iat:now,
      email:'allowed@example.com'}))
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(signing))
  return signing+'.'+b64(sig)
}
function env(flags={}){
  return {
    CQI_SDR_ENABLED:'true',
    CQI_ACCESS_TEAM_DOMAIN:ISS,
    CQI_ACCESS_AUD:AUD,
    CQI_INGRESS_TOKEN:'long-enough-test-ingress-token-abcdefghijk',
    CQI_ECHO:{fetch:async()=>{throw Error('session may not query ECHO')}},
    DOMAIN_ENGINE:{fetch:async()=>Response.json({service:'preserved'})},
    ASSETS:{fetch:async()=>new Response('existing SIR unaffected')},
    ...flags
  }
}
function req(token,accept='application/json',method='GET'){
  return new Request('https://lynx.example.com/api/cqi/session',{
    method,headers:{Accept:accept,...(token?{'Cf-Access-Jwt-Assertion':token}:{})}
  })
}
async function withJwks(fn){
  await validToken()
  const original=globalThis.fetch,urls=[]
  globalThis.fetch=async url=>{
    urls.push(String(url))
    assert.equal(String(url),ISS+'/cdn-cgi/access/certs')
    return Response.json({keys:[jwk]})
  }
  try{return await fn(urls)}
  finally{globalThis.fetch=original}
}

test('session endpoint defaults off; no other route changes',async()=>{
  const response=await worker.fetch(req(null),env({CQI_SDR_ENABLED:undefined}))
  assert.equal(response.status,404)
  assert.equal((await response.json()).status,'DISABLED')
  const sir=await worker.fetch(new Request('https://lynx.example.com/sir'),env())
  assert.equal(await sir.text(),'existing SIR unaffected')
  const domain=await worker.fetch(new Request('https://lynx.example.com/api/domain-intel'),env())
  assert.deepEqual(await domain.json(),{service:'preserved'})
})

test('session never trusts unverified identity and cannot reach ECHO',async()=>{
  await withJwks(async urls=>{
    const noJwt=await worker.fetch(req(null),env())
    assert.equal(noJwt.status,403)
    assert.equal((await noJwt.json()).status,'ACCESS_DENIED')
    const wrong=await worker.fetch(req('bad-jwt'),env())
    assert.equal(wrong.status,403)
    assert.equal(urls.length,0)
  })
})

test('session returns only a minimal signed-in JSON status without email or tokens',async()=>{
  await withJwks(async urls=>{
    const token=await validToken()
    const response=await worker.fetch(req(token),env())
    assert.equal(response.status,200)
    assert.equal(response.headers.get('cache-control'),'no-store, private')
    const data=await response.json()
    assert.equal(data.status,'AUTHENTICATED')
    assert.ok(!JSON.stringify(data).includes('allowed@example.com'))
    assert.ok(!JSON.stringify(data).includes(token))
    assert.equal(urls.length,1)
  })
})

test('browser login page is static, CSP-protected, and reveals no identity',async()=>{
  await withJwks(async()=>{
    const response=await worker.fetch(req(await validToken(),'text/html'),env())
    assert.equal(response.status,200)
    assert.match(response.headers.get('content-type'),/text\/html/)
    assert.match(response.headers.get('content-security-policy'),/default-src 'none'/)
    const html=await response.text()
    assert.match(html,/Identity verified/)
    assert.match(html,/href="\/"/)
    assert.ok(!html.includes('allowed@example.com'))
    assert.ok(!html.includes('CQI_INGRESS_TOKEN'))
  })
})

test('session rejects non-GET, incomplete config and never publishes approved content',async()=>{
  const response=await worker.fetch(req(null,'application/json','POST'),env())
  assert.equal(response.status,405)
  const missing=await worker.fetch(req(null),env({CQI_ACCESS_AUD:undefined}))
  assert.equal(missing.status,503)
})

test('browser probe enables live mode only for exact trusted signed-session JSON',async()=>{
  const seen=[]
  const fake=async (path,opts)=>{
    seen.push({path,opts})
    return Response.json({status:'AUTHENTICATED'})
  }
  assert.equal(await checkSdrSession(fake),'authenticated')
  assert.equal(seen[0].path,'/api/cqi/session')
  assert.equal(seen[0].opts.credentials,'same-origin')
  assert.equal(seen[0].opts.redirect,'manual')
  assert.equal(seen[0].opts.cache,'no-store')
  assert.equal(await checkSdrSession(async()=>Response.json({status:'DISABLED'},{status:404})),'local')
  assert.equal(await checkSdrSession(async()=>Response.json({status:'ACCESS_DENIED'},{status:403})),'login_required')
  assert.equal(await checkSdrSession(async()=>new Response('<html>fake login</html>')),'login_required')
  assert.equal(await checkSdrSession(async()=>Response.json({status:'ANSWERED'})),'login_required')
  assert.equal(await checkSdrSession(async()=>{throw Error('Access challenge failed')}),'login_required')
})
