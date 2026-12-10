import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {campaignClientRegisterQuery,campaignVisibility,campaignBaseId,campaignCandidate,dateShift,storagePrefix,weekOfMonthMonday,taskTransition,CAMPAIGN_TASKS,defaultCampaignTaskOwner} from './campaign-core.ts';

test('numeric campaign ID uses Monday-start IST week of month',()=>{
 // Nov 27 2026 is Friday in the fifth Monday-start calendar week.
 assert.equal(campaignBaseId(2006,new Date('2026-11-27T10:00:00Z')),'2006-05-11-2026');
 // Boundary crosses midnight in Asia/Kolkata on Nov 1.
 assert.equal(campaignBaseId(2006,new Date('2026-10-31T19:00:00Z')),'2006-01-11-2026');
 assert.equal(weekOfMonthMonday(2026,8,31),6);
});
test('second same-client weekly campaign is a separate numeric ID and R2 prefix',()=>{
 assert.equal(campaignCandidate('2006-05-11-2026',1),'2006-05-11-2026');
 assert.equal(campaignCandidate('2006-05-11-2026',2),'2006-05-11-2026-02');
 assert.equal(storagePrefix(2006,'2006-05-11-2026'),'clients/2006/2006-05-11-2026/');
 assert.equal(storagePrefix(2006,'2006-05-11-2026-02'),'clients/2006/2006-05-11-2026-02/');
 assert.throws(()=>storagePrefix(2007,'2006-05-11-2026'));
});
test('campaign task dates are deterministic and fixed-length',()=>{
 assert.equal(CAMPAIGN_TASKS.length,10);
 assert.equal(new Set(CAMPAIGN_TASKS.map(t=>t.code)).size,10);
 assert.equal(dateShift('2026-12-03',-7),'2026-11-26');
 assert.equal(dateShift('2026-12-03',21),'2026-12-24');
 assert.throws(()=>dateShift('2026-02-29',4));
});
test('completed tasks need an explicit reason to reopen',()=>{
 assert.equal(taskTransition('COMPLETED','IN_PROGRESS','Correct evidence'),true);
 assert.equal(taskTransition('COMPLETED','IN_PROGRESS',''),false);
 assert.equal(taskTransition('COMPLETED','COMPLETED','anything'),false);
 assert.equal(taskTransition('BLOCKED','COMPLETED',''),false);
});


test('client campaign register aggregates beyond 200, preserves scope, and excludes nonoperational workload',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,display_name TEXT,account_key TEXT,operational_active INTEGER); CREATE TABLE campaign_records(record_id TEXT PRIMARY KEY,campaign_id TEXT,client_id INTEGER,record_type TEXT,status TEXT,owner_user_id INTEGER,due_date TEXT,payload_json TEXT); INSERT INTO client_registry VALUES(1,'Alpha','alpha',1),(2,'Beta','beta',1),(3,'Zero','zero',1),(4,'Other','other',1)");
  const insert=db.prepare('INSERT INTO campaign_records VALUES(?,?,?,?,?,?,?,?)');
  for(let i=1;i<=205;i++){
   insert.run('c'+i,'c'+i,1,'CAMPAIGN',i===1?'LIVE':'DRAFT',9,null,'{}');
   insert.run('t'+i,'c'+i,1,'TASK',i===1?'COMPLETED':'PENDING',i===2?null:7,'2026-12-01','{}');
  }
  for(const [id,status,payload] of [['closed','CLOSED','{}'],['archived','ARCHIVED','{}'],['sim','DRAFT','{"simulation":true}']]){
   insert.run(id,id,1,'CAMPAIGN',status,7,null,payload);
   insert.run(id+'-task',id,1,'TASK','BLOCKED',null,'2026-01-01','{}');
  }
  insert.run('owned','owned',2,'CAMPAIGN','PLANNING',7,null,'{}');
  insert.run('owned-task','owned',2,'TASK','BLOCKED',7,'2026-12-05','{}');
  insert.run('other','other',4,'CAMPAIGN','LIVE',8,null,'{}');
  insert.run('other-task','other',4,'TASK','PENDING',8,null,'{}');
  const query=(role,user_id,ids)=>{const q=campaignClientRegisterQuery({role,user_id},ids,'2026-12-04');return db.prepare(q.sql).all(...q.params)};
  const ordinary=query('apm',7,[1,3]);
  assert.deepEqual(ordinary.map(r=>r.client_id),[1,2,3]);
  assert.deepEqual({...ordinary[0]},{client_id:1,client_name:'Alpha',open_campaigns:205,live_campaigns:1,draft_campaigns:204,other_campaigns:0,closed_campaigns:1,archived_campaigns:0,simulations:0,total_tasks:205,completed_tasks:1,pending_tasks:204,blocked_tasks:0,overdue_tasks:204,unassigned_tasks:1,my_open_tasks:203});
  assert.equal(ordinary[1].blocked_tasks,1);assert.equal(ordinary[1].overdue_tasks,0);assert.equal(ordinary[2].total_tasks,0);
  const pm=query('pm',99,[1,2,3,4]);
  for(const role of ['atl','tl'])assert.deepEqual(query(role,99,[1,2,3,4]),pm);
  assert.equal(pm.length,4);
  assert.equal(pm.find(r=>r.client_id===4).open_campaigns,1);
  assert.equal(pm.find(r=>r.client_id===3).open_campaigns,0);
  assert.equal(pm.find(r=>r.client_id===1).simulations,0);
  assert.equal(pm.find(r=>r.client_id===1).archived_campaigns,0);
  assert.equal(pm.find(r=>r.client_id===1).closed_campaigns,1);
  const admin=query('super_admin',9,[1,2,3,4]);
  assert.equal(admin.length,4);assert.equal(admin[0].simulations,1);assert.equal(admin[0].archived_campaigns,1);assert.equal(admin[0].pending_tasks,204);
  assert.deepEqual(query('coe',99,[]),[]);
  assert.throws(()=>campaignClientRegisterQuery({role:'atl',user_id:7},[1],'not-a-date'));
  assert.equal(campaignVisibility({role:'super_admin',user_id:7},[]).sql,'1=1');
 }finally{db.close()}
});

test('creator owns campaign tasks, ATL falls back to creator, COE never falls back',()=>{
 assert.equal(defaultCampaignTaskOwner('OWNER',7,2,4),7);
 assert.equal(defaultCampaignTaskOwner('ATL',7,2,4),2);
 assert.equal(defaultCampaignTaskOwner('ATL',7,null,4),7);
 assert.equal(defaultCampaignTaskOwner('COE',7,null,null),null);
 assert.equal(defaultCampaignTaskOwner('COE',7,2,4),4);
});
