import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {emptyBrief} from './campaign-content.ts';
import {sharedTargetingPmGuard,sharedCampaignTaskGuard,campaignCollaboratorGuard,ownsResponsibility,contentRights,resolveBriefScope,respectsBriefScope,checkpointCodes} from './campaign-collaboration.ts';
test('portfolio read access cannot confer write access to another employee',()=>{
 assert.equal(ownsResponsibility({actorId:1,role:'pm',ownerId:2,responsibility:'OWNER'}),false);
 assert.equal(ownsResponsibility({actorId:1,role:'atl',ownerId:1,responsibility:'ATL'}),true);
 assert.equal(ownsResponsibility({actorId:1,role:'pm',ownerId:1,responsibility:'ATL'}),false);
 assert.equal(ownsResponsibility({actorId:1,role:'coe',ownerId:1,responsibility:'COE'}),true);
 assert.equal(ownsResponsibility({actorId:1,role:'super_admin',ownerId:1,responsibility:'OWNER'}),false);
});
test('objective and targeting are separate authoring responsibilities',()=>{
 const pm=contentRights(new Set(['PLAN-01','CONTENT-01'])),atl=contentRights(new Set(['PLAN-02','CONTENT-02']));
 assert.deepEqual(pm,{brief:true,objective:true,targeting:false,call:false,email:true});
 assert.deepEqual(atl,{brief:true,objective:false,targeting:true,call:true,email:false});
 assert.equal(resolveBriefScope(pm,'targeting'),null);
 assert.equal(resolveBriefScope(atl,undefined),'targeting');
 const b=emptyBrief('2026-12'),x={...b,objective:'Reach OEMs'},y={...b,products:['Aluminum casting']};
 assert.equal(respectsBriefScope(b,x,'objective'),true);
 assert.equal(respectsBriefScope(b,x,'targeting'),false);
 assert.equal(respectsBriefScope(b,y,'targeting'),true);
 assert.equal(respectsBriefScope(b,y,'objective'),false);
 assert.deepEqual(checkpointCodes('CALL_PLAYBOOK',null,false),[]);
 assert.deepEqual(checkpointCodes('CALL_PLAYBOOK',null,true),['CONTENT-02']);
 assert.deepEqual(checkpointCodes('BRIEF','targeting',false),['PLAN-02']);
});

