import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createCycle,extendCycle,cycleRecordId} from './campaign-schedule-v2.ts';
import {cyclePayload,readOwnerSchedule,ownerSnapshotGuard,commitOwnerForecast} from './campaign-schedule-store-v2.ts';
const migration=readFileSync(new URL('../../../migrations/lynx-campaign-records-20261127.sql',import.meta.url),'utf8');
const base={campaignId:'2001-01-12-2026',clientId:2001,cycleNumber:1,coeId:101,atlId:201,pmId:301,createdAtUtc:'2026-12-07T03:00:00Z',startDate:'2026-12-07',durationWeeks:2,strategyVersion:1};
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,operational_active INTEGER); CREATE TABLE user_registry(user_id INTEGER PRIMARY KEY); INSERT INTO client_registry VALUES(2001,1),(2002,1),(2003,1),(2004,1),(2005,1); INSERT INTO user_registry VALUES(101),(102),(201),(301);");
 sql.exec(migration);
 const add=(c,{legacy=false,simulation=false,status='DRAFT'}={})=>{
  const id=cycleRecordId(c),kind=c.cycleNumber===1?'CAMPAIGN':'DOCUMENT';
  sql.prepare("INSERT INTO campaign_records(record_id,campaign_id,client_id,record_type,title,owner_user_id,status,payload_json,created_by_user_id) VALUES(?,?,?,?,?,?,?,?,?)").run(id,c.campaignId,c.clientId,kind,'Fixture',301,status,legacy?JSON.stringify({objective:'Legacy untouched',simulation}):cyclePayload(c,{objective:'Preserved brief',simulation}),301);
 };
 const statement=(query,args=[])=>({bind:(...next)=>statement(query,next),all:async()=>({success:true,results:sql.prepare(query).all(...args)}),_run:()=>({meta:{changes:Number(sql.prepare(query).run(...args).changes)}})});
 let hook=null;
 const db={prepare:query=>statement(query),batch:async statements=>{if(hook){const fn=hook;hook=null;fn()}sql.exec('BEGIN');try{const results=statements.map(s=>s._run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const read=id=>sql.prepare('SELECT * FROM campaign_records WHERE record_id=?').get(id);
 const events=()=>sql.prepare("SELECT * FROM campaign_records WHERE record_type='EVENT' ORDER BY record_id").all();
 return {sql,db,add,read,events,beforeBatch:fn=>hook=fn};
}
const cycle=(id=2001,extra={})=>createCycle({...base,campaignId:id+'-01-12-2026',clientId:id,...extra});
const request=(extra={})=>({actorId:301,requestId:crypto.randomUUID(),reason:'Recalculate verified workload',today:'2026-12-07',...extra});
test('existing 14-column table stores one root and extensions without schema change or legacy backfill',async()=>{
 const f=fixture();try{
  const a=cycle(),b=cycle(2002,{createdAtUtc:'2026-12-07T03:01:00Z'}),ext=extendCycle(a,{createdAtUtc:'2026-12-07T04:00:00Z',startDate:'2026-12-21',durationWeeks:2});
  f.add(a);f.add(b);f.add(ext);f.add(cycle(2003),{legacy:true});f.add(cycle(2004),{simulation:true});f.add(cycle(2005,{coeId:102}));
  const legacy=f.read('2003-01-12-2026');
  const snap=await readOwnerSchedule(f.db,101);
  assert.equal(snap.cycles.length,3);assert.equal((await readOwnerSchedule(f.db,101,true)).cycles.length,1);
  const guard=ownerSnapshotGuard(snap);assert.equal(f.sql.prepare('SELECT '+guard.sql+' AS valid').get(...guard.params).valid,1);
  const r=await commitOwnerForecast(f.db,snap,request());
  assert.equal(r.applied,true);assert.equal(r.changed,3);assert.equal(f.events().length,3);
  assert.equal(JSON.parse(f.read(a.campaignId).payload_json).objective,'Preserved brief');
  assert.equal(JSON.parse(f.read(a.campaignId).payload_json).scheduleV2.deliveries[0].forecastDue.date,'2026-12-07');
  assert.equal(JSON.parse(f.read(b.campaignId).payload_json).scheduleV2.deliveries[0].forecastDue.date,'2026-12-08');
  assert.deepEqual(f.read(legacy.record_id),legacy);
  assert.equal(f.sql.prepare('PRAGMA table_info(campaign_records)').all().length,14);
  assert.throws(()=>f.sql.prepare("UPDATE campaign_records SET title='rewrite' WHERE record_type='EVENT'").run(),/immutable/i);
  assert.equal((await commitOwnerForecast(f.db,await readOwnerSchedule(f.db,101),request())).changed,0);
 }finally{f.sql.close()}
});
test('concurrent campaign creation invalidates whole portfolio snapshot with no partial writes',async()=>{
 const f=fixture();try{
  const a=cycle(),b=cycle(2002);f.add(a);f.add(b);
  const snap=await readOwnerSchedule(f.db,101);
  f.beforeBatch(()=>f.add(cycle(2003)));
  const r=await commitOwnerForecast(f.db,snap,request());
  assert.equal(r.applied,false);assert.equal(r.changed,0);assert.equal(f.events().length,0);
  assert.equal(f.read(a.campaignId).record_version,0);assert.equal(f.read(b.campaignId).record_version,0);
  const retry=await commitOwnerForecast(f.db,await readOwnerSchedule(f.db,101),request());
  assert.equal(retry.changed,3);
 }finally{f.sql.close()}
});
test('concurrent parent strategy change invalidates extension forecast; no stale audit or writes',async()=>{
 const f=fixture();try{
  const a=cycle(),ext=extendCycle(a,{createdAtUtc:'2026-12-07T04:00:00Z',startDate:'2026-12-21',durationWeeks:2});
  f.add(a);f.add(ext);
  const snap=await readOwnerSchedule(f.db,101);
  f.beforeBatch(()=>f.sql.prepare("UPDATE campaign_records SET record_version=record_version+1 WHERE record_id=?").run(a.campaignId));
  assert.equal((await commitOwnerForecast(f.db,snap,request())).applied,false);
  assert.equal(f.events().length,0);assert.equal(f.read(cycleRecordId(ext)).record_version,0);
 }finally{f.sql.close()}
});
test('oversized cycle payload fails before writing a record',()=>{
 assert.throws(()=>cyclePayload(cycle(),{large:'x'.repeat(65536)}),/JSON limit/);
});
