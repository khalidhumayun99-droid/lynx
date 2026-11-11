import test from 'node:test'
import assert from 'node:assert/strict'
import {deriveAccessHash,handleAdminGateway} from './gateway.ts'
const ORIGIN='https://lynx.example'
const ENDPOINT='/api/admin-control'
function req(route,body=null,cookie=''){
 const path=ENDPOINT+route
 const headers={'Origin':ORIGIN,'Content-Type':'application/json','Sec-Fetch-Site':'same-origin'}
 if(cookie)headers.Cookie=cookie
 return new Request(ORIGIN+path,{
  method:route==='/session'?'GET':'POST',headers,
  ...(body===null?{}:{body:JSON.stringify(body)})
 })
}
async function harness(){
 const pwA='unique-long-credential-ADMIN',pwB='unique-long-credential-KP'
 const config={operators:[
  {id:'ADMIN@CHUCK',salt:'0123456789abcdef0123456789abcdef',hash:await deriveAccessHash(pwA,'0123456789abcdef0123456789abcdef')},
  {id:'KP@CHUCK',salt:'abcdefabcdefabcdefabcdefabcdefab',hash:await deriveAccessHash(pwB,'abcdefabcdefabcdefabcdefabcdefab')},
 ]}
 const calls=[]
 const env={
  LYNX_ADMIN_CONTROL_ENABLED:'true',
  LYNX_ADMIN_OPERATORS_JSON:JSON.stringify(config),
  LYNX_ADMIN_SESSION_SECRET:'H'.repeat(48),
  LYNX_ADMIN_INTERNAL_TOKEN:'I'.repeat(48),
  ADMIN_LOGIN_RATE_LIMITER:{limit:async()=>({success:true})},
  DOMAIN_ENGINE:{fetch:async r=>{
   const body=await r.json()
   calls.push({body,secret:r.headers.get('x-chuck-admin-internal'),path:new URL(r.url).pathname})
   if(body.mode==='audit')return Response.json({ok:true,events:[]})
   if(body.mode==='mutate')return Response.json({ok:true,eventId:'uuid-123'})
   return Response.json({ok:true,operatorId:body.actor.operatorId,accounts:[],sdrs:[],people:[],atls:[],role:'admin'})
  }},
 }
 return {env,calls,pwA,pwB}
}
test('password prompt returns signed HttpOnly cookie and no password or backend token',async()=>{
 const {env,calls,pwA}=await harness()
 const response=await handleAdminGateway(req('/login',{password:pwA}),env)
 assert.equal(response.status,200)
 assert.match(response.headers.get('Set-Cookie'),/__Host-chuck-admin=/)
 assert.match(response.headers.get('Set-Cookie'),/HttpOnly/)
 assert.match(response.headers.get('Set-Cookie'),/SameSite=Strict/)
 assert.match(response.headers.get('Set-Cookie'),/Secure/)
 const body=await response.text()
 assert(!body.includes(pwA)&&!body.includes(env.LYNX_ADMIN_INTERNAL_TOKEN))
 assert.equal(calls.length,0)
})
test('KP credential is never trusted as admin by client-supplied actor',async()=>{
 const {env,calls,pwB}=await harness()
 const login=await handleAdminGateway(req('/login',{password:pwB}),env)
 assert.equal(login.status,200)
 const cookie=login.headers.get('Set-Cookie').split(';')[0]
 const r=await handleAdminGateway(req('/snapshot',{actor:{operatorId:'ADMIN@CHUCK'}},cookie),env)
 assert.equal(r.status,400)
 const ok=await handleAdminGateway(req('/snapshot',{},cookie),env)
 assert.equal(ok.status,200)
 assert.deepEqual(calls[0].body.actor,{operatorId:'KP@CHUCK'})
 assert.equal(calls[0].secret,env.LYNX_ADMIN_INTERNAL_TOKEN)
 assert.equal(calls[0].path,'/v1/private/admin-control')
})
test('authenticated mutation records only operator identifier, never password',async()=>{
 const {env,calls,pwA}=await harness()
 const login=await handleAdminGateway(req('/login',{password:pwA}),env)
 const cookie=login.headers.get('Set-Cookie').split(';')[0]
 const result=await handleAdminGateway(req('/mutate',{
  action:'account.create',patch:{account:'Test Account',atlMemberId:'U0B0T2WAKDF'},reason:'New customer assignment'
 },cookie),env)
 assert.equal(result.status,200)
 assert.equal(calls[0].body.actor.operatorId,'ADMIN@CHUCK')
 assert.equal(calls[0].body.mode,'mutate')
 assert(!JSON.stringify(calls).includes(pwA))
})
test('anonymous and forged cookies cannot read mappings or change production D1',async()=>{
 const {env,calls}=await harness()
 for(const path of ['/snapshot','/audit','/mutate']){
  const r=await handleAdminGateway(req(path,{},'__Host-chuck-admin=forged'),env)
  assert.equal(r.status,401)
 }
 assert.equal(calls.length,0)
})
test('invalid origin, rate limiter missing, unknown credential and disabled flag fail closed',async()=>{
 const {env,calls,pwA}=await harness()
 assert.equal((await handleAdminGateway(req('/login',{password:'incorrect'}),env)).status,401)
 delete env.ADMIN_LOGIN_RATE_LIMITER
 assert.equal((await handleAdminGateway(req('/login',{password:pwA}),env)).status,503)
 env.LYNX_ADMIN_CONTROL_ENABLED='false'
 assert.equal((await handleAdminGateway(req('/session'),env)).status,404)
 env.LYNX_ADMIN_CONTROL_ENABLED='true'
 const hostile=new Request(ORIGIN+ENDPOINT+'/login',{method:'POST',
  headers:{Origin:'https://other.example','Content-Type':'application/json'},body:JSON.stringify({password:pwA})})
 assert.equal((await handleAdminGateway(hostile,env)).status,403)
 assert.equal(calls.length,0)
})