test('shared targeting AM guard is bound to the current verified PM client or campaign strategy owner',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE user_registry(user_id INTEGER,operational_active INTEGER,primary_role_code TEXT);
   CREATE TABLE campaign_records(record_id TEXT,campaign_id TEXT,client_id INTEGER,record_type TEXT,record_version INTEGER,owner_user_id INTEGER,payload_json TEXT);
   CREATE TABLE v_client_team_assignment_rows(client_id INTEGER,responsibility TEXT,effective_to_utc TEXT,evidence_status TEXT,user_id INTEGER);
   INSERT INTO user_registry VALUES(1,1,'PM'),(2,1,'PM'),(3,1,'ATL'),(4,0,'PM'),(5,1,'COE');
   INSERT INTO campaign_records VALUES('c:plan1','c',10,'TASK',0,1,'{"taskCode":"PLAN-01","responsibility":"OWNER"}'),('c:plan2','c',10,'TASK',2,3,'{"taskCode":"PLAN-02","responsibility":"ATL"}');`);
  const input={actorId:1,role:'pm',taskId:'c:plan2',campaignId:'c',clientId:10,taskVersion:2,taskCode:'PLAN-02',responsibility:'ATL'};
  const allowed=(overrides={})=>{const g=sharedTargetingPmGuard({...input,...overrides});return !!g&&!!db.prepare('SELECT 1 AS ok WHERE '+g.sql).get(...g.args)};
  assert.equal(allowed(),true,'Unique recorded strategy owner is the AM fallback');
  assert.equal(allowed({actorId:2}),false,'Portfolio PM does not gain write rights');
  assert.equal(allowed({actorId:3,role:'atl'}),false,'ATL uses its existing assignment guard');
  assert.equal(allowed({actorId:4}),false);
  assert.equal(allowed({actorId:5,role:'coe'}),false);
  assert.equal(allowed({taskCode:'CONTENT-02'}),false);
  assert.equal(allowed({taskVersion:1}),false);
  assert.equal(allowed({clientId:11}),false);
  db.exec("INSERT INTO v_client_team_assignment_rows VALUES(10,'PM',NULL,'VERIFIED',2)");
  assert.equal(allowed(),false,'Current canonical assignment overrides fallback');
  assert.equal(allowed({actorId:2}),true);
  db.exec("INSERT INTO v_client_team_assignment_rows VALUES(10,'PM',NULL,'CONFLICT_REVIEW',1)");
  assert.equal(allowed(),false);assert.equal(allowed({actorId:2}),false);
  db.exec("DELETE FROM v_client_team_assignment_rows; INSERT INTO campaign_records VALUES('duplicate','c',10,'TASK',0,1,'{\"taskCode\":\"PLAN-01\",\"responsibility\":\"OWNER\"}')");
  assert.equal(allowed(),false,'Ambiguous strategy ownership fails closed');
  db.exec("DELETE FROM campaign_records WHERE record_id='duplicate'; INSERT INTO campaign_records VALUES('duplicate','c',10,'TASK',2,3,'{\"taskCode\":\"PLAN-02\",\"responsibility\":\"ATL\"}')");
  assert.equal(allowed(),false,'Duplicate targeting task fails closed');
 }finally{db.close()}
});

test('shared task checks live role, active client, unique task and SDR scope',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE user_registry(user_id INTEGER,operational_active INTEGER,primary_role_code TEXT);
   CREATE TABLE client_registry(client_id INTEGER,operational_active INTEGER);
   CREATE TABLE user_reporting_lines(user_id INTEGER,manager_user_id INTEGER,relation_scope TEXT,effective_to_utc TEXT,evidence_status TEXT);
   CREATE TABLE v_client_team_assignment_rows(client_id INTEGER,user_id INTEGER,responsibility TEXT,effective_to_utc TEXT,evidence_status TEXT);
   CREATE TABLE campaign_records(record_id TEXT,campaign_id TEXT,client_id INTEGER,record_type TEXT,record_version INTEGER,owner_user_id INTEGER,payload_json TEXT,status TEXT);
   INSERT INTO user_registry VALUES(1,1,'PM'),(2,1,'ATL'),(3,1,'SDR'),(4,1,'COE'),(5,1,'TL');
   INSERT INTO client_registry VALUES(10,1),(20,1);
   INSERT INTO v_client_team_assignment_rows VALUES(10,2,'ATL',NULL,'CURRENT_SOURCE_ONLY');
   INSERT INTO user_reporting_lines VALUES(3,2,'SDR_ATL',NULL,'CURRENT_SOURCE_ONLY');
   INSERT INTO campaign_records VALUES('c','c',10,'CAMPAIGN',0,1,'{}','DRAFT'),('t','c',10,'TASK',0,1,'{"taskCode":"PLAN-01","responsibility":"OWNER"}','PENDING');`);
  const input={campaignId:'c',clientId:10,taskId:'t',taskVersion:0,taskCode:'PLAN-01',responsibility:'OWNER'};
  const allowed=(actor,changes={})=>{const g=sharedCampaignTaskGuard(actor,{...input,...changes});return !!g&&!!db.prepare('SELECT 1 ok WHERE '+g.sql).get(...g.args)};
  assert.equal(allowed({user_id:2,role:'atl'}),true);
  assert.equal(allowed({user_id:3,role:'sdr'}),true);
  assert.equal(allowed({user_id:5,role:'tl'}),true);
  assert.equal(allowed({user_id:4,role:'coe'}),false);
  assert.equal(allowed({user_id:4,role:'pm'}),false);
  assert.equal(allowed({user_id:3,role:'sdr'},{taskVersion:1}),false);
  const other=campaignCollaboratorGuard({user_id:3,role:'sdr'},20);
  assert.equal(!!db.prepare('SELECT 1 ok WHERE '+other.sql).get(...other.args),false);
  db.exec("UPDATE user_reporting_lines SET evidence_status='CONFLICT_REVIEW'");
  assert.equal(allowed({user_id:3,role:'sdr'}),false);
  db.exec("UPDATE campaign_records SET status='CLOSED' WHERE record_id='c'");
  assert.equal(allowed({user_id:1,role:'pm'}),false);
 }finally{db.close()}
});
