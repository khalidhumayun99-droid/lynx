import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {allocationRateLimit,allocationWriteNonce,savePatch} from './call-allocation-api.ts'
const origin='https://lynx.example.test',url=origin+'/api/lynx-call-allocation',hash='fixture-verified-session-hash'
const schema=readFileSync(new URL('../../../operations/schema-plans/sdr-call-allocation-20261210.sql',import.meta.url),'utf8')
const request=patch=>new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(patch)})
function fixture(){
 const sql=new DatabaseSync(':memory:')
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,operational_active INTEGER,account_key TEXT); CREATE TABLE user_registry(user_id INTEGER PRIMARY KEY,slack_member_id TEXT,operational_active INTEGER,operational_team TEXT,primary_role_code TEXT); CREATE TABLE org_people(member_id TEXT,active INTEGER,team TEXT,role TEXT); CREATE TABLE user_reporting_lines(user_id INTEGER,manager_user_id INTEGER,relation_scope TEXT,effective_to_utc TEXT,evidence_status TEXT); CREATE TABLE client_team_assignments(client_id INTEGER,atl_id INTEGER); CREATE TABLE lynx_otp_sessions(public_id TEXT,token_hash TEXT,revoked_ms INTEGER); CREATE TABLE lynx_otp_identities(public_id TEXT,slack_member_id TEXT,active INTEGER,verified_at_utc TEXT); CREATE TABLE lynx_admin_full_grants(public_id TEXT,revoked_at_utc TEXT); INSERT INTO user_registry VALUES(1,'S',1,'SDR','SDR'),(2,'A',1,'SDR','ATL'),(3,'T',1,'SDR','TL'); INSERT INTO org_people VALUES('S',1,'SDR','SDR'),('A',1,'SDR','ATL'),('T',1,'SDR','TL'); INSERT INTO user_reporting_lines VALUES(1,2,'SDR_ATL',NULL,'CURRENT'),(2,3,'ATL_TL',NULL,'CURRENT'); INSERT INTO client_registry VALUES(31,1,'alpha'),(32,1,'beta'); INSERT INTO client_team_assignments VALUES(31,2),(32,2); INSERT INTO lynx_otp_sessions VALUES('identity','fixture-verified-session-hash',NULL); INSERT INTO lynx_otp_identities VALUES('identity','T',1,'2026-12-10');")
 sql.exec(schema)
 sql.exec("INSERT INTO sdr_call_allocation(id,client_id,atl_id,target_calls,current_allocation,version) VALUES(31,31,2,100,'{\"1\":25}',1)")
 let beforeBatch=null,batches=0
 const statement=(query,args=[])=>({bind:(...next)=>statement(query,next),all:async()=>({success:true,results:sql.prepare(query).all(...args)}),_run:()=>({success:true,meta:{changes:Number(sql.prepare(query).run(...args).changes)}})})
 const db={prepare:q=>statement(q),batch:async stmts=>{batches++;if(beforeBatch){const f=beforeBatch;beforeBatch=null;await f()}sql.exec('BEGIN');try{const r=stmts.map(s=>s._run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}}
 const row=id=>sql.prepare('SELECT * FROM sdr_call_allocation WHERE id=?').get(id)
 function context(){
  const config=row(0),records=new Map(sql.prepare('SELECT * FROM sdr_call_allocation').all().map(x=>[x.id,x])),standard=config.default_sdr_capacity,sdrCaps=JSON.parse(config.sdr_capacity),atlCaps=JSON.parse(config.atl_capacity)
  const scope={atls:[2],sdrs:[1],ids:[1,2,3],sdrAtl:{'1':2}},directory=[{user_id:1,display_name:'SDR',memberId:'S',role:'SDR'},{user_id:2,display_name:'ATL',memberId:'A',role:'ATL'},{user_id:3,display_name:'TL',memberId:'T',role:'TL'}],clients=[{id:31,name:'Alpha',atlId:2},{id:32,name:'Beta',atlId:2}]
  const accounts=clients.map(c=>{const r=records.get(c.id);return {id:c.id,name:c.name,cluster:2,target:r?.target_calls??null,alloc:JSON.parse(r?.current_allocation??'{}'),version:r?.version??0,editable:true,stored:!!r}})
  const plan={ok:true,version:config.version,standard,role:'TL',canEdit:true,canSetDefault:true,warnings:[],clusters:[{id:2,name:'ATL',override:atlCaps['2']??null,incoming:0,outgoing:0}],people:[{id:1,name:'SDR',home:2,capacity:sdrCaps['1']??standard,override:sdrCaps['1']??null,outsideAssigned:0,external:[]}],accounts:accounts.map(({stored,...a})=>a)}
  return {db,hash,role:'TL',actor:3,manager:3,owner:false,scope,directory,home:new Map([[1,2]]),clients,records,config,standard,sdrCaps,atlCaps,accounts,plan,unassigned:[]}
 }
 return {sql,row,context,batchCount:()=>batches,hook:f=>{beforeBatch=f}}
}
const patch={expectedVersion:0,clients:[{clientId:31,atlId:2,target:100,alloc:{'1':525}},{clientId:32,atlId:2,target:300,alloc:{'1':75}}],sdrCapacity:{'1':800}}
test('one verified atomic save returns canonical projection and identical retry does not duplicate history',async()=>{
 const f=fixture();try{
  const response=await savePatch(f.context(),request(patch));assert.equal(response.status,200);const saved=await response.json()
  assert.equal(saved.version,1);assert.equal(saved.plan.version,1);assert.equal(saved.plan.accounts[0].alloc['1'],525);assert.equal(saved.plan.accounts[1].alloc['1'],75);assert.equal(saved.plan.people[0].capacity,800)
  assert.equal(f.batchCount(),1);assert.equal(JSON.parse(f.row(31).allocation_history).length,1);assert.equal(JSON.parse(f.row(0).capacity_history).length,1)
  const before=[f.row(0),f.row(31),f.row(32)]
  const replay=await savePatch(f.context(),request(patch));assert.equal(replay.status,200);assert.equal((await replay.json()).already,true)
  assert.equal(f.batchCount(),1);assert.deepEqual([f.row(0),f.row(31),f.row(32)],before)
  const conflict=await savePatch(f.context(),request({...patch,sdrCapacity:{'1':999}}));assert.equal(conflict.status,409);assert.deepEqual([f.row(0),f.row(31),f.row(32)],before)
 }finally{f.sql.close()}
})
test('a concurrent identical write with stale config cannot alter the successful attempt or its audit',async()=>{
 const f=fixture();try{
  const stale=f.context();let first
  f.hook(async()=>{const response=await savePatch(f.context(),request(patch));assert.equal(response.status,200);first=[f.row(0),f.row(31),f.row(32)]})
  const result=await savePatch(stale,request(patch));assert.equal(result.status,409)
  assert.deepEqual([f.row(0),f.row(31),f.row(32)],first);assert.equal(JSON.parse(f.row(31).allocation_history).length,1)
 }finally{f.sql.close()}
})
test('atomic failure and revoked session leave all allocation records untouched',async()=>{
 const f=fixture();try{
  const before=[f.row(0),f.row(31),f.row(32)]
  f.sql.exec("CREATE TRIGGER fail_second BEFORE INSERT ON sdr_call_allocation WHEN NEW.id=32 BEGIN SELECT RAISE(ABORT,'fixture failure'); END")
  await assert.rejects(()=>savePatch(f.context(),request(patch)),/fixture failure/)
  assert.deepEqual([f.row(0),f.row(31),f.row(32)],before)
  f.sql.exec('DROP TRIGGER fail_second');const ctx=f.context();f.sql.exec('UPDATE lynx_otp_sessions SET revoked_ms=1')
  const denied=await savePatch(ctx,request(patch));assert.equal(denied.status,409);assert.deepEqual([f.row(0),f.row(31),f.row(32)],before)
 }finally{f.sql.close()}
})
test('allocation rate limiter is distinct by operation; 429 includes retry-after; OTP is not used when dedicated limiter exists',async()=>{
 const keys=[];let otpCalls=0
 const env={LYNX_ALLOCATION_RATE_LIMITER:{limit:async({key})=>{keys.push(key);return {success:!key.includes(':write:')}}},LYNX_OTP_RATE_LIMITER:{limit:async()=>{otpCalls++;return {success:true}}}}
 assert.equal(await allocationRateLimit(new Request(url),env,hash),null)
 assert.equal(await allocationRateLimit(new Request(url+'?view=performance'),env,hash),null)
 const blocked=await allocationRateLimit(request(patch),env,hash);assert.equal(blocked.status,429);assert.equal(blocked.headers.get('Retry-After'),'60');assert.equal(otpCalls,0);assert.equal(new Set(keys).size,3)
 assert.equal((await allocationRateLimit(new Request(url),{},hash)).status,503)
 assert.notEqual(await allocationWriteNonce(3,3,false,patch),await allocationWriteNonce(4,3,false,patch))
})
