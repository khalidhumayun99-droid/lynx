import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalDirectory} from './client-directory.ts';

test('all active authorized clients appear regardless of former Ops cohort or enrollment source',()=>{
 const clients=[
  {client_id:2042,client_name:'Legacy 42',coe_name:'COE A',atl_name:'ATL A'},
  {client_id:2057,client_name:'Previously excluded client',coe_name:'COE B',atl_name:null},
  {client_id:2064,client_name:'Newly onboarded',coe_name:null,atl_name:'ATL B'},
 ];
 const out=canonicalDirectory(clients);
 assert.equal(out.length,3);
 assert.deepEqual(out.map(x=>x.client_id),[2042,2064,2057]);
 assert.equal(out.find(x=>x.client_id===2057)?.client_name,'Previously excluded client');
});
test('canonical numeric IDs deduplicate identical client rows, not names',()=>{
 const rows=canonicalDirectory([
  {client_id:2001,client_name:'Common Name'},
  {client_id:2001,client_name:'Alias Row'},
  {client_id:2002,client_name:'Common Name'}
 ]);
 assert.equal(rows.length,2);
 assert.deepEqual(new Set(rows.map(x=>x.client_id)),new Set([2001,2002]));
});
test('unverified and missing identities are excluded; no legacy account mapping required',()=>{
 const result=canonicalDirectory([
  {client_id:-1,client_name:'Fake Client'},
  {client_id:2004,client_name:' '},
  {client_id:2005,client_name:'Verified Active'},
 ]);
 assert.equal(result.length,1);
 assert.equal(result[0].client_id,2005);
});
