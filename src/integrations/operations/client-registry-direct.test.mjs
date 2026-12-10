import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const retirementSql=readFileSync(new URL('../../../migrations/lynx-retire-ops-workspace-clients-20261127.sql',import.meta.url),'utf8');
const apiSource=readFileSync(new URL('./campaign-api.ts',import.meta.url),'utf8');
const rollbackSql=readFileSync(new URL('../../../migrations/rollback-ops-workspace-clients-20261127.sql',import.meta.url),'utf8');
function makeDb(){
 const db=new DatabaseSync(':memory:');
 db.exec(`
  PRAGMA foreign_keys=ON;
  CREATE TABLE client_registry (
    client_id INTEGER PRIMARY KEY, account_key TEXT NOT NULL UNIQUE,
    operational_active INTEGER NOT NULL CHECK(operational_active IN(0,1))
  );
  CREATE TABLE ops_workspace_clients (
    client_id INTEGER PRIMARY KEY REFERENCES client_registry(client_id) ON DELETE RESTRICT,
    enrollment_source TEXT NOT NULL DEFAULT 'ops_legacy_mapping_cutover_20261127',
    enrolled_at_utc TEXT NOT NULL DEFAULT '2026-11-27T00:00:00Z'
  );
  CREATE TABLE client_team_assignments (
    client_id INTEGER NOT NULL REFERENCES client_registry(client_id),
    user_id INTEGER NOT NULL,responsibility TEXT NOT NULL,effective_to_utc TEXT
  );
  CREATE TABLE user_registry (user_id INTEGER PRIMARY KEY, operational_active INTEGER NOT NULL);
  INSERT INTO client_registry(client_id,account_key,operational_active) VALUES
   (2001,'Legacy Approved',1),(2002,'Other Active Client',1),(2003,'Unassigned Active',1),(2004,'Inactive Client',0);
  INSERT INTO ops_workspace_clients(client_id) VALUES(2001);
  INSERT INTO user_registry(user_id,operational_active) VALUES (101,1),(102,1);
  INSERT INTO client_team_assignments(client_id,user_id,responsibility) VALUES (2001,101,'COE'),(2002,102,'COE');
  CREATE TRIGGER trg_ops_auto_enroll_active_client_insert_20261127
  AFTER INSERT ON client_registry WHEN NEW.operational_active=1
  BEGIN INSERT OR IGNORE INTO ops_workspace_clients(client_id,enrollment_source)
  VALUES(NEW.client_id,'auto_client_registry_active_20261127'); END;
  CREATE TRIGGER trg_ops_auto_enroll_active_client_update_20261127
  AFTER UPDATE OF operational_active ON client_registry WHEN NEW.operational_active=1
  BEGIN INSERT OR IGNORE INTO ops_workspace_clients(client_id,enrollment_source)
  VALUES(NEW.client_id,'auto_client_registry_active_20261127'); END;
 `);
 return db;
}
test('retirement removes only the shadow client scope and its two triggers',()=>{
 const db=makeDb();
 try{
  db.exec(retirementSql);
  assert.deepEqual(db.prepare(
   "SELECT name FROM sqlite_master WHERE (type='table' OR type='trigger') "+
   "AND (name LIKE 'ops_workspace_clients' OR name LIKE 'trg_ops_auto_enroll_active_client_%')"
  ).all(),[]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM client_registry').get().n,4);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM client_team_assignments').get().n,2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  db.exec(retirementSql); // second run is safe
 }finally{db.close()}
});
test('active registry scope includes legacy and formerly excluded clients but never inactive',()=>{
 const db=makeDb();
 try{
  db.exec(retirementSql);
  const rows=db.prepare(
   'SELECT client_id FROM client_registry WHERE operational_active=1 ORDER BY client_id'
  ).all().map(row=>row.client_id);
  assert.deepEqual(rows,[2001,2002,2003]);
  const assigned=db.prepare(
   "SELECT DISTINCT c.client_id FROM client_registry c JOIN client_team_assignments a "+
   "ON a.client_id=c.client_id AND a.effective_to_utc IS NULL "+
   "JOIN user_registry u ON u.user_id=a.user_id AND u.operational_active=1 "+
   "WHERE c.operational_active=1 AND a.responsibility='COE' ORDER BY c.client_id"
  ).all().map(row=>row.client_id);
  assert.deepEqual(assigned,[2001,2002]);
 }finally{db.close()}
});
test('campaign API cannot query the retired table or enrollment provenance',()=>{
 assert.doesNotMatch(apiSource,/ops_workspace_clients|enrollment_source/);
 assert.match(apiSource,/WHERE c.operational_active=1 AND a.responsibility=/);
 assert.match(apiSource,/v_client_team_assignment_rows/);
 assert.match(apiSource,/currentLynxCampaignSession/);
 assert.match(apiSource,/adminGrant/);
 assert.match(apiSource,/SELECT c.client_id FROM client_registry/);
});

test('exact historical enrollment snapshot can safely restore the retired table for an old Worker rollback',()=>{
 const db=makeDb();
 try{
  const ids=[...rollbackSql.matchAll(/INSERT OR IGNORE INTO ops_workspace_clients \(client_id,enrollment_source,enrolled_at_utc\) VALUES \((\d+),/g)]
   .map(m=>Number(m[1]));
  assert.equal(ids.length,42);
  assert.equal(new Set(ids).size,42);
  // Represent original registry parents before replaying the private backup.
  const insert=db.prepare("INSERT OR IGNORE INTO client_registry (client_id,account_key,operational_active) VALUES (?,?,1)");
  for(const id of ids)insert.run(id,'backup-verified-'+id);
  db.exec(retirementSql);
  db.exec(rollbackSql);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM ops_workspace_clients").get().n,42);
  assert.equal(db.prepare(
   "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='trigger' "+
   "AND name LIKE 'trg_ops_auto_enroll_active_client_%'"
  ).get().n,2);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close()}
});
