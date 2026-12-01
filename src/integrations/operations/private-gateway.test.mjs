import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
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

test('Operations visibility is restricted to precisely five verified org roles',()=>{
 for(const role of ['coe_atl','coe_tl','atl','tl','pm'])
  assert.equal(isAuthorizedOperationsRole(role),true,role)
 for(const role of [null,'sdr','coe','apm','management','admin','super_admin',''])
  assert.equal(isAuthorizedOperationsRole(role),false,String(role))
})


test('active verified PM can read every Ops endpoint but cannot edit; APM, inactive and revoked sessions cannot read',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE lynx_otp_sessions(token_hash TEXT PRIMARY KEY,public_id TEXT,revoked_ms INTEGER,idle_expires_ms INTEGER,absolute_expires_ms INTEGER);CREATE TABLE lynx_otp_identities(public_id TEXT PRIMARY KEY,slack_member_id TEXT,display_name TEXT,role TEXT,active INTEGER);CREATE TABLE org_people(member_id TEXT PRIMARY KEY,role TEXT,active INTEGER)');
  const token='a'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
  db.prepare('INSERT INTO lynx_otp_sessions VALUES(?,?,?,?,?)').run(hash,'synthetic-pm',null,Date.now()+60000,Date.now()+120000);
  db.prepare('INSERT INTO lynx_otp_identities VALUES(?,?,?,?,?)').run('synthetic-pm','U0000000001','Synthetic PM','management',1);
  db.prepare('INSERT INTO org_people VALUES(?,?,?)').run('U0000000001','PM',1);
  let upstream=0;
  const roleEnv={...env,OPS_ROLE_ACCESS_ENABLED:'true',LYNX_SLACK_OTP_ENABLED:'true',LYNX_OTP_HASH_SECRET:'h'.repeat(32),LYNX_OTP_DISPATCH_TOKEN:'d'.repeat(32),CHUCK_OTP_DELIVERY:{fetch:async()=>{throw Error('No OTP dispatch needed')}},LYNX_OTP_RATE_LIMITER:{limit:async()=>({success:true})},injcoedb:{prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)??null}}}}}},OPERATIONS_API:{fetch:async r=>{upstream++;assert.equal(r.method,'GET');assert.equal(r.headers.get('Cookie'),null);assert.equal(r.headers.get('X-Lynx-Ops-Internal'),secret);return Response.json({ok:true})}}};
  const authed=(path,method='GET')=>new Request('https://lynx.example'+path,{method,headers:{Cookie:'__Host-lynx-otp='+token,Origin:'https://lynx.example','Content-Type':'application/json'}});
  const paths=['/api/operations/accounts','/api/operations/summary','/api/operations/sheets','/api/operations/verifications'];
  for(const path of paths)assert.equal((await handleOperationsRequest(authed(path),roleEnv)).status,200,path);
  assert.equal(upstream,4);
  for(const path of ['/api/operations/accounts/2001','/api/operations/sheets/12345678-1234-1234-1234-123456789abc'])assert.equal((await handleOperationsRequest(authed(path,'PATCH'),roleEnv)).status,403,path);
  db.exec("UPDATE org_people SET role='APM'");
  assert.equal((await handleOperationsRequest(authed(paths[0]),roleEnv)).status,403);
  db.exec("UPDATE org_people SET role='PM',active=0");
  assert.equal((await handleOperationsRequest(authed(paths[0]),roleEnv)).status,401);
  db.exec("UPDATE org_people SET active=1; UPDATE lynx_otp_sessions SET revoked_ms=1");
  assert.equal((await handleOperationsRequest(authed(paths[0]),roleEnv)).status,401);
  assert.equal(upstream,4);
 }finally{db.close()}
});
test('both Operations page aliases include PM in the verified OTP route allowlist',()=>{
 const app=readFileSync(new URL('../../App.tsx',import.meta.url),'utf8');
 assert.ok(app.includes("route==='/operations'||route==='/coeops'?['coe_atl','coe_tl','atl','tl','pm']"));
});
