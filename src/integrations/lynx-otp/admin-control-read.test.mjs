import test from 'node:test'
import assert from 'node:assert/strict'
import {getAdminControlSnapshot,getAdminControlAudit} from './admin-control-read.ts'

function fakeDb({auditTable=true,mappingTable=true,roleTables=false,viewReady=true,insightsTable=false}={}){
 const observed=[]
 const accounts=[{
  account:'Client Alpha',coe_member_id:'U012345678A',apm_member_id:null,
  pm_member_id:null,atl_member_id:'U0B0T2WAKDF',atl_name:'Sample ATL',
  sagi_workspace_label:'SAGI_ALPHA',active:1,updated_at:'2026-11-10T00:00:00Z'
 },{
  account:'Client Beta',coe_member_id:null,apm_member_id:null,pm_member_id:null,
  atl_member_id:null,atl_name:null,sagi_workspace_label:null,
  active:0,updated_at:'2026-11-10T00:00:00Z'
 }]
 const people=[{member_id:'U0B0T2WAKDF',name:'Sample ATL',email:'atl@example.test',
  team:'SDR',role:'ATL',active:1,manager_member_id:null,updated_at:null}]
 const sdrs=[{sdr_member_id:'U012345678A',sdr_name:'SDR One',sdr_email:'sdr@example.test',
  atl_member_id:'U0B0T2WAKDF',atl_name:'Sample ATL',tl_member_id:'U0A00000001',
  tl_name:'Sample TL',active:1,updated_at:null}]
 const legacy=[{
  change_id:'change1',entity_type:'account',entity_key:'Client Alpha',
  action:'assign',field_name:'atl_name',old_value:'ATL Old',new_value:'Sample ATL',
  changed_by_member_id:'U0A00000001',changed_at:'2026-11-11T11:00:00Z'
 }]
 const adm=[{
  event_id:'admin1',request_id:'request-admin1',actor_member_id:'U0A00000001',
  source_system:'LYNX_ADMIN_CONTROL',entity_type:'sdr',
  entity_key:'U012345678A',action:'sdr.assign',
  before_json:'{"atl_name":"Old ATL"}',after_json:'{"atl_name":"Sample ATL"}',
  reason:'Validated transfer',recorded_at_utc:'2026-11-12T11:00:00Z'
 }]
 const history=[...adm,{
  event_id:'change1',request_id:'change1',actor_member_id:'U0A00000001',
  source_system:'LEGACY_MAPPING',entity_type:'account',entity_key:'Client Alpha',
  action:'assign',before_json:'{"field":"atl_name","raw_value":"ATL Old"}',
  after_json:'{"field":"atl_name","raw_value":"Sample ATL"}',
  reason:'Legacy history',recorded_at_utc:'2026-11-11T11:00:00Z'
 }]

 const db={
  prepare(sql){
   observed.push(sql)
   let values=[]
   return {
    bind(...xs){values=xs;return this},
    async all(){
     let results
     if(sql.includes('FROM v_canonical_org_people_current p')||sql.includes('FROM org_people p')){
      results=people.map(p=>({member_id:p.member_id,accessRole:'ADMIN',
       accessVersion:'2026-11-16T08:00:00.000Z',otpReady:1,loginIdentityStatus:'PRESENT'}))
     }
     else if(sql.includes('FROM lynx_insights_access_overrides'))results=[{member_id:people[0].member_id,scope:'CLUSTER',atl_member_id:people[0].member_id,updated_at_utc:'2026-11-25T10:00:00Z'}]
     else if(sql.includes('FROM v_canonical_admin_account_display_only')||sql.includes('FROM account_team_mapping'))results=accounts
     else if(sql.includes('FROM v_canonical_org_people_current')||sql.includes('FROM org_people'))results=people
     else if(sql.includes('FROM v_canonical_sdr_reporting_current')||sql.includes('FROM sdr_reporting_mapping'))results=sdrs
     else if(sql.includes('FROM v_admin_history_unified_v1'))results=history
     else if(sql.includes('FROM mapping_audit_log'))results=legacy
     else throw Error('Unexpected admin query: '+sql)
     return {success:true,results}
    },
    async first(){
     if(sql.startsWith('SELECT name FROM sqlite_master')){
      if(sql.includes("type='view'"))return viewReady?{name:'v_admin_history_unified_v1'}:null
      const present=values[0]==='admin_event_log_v1'?auditTable:
       values[0]==='mapping_audit_log'?mappingTable:
       values[0]==='lynx_insights_access_overrides'?insightsTable:
       ['lynx_otp_identities','lynx_otp_access_grants','lynx_admin_full_grants',
        'lynx_admin_role_versions'].includes(values[0])?roleTables:false
      return present?{name:values[0]}:null
     }
     if(sql.startsWith('SELECT COUNT(*) AS n')){
      if(sql.includes('FROM v_canonical_account_team_current')||sql.includes('FROM v_canonical_admin_account_display_only')||sql.includes('FROM account_team_mapping'))return {n:accounts.length}
      if(sql.includes('FROM v_canonical_org_people_current')||sql.includes('FROM org_people'))return {n:people.length}
      if(sql.includes('FROM v_canonical_sdr_reporting_current')||sql.includes('FROM sdr_reporting_mapping'))return {n:sdrs.length}
      if(sql.includes('FROM admin_event_log_v1'))return {n:adm.length}
      if(sql.includes('FROM mapping_audit_log'))return {n:legacy.length}
     }
     throw Error('Unexpected first SQL: '+sql)
    }
   }
  }
 }
 return {db,observed}
}
test('Admin Control snapshot reads the current mapping tables without writing',async()=>{
 const {db,observed}=fakeDb()
 const s=await getAdminControlSnapshot(db,'slack:U0A00000001')
 assert.equal(s.ok,true)
 assert.equal(s.readOnly,true)
 assert.equal(s.source,'injcoedb')
 assert.equal(s.operatorId,'slack:U0A00000001')
 assert.equal(s.stats.totalAccounts,2)
 assert.equal(s.stats.activeAccounts,1)
 assert.equal(s.stats.unmappedAccounts,1)
 assert.equal(s.stats.totalSdrMappings,1)
 assert.equal(s.stats.auditEvents,1)
 assert.equal(s.stats.mappingHistoryEvents,1)
 assert.deepEqual(s.atls,[{memberId:'U0B0T2WAKDF',name:'Sample ATL'}])
 assert(observed.every(sql=>/^\s*SELECT /.test(sql)),'Only SELECT statements allowed')
})
test('Unified audit view preserves new and original history without invented legacy reasons',async()=>{
 const {db,observed}=fakeDb()
 const a=await getAdminControlAudit(db)
 assert.equal(a.ok,true)
 assert.equal(a.readOnly,true)
 assert.equal(a.auditCount,1)
 assert.equal(a.mappingHistoryCount,1)
 assert.equal(a.events.length,2)
 assert.equal(a.events[0].source,'admin_event_log_v1')
 assert.equal(a.events[1].source,'mapping_audit_log')
 assert.equal(a.events[1].reason,null)
 assert.deepEqual(a.events[1].before,{atl_name:'ATL Old'})
 assert.deepEqual(a.events[1].after,{atl_name:'Sample ATL'})
 assert(observed.every(sql=>/^\s*SELECT /.test(sql)),'Only SELECT statements allowed')
})
test('Missing audit tables are reported unavailable, not falsely shown as zero events',async()=>{
 const {db}=fakeDb({auditTable:false,mappingTable:false})
 const a=await getAdminControlAudit(db)
 assert.equal(a.auditAvailable,false)
 assert.equal(a.mappingHistoryAvailable,false)
 assert.equal(a.auditCount,null)
 assert.equal(a.mappingHistoryCount,null)
 assert.deepEqual(a.events,[])
})

