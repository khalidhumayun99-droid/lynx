import test from 'node:test'
import assert from 'node:assert/strict'
import {handleOperationsRequest,operationsPilotAllowed,isOperationsPath,isAuthorizedOperationsRole} from './private-gateway.ts'
const secret='1234567890123456789012345678901234567890'
const env={OPS_PILOT_ENABLED:'true',OPS_PILOT_ALLOWED_IPS:'203.0.113.10,2001:db8::1',OPS_PILOT_SHARED_SECRET:secret,OPERATIONS_API:{fetch:async r=>{assert.equal(r.headers.get('X-Lynx-Ops-Internal'),secret);assert.equal(r.headers.get('Cookie'),null);return Response.json({ok:true})}}}
const req=(p,ip='203.0.113.10')=>new Request('https://lynx.example'+p,{headers:{'CF-Connecting-IP':ip}})
test('route and network gate fail closed',()=>{
 assert.equal(isOperationsPath('/api/operations/sheets'),true)
 assert.equal(isOperationsPath('/api/operations/verifications'),true)
 assert.equal(isOperationsPath('/api/other'),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),env),true)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),env),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),{...env,OPS_PILOT_ALLOWED_IPS:''}),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),{...env,OPS_PILOT_ENABLED:'false'}),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),{...env,OPS_PILOT_ENABLED:undefined,OPS_PILOT_ALLOWED_IPS:'',OPS_TEMP_OPEN_MODE:'true'}),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),{...env,OPS_PILOT_ENABLED:undefined,OPS_PILOT_ALLOWED_IPS:'',OPS_TEMP_OPEN_MODE:'false'}),false)
})
test('private backend forwarding and method rules',async()=>{
 const verification=await handleOperationsRequest(req('/api/operations/verifications'),env)
 assert.equal(verification.status,200)
 const a=await handleOperationsRequest(req('/api/operations/sheets'),env)
 assert.equal(a.status,200);assert.equal((await a.json()).ok,true)
 assert.equal(a.headers.get('X-Lynx-Ops-Internal'),null)
 assert.equal((await handleOperationsRequest(req('/api/operations/sheets','1.2.3.4'),env)).status,403)
 assert.equal((await handleOperationsRequest(req('/api/operations/sheets/all'),env)).status,404)
 assert.equal((await handleOperationsRequest(req('/api/operations/accounts'),{...env,OPS_PILOT_SHARED_SECRET:''})).status,503)
})
test('cross origin edits and non-json edits are rejected',async()=>{
 const u='https://lynx.example/api/operations/accounts/acct_acro'
 assert.equal((await handleOperationsRequest(new Request(u,{method:'PATCH',headers:{'CF-Connecting-IP':'203.0.113.10',Origin:'https://other.example','Content-Type':'application/json'}}),env)).status,403)
 assert.equal((await handleOperationsRequest(new Request(u,{method:'PATCH',headers:{'CF-Connecting-IP':'203.0.113.10',Origin:'https://lynx.example'}}),env)).status,415)
})

test('role-based mode fails closed without a verified LYNX session',async()=>{
 const roleEnv={...env,OPS_ROLE_ACCESS_ENABLED:'true'}
 for(const path of ['/api/operations/accounts','/api/operations/summary','/api/operations/sheets','/api/operations/verifications']){
  const result=await handleOperationsRequest(req(path),roleEnv)
  assert.equal(result.status,401)
  assert.equal((await result.json()).error,'LYNX login required')
 }
 const edit=new Request('https://lynx.example/api/operations/accounts/acct_acro',{
  method:'PATCH',headers:{'CF-Connecting-IP':'203.0.113.10',Origin:'https://lynx.example','Content-Type':'application/json'},
  body:JSON.stringify({expectedVersion:0,next_delivery_due_date:null}),
 })
 const result=await handleOperationsRequest(edit,roleEnv)
 assert.equal(result.status,401)
})

test('Operations visibility is restricted to precisely four verified org roles',()=>{
 for(const role of ['coe_atl','coe_tl','atl','tl'])
  assert.equal(isAuthorizedOperationsRole(role),true,role)
 for(const role of [null,'sdr','coe','apm','pm','management','admin','super_admin',''])
  assert.equal(isAuthorizedOperationsRole(role),false,String(role))
})
