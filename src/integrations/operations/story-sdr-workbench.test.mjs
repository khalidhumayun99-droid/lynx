import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readStorySdrRegister,readStorySdrMeeting,submitStorySdrReschedule,submitStorySdrFollowup,storyFollowupIndicator} from './story-sdr-workbench.ts'
test('Story SDR register is actor-scoped and includes meetings booked outside the QBO date range',async()=>{
 const s=new DatabaseSync(':memory:')
 try{
  s.exec("CREATE TABLE org_people(member_id TEXT,active INTEGER,role TEXT,team TEXT,email TEXT,name TEXT); CREATE TABLE user_registry(slack_member_id TEXT,user_id INTEGER,operational_active INTEGER,primary_role_code TEXT,operational_team TEXT); CREATE TABLE sdr_reporting_mapping(sdr_member_id TEXT,active INTEGER,sdr_email TEXT); CREATE TABLE client_registry(client_id INTEGER,display_name TEXT); CREATE TABLE v_canonical_qbo_evidence(response_id INTEGER,historically_recorded_sdr_user_id INTEGER); CREATE TABLE qbo_activity(response_id INTEGER,qbo_type TEXT,approval_status TEXT,assigned_pm_member_id TEXT,pm_prospect_showed INTEGER,pm_client_showed INTEGER,pm_attempt_key TEXT,next_sdr_followup_status TEXT,next_sdr_followup_due_at_utc TEXT,sdr_followup_count INTEGER,scheduled_actions_json TEXT); CREATE TABLE qbo_records(id INTEGER,client_id INTEGER,account TEXT,company_name TEXT,prospect_name TEXT,qbo TEXT,record_type TEXT,booked_date TEXT,achievement_date TEXT,meeting_datetime_ct TEXT,meeting_datetime_ist TEXT,actual_date TEXT,meeting_time TEXT,time_zone TEXT,is_approved INTEGER,is_confirmed INTEGER,is_rescheduled INTEGER,is_cancelled INTEGER,verdict TEXT,canonical_status TEXT,client_invited TEXT,invite_accepted TEXT,refresh_run_id TEXT,workflow_source_channel_id TEXT,workflow_sdr_member_id TEXT,email TEXT); INSERT INTO org_people VALUES('own',1,'SDR','SDR','own@example.test','Owner'),('other',1,'SDR','SDR','other@example.test','Other'); INSERT INTO user_registry VALUES('own',1,1,'SDR','SDR'),('other',2,1,'SDR','SDR'); INSERT INTO sdr_reporting_mapping VALUES('own',1,'own@example.test'),('other',1,'other@example.test'); INSERT INTO client_registry VALUES(10,'Client');")
  const add=s.prepare("INSERT INTO qbo_records VALUES(?,10,'Client','Company','Prospect','Meeting','Meeting',?,'2026-12-01','2026-12-15T09:00:00','2026-12-15T20:30:00','2026-12-15','9:00 AM','America/Chicago',1,0,0,0,NULL,'Approved','Yes','Yes',?,?,?,?)")
  add.run(1,'2026-12-01','CHUCK_SLACK','production','own','own@example.test')
  add.run(2,'2026-12-01','CHUCK_SLACK','production','other','other@example.test')
  add.run(3,'2026-10-01','Historical','',null,'own@example.test')
  s.exec("UPDATE qbo_records SET achievement_date='2026-10-01' WHERE id=3")
  add.run(4,'2026-12-01','CHUCK_SLACK','test','own','own@example.test')
  add.run(5,'2026-12-01','CHUCK_SLACK','production','own','own@example.test')
  s.exec("INSERT INTO v_canonical_qbo_evidence VALUES(5,2); INSERT INTO qbo_activity(response_id,qbo_type,approval_status) VALUES(1,'Meeting','APPROVED'),(2,'Meeting','APPROVED'),(3,'Meeting','APPROVED'),(4,'Meeting','APPROVED'),(5,'Meeting','APPROVED')")
  const db={prepare(sql){const stmt=s.prepare(sql);return {bind(...args){return {async all(){return {results:stmt.all(...args)}},async first(){return stmt.get(...args)||null}}}}}}
  const env={LYNX_PM_TEST_CHANNEL_ID:'test',LYNX_PM_WORKSPACE_ENABLED:'true',LYNX_PM_WORKSPACE_WRITES_ENABLED:'true'}
  const r=await readStorySdrRegister(db,env,'own','2026-12-01','2026-12-02','2026-12-31')
  assert.equal(r.status,200);assert.deepEqual(r.body.qbos.map(x=>x.id),['1']);assert.deepEqual(r.body.meetings.map(x=>x.id),['1','3'])
  assert.equal((await readStorySdrMeeting(db,env,'own','2')).status,404)
  assert.equal((await readStorySdrMeeting(db,env,'own','5')).status,404)
  assert.equal((await readStorySdrRegister(db,env,'own','2026-12-02','2026-12-01','2026-12-31')).status,400)
  assert.equal((await submitStorySdrReschedule(db,env,'own',{id:'1',actor:'other'})).status,400)
  assert.equal((await submitStorySdrReschedule(db,{},'own',{})).status,403)
  const call={id:'2',requestId:'12345678-1234-4123-8123-123456789abc',expectedVersion:1,expectedUpdatedAt:'2026-12-02T00:00:00Z',pendingTaskId:'pending',status:'NO_ANSWER',notes:'DNP',callbackChoice:'',callbackDate:'',callbackTime:''}
  assert.equal((await submitStorySdrFollowup(db,env,'own',call)).status,404)
  assert.equal((await submitStorySdrFollowup(db,env,'own',{...call,id:'1',actor:'other'})).status,400)
  assert.equal((await submitStorySdrFollowup(db,{},'own',call)).status,403)
  const saved=await submitStorySdrFollowup(db,{...env,LYNX_ADMIN_BRIDGE_TOKEN:'test',CHUCK_OTP_DELIVERY:{async fetch(req){assert.equal(new URL(req.url).pathname,'/internal/lynx-pm/sdr-followup');const body=await req.json();assert.equal(body.actor,'own');assert.equal(body.pendingTaskId,'pending');return Response.json({ok:true,saved:true})}}},'own',{...call,id:'1'});assert.equal(saved.body.saved,true)
  assert.deepEqual((await readStorySdrRegister(db,env,'inactive','2026-12-01','2026-12-02','2026-12-31')).body.qbos,[])
 }finally{s.close()}
})

