import test from 'node:test';
import assert from 'node:assert/strict';
import {presentWorkbookIdentity} from '../src/core.ts';

test('changing current account owner never rewrites workbook creator or original COE',()=>{
  const userNames=new Map([[1,{display_name:'Karan'}],[2,{display_name:'Sri Malathi'}],[3,{display_name:'Humayun'}]]);
  const record={client_id:2006,client_resolution:'MATCHED_ACCOUNT_KEY',requester_user_id:1,assigned_coe_user_id:2,assignment_resolution:'VERIFIED_AT_CREATION'};
  const accounts=new Map([[2006,{account_id:'client_2006',client_name:'Bremer',sir_name:'Sri Malathi',atl_name:'ATL A'}]]);
  const before=presentWorkbookIdentity(record,accounts,userNames);
  assert.equal(before.created_by_name,'Karan');
  assert.equal(before.assigned_at_creation_name,'Sri Malathi');
  assert.equal(before.account?.sir_name,'Sri Malathi');
  accounts.get(2006).sir_name='Humayun';
  const after=presentWorkbookIdentity(record,accounts,userNames);
  assert.equal(after.account?.sir_name,'Humayun');
  assert.equal(after.assigned_at_creation_name,'Sri Malathi');
  assert.equal(after.created_by_name,'Karan');
});

test('legacy identity without historical assignment does not invent an original owner',()=>{
  const u=new Map([[1,{display_name:'Karan'}],[2,{display_name:'Sri Malathi'}]]);
  const a=new Map([[2006,{account_id:'client_2006',client_name:'Bremer',sir_name:'Sri Malathi',atl_name:'ATL A'}]]);
  const legacy=presentWorkbookIdentity({client_id:2006,client_resolution:'MATCHED_ACCOUNT_KEY',requester_user_id:1,assigned_coe_user_id:null,assignment_resolution:null},a,u);
  assert.equal(legacy.created_by_name,'Karan');
  assert.equal(legacy.assigned_at_creation_name,null);
});

test('unverified legacy workbook does not gain a client owner through a filename',()=>{
  const a=new Map([[2006,{account_id:'client_2006',client_name:'Bremer',sir_name:'Humayun',atl_name:'ATL A'}]]);
  const u=new Map([[1,{display_name:'Karan'}]]);
  const old=presentWorkbookIdentity({client_id:null,client_resolution:'LEGACY_UNVERIFIED',requester_user_id:1,assigned_coe_user_id:null,assignment_resolution:null},a,u);
  assert.equal(old.account,undefined);
  assert.equal(old.mapping_status,'UNVERIFIED');
});

test('legacy workbook creator can be recovered from immutable Slack owner without assigning old COE',()=>{
 const accounts=new Map();
 const numericUsers=new Map();
 const slackUsers=new Map([['U-KARAN',{display_name:'Karan'}]]);
 const old=presentWorkbookIdentity({
  client_id:null,client_resolution:'LEGACY_UNVERIFIED',requester_user_id:null,
  requester_slack_member_id:null,workbook_owner:'U-KARAN',
  assigned_coe_user_id:null,assignment_resolution:null
 },accounts,numericUsers,slackUsers);
 assert.equal(old.created_by_name,'Karan');
 assert.equal(old.assigned_at_creation_name,null);
 assert.equal(old.mapping_status,'UNVERIFIED');
});