test('dual-role snapshot shows one operational + one Admin role without mutating org role',async()=>{
 const {db,observed}=fakeDb({roleTables:true})
 const snapshot=await getAdminControlSnapshot(db,'slack:U0A00000001')
 assert.equal(snapshot.dualRoleSchemaReady,true)
 assert.equal(snapshot.people[0].role,'ATL')
 assert.equal(snapshot.people[0].accessRole,'ADMIN')
 assert.equal(snapshot.people[0].loginIdentityStatus,'PRESENT')
 assert.deepEqual(snapshot.people[0].roles,['ATL','ADMIN'])
 assert.equal(snapshot.people[0].accessVersion,'2026-11-16T08:00:00.000Z')
 assert(observed.every(sql=>/^\s*SELECT /.test(sql)))
})
test('missing role migration never fabricates an ADMIN or SUPER_ADMIN role',async()=>{
 const {db}=fakeDb({roleTables:false})
 const snapshot=await getAdminControlSnapshot(db,'slack:U0A00000001')
 assert.equal(snapshot.dualRoleSchemaReady,false)
 assert.equal(snapshot.people[0].accessRole,'UNAVAILABLE')
 assert.equal(snapshot.people[0].loginIdentityStatus,'UNKNOWN')
 assert.deepEqual(snapshot.people[0].roles,['ATL'])
})

