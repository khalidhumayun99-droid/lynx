import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {readStoryTargets,saveStoryTarget} from './story-targets.ts'
import {handlePrototype} from './prototype.ts'
test('monthly targets are versioned, canonical, CAS guarded, and use qualifying achievement dates',async()=>{
 const sqlite=new DatabaseSync(':memory:')
 try{
  sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,account_key TEXT,display_name TEXT,operational_active INTEGER); CREATE TABLE user_registry(user_id INTEGER PRIMARY KEY); CREATE TABLE qbo_records(id INTEGER PRIMARY KEY,client_id INTEGER,qbo TEXT,account TEXT,company_name TEXT,refresh_run_id TEXT,workflow_source_channel_id TEXT,record_type TEXT,is_approved INTEGER,achievement_date TEXT,booked_date TEXT); INSERT INTO client_registry VALUES(1,'example','Example',1),(2,'former','Former',0),(3,'TEST Manufacturing','Test',1),(4,'other','Other',1); INSERT INTO user_registry VALUES(10);")
  sqlite.exec(readFileSync(new URL('../../../migrations/lynx-story-client-qbo-targets-20261202.sql',import.meta.url),'utf8'))
  sqlite.exec("INSERT INTO qbo_records VALUES(11,1,'Meeting','Example','Prospect','QFR',NULL,'Meeting',1,'2026-12-01','2026-11-29'),(12,1,'Meeting','Example','Prospect','QFR',NULL,'Meeting',0,'2026-12-01','2026-12-01'),(13,1,'RFQ','Example','Prospect','QFR',NULL,'NonMeeting',0,'2026-12-02','2026-12-02'),(14,1,'NDA','Example','Prospect','QFR',NULL,'NonMeeting',0,'2026-12-03','2026-12-02'),(15,1,'Meeting','Example','test','QFR',NULL,'Meeting',1,'2026-12-01','2026-12-01'),(16,NULL,'RFQ','Example','Prospect','QFR',NULL,'NonMeeting',0,'2026-12-02','2026-12-02'),(17,1,'RFQ','Example','Prospect','CHUCK_SLACK','C0CGFMA9E4E','NonMeeting',0,'2026-12-02','2026-12-02')")
  const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {async all(){return {results:stmt.all(...args)}},async first(){return stmt.get(...args)||null},async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}}}}}}
  const actor={userId:10,memberId:'test-only',isOwner:false},input={clientId:1,month:'2026-12',targetQbos:8,expectedVersion:0,reason:'Monthly agreed objective'}
  const read=()=>readStoryTargets(db,'2026-12','2026-12-02')
  let v=await read();assert.equal(v.status,200);assert.equal(v.body.clients.length,2);assert.equal(v.body.clients[0].actual,2);assert.equal(v.body.clients[0].target_qbos,null)
  assert.equal((await saveStoryTarget(db,actor,{...input,clientId:2})).status,404)
  assert.equal((await saveStoryTarget(db,actor,{...input,targetQbos:-1})).status,400)
  assert.equal((await saveStoryTarget(db,actor,{...input,actor:99})).status,400)
  assert.equal((await saveStoryTarget(db,actor,input)).status,200)
  assert.equal((await saveStoryTarget(db,actor,input)).status,409)
  v=await read();assert.equal(v.body.clients[0].target_qbos,8);assert.equal(v.body.clients[0].actual,2);assert.equal(v.body.clients[0].version,1)
  assert.equal((await saveStoryTarget(db,actor,{...input,targetQbos:null,expectedVersion:1,reason:'Withdraw target'})).status,200)
  v=await read();assert.equal(v.body.clients[0].target_qbos,null);assert.equal(v.body.clients[0].version,2)
  assert.deepEqual(sqlite.prepare('SELECT version,target_qbos,changed_by_user_id FROM story_client_qbo_target_versions ORDER BY version').all().map(x=>[x.version,x.target_qbos,x.changed_by_user_id]),[[1,8,10],[2,null,10]])
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM qbo_records').get().n,7)
  assert.equal((await readStoryTargets(db,'2026-13','2026-12-02')).status,400)
  assert.equal((await readStoryTargets(db,'2027-01','2026-12-02')).body.clients[0].actual,0)
 }finally{sqlite.close()}
})
test('target reads require OTP and the existing prototype API remains read-only',async()=>{
 assert.equal((await handlePrototype(new Request('https://lynx.example/api/prototype/client-targets'),{})).status,401)
 assert.equal((await handlePrototype(new Request('https://lynx.example/api/prototype/client-targets',{method:'POST'}),{})).status,405)
 const gate=readFileSync(new URL('../lynx-otp/gateway.ts',import.meta.url),'utf8')
 assert.match(gate,/const planWrite=path\.endsWith\('\/cell'\)\|\|path\.endsWith\('\/client-target'\)/)
 assert.match(gate,/if\(planWrite&&!fresh\)/)
 assert.match(gate,/const actor=await authorizeSdrtl[\s\S]*?if\(!actor\)return reply[\s\S]*?await saveStoryTarget\(db,actor,input\)/)
})
