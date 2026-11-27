import test from 'node:test';
import assert from 'node:assert/strict';
import {appendNewlyOnboardedAccounts,AUTO_CLIENT_ENROLLMENT_SOURCE} from './client-onboarding.ts';

const legacy=[{
 account_id:'acct_legacy_a',client_name:'Legacy A',sir_name:'COE One',atl_name:'ATL One',
 next_delivery_due_date:'2026-11-30',delivery_schedule_note:'Existing notes',record_version:4
}];
test('legacy Ops accounts and delivery history remain byte-for-byte intact',()=>{
 const result=appendNewlyOnboardedAccounts(legacy,[]);
 assert.deepEqual(result,legacy);
 assert.equal(result[0],legacy[0]);
});
test('only authorized newly enrolled central clients are added, with their numeric ID',()=>{
 const res=appendNewlyOnboardedAccounts(legacy,[
  {client_id:2063,client_name:'New Onboarded',enrollment_source:AUTO_CLIENT_ENROLLMENT_SOURCE,coe_name:'COE Three',atl_name:'ATL Three'},
  {client_id:2057,client_name:'Historical Verified',enrollment_source:'ops_legacy_mapping_cutover_20261127'},
  {client_id:2063,client_name:'New Onboarded',enrollment_source:AUTO_CLIENT_ENROLLMENT_SOURCE}
 ]);
 assert.equal(res.length,2);
 assert.deepEqual(res[1],{
  account_id:'central_2063',client_id:2063,source:'AUTO_ENROLLED',client_name:'New Onboarded',
  sir_name:'COE Three',atl_name:'ATL Three',
  next_delivery_due_date:null,delivery_schedule_note:null,record_version:0
 });
});
test('no guess from names, unverified data or negative client IDs',()=>{
 const res=appendNewlyOnboardedAccounts(legacy,[
  {client_id:2064,client_name:'Legacy A',enrollment_source:'ops_legacy_mapping_cutover_20261127'},
  {client_id:-1,client_name:'Injected',enrollment_source:AUTO_CLIENT_ENROLLMENT_SOURCE},
  {client_id:2065,client_name:'',enrollment_source:AUTO_CLIENT_ENROLLMENT_SOURCE}
 ]);
 assert.deepEqual(res,legacy);
});