test('CAN-211: numeric Admin snapshot keeps human names and independent grants',async()=>{
 const {db,observed}=fakeDb({roleTables:true})
 const snapshot=await getAdminControlSnapshot(db,'slack:U0A00000001',{canonical:true})
 assert.equal(snapshot.ok,true)
 assert.equal(snapshot.people[0].role,'ATL')
 assert.deepEqual(snapshot.people[0].roles,['ATL','ADMIN'])
 assert.equal(snapshot.accounts[0].sagi_workspace_label,'SAGI_ALPHA')
 assert(observed.some(q=>q.includes('FROM v_canonical_admin_account_display_only')))
 assert(observed.some(q=>q.includes('FROM v_canonical_org_people_current')))
 assert(observed.some(q=>q.includes('FROM v_canonical_sdr_reporting_current')))
 assert(observed.every(q=>/^\s*SELECT /.test(q)))
})
test('CAN-211: canonical organizational roles do not grant SUPER_ADMIN',async()=>{
 const {db}=fakeDb({roleTables:false})
 const snapshot=await getAdminControlSnapshot(db,'slack:U0A00000001',{canonical:true})
 assert.equal(snapshot.people[0].accessRole,'UNAVAILABLE')
 assert.deepEqual(snapshot.people[0].roles,['ATL'])
})

test('CAN final: canonical Admin read does not join legacy mapping tables or infer owner permissions',async()=>{
 const {db,observed}=fakeDb({roleTables:true})
 const snapshot=await getAdminControlSnapshot(db,'slack:U0A00000001',{canonical:true})
 assert.equal(snapshot.accounts[0].sagi_workspace_label,'SAGI_ALPHA')
 assert(observed.some(sql=>sql.includes('FROM v_canonical_admin_account_display_only')))
 assert(!observed.some(sql=>sql.includes('JOIN account_team_mapping')))
 assert.equal(snapshot.people[0].accessRole,'ADMIN')
})

test('Stage 3: audit view is required; missing view fails closed without falling back to duplicate tables',async()=>{
 const {db,observed}=fakeDb({viewReady:false});
 const a=await getAdminControlAudit(db);
 assert.equal(a.auditAvailable,false);
 assert.equal(a.mappingHistoryAvailable,true);
 assert.deepEqual(a.events,[]);
 assert(!observed.some(sql=>sql.includes('FROM admin_control_audit_log')));
});

test('Stage 3: audit history uses the unified view without legacy direct query reads',async()=>{
 const {db,observed}=fakeDb();
 const a=await getAdminControlAudit(db);
 assert.equal(a.auditCount,1);
 assert.equal(a.mappingHistoryCount,1);
 assert.equal(a.events[0].source,'admin_event_log_v1');
 assert.equal(a.events[1].source,'mapping_audit_log');
 assert(observed.some(sql=>sql.includes('FROM v_admin_history_unified_v1')));
 assert(!observed.some(sql=>sql.includes('FROM admin_control_audit_log')));
 assert(!observed.some(sql=>sql.includes('FROM mapping_audit_log ')));
});

test('Insights override version is visible without changing operational or administrative roles',async()=>{
 const {db}=fakeDb({roleTables:true,insightsTable:true})
 const s=await getAdminControlSnapshot(db,'synthetic',{canonical:true})
 assert.equal(s.people[0].insightsScope,'CLUSTER')
 assert.equal(s.people[0].insightsAtlMemberId,s.people[0].member_id)
 assert.equal(s.people[0].insightsAccessVersion,'2026-11-25T10:00:00Z')
 assert.deepEqual(s.people[0].roles,['ATL','ADMIN'])
 const absent=await getAdminControlSnapshot(fakeDb({roleTables:true}).db,'synthetic')
 assert.equal(absent.people[0].insightsScope,'UNAVAILABLE')
 assert.equal(absent.people[0].accessRole,'ADMIN')
})
