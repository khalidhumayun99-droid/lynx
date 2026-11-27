import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const migration=readFileSync(new URL('../../../migrations/lynx-client-auto-enrollment-20261127.sql',import.meta.url),'utf8');
function seeded(){
 const db=new DatabaseSync(':memory:');
 db.exec(`
  PRAGMA foreign_keys=ON;
  PRAGMA recursive_triggers=OFF;
  CREATE TABLE client_registry (
   client_id INTEGER PRIMARY KEY AUTOINCREMENT, account_key TEXT NOT NULL UNIQUE,
   registration_source TEXT NOT NULL, operational_active INTEGER
  );
  CREATE TABLE ops_workspace_clients (
   client_id INTEGER PRIMARY KEY REFERENCES client_registry(client_id),
   enrollment_source TEXT NOT NULL
  );
  INSERT INTO client_registry(client_id,account_key,registration_source,operational_active)
  VALUES (2001,'Historical Active','account_team_mapping',1),
         (2002,'Historical Approved','verified_onboarding',1),
         (2003,'Legacy Scoped','account_team_mapping',1);
  INSERT INTO ops_workspace_clients(client_id,enrollment_source)
  VALUES (2003,'ops_legacy_mapping_cutover_20261127');
 `);
 db.exec(migration);
 return db;
}
const scoped=db=>db.prepare('SELECT client_id,enrollment_source FROM ops_workspace_clients ORDER BY client_id').all().map(row=>({...row}));

test('migration keeps old Ops enrollment and does not backfill earlier active clients',()=>{
 const db=seeded();
 try{
  assert.deepEqual(scoped(db),[{client_id:2003,enrollment_source:'ops_legacy_mapping_cutover_20261127'}]);
  db.prepare('UPDATE client_registry SET operational_active=1 WHERE client_id=?').run(2001);
  assert.equal(scoped(db).length,1);
 }finally{db.close()}
});
test('a directly registered and active central client automatically enters existing Ops scope',()=>{
 const db=seeded();
 try{
  db.prepare("INSERT INTO client_registry(client_id,account_key,registration_source,operational_active) VALUES (2004,'New Approved','verified_onboarding',1)").run();
  assert.deepEqual(scoped(db).at(-1),{client_id:2004,enrollment_source:'auto_client_registry_active_20261127'});
 }finally{db.close()}
});
test('client admitted only when later activated; disabled client is not shown by active picker',()=>{
 const db=seeded();
 try{
  db.prepare("INSERT INTO client_registry(client_id,account_key,registration_source) VALUES (2005,'New Pending','verified_onboarding')").run();
  assert.equal(scoped(db).length,1);
  db.prepare('UPDATE client_registry SET operational_active=1 WHERE client_id=?').run(2005);
  assert.deepEqual(scoped(db).at(-1),{client_id:2005,enrollment_source:'auto_client_registry_active_20261127'});
  db.prepare('UPDATE client_registry SET operational_active=0 WHERE client_id=?').run(2005);
  const visible=db.prepare('SELECT c.client_id FROM client_registry c JOIN ops_workspace_clients o USING(client_id) WHERE c.operational_active=1 ORDER BY c.client_id').all();
  assert.deepEqual(visible.map(x=>x.client_id),[2003]);
 }finally{db.close()}
});
test('account-team onboarding cascades to central eligibility even with recursive_triggers OFF',()=>{
 const db=seeded();
 try{
  db.exec(`
   CREATE TABLE account_team_mapping(account TEXT PRIMARY KEY,active INTEGER NOT NULL);
   CREATE TRIGGER canonical_onboarding AFTER INSERT ON account_team_mapping BEGIN
    INSERT OR IGNORE INTO client_registry(account_key,registration_source)
      VALUES(NEW.account,'account_team_mapping');
    UPDATE client_registry SET operational_active=NEW.active WHERE account_key=NEW.account;
   END;
  `);
  db.prepare('INSERT INTO account_team_mapping(account,active) VALUES (?,?)').run('New Team Client',1);
  const row=db.prepare('SELECT c.client_id,c.operational_active,o.enrollment_source FROM client_registry c JOIN ops_workspace_clients o ON o.client_id=c.client_id WHERE c.account_key=?').get('New Team Client');
  assert.equal(row?.operational_active,1);
  assert.equal(row?.enrollment_source,'auto_client_registry_active_20261127');
 }finally{db.close()}
});
test('repeated activation does not replace legacy provenance or duplicate scope records',()=>{
 const db=seeded();
 try{
  db.prepare('UPDATE client_registry SET operational_active=0 WHERE client_id=2003').run();
  db.prepare('UPDATE client_registry SET operational_active=1 WHERE client_id=2003').run();
  assert.deepEqual(scoped(db),[{client_id:2003,enrollment_source:'ops_legacy_mapping_cutover_20261127'}]);
 }finally{db.close()}
});
