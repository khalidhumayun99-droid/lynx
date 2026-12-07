import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {handlePrototype,ctToday} from './prototype.ts'
import {readFileSync} from 'node:fs'
import {projectMeetingRegisterUpdates} from '../lynx-otp/viktor-meeting-intelligence.ts'
import {extendRegisterLayout} from '../../features/prototype/story-register-model.ts'
test('prototype fails closed for unauthenticated users and all writes',async()=>{
 assert.equal((await handlePrototype(new Request('https://lynx.example/api/prototype/data'),{})).status,401)
 for(const method of ['POST','PATCH','DELETE','PUT'])assert.equal((await handlePrototype(new Request('https://lynx.example/api/prototype/data',{method}),{})).status,405)
 assert.equal((await handlePrototype(new Request('https://lynx.example/api/prototype/other'),{})).status,404)
})
test('all active OTP roles can read real projections; source data and existing privileges are unchanged',async()=>{
 const db=new DatabaseSync(':memory:')
 try{
  db.exec("CREATE TABLE lynx_otp_sessions(token_hash TEXT PRIMARY KEY,public_id TEXT,revoked_ms INTEGER,idle_expires_ms INTEGER,absolute_expires_ms INTEGER);CREATE TABLE lynx_otp_identities(public_id TEXT PRIMARY KEY,slack_member_id TEXT,display_name TEXT,role TEXT,active INTEGER);CREATE TABLE org_people(member_id TEXT PRIMARY KEY,role TEXT,active INTEGER);CREATE TABLE client_registry(client_id INTEGER PRIMARY KEY,account_key TEXT,display_name TEXT,operational_active INTEGER);CREATE TABLE user_registry(user_id INTEGER PRIMARY KEY,slack_member_id TEXT,display_name TEXT,operational_active INTEGER);CREATE TABLE client_team_assignments(client_id INTEGER,user_id INTEGER,responsibility TEXT,effective_to_utc TEXT,evidence_status TEXT);CREATE TABLE campaign_records(record_id TEXT,campaign_id TEXT,client_id INTEGER,record_type TEXT,title TEXT,status TEXT,due_date TEXT,payload_json TEXT,owner_user_id INTEGER,created_at_utc TEXT);CREATE TABLE qbo_records(id INTEGER,client_id INTEGER,record_type TEXT,qbo TEXT,account TEXT,company_name TEXT,achievement_date TEXT,booked_date TEXT,actual_date TEXT,meeting_time TEXT,time_zone TEXT,meeting_datetime_ct TEXT,verdict TEXT,canonical_status TEXT,is_approved INTEGER,is_rescheduled INTEGER,is_cancelled INTEGER,refresh_run_id TEXT,workflow_source_channel_id TEXT);CREATE TABLE qbo_activity(response_id INTEGER,approval_status TEXT,pm_prospect_showed INTEGER,pm_client_showed INTEGER,pm_attempt_key TEXT,pm_rating INTEGER,assigned_pm_member_id TEXT);CREATE TABLE v_identity_account_key_evidence(normalized_key TEXT,client_id INTEGER)")
  db.exec("CREATE VIEW v_client_team_assignment_rows AS SELECT * FROM client_team_assignments");
  const token='x'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex')
  db.prepare('INSERT INTO lynx_otp_sessions VALUES(?,?,?,?,?)').run(hash,'synthetic',null,Date.now()+60000,Date.now()+120000)
  db.exec("INSERT INTO lynx_otp_identities VALUES('synthetic','U0000000001','Synthetic','sdr',1);INSERT INTO org_people VALUES('U0000000001','SDR',1);INSERT INTO client_registry VALUES(2001,'Example','Example',1),(2002,'TEST Manufacturing','Test',1),(2003,'Former','Former',0);INSERT INTO user_registry VALUES(1,'U0000000001','Synthetic',1);INSERT INTO client_team_assignments VALUES(2001,1,'COE',null,'VERIFIED');INSERT INTO v_identity_account_key_evidence VALUES('example',2001);INSERT INTO campaign_records VALUES('2001-01-12-2026','2001-01-12-2026',2001,'CAMPAIGN','Test campaign','DRAFT','2026-12-01','{\"hypothesis\":\"Hypothesis\",\"private_key\":\"not projected\"}',1,'2026-11-30');INSERT INTO campaign_records VALUES('task','2001-01-12-2026',2001,'TASK','Prepare','PENDING','2026-12-01','{\"stage\":\"Planning\"}',1,'2026-11-30')")
  db.exec("INSERT INTO qbo_records VALUES(1,2001,'Meeting','Meeting','Example','Prospect','2026-12-01','2026-12-01','2026-12-01','9:00','CT','2026-12-01T09:00:00','No Show','No Show',1,0,0,'QFR',null),(2,2001,'NonMeeting','RFQ','Example','Prospect','2026-12-01','2026-12-01',null,null,null,null,null,null,0,0,0,'QFR',null),(3,2001,'Meeting','Meeting','Example','Prospect','2026-12-01','2026-12-01','2026-12-01','8:00','CT','2026-12-01T08:00:00','Pending','Pending',0,0,0,'QFR',null),(4,2002,'Meeting','Meeting','TEST Manufacturing','Test','2026-12-01','2026-12-01','2026-12-01','7:00','CT','2026-12-01T07:00:00','Show','Show',1,0,0,'QFR',null)")
  db.exec("INSERT INTO qbo_activity VALUES(1,'APPROVED',1,1,'qfr|2026-12-01|9:00|CT',8,'U0000000001'),(3,'PENDING',null,null,null,null,null)")
  const env={LYNX_SLACK_OTP_ENABLED:'true',LYNX_OTP_HASH_SECRET:'h'.repeat(32),LYNX_OTP_DISPATCH_TOKEN:'d'.repeat(32),CHUCK_OTP_DELIVERY:{fetch:async()=>{throw Error('No OTP dispatch')}},LYNX_OTP_RATE_LIMITER:{limit:async()=>({success:true})},injcoedb:{prepare(sql){assert.match(sql,/^SELECT /i);return {bind(...args){return {async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}}}}}}},OPS_PILOT_SHARED_SECRET:'s'.repeat(32),OPERATIONS_API:{fetch:async req=>{assert.equal(req.method,'GET');assert.equal(req.headers.get('Cookie'),null);assert.equal(req.headers.get('X-Lynx-Ops-Internal'),'s'.repeat(32));const path=new URL(req.url).pathname;return Response.json(path.endsWith('/sheets')?{ok:true,sheets:[{canonical_workbook_id:2001261201001,client_id:2001,workbook_name:'Sheet',total_leads:20,processed_at:'2026-12-01T00:00:00Z',private_email:'never exposed'}],total:1,scan_truncated:false}:path.endsWith('/accounts')?{ok:true,accounts:[{account_id:'2001',client_name:'Example'}]}:{ok:true,verifications:[],total:0})}}}
  const req=(v='portfolio')=>new Request('https://lynx.example/api/prototype/data?view='+v+'&from=2026-12-01&to=2026-12-01',{headers:{Cookie:'__Host-lynx-otp='+token}})
  for(const role of ['SDR','ATL','TL','COE','COE_ATL','COE_TL','PM','APM']){db.prepare('UPDATE org_people SET role=?').run(role);assert.equal((await handlePrototype(req('campaigns'),env)).status,200,role);const trend=await handlePrototype(req('organization-trend'),env);assert.equal(trend.status,200,role);assert.match(trend.headers.get('Cache-Control'),/no-store/);const body=await trend.json();assert.deepEqual(body.daily,[{day:'2026-12-01',total:2}]);assert.deepEqual(Object.keys(body.daily[0]).sort(),['day','total'])}
  const trendReq=req('organization-trend')
  for(const suffix of ['&role=PM','&from=2026-12-01','&clientId=2001'])assert.equal((await handlePrototype(new Request(trendReq.url+suffix,{headers:trendReq.headers}),env)).status,400)
  assert.equal((await handlePrototype(new Request(trendReq.url),env)).status,401)
  assert.equal((await handlePrototype(new Request(trendReq.url,{method:'POST',headers:trendReq.headers}),env)).status,405)
  assert.equal((await handlePrototype(new Request(trendReq.url.replace('to=2026-12-01','to=2099-12-01'),{headers:trendReq.headers}),env)).status,400)
  assert.equal((await handlePrototype(trendReq,{...env,LYNX_OTP_RATE_LIMITER:{limit:async()=>({success:false})}})).status,429)
  const res=await handlePrototype(req(),env);assert.equal(res.status,200);const d=await res.json();assert.equal(d.clients.length,1);assert.equal(d.qbos[0].qbos,2);assert.equal(d.bookings[0].booked,2);assert.equal(d.bookings[0].approved,1);assert.equal(d.outcomes[0].outcome,'Show');assert.equal(d.workbooks[0].total_rows,20);assert.equal(d.campaigns[0].hypothesis,'Hypothesis');assert.equal(d.tasks[0].stage,'Planning');assert.equal(JSON.stringify(d).includes('private_email'),false);assert.equal(JSON.stringify(d).includes('private_key'),false);assert.match(res.headers.get('Cache-Control'),/no-store/)
  const meetings=await (await handlePrototype(req('meetings'),env)).json();assert.deepEqual(meetings.meetings.map(m=>m.response_id),[3,1]);assert.equal(meetings.meetings[1].outcome_source,'PM recorded')
  const degraded=await (await handlePrototype(req('operations'),{...env,OPERATIONS_API:undefined})).json();assert.equal(degraded.workbooks,null)
  // Add production PM projection columns to the older prototype fixture.
  db.exec("ALTER TABLE org_people ADD COLUMN team TEXT; ALTER TABLE qbo_records ADD COLUMN meeting_datetime_ist TEXT; ALTER TABLE qbo_activity ADD COLUMN journey_events_json TEXT; ALTER TABLE qbo_records ADD COLUMN phone_number TEXT; UPDATE qbo_records SET phone_number='+1 202-555-0101' WHERE id=1; ALTER TABLE qbo_records ADD COLUMN invite_accepted TEXT; ALTER TABLE qbo_records ADD COLUMN is_confirmed INTEGER; ALTER TABLE qbo_activity ADD COLUMN sdr_followup_count INTEGER; ALTER TABLE qbo_activity ADD COLUMN reschedule_count INTEGER; ALTER TABLE qbo_activity ADD COLUMN next_sdr_followup_status TEXT; ALTER TABLE qbo_activity ADD COLUMN next_sdr_followup_due_at_utc TEXT; ALTER TABLE campaign_records ADD COLUMN updated_at_utc TEXT; CREATE TABLE story_client_qbo_target_versions(client_id INTEGER,month TEXT,version INTEGER,target_qbos INTEGER,changed_at_utc TEXT); INSERT INTO story_client_qbo_target_versions VALUES(2001,'2026-12',1,8,'2026-12-01T00:00:00Z'); UPDATE qbo_records SET is_cancelled=1,invite_accepted='true',is_confirmed=1 WHERE id=1")
  // Existing canonical employee and reporting-line columns used by the PM account scope.
  db.exec("ALTER TABLE user_registry ADD COLUMN primary_role_code TEXT; ALTER TABLE user_registry ADD COLUMN operational_team TEXT; UPDATE user_registry SET primary_role_code='COE',operational_team='COE'; CREATE TABLE user_reporting_lines(user_id INTEGER,manager_user_id INTEGER,relation_scope TEXT,effective_to_utc TEXT,evidence_status TEXT); INSERT INTO user_registry(user_id,slack_member_id,display_name,operational_active,primary_role_code,operational_team) VALUES(10,'U0000000010','Fixture ATL',1,'ATL','SDR'),(20,'U0000000020','Fixture TL',1,'TL','SDR'); INSERT INTO client_team_assignments VALUES(2001,10,'ATL',null,'VERIFIED'); INSERT INTO user_reporting_lines VALUES(10,20,'ATL_TL',null,'VERIFIED')")
  db.exec("UPDATE qbo_records SET meeting_datetime_ist='2026-12-01T20:30:00' WHERE id=1")
  db.prepare('UPDATE qbo_activity SET journey_events_json=? WHERE response_id=1').run(JSON.stringify([{data:{event_type:'SDR_FOLLOWUP_UPDATE',schedule_key:'2026-12-01T15:00:00.000Z',happened_at_utc:'2026-12-01T13:00:00Z',status:'CONFIRMED',notes:'private journey note'}},{data:{event_type:'VIKTOR_RSVP_SNAPSHOT',schedule_key:'2026-12-01T15:00:00.000Z',happened_at_utc:'2026-12-01T13:30:00Z',source_system:'VIKTOR',actor_member_id:'U0C0FJBDRGC',observation_basis:'SLACK_REPORTED',client_rsvp:{status:'ACCEPTED'},prospect_rsvp:{status:'ACCEPTED'}}}]))
  const pmEnv={...env,LYNX_PM_WORKSPACE_ENABLED:'true'}
  const pmReq=(suffix='')=>new Request('https://lynx.example/api/prototype/data?view=pm-story&from=2026-12-01&to=2026-12-01&meetingFrom=2026-12-01&meetingTo=2026-12-02'+suffix,{headers:{Cookie:'__Host-lynx-otp='+token}})
  for(const role of ['SDR','ATL','TL','COE','COE_ATL','COE_TL','APM']){db.prepare("UPDATE org_people SET role=?,team='APM'").run(role);assert.equal((await handlePrototype(pmReq(),pmEnv)).status,403,role)}
  db.exec("UPDATE org_people SET role='PM',team='SDR'")
  assert.equal((await handlePrototype(pmReq(),pmEnv)).status,403)
  db.exec("UPDATE org_people SET team='APM'")
  assert.equal((await handlePrototype(pmReq(),env)).status,404)
  const pmRes=await handlePrototype(pmReq('&clientId=2001'),pmEnv)
  assert.equal(pmRes.status,200);const pm=await pmRes.json()
  assert.equal(pm.clients.length,1);assert.equal(pm.qbos[0].qbos,2)
  assert.ok(pm.assignments.some(a=>a.client_id===2001&&a.user_id===10&&a.responsibility==='ATL'));assert.ok(pm.people.some(p=>p.user_id===10&&p.role==='ATL'));assert.deepEqual(pm.lines,[{user_id:10,manager_user_id:20,relation_scope:'ATL_TL'}])
  assert.equal(pm.outcomes[0].outcome,'Cancelled');assert.equal(pm.outcomes[0].n,1)
  assert.equal(pm.meetings.find(m=>m.response_id===1).outcome,'Cancelled')
  assert.equal(pm.meetings.find(m=>m.response_id===1).invite_confirmation,'Accepted')
  assert.equal(pm.meetings.find(m=>m.response_id===1).sdr_update,'Confirmed')
  assert.equal(pm.meetings.find(m=>m.response_id===1).viktor_update,'Both accepted')
  assert.equal(pm.meetings.find(m=>m.response_id===3).sdr_update,'Not recorded')
  assert.equal(JSON.stringify(pm).includes('private journey note'),false)
  assert.equal(pm.meetings.some(m=>Object.hasOwn(m,'journey_events_json')),false)
  assert.equal(pm.meetings.find(m=>m.response_id===1).contact_number,'+1 202-555-0101')
  assert.equal(pm.meetings.find(m=>m.response_id===3).contact_number,null)
  const general=await (await handlePrototype(req('meetings'),env)).json();assert.equal(general.meetings.some(m=>Object.hasOwn(m,'contact_number')),false)
  assert.equal(pm.targets[0].target_qbos,8);assert.equal(pm.targets[0].actual,2)
  assert.equal(pm.evidence.length,3);assert.equal(pm.workbooks.length,1)
  assert.equal(JSON.stringify(pm).includes('private_email'),false)
  assert.equal(JSON.stringify(pm).includes('private_key'),false)
  assert.equal((await handlePrototype(pmReq('&clientId=99999'),pmEnv)).status,404)
  assert.equal((await handlePrototype(pmReq('&clientId=2001&clientId=2001'),pmEnv)).status,400)
  assert.equal((await handlePrototype(pmReq('&role=PM'),pmEnv)).status,400)
  assert.equal((await handlePrototype(new Request(pmReq().url,{method:'POST',headers:{Cookie:'__Host-lynx-otp='+token}}),pmEnv)).status,405)
  db.exec('UPDATE org_people SET active=0');assert.equal((await handlePrototype(req(),env)).status,401)
  db.exec('UPDATE org_people SET active=1;UPDATE lynx_otp_sessions SET revoked_ms=1');assert.equal((await handlePrototype(req(),env)).status,401)
 }finally{db.close()}
})
test('prototype UI is isolated and all child routes are protected by OTP',()=>{
 const app=readFileSync(new URL('../../App.tsx',import.meta.url),'utf8')
 const worker=readFileSync(new URL('../../worker.ts',import.meta.url),'utf8')
 assert.ok(app.includes("route==='/prototype'||route.startsWith('/prototype/')"))
 assert.match(app,/<SlackOtpGate><OgRouteBoundary path=\{pathname\}><Suspense fallback=\{<OgRouteLoading\/>\}><PrototypePage\/>/)
 assert.ok(worker.includes("pathname.startsWith('/api/prototype/')"))
 assert.equal(ctToday(new Date('2026-12-01T02:00:00Z')),'2026-11-30')
})

