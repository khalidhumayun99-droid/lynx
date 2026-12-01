import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCanonicalOpsDirectory} from '../src/directory.ts';
function db(rowsByKey){return {prepare(sql){return {async all(){const key=Object.keys(rowsByKey).find(k=>sql.includes(k));assert.ok(key,sql);return {results:rowsByKey[key]};}};}}}
test('canonical Ops accounts use integer identity, current assignments and versioned schedules',async()=>{
 const directory=db({'FROM client_registry c':[{client_id:2002,client_name:'Example',sir_name:'Researcher',sir_email:'researcher@example.invalid',atl_name:null,atl_email:null}],'v_identity_account_key_evidence':[{normalized_key:'example',client_id:2002}]});
 const cleaner=db({'ops_account_delivery_schedule':[{client_id:2002,next_delivery_due_date:'2026-12-04',delivery_schedule_note:'Friday',record_version:7}]});
 const d=await loadCanonicalOpsDirectory(directory,cleaner);
 assert.equal(d.accounts.length,1);assert.equal(d.byId.get(2002).account_id,'2002');assert.equal(d.byId.get(2002).atl_name,'');assert.equal(d.byId.get(2002).record_version,7);assert.equal(d.verifiedNames.get('example'),2002);
});
test('unassigned schedule is not an account and ambiguous current assignments fail closed',async()=>{
 const cleaner=db({'ops_account_delivery_schedule':[{client_id:2003,record_version:1}]});
 const row={client_id:2002,client_name:'Example',sir_name:'Researcher',sir_email:null,atl_name:null,atl_email:null};
 const d=await loadCanonicalOpsDirectory(db({'FROM client_registry c':[row],'v_identity_account_key_evidence':[]}),cleaner);
 assert.equal(d.byId.has(2003),false);assert.equal(d.byId.get(2002).record_version,0);
 await assert.rejects(loadCanonicalOpsDirectory(db({'FROM client_registry c':[row,row],'v_identity_account_key_evidence':[]}),cleaner),/Ambiguous canonical Ops assignment/);
});