test('SDR meeting window need not overlap the QBO window',async()=>{const calls=[];const db={prepare(sql){return {bind(...args){calls.push(args);return {async all(){return {results:[]}}}}}}};const out=await readStorySdrRegister(db,{LYNX_PM_TEST_CHANNEL_ID:'test'},'own','2026-11-01','2026-11-30','2027-01-31','2027-01-01');assert.equal(out.status,200);assert.deepEqual(calls[0].slice(-4),['2026-11-01','2026-11-30','2026-11-01','2026-11-30']);assert.deepEqual(calls[1].slice(-2),['2027-01-01','2027-01-31'])})

test('Follow-up indicators exclude superseded schedules and private task JSON',()=>{
 const actor='own',key='2026-12-03T16:00:00.000Z',now=Date.parse('2026-12-02T15:00:00Z');
 const t={assigned_member_id:actor,schedule_key:key,task_status:'PLANNED',contact_target:'PROSPECT',contact_method:'CALL',followup_stage:'D1',due_at_utc:'2026-12-02T14:30:00.000Z'};
 const row={id:'101',approval:'Approved',outcome:'Pending / other',followups:1,_schedule_ist:'2026-12-03T21:30:00',_scheduled_actions_json:JSON.stringify([{data:{...t,task_id:'due'}},{data:{...t,task_id:'old',schedule_key:'old'}},{data:{...t,task_id:'future',due_at_utc:'2026-12-03T15:00:00.000Z'}}])};
 const x=storyFollowupIndicator(row,actor,now);assert.equal(x.followup_state,'Overdue');assert.equal(x.due_today,1);assert.equal(x.overdue,1);assert.equal(x.next_followup,t.due_at_utc);assert.equal('_scheduled_actions_json' in x,false);assert.equal('_schedule_ist' in x,false);
 assert.equal(storyFollowupIndicator(row,'other',now).next_followup,null);
 assert.equal(storyFollowupIndicator({...row,_schedule_ist:null},actor,now).followup_unknown,1);
});
