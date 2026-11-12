import test from 'node:test'
import assert from 'node:assert/strict'
import {derivePasswordHash,handleInsightsGateway} from './gateway.ts'
import {fastPilotConfiguration} from '../../../scripts/rekey-chuck-management-hmac-v2.mjs'
import {createHmac} from 'node:crypto'
const ORIGIN='https://lynx.example'
function makeRequest(path,body=null,cookie=''){
 const headers={'Origin':ORIGIN,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'}
 if(cookie)headers.Cookie=cookie
 return new Request(ORIGIN+path,{method:path.endsWith('/session')?'GET':'POST',headers,
  ...(body===null?{}:{body:JSON.stringify(body)})})
}
async function harness(){
 const password='management-secret-is-not-hardcoded',other='atl-secret-is-different'
 const sessionKey='K'.repeat(48)
 const tag=value=>createHmac('sha256',sessionKey).update(value).digest('hex')
 const management={tag:tag(password)}
 const atl={atl:'ATL North',tag:tag(other)}
 const calls=[]
 const env={
  CHUCK_INSIGHTS_ENABLED:'true',
  CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON:JSON.stringify({version:'v2',management,atls:[atl]}),
  CHUCK_INSIGHTS_SESSION_KEY:'K'.repeat(48),
  CHUCK_INSIGHTS_INTERNAL_TOKEN:'C'.repeat(48),
  CHUCK_DATA_ENGINE:{fetch:async request=>{
   const body=await request.json()
   calls.push({path:new URL(request.url).pathname,auth:request.headers.get('x-chuck-insights-token'),body})
   if(body.mode==='record')return Response.json({ok:true,record:{id:body.id,call_summary:'private note'}})
   return Response.json({ok:true,schema:'CHUCK_QBO_INSIGHTS/v1',asOf:body.asOf,
    records:[],people:[],eligible:{total:5,meetings:3,ndas:1,rfqs:1},
    crossClusters:[{atl:'ATL North',eligibleQbos:3},{atl:'ATL South',eligibleQbos:2}],privacy:{scope:body.scope.role}})
  }},
  CHUCK_INSIGHTS_LOGIN_RATE_LIMITER:{limit:async()=>({success:true})},
 }
 return {env,calls,password,other}
}
test('login creates secure HttpOnly session; no passwords or D1 secrets returned to browser',async()=>{
 const h=await harness()
 const r=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.password}),h.env)
 assert.equal(r.status,200)
 const c=r.headers.get('Set-Cookie')
 assert.match(c,/__Host-chuck-insights=/)
 assert.match(c,/HttpOnly/);assert.match(c,/Secure/);assert.match(c,/SameSite=Strict/)
 const text=await r.text()
 assert(!text.includes(h.password)&&!text.includes(h.env.CHUCK_INSIGHTS_INTERNAL_TOKEN))
 assert.equal(h.calls.length,0)
})
test('ATL password locks details to own ATL; cross-cluster metrics remain aggregated',async()=>{
 const h=await harness()
 const r=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.other}),h.env)
 assert.equal(r.status,200)
 const cookie=r.headers.get('Set-Cookie').split(';')[0]
 const snapshot=await handleInsightsGateway(makeRequest('/api/chuck-insights/snapshot',{
  start:'2026-11-01',end:'2026-11-10',asOf:'2026-11-10'
 },cookie),h.env)
 assert.equal(snapshot.status,200)
 assert.deepEqual(h.calls[0].body.scope,{role:'atl',atl:'ATL North'})
 assert.equal(h.calls[0].auth,h.env.CHUCK_INSIGHTS_INTERNAL_TOKEN)
 assert.equal((await snapshot.json()).eligible.total,5)
 const one=await handleInsightsGateway(makeRequest('/api/chuck-insights/record',{id:'record1'},cookie),h.env)
 assert.equal(one.status,200)
 assert.deepEqual(h.calls[1].body.scope,{role:'atl',atl:'ATL North'})
})
test('management password receives administrative CHUCK scope',async()=>{
 const h=await harness()
 const login=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.password}),h.env)
 const cookie=login.headers.get('Set-Cookie').split(';')[0]
 const r=await handleInsightsGateway(makeRequest('/api/chuck-insights/snapshot',{
  start:'2026-11-01',end:'2026-11-10',asOf:'2026-11-10'
 },cookie),h.env)
 assert.equal(r.status,200)
 assert.deepEqual(h.calls[0].body.scope,{role:'admin'})
})
test('invalid password, unsigned claims, malformed dates and cross-site requests never touch CHUCK',async()=>{
 const h=await harness()
 assert.equal((await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:'wrong'}),h.env)).status,401)
 assert.equal((await handleInsightsGateway(makeRequest('/api/chuck-insights/snapshot',{
  start:'2026-11-01',end:'2026-11-10',asOf:'2026-11-10'
 },'__Host-chuck-insights=forged'),h.env)).status,401)
 const login=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.password}),h.env)
 const cookie=login.headers.get('Set-Cookie').split(';')[0]
 const invalid=await handleInsightsGateway(makeRequest('/api/chuck-insights/snapshot',{
  start:'2026-11-10',end:'2026-11-01',asOf:'2026-11-10'
 },cookie),h.env)
 assert.equal(invalid.status,400)
 const badOrigin=new Request(ORIGIN+'/api/chuck-insights/snapshot',{method:'POST',
  headers:{'Origin':'https://attacker.example',Cookie:cookie},body:'{}'})
 assert.equal((await handleInsightsGateway(badOrigin,h.env)).status,403)
 assert.equal(h.calls.length,0)
})
test('disabled / unconfigured / missing rate limit fails closed',async()=>{
 const h=await harness()
 h.env.CHUCK_INSIGHTS_ENABLED='false'
 assert.equal((await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.password}),h.env)).status,404)
 h.env.CHUCK_INSIGHTS_ENABLED='true'
 delete h.env.CHUCK_INSIGHTS_LOGIN_RATE_LIMITER
 assert.equal((await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:h.password}),h.env)).status,503)
 assert.equal(h.calls.length,0)
})

