import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {parseResearchQuery,researchClientScope,researchRegisterQuery,canUseResearchRegister,RESEARCH_PAGE_SIZE} from './campaign-research.ts';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,display_name TEXT,account_key TEXT,operational_active INTEGER);
 CREATE TABLE user_registry(user_id INTEGER PRIMARY KEY,display_name TEXT,primary_role_code TEXT,operational_active INTEGER);
 CREATE TABLE v_client_team_assignment_rows(client_id INTEGER,user_id INTEGER,responsibility TEXT,effective_to_utc TEXT,evidence_status TEXT);
 CREATE TABLE user_reporting_lines(user_id INTEGER,manager_user_id INTEGER,relation_scope TEXT,effective_to_utc TEXT,evidence_status TEXT);
 CREATE TABLE campaign_records(record_id TEXT PRIMARY KEY,campaign_id TEXT,client_id INTEGER,record_type TEXT,title TEXT,status TEXT,owner_user_id INTEGER,due_date TEXT,payload_json TEXT,created_at_utc TEXT);
 INSERT INTO client_registry VALUES(2001,'Alpha','alpha',1),(2002,'Beta','beta',1),(2003,'Gamma','gamma',0),(2004,'Delta','delta',1),(2005,'Epsilon','epsilon',1),(2006,'Zeta','zeta',1);
 INSERT INTO user_registry VALUES(1,'COE','COE',1),(2,'COE ATL','COE_ATL',1),(3,'COE TL','COE_TL',1),(4,'Other COE','COE',1),(5,'PM','PM',1),(6,'ATL','ATL',1),(7,'Inactive COE','COE',0),(8,'Other COE ATL','COE_ATL',1);
 INSERT INTO v_client_team_assignment_rows VALUES(2001,1,'COE',NULL,'VERIFIED_EFFECTIVE_DATE'),(2002,4,'COE',NULL,'CURRENT_SOURCE_ONLY'),(2002,1,'COE','2026-12-01','VERIFIED_EFFECTIVE_DATE'),(2003,1,'COE',NULL,'VERIFIED_EFFECTIVE_DATE'),(2004,1,'COE',NULL,'CONFLICT_REVIEW'),(2005,5,'COE',NULL,'CURRENT_SOURCE_ONLY'),(2006,1,'COE',NULL,'CURRENT_SOURCE_ONLY'),(2006,7,'COE',NULL,'CURRENT_SOURCE_ONLY');
 INSERT INTO user_reporting_lines VALUES(1,2,'ORG_MANAGER',NULL,'CURRENT_SOURCE_ONLY'),(2,3,'ORG_MANAGER',NULL,'CURRENT_SOURCE_ONLY'),(4,8,'ORG_MANAGER',NULL,'CURRENT_SOURCE_ONLY');`);
 const add=(id,client,status='DRAFT',simulation=false,research='PENDING',review='PENDING')=>{
  const insert=db.prepare('INSERT INTO campaign_records VALUES(?,?,?,?,?,?,?,?,?,?)');
  insert.run(id,id,client,'CAMPAIGN','Research '+id,status,5,'2026-12-21',JSON.stringify({simulation}),'2026-12-08T00:00:00Z');
  insert.run(id+':TASK:LIST-01',id,client,'TASK','Research',research,1,'2026-12-14','{}','2026-12-08T00:00:00Z');
  insert.run(id+':TASK:LIST-02',id,client,'TASK','Review',review,6,'2026-12-16','{}','2026-12-08T00:00:00Z');
 };
 for(let i=1;i<=63;i++)add('2001-01-12-2026-'+String(i).padStart(2,'0'),2001);
 add('2001-02-12-2026',2001,'ARCHIVED');add('2001-03-12-2026',2001,'DRAFT',true);add('2001-04-12-2026',2001,'CLOSED');add('2001-05-12-2026',2001,'LIVE',false,'COMPLETED','COMPLETED');
 add('2002-01-12-2026',2002);add('2003-01-12-2026',2003);add('2004-01-12-2026',2004);
 return db;
}
const actor=(role,user_id)=>({role,user_id});
const scope=(db,a,own=false)=>{const s=researchClientScope(a,own);return db.prepare(s.sql+' ORDER BY 1').all(...s.params).map(x=>x.client_id)};
test('COE access depends on current valid assignments and unambiguous verified reporting lines, not historical task ownership',()=>{
 const db=fixture();try{
  assert.deepEqual(scope(db,actor('coe',1)),[2001]);
  assert.deepEqual(scope(db,actor('coe_atl',2)),[2001]);
  assert.deepEqual(scope(db,actor('coe_tl',3)),[2001]);
  assert.deepEqual(scope(db,actor('coe_atl',2),true),[]);
  assert.deepEqual(scope(db,actor('coe',4)),[2002]);
  assert.deepEqual(scope(db,actor('coe',5)),[]);
  assert.deepEqual(scope(db,actor('pm',5)),[]);
  assert.deepEqual(scope(db,actor('super_admin',5)),[2001,2002,2003,2004,2005,2006]);
  db.exec("INSERT INTO user_reporting_lines VALUES(1,8,'ORG_MANAGER',NULL,'CURRENT_SOURCE_ONLY')");
  assert.deepEqual(scope(db,actor('coe_atl',2)),[]);
  assert.deepEqual(scope(db,actor('coe_tl',3)),[]);
  assert.deepEqual(scope(db,actor('coe',1)),[2001]);
  db.exec("UPDATE v_client_team_assignment_rows SET user_id=4 WHERE client_id=2001");
  assert.deepEqual(scope(db,actor('coe',1)),[]);
  assert.deepEqual(scope(db,actor('coe',4)),[2001,2002]);
 }finally{db.close()}
});
test('research register is complete via pagination; work filters exclude completed handoffs, archive and simulations; admin retains history',()=>{
 const db=fixture();try{
  const query=(a,params='')=>{const q=parseResearchQuery(new URLSearchParams(params));assert.ok(q);const s=researchRegisterQuery(a,q);return {rows:db.prepare(s.sql).all(...s.params),total:db.prepare(s.countSql).get(...s.countParams).total}};
  const coe=actor('coe',1),admin=actor('super_admin',5);
  const first=query(coe,'status=work');assert.equal(first.total,63);assert.equal(first.rows.length,RESEARCH_PAGE_SIZE+1);
  assert.equal(first.rows[0].research_owner,'COE');assert.equal(first.rows[0].review_owner,'ATL');
  const after=first.rows[RESEARCH_PAGE_SIZE-1].campaign_id,second=query(coe,'status=work&after='+after);
  assert.equal(second.rows.length,3);assert.equal(second.total,63);
  assert.ok(second.rows.every(x=>x.campaign_id>after));
  assert.equal(query(coe).total,65);assert.equal(query(coe,'status=archived').total,0);assert.equal(query(coe,'status=simulation').total,0);
  assert.equal(query(coe,'clientId=2002').total,0);
  assert.equal(query(admin).total,70);
  assert.equal(query(admin,'status=archived').total,1);
  assert.equal(query(admin,'status=simulation').total,1);
  assert.equal(query(admin,'clientId=2003').rows[0].client_active,0);
  assert.equal(query(admin,'q=Alpha').total,67);
 }finally{db.close()}
});
test('research filter and role boundaries reject malformed input',()=>{
 for(const query of ['clientId=0','clientId=1e3','after=bad','status=anything','role=super_admin','q=a&q=b'])assert.equal(parseResearchQuery(new URLSearchParams(query)),null);
 for(const role of ['sdr','atl','tl','apm','pm','management','unknown'])assert.equal(canUseResearchRegister(role),false);
 for(const role of ['coe','coe_atl','coe_tl','super_admin'])assert.equal(canUseResearchRegister(role),true);
});
