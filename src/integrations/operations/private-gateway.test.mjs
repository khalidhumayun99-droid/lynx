import test from 'node:test'
import assert from 'node:assert/strict'
import {handleOperationsRequest,operationsPilotAllowed,isOperationsPath} from './private-gateway.ts'
const secret='1234567890123456789012345678901234567890'
const env={OPS_PILOT_ENABLED:'true',OPS_PILOT_ALLOWED_IPS:'203.0.113.10,2001:db8::1',OPS_PILOT_SHARED_SECRET:secret,OPERATIONS_API:{fetch:async r=>{assert.equal(r.headers.get('X-Lynx-Ops-Internal'),secret);assert.equal(r.headers.get('Cookie'),null);return Response.json({ok:true})}}}
const req=(p,ip='203.0.113.10')=>new Request('https://lynx.example'+p,{headers:{'CF-Connecting-IP':ip}})
test('route and network gate fail closed',()=>{
 assert.equal(isOperationsPath('/api/operations/sheets'),true)
 assert.equal(isOperationsPath('/api/other'),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),env),true)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),env),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),{...env,OPS_PILOT_ALLOWED_IPS:''}),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets'),{...env,OPS_PILOT_ENABLED:'false'}),false)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),{...env,OPS_PILOT_ENABLED:undefined,OPS_PILOT_ALLOWED_IPS:'',OPS_TEMP_OPEN_MODE:'true'}),true)
 assert.equal(operationsPilotAllowed(req('/api/operations/sheets','1.2.3.4'),{...env,OPS_PILOT_ENABLED:undefined,OPS_PILOT_ALLOWED_IPS:'',OPS_TEMP_OPEN_MODE:'false'}),false)
})
test('private backend forwarding and method rules',async()=>{
 const a=await handleOperationsRequest(req('/api/operations/sheets'),env)
 assert.equal(a.status,200);assert.equal((await a.json()).ok,true)
 assert.equal(a.headers.get('X-Lynx-Ops-Internal'),null)
 assert.equal((await handleOperationsRequest(req('/api/operations/sheets','1.2.3.4'),env)).status,403)
 assert.equal((await handleOperationsRequest(req('/api/operations/sheets/all'),env)).status,404)
 assert.equal((await handleOperationsRequest(req('/api/operations/accounts'),{...env,OPS_PILOT_SHARED_SECRET:''})).status,503)
})
test('read-only boundary rejects all operations edits regardless of origin or payload',async()=>{
 const u='https://lynx.example/api/operations/accounts/acct_acro'
 const calls=[]
 const noWrites={...env,OPERATIONS_API:{fetch:async r=>{calls.push(r);return Response.json({ok:true})}}}
 for(const headers of [
  {'CF-Connecting-IP':'203.0.113.10',Origin:'https://other.example','Content-Type':'application/json'},
  {'CF-Connecting-IP':'203.0.113.10',Origin:'https://lynx.example','Content-Type':'application/json'},
  {'CF-Connecting-IP':'203.0.113.10'},
 ]) {
  const r=await handleOperationsRequest(new Request(u,{method:'PATCH',headers}),noWrites)
  assert.equal(r.status,405)
  assert.match((await r.json()).error,/read.only/i)
 }
 for(const method of ['POST','PUT','DELETE']){
  const r=await handleOperationsRequest(new Request('https://lynx.example/api/operations/accounts',{method,headers:{'CF-Connecting-IP':'203.0.113.10'}}),noWrites)
  assert.equal(r.status,405)
 }
 assert.equal(calls.length,0)
})