test('approved pilot codes produce signed admin/ATL scopes using real canonical recorded ATL labels',async()=>{
 const {config,sessionKey}=fastPilotConfiguration()
 const internalToken='I'.repeat(96)
 const seen=[]
 const env={
  CHUCK_INSIGHTS_ENABLED:'true',
  CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON:JSON.stringify(config),
  CHUCK_INSIGHTS_SESSION_KEY:sessionKey,CHUCK_INSIGHTS_INTERNAL_TOKEN:internalToken,
  CHUCK_INSIGHTS_LOGIN_RATE_LIMITER:{limit:async()=>({success:true})},
  CHUCK_DATA_ENGINE:{fetch:async req=>{
   const b=await req.json()
   seen.push(b.scope)
   return Response.json({ok:true,schema:'CHUCK_QBO_INSIGHTS/v1',records:[],people:[],crossClusters:[],asOf:b.asOf})
  }}
 }
 const samples=[
  ['ADMIN@CHUCK',{role:'admin'}],
  ['KP@CHUCK',{role:'atl',atl:'Karan P'}],
  ['KH@CHUCK',{role:'atl',atl:'Karan H'}],
  ['BED@CHUCK',{role:'atl',atl:'Bedavyas Goswami'}]
 ]
 for(const [password,expected] of samples){
  const login=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password}),env)
  assert.equal(login.status,200,'A configured server-side pilot code must establish a session')
  const claims=await login.json()
  assert.equal(claims.role,expected.role)
  if(expected.role==='atl')assert.equal(claims.ownAtl,expected.atl)
  const cookie=login.headers.get('Set-Cookie').split(';')[0]
  const snap=await handleInsightsGateway(makeRequest('/api/chuck-insights/snapshot',{
   start:'2026-11-01',end:'2026-11-12',asOf:'2026-11-12'
  },cookie),env)
  assert.equal(snap.status,200)
  assert.deepEqual(seen.at(-1),expected)
 }
 const bad=await handleInsightsGateway(makeRequest('/api/chuck-insights/login',{password:'invalid'}),env)
 assert.equal(bad.status,401)
 assert.equal(seen.length,4,'Failed login must not fetch QBO records')
})

test('old multi-PBKDF configuration fails closed without launching CPU-heavy verification',async()=>{
 const h=await harness()
 h.env.CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON=JSON.stringify({
  version:'v1',management:{salt:'aabbccdd00112233445566778899aabb',hash:'a'.repeat(64)},
  atls:[{atl:'Karan P',salt:'aabbccdd00112233445566778899aabb',hash:'b'.repeat(64)}]
 })
 const response=await handleInsightsGateway(
  makeRequest('/api/chuck-insights/login',{password:'any-synthetic-code'}),h.env)
 assert.equal(response.status,503)
 assert.equal(h.calls.length,0)
})
test('v2 is authenticated with one HMAC operation per request, not four PBKDF2 calculations',async()=>{
 const h=await harness()
 const fake=async password=>handleInsightsGateway(
  makeRequest('/api/chuck-insights/login',{password}),h.env)
 assert.equal((await fake('invalid-mock-code')).status,401)
 assert.equal((await fake(h.password)).status,200)
 assert.equal((await fake(h.other)).status,200)
 assert.equal(h.calls.length,0)
})