test('source columns select current attempt and newest observed RSVP, not arrival order',()=>{
 const slot='2026-12-07T15:00:00.000Z',row={meeting_datetime_ist:'2026-12-07T20:30:00'}
 const data=(event_type,status,at,extra={})=>({data:{event_type,status,schedule_key:slot,happened_at_utc:at,...extra}})
 const trusted={source_system:'VIKTOR',actor_member_id:'U0C0FJBDRGC'}
 const snap=data('VIKTOR_RSVP_SNAPSHOT',null,'2026-12-07T13:17:39Z',{...trusted,observation_basis:'SLACK_REPORTED',client_rsvp:{status:'CONFLICT'},prospect_rsvp:{status:'NO_RSVP'}})
 const decline=data('VIKTOR_MEETING_UPDATE','DECLINED','2026-12-07T14:03:00Z',{...trusted,category:'INVITATION',party:'PROSPECT',external_event_id:'decline'})
 const sdr=data('SDR_FOLLOWUP_UPDATE','DECLINED','2026-12-07T14:31:16Z')
 const previous=data('SDR_FOLLOWUP_UPDATE','CONFIRMED','2026-12-07T14:35:00Z',{schedule_key:'2026-12-08T15:00:00.000Z'})
 const wrong=data('VIKTOR_MEETING_UPDATE','ACCEPTED','2026-12-07T14:45:00Z',{...trusted,actor_member_id:'OTHER',category:'INVITATION',party:'PROSPECT'})
 const events=[decline,snap,sdr,previous,wrong]
 assert.deepEqual(projectMeetingRegisterUpdates({...row,journey_events_json:JSON.stringify(events)}),{sdr_update:'Declined',viktor_update:'Client: Conflicting responses · Prospect update: Declined'})
 assert.deepEqual(projectMeetingRegisterUpdates({...row,meeting_datetime_ist:'2026-12-09T01:30:00',journey_events_json:JSON.stringify(events)}),{sdr_update:'Not recorded',viktor_update:'Not recorded'})
 const corrected=data('VIKTOR_MEETING_UPDATE','CORRECTED','2026-12-07T14:50:00Z',{...trusted,category:'VERIFICATION',correction_event_id:'decline'})
 assert.match(projectMeetingRegisterUpdates({...row,journey_events_json:JSON.stringify([...events,corrected])}).viktor_update,/Prospect: No response/)
 assert.deepEqual(projectMeetingRegisterUpdates({...row,journey_events_json:'{broken'}),{sdr_update:'Not recorded',viktor_update:'Not recorded'})
})
test('two source columns are visible after Outcome without losing saved preferences',()=>{
 const layout=extendRegisterLayout(['id','client','outcome','sdr_update','viktor_update','call','invite'],['call'],{order:['id','outcome','client','invite','call'],hidden:['call'],widths:{client:220}},['sdr_update','viktor_update'],'outcome')
 assert.deepEqual(layout.order,['id','outcome','sdr_update','viktor_update','client','invite','call'])
 assert.deepEqual(layout.hidden,['call']);assert.equal(layout.widths.client,220)
})
