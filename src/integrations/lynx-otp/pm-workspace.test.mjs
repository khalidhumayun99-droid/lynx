import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {listPmMeetings,listPmAtlOptions,getPmMeeting,submitPmAction,updatePmInviteAccepted,listPmAssignmentOptions,submitPmAssignment,isPmReassignmentActor} from './pm-workspace.ts'
import {currentCtDate,rangeForPreset,rangeLength,shiftRange} from '../../features/pm-workspace/date-range.ts'

const base=(id='1087',origin='QFR')=>({
 id,account:'Sigma',company_name:'SEW-Eurodrive',prospect_name:'David Ramirez',
 prospect_email:'prospect@example.org',phone_number:'+1 202-555-0101',sdr_email:'sdr@example.org',
 client_invited:'true',invite_accepted:'false',atl:'Karan P',atl_name:'Karan P',
 invite_updated_at:null,invite_update_actor:null,invite_update_reason:null,
 actual_date:'2026-11-25',meeting_datetime_ct:'2026-11-25T09:00:00',
 meeting_datetime_ist:'2026-11-25T20:30:00',meeting_time:'10:00 AM',
 time_zone:'America/New_York',verdict:null,canonical_status:'Pending',is_approved:1,
 is_show:0,is_no_show:0,is_cancelled:0,is_rescheduled:0,
 updated_at:'2026-11-26T08:00:00Z',refresh_run_id:origin,
 workflow_source_channel_id:origin==='CHUCK_SLACK'?'C0BLP1GCSE6':null,
 workflow_submission_id:origin==='CHUCK_SLACK'?'submitted':null,
 approval_status:'APPROVED',activity_version:4,sdr_followup_count:1,
 sdr_followup_1:JSON.stringify({date:'2026-11-24T12:00:00Z',outcome:'CONFIRMED',notes:'Joined briefing'}),
 sdr_followup_2:null,sdr_followup_3:null,sdr_followup_4:null,sdr_followup_5:null,
 reschedule_count:0,sdr_reschedule_1:null,sdr_reschedule_2:null,sdr_reschedule_3:null,
 pm_prospect_showed:null,pm_client_showed:null,pm_rating:null,pm_notes:null,pm_update_date_utc:null,
 pm_attempt_key:null,pm_actor_member_id:null,pm_latest_event_id:null,
 pm_outcome_history:'[]',journey_events_json:'[]',scheduled_actions_json:'[]',
 workflow_last_reschedule_json:null,workflow_qfr_source_schedule_json:null
})
const actor='U0C0FJBDRGC'
const common={id:'1087',expectedVersion:4,expectedUpdatedAt:'2026-11-26T08:00:00Z',
 requestId:'12345678-1234-4123-8123-123456789abc'}
function fixture(row=base(),actorNames={}){
 const calls=[],requests=[]
 const db={prepare(sql){
  const query={sql,args:[],bind(...args){this.args=args;return this},
   async first(){calls.push(this);return sql.includes('COUNT(*)')?{total:1}:row},
   async all(){calls.push(this);
    if(sql.startsWith('SELECT member_id,name FROM org_people'))return {results:this.args
     .filter(memberId=>Object.hasOwn(actorNames,memberId))
     .map(memberId=>({member_id:memberId,name:actorNames[memberId]}))};
    return {results:[row]}},
   async run(){throw Error('PM workflow must not directly mutate D1')}
  }
  return query
 },
 async batch(statements){calls.push(...statements)
  return statements.map(()=>({meta:{changes:1}}))}}
 const service={async fetch(request){
  const body=await request.json()
  requests.push({url:request.url,actor:body.actor,keys:Object.keys(body),
   authorization:request.headers.get('authorization')})
  return Response.json({ok:true,saved:true,verdict:'No Show',eventId:'from-chuck',newDate:'2026-12-02'})
 }}
 const env={LYNX_PM_TEST_CHANNEL_ID:'C0CGFMA9E4E',
  CHUCK_OTP_DELIVERY:service,LYNX_ADMIN_BRIDGE_TOKEN:'s'.repeat(48)}
 return {db,calls,requests,service,env}
}
test('CT calendar presets and range arrows handle weekdays and DST correctly',()=>{
 assert.equal(currentCtDate(new Date('2026-11-26T02:00:00Z')),'2026-11-25')
 assert.deepEqual(rangeForPreset('today','2026-11-26'),{from:'2026-11-26',to:'2026-11-26'})
 assert.deepEqual(rangeForPreset('tomorrow','2026-11-26'),{from:'2026-11-27',to:'2026-11-27'})
 assert.deepEqual(rangeForPreset('yesterday','2026-11-26'),{from:'2026-11-25',to:'2026-11-25'})
 assert.deepEqual(rangeForPreset('this_week','2026-11-26'),{from:'2026-11-23',to:'2026-11-29'})
 assert.deepEqual(rangeForPreset('next_week','2026-11-26'),{from:'2026-11-30',to:'2026-12-06'})
 assert.deepEqual(shiftRange('2026-11-23','2026-11-29',7),{from:'2026-11-30',to:'2026-12-06'})
 assert.equal(rangeLength('2026-11-23','2026-11-29'),7)
 assert.equal(rangeLength('2026-01-01','2026-12-31'),365)
})
test('Meeting grid joins qbo_records and qbo_activity using scheduled CT date, column filters and pagination',async()=>{
 const f=fixture()
 const result=await listPmMeetings(f.db,{
  from:'2026-11-25',to:'2026-11-30',pageSize:200,
  client:'Sigma',prospect:'David',responseId:'1087',
  status:'no_show',followup:'updated',origin:'QFR',
  sort:'client',direction:'desc'},f.env)
 assert.equal(result.status,200)
 assert.equal(result.body.rows.length,1)
 assert.equal(result.body.rows[0].id,'1087')
 assert.equal(result.body.rows[0].prospectPhone,'+1 202-555-0101')
 assert.equal(result.body.rows[0].meetingDateCt,'2026-11-25')
 assert.equal(result.body.rows[0].rescheduleAllowed,true)
 assert.equal(result.body.rows[0].latestFollowup.status,'CONFIRMED')
 assert.equal(result.body.rows[0].clientInvited,true)
 assert.equal(result.body.rows[0].inviteAccepted,false)
 assert.deepEqual(result.body.rows[0].followupResults.map(x=>x.status),['CONFIRMED'])
 assert.equal(result.body.rows[0].followupConfirmed,true)
 const sql=f.calls.find(x=>x.sql.startsWith('SELECT q.id'))
 assert.match(sql.sql,/q\.qbo='Meeting'/)
 assert.match(sql.sql,/meeting_datetime_ct/)
 assert.doesNotMatch(sql.sql,/booked_date/)
 assert.match(sql.sql,/ORDER BY LOWER\(q\.account\) DESC/)
 assert.match(sql.sql,/sdr_followup_count/)
 assert.match(sql.sql,/q\.client_invited/)
 assert.match(sql.sql,/q\.invite_accepted/)
 assert.doesNotMatch(sql.sql,/a\.scheduled_actions_json/,'grid must not load full scheduling tasks for 200 rows')
 assert.equal(sql.args.at(-2),201,'Limit-plus-one returns 200 rows with a hasMore sentinel')
})
test('QFR PM reschedule delegates to central CHUCK operational workflow',async()=>{
 const f=fixture()
 const result=await submitPmAction(f.db,{
  ...common,newDate:'2026-12-02',newClock:'2:30',newAmpm:'PM',
  newZone:'America/New_York',prospectName:'David Ramirez',
  prospectEmail:'prospect@example.org'},actor,'reschedule',f.env)
 assert.equal(result.status,200)
 assert.equal(f.requests.length,1)
 assert.match(f.requests[0].url,/\/internal\/lynx-pm\/reschedule$/)
})
test('PM outcome delegates to original CHUCK Ops Meeting Update service',async()=>{
 const f=fixture()
 const result=await submitPmAction(f.db,{
  ...common,prospectShowed:false,clientShowed:true,rating:null,notes:'Prospect absent'
 },actor,'outcome',f.env)
 assert.equal(result.status,200)
 assert.equal(result.body.verdict,'No Show')
 assert.equal(f.requests.length,1)
 assert.match(f.requests[0].url,/\/internal\/lynx-pm\/outcome$/)
 assert.equal(f.requests[0].actor,actor)
 assert.equal(f.requests[0].authorization,'Bearer '+'s'.repeat(48))
})
test('CHUCK reschedule delegates the ORIGINAL prospect-local fields without direct SQL writes',async()=>{
 const f=fixture(base('261125-2','CHUCK_SLACK'))
 const result=await submitPmAction(f.db,{
  ...common,id:'261125-2',newDate:'2026-12-02',newClock:'2:30',newAmpm:'PM',
  newZone:'America/New_York',prospectName:'David Ramirez',
  prospectEmail:'prospect@example.org'},actor,'reschedule',f.env)
 assert.equal(result.status,200)
 assert.equal(f.requests.length,1)
 assert.match(f.requests[0].url,/\/internal\/lynx-pm\/reschedule$/)
 assert.ok(f.requests[0].keys.includes('newZone'))
 assert.ok(f.requests[0].keys.includes('newAmpm'))
 assert.ok(!f.requests[0].keys.includes('newTimeCt'))
})
test('stale master/activity revisions cannot be submitted',async()=>{
 const f=fixture()
 const out=await submitPmAction(f.db,{
  ...common,expectedVersion:3,prospectShowed:false,clientShowed:false,
  rating:null,notes:''},actor,'outcome',f.env)
 assert.equal(out.status,409)
 assert.equal(f.requests.length,0)
})
test('custom meeting date range supports yearly historical browsing with pagination',async()=>{
 const f=fixture()
 const r=await listPmMeetings(f.db,{from:'2026-01-01',to:'2026-12-31',pageSize:25},f.env)
 assert.equal(r.status,200)
 const invalid=await listPmMeetings(f.db,{from:'2025-01-01',to:'2026-12-31'},f.env)
 assert.equal(invalid.status,400)
})
test('meeting details show history and original follow-ups',async()=>{
 const f=fixture()
 const r=await getPmMeeting(f.db,'1087',f.env)
 assert.equal(r.status,200)
 assert.equal(r.body.followups[0].status,'CONFIRMED')
 assert.equal(r.body.meeting.prospectEmail,'prospect@example.org')
 assert.equal(r.body.meeting.prospectPhone,'+1 202-555-0101')
})

test('QFR operational schedule survives workbook divergence and is visible as source drift',async()=>{
 const row={...base(),actual_date:'2026-12-03',meeting_datetime_ct:'2026-12-03T09:00:00',
  workflow_last_reschedule_json:JSON.stringify({event_type:'RESCHEDULED'}),
  workflow_qfr_source_schedule_json:JSON.stringify({date:'2026-11-25',time:'10:00 AM',
    timezone:'America/New_York',ct:'2026-11-25T09:00:00',observed_at_utc:'2026-11-26T10:00:00Z'})}
 const f=fixture(row),view=await getPmMeeting(f.db,row.id,f.env)
 assert.equal(view.status,200)
 assert.equal(view.body.meeting.meetingDateCt,'2026-12-03')
 assert.equal(view.body.meeting.sourceSync.sourceDiffers,true)
 assert.equal(view.body.meeting.sourceSync.sourceDate,'2026-11-25')
})

test('each recorded SDR follow-up is preserved DNP then Confirmed; obsolete planned entries are hidden',async()=>{
 const member1='U0B0APEV3S9',member2='U0BKAFFDQLE'
 const event=(type,taskId,actor,status='',at='2026-11-25T15:30:00Z')=>({
  origin:'CHUCK_RUNTIME',data:{event_id:'ev:'+taskId,event_type:type,related_task_id:taskId,
   actor_member_id:actor,happened_at_utc:at,status}
 })
 const row={...base('1087'),sdr_followup_count:2,
  sdr_followup_1:JSON.stringify({date:'2026-11-25T14:00:00Z',
   outcome:'NO_ANSWER',notes:'Did not pick up',actor_member_id:member1,task_id:'sdr-update:1'}),
  sdr_followup_2:JSON.stringify({date:'2026-11-25T15:45:00Z',
   outcome:'CONFIRMED',notes:'Confirmed appointment',actor_member_id:member2,task_id:'sdr-update:2'}),
  scheduled_actions_json:JSON.stringify([
   {data:{task_id:'sdr-sop:D1',task_status:'SKIPPED'}},
   {data:{task_id:'sdr-sop:H1',task_status:'SKIPPED'}}
  ]),
  journey_events_json:JSON.stringify([
   event('FOLLOWUP_PLANNED','sdr-sop:D1','CHUCK'),
   event('SDR_FOLLOWUP_UPDATE','sdr-update:1',member1,'NO_ANSWER','2026-11-25T14:00:00Z'),
   event('FOLLOWUP_PLANNED','sdr-sop:H1','CHUCK'),
   event('SDR_FOLLOWUP_UPDATE','sdr-update:2',member2,'CONFIRMED','2026-11-25T15:45:00Z')
  ]),
  pm_prospect_showed:1,pm_client_showed:1,pm_attempt_key:'qfr|2026-11-25|10:00 AM|America/New_York',
  pm_actor_member_id:member1
 }
 const f=fixture(row,{[member1]:'Abhishek Jadhav',[member2]:'Recorded SDR'})
 const grid=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30'},f.env)
 assert.deepEqual(grid.body.rows[0].followupResults.map(x=>x.status),['NO_ANSWER','CONFIRMED'])
 assert.equal(grid.body.rows[0].followupConfirmed,true)
 const detail=await getPmMeeting(f.db,row.id,f.env)
 assert.equal(detail.status,200)
 assert.deepEqual(detail.body.followups.map(x=>x.number),[1,2])
 assert.deepEqual(detail.body.followups.map(x=>x.status),['NO_ANSWER','CONFIRMED'])
 assert.deepEqual(detail.body.followups.map(x=>x.actor),['Abhishek Jadhav','Recorded SDR'])
 assert.deepEqual(detail.body.timeline.map(x=>x.type),['SDR_FOLLOWUP_UPDATE','SDR_FOLLOWUP_UPDATE'])
 assert.deepEqual(detail.body.timeline.map(x=>x.status),['CONFIRMED','NO_ANSWER'])
 assert.deepEqual(detail.body.timeline.map(x=>x.actor),['Recorded SDR','Abhishek Jadhav'])
 assert.equal(detail.body.meeting.pmOutcome.actor,'Abhishek Jadhav')
 assert.deepEqual(detail.body.timeline.map(x=>x.attempt),[2,1])
 const lookup=f.calls.filter(x=>x.sql.startsWith('SELECT member_id,name FROM org_people'))
 assert.equal(lookup.length,1,'actor lookup is batched, not one query per event')
 const meetingReads=f.calls.filter(x=>x.sql.startsWith('SELECT q.id'))
 assert.equal(meetingReads.length,2,'one grid read and one selected-meeting read')
 assert.doesNotMatch(meetingReads[0].sql,/a\.scheduled_actions_json/,'grid does not transfer task JSON')
 assert.match(meetingReads[1].sql,/a\.scheduled_actions_json/,
  'single-meeting detail includes task statuses for suppressing stale plans')
 assert.deepEqual(lookup[0].args,[member2,member1])
})
test('active planned follow-up remains visible until confirmed; unknown member IDs are not exposed',async()=>{
 const row={...base(),sdr_followup_count:0,sdr_followup_1:null,
  scheduled_actions_json:JSON.stringify([{data:{task_id:'future-task',task_status:'PLANNED'}}]),
  journey_events_json:JSON.stringify([{data:{event_id:'event-future',event_type:'FOLLOWUP_PLANNED',
   related_task_id:'future-task',actor_member_id:'CHUCK',happened_at_utc:'2026-11-25T00:00:00Z'}},
   {data:{event_id:'event-unknown',event_type:'OPS_MEETING_OUTCOME',
    actor_member_id:'U0ZZZZZZZZZ',happened_at_utc:'2026-11-25T01:00:00Z'}}])
 }
 const f=fixture(row)
 const detail=await getPmMeeting(f.db,row.id,f.env)
 assert.deepEqual(detail.body.timeline.map(x=>x.type),['OPS_MEETING_OUTCOME','FOLLOWUP_PLANNED'])
 assert.deepEqual(detail.body.timeline.map(x=>x.actor),['Team member','CHUCK automation'])
 assert.equal(detail.body.meeting.followupConfirmed,false)
})
test('invitation values remain distinct from actual PM show/no-show and never infer missing answers',async()=>{
 const f=fixture({...base(),client_invited:'yes',invite_accepted:null,
  pm_prospect_showed:0,pm_client_showed:1,pm_attempt_key:'qfr|2026-11-25|10:00 AM|America/New_York'})
 const rows=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30'},f.env)
 assert.equal(rows.body.rows[0].clientInvited,true)
 assert.equal(rows.body.rows[0].inviteAccepted,null)
 assert.equal(rows.body.rows[0].pmOutcome.prospectShowed,false)
 assert.equal(rows.body.rows[0].status,'No Show')
})

test('ATL filter uses the Meeting ATL and active SDR reporting fallback without an inferred owner',async()=>{
 const f=fixture()
 const r=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30',atl:'Karan P',
  sort:'atl',direction:'asc'},f.env)
 assert.equal(r.status,200)
 assert.equal(r.body.rows[0].atl,'Karan P')
 const query=f.calls.find(x=>x.sql.startsWith('SELECT q.id'))
 assert.match(query.sql,/sdr_reporting_mapping m/)
 assert.match(query.sql,/m\.active=1/)
 assert.match(query.sql,/LOWER\(m\.sdr_email\)=LOWER\(q\.email\)/)
 assert.match(query.sql,/LOWER\(COALESCE\(NULLIF\(TRIM\(q\.atl\)/)
 assert.ok(query.args.includes('Karan P'))
 const options=await listPmAtlOptions(f.db,f.env)
 assert.equal(options.status,200)
 assert.equal(options.body.options[0].value,'Karan P')
 const unassigned=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30',atl:'__unassigned__'},f.env)
 assert.equal(unassigned.status,200)
 assert.ok(f.calls.some(x=>x.sql.includes("AND COALESCE(NULLIF(TRIM(q.atl),''")))
})

test('ordinary ATL/TL can submit audited invite acceptance; other roles require explicit verified owner authority',async()=>{
 const payload={...common,accepted:true,reason:'Verified via direct prospect reply'}
 for(const role of ['sdr','pm','apm','sdt','management']){
  const f=fixture()
  const out=await updatePmInviteAccepted(f.db,payload,actor,role,f.env)
  assert.equal(out.status,403,role)
  assert.equal(f.calls.length,0,role)
 }
 const f=fixture()
 const out=await updatePmInviteAccepted(f.db,payload,actor,'atl',f.env)
 assert.equal(out.status,200)
 assert.equal(out.body.saved,true)
 assert.equal(out.body.accepted,true)
 const statements=f.calls.filter(x=>x.sql.startsWith('UPDATE qbo_activity')||
  x.sql.startsWith('INSERT INTO qbo_admin_field_overrides')||
  x.sql.startsWith('UPDATE qbo_records SET invite_accepted='))
 assert.equal(statements.length,3)
 assert.match(statements[0].sql,/json_insert\(journey_events_json/)
 assert.match(statements[0].sql,/version=version\+1/)
 assert.match(statements[0].sql,/q\.updated_at=\?/)
 assert.match(statements[1].sql,/ON CONFLICT\(record_id,field_name\) DO UPDATE/)
 assert.equal(statements[1].args[1],JSON.stringify('true'))
 assert.match(statements[2].sql,/qbo='Meeting'/)
 assert.equal(statements[2].args[0],'true')
 const audit=JSON.parse(statements[0].args[0])
 assert.equal(audit.data.actor_member_id,actor)
 assert.equal(audit.data.actor_role,'ATL')
 assert.equal(audit.data.event_type,'INVITE_ACCEPTANCE_UPDATED')
 assert.equal(audit.data.old,false)
 assert.equal(audit.data.new,true)
 const second=fixture()
 const tl=await updatePmInviteAccepted(second.db,{...payload,accepted:null},actor,'tl',second.env)
 assert.equal(tl.status,200)
 assert.equal(second.calls.find(x=>x.sql.startsWith('UPDATE qbo_records SET invite_accepted=')).args[0],null)
 assert.equal(second.calls.find(x=>x.sql.startsWith('INSERT INTO qbo_admin_field_overrides')).args[1],'null')
})

test('Invite Accepted updates reject unauthorized fields, stale revisions and no-op changes',async()=>{
 const invalid=fixture()
 const bad=await updatePmInviteAccepted(invalid.db,{...common,accepted:true,reason:'Evidence received',
  rescheduleMeeting:true},actor,'atl',invalid.env)
 assert.equal(bad.status,400)
 assert.equal(invalid.calls.length,0)
 const stale=fixture()
 const result=await updatePmInviteAccepted(stale.db,{...common,accepted:true,reason:'Verified reply',
  expectedVersion:3},actor,'atl',stale.env)
 assert.equal(result.status,409)
 assert.equal(stale.calls.filter(x=>x.sql.startsWith('UPDATE qbo_activity')).length,0)
 const noop=fixture()
 const response=await updatePmInviteAccepted(noop.db,{...common,accepted:false,reason:'Confirmed unchanged'},
  actor,'tl',noop.env)
 assert.equal(response.status,200)
 assert.equal(response.body.already,true)
 assert.equal(noop.calls.filter(x=>x.sql.startsWith('UPDATE qbo_activity')).length,0)
})

test('server enforces role-specific workspace capabilities, not just frontend buttons',async()=>{
 const fs=await import('node:fs')
 const gateway=fs.readFileSync(new URL('./gateway.ts',import.meta.url),'utf8')
 assert.doesNotMatch(gateway,/sdr:\{role:'SDR',team:'SDR'\}/)
 assert.match(gateway,/if\(!verifiedRole\)return reply\(\{ok:false,error:'Meeting workspace permission required'\},403\)/)
 assert.match(gateway,/atl:\{role:'ATL',team:'SDR'\}/)
 assert.match(gateway,/tl:\{role:'TL',team:'SDR'\}/)
 assert.match(gateway,/canPmWrite=\['pm','apm'\]/)
 assert.match(gateway,/canInviteWrite=\['atl','tl'\]/)
 assert.match(gateway,/path\.endsWith\('\/invite-accepted'\)&&!canInviteWrite/)
 assert.match(gateway,/path\.endsWith\('\/outcome'\)\|\|path\.endsWith\('\/cancel'\)/)
 assert.match(gateway,/path\.endsWith\('\/reschedule'\)&&!canReschedule/)
 assert.match(gateway,/canReschedule=canPmWrite\|\|role==='atl'&&!ownerInviteMode/)
 assert.match(gateway,/saving&&!secureOrigin\(request\)/)
 assert.match(gateway,/WHERE member_id=\? AND active=1 AND role=\? AND team=\? LIMIT 1/)
})

test('assigned PM appears in the meeting row from canonical QBO activity and directory',async()=>{
 const f=fixture({...base(),assigned_pm_member_id:'U0B07Q1JREX',assigned_pm_name:'Pedro Palacios'})
 const rows=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30'},f.env)
 assert.equal(rows.body.rows[0].assignedPmMemberId,'U0B07Q1JREX')
 assert.equal(rows.body.rows[0].assignedPmName,'Pedro Palacios')
 assert.match(f.calls.find(c=>c.sql.includes('ORDER BY'))?.sql||'',/org_people pm/)
})
test('PM picker is restricted to active exact PM role by SQL',async()=>{
 const f=fixture()
 const options=await listPmAssignmentOptions(f.db)
 assert.equal(options.status,200)
 const sql=f.calls.find(c=>c.sql.includes("role='PM'")&&c.sql.includes("team='APM'"))
 assert.ok(sql)
 assert.match(sql.sql,/active=1/)
})
for(const assigner of ['U0BFWF3T0H5','U0B07Q1JREX','U0AVDCE4CNB','U0CJZUQH7AN','U0C3ZASSW81','U0FUTUREPM123'])test('Active PM assignment delegates the verified actor and payload to CHUCK: '+assigner,async()=>{
 const f=fixture()
 const out=await submitPmAssignment({...common,assignedPmMemberId:'U0B07Q1JREX'},
  assigner,'pm',f.env)
 assert.equal(out.status,200)
 assert.equal(f.requests.length,1)
 assert.match(f.requests[0].url,/\/internal\/lynx-pm\/assign$/)
 assert.equal(f.requests[0].actor,assigner)
 assert.ok(f.requests[0].keys.includes('assignedPmMemberId'))
 assert.equal(f.calls.filter(c=>/^UPDATE|^INSERT/.test(c.sql)).length,0)
})
test('Non-PM roles cannot assign and produce no upstream calls',async()=>{
 const f=fixture()
 const payload={...common,assignedPmMemberId:'U0B07Q1JREX'}
 for(const role of ['apm','atl','tl','sdr','coe','management']){
  const out=await submitPmAssignment(payload,'U0BH0RG8DHU',role,f.env)
  assert.equal(out.status,403)
 }
 assert.equal(f.requests.length,0)
})
test('server gateway restricts PM assignment and excludes SDR or APM recipient role',async()=>{
 const {readFileSync}=await import('node:fs')
 const gateway=readFileSync(new URL('./gateway.ts',import.meta.url),'utf8')
 assert.match(gateway,/canAssignPm=role==='pm'&&env\.LYNX_PM_WORKSPACE_WRITES_ENABLED==='true'/)
 assert.match(gateway,/canReassignPm=canAssignPm&&isPmReassignmentActor\(found\.row\.slack_member_id\)/)
 assert.match(gateway,/submitPmAssignment\(input,found\.row\.slack_member_id,role,env\)/)
 assert.equal(isPmReassignmentActor('U0BFWF3T0H5'),true)
 assert.equal(isPmReassignmentActor('U0B07Q1JREX'),true)
 assert.equal(isPmReassignmentActor('U0AVDCE4CNB'),false)
 assert.equal(isPmReassignmentActor('U0CJZUQH7AN'),false)
 assert.equal(isPmReassignmentActor('U0C3ZASSW81'),false)
 assert.equal(isPmReassignmentActor('U0BH0RG8DHU'),false)
 assert.match(gateway,/path\.endsWith\('\/assign'\)\|\|path\.endsWith\('\/pms'\)/)
 assert.match(gateway,/if\(\(path\.endsWith\('\/assign'\)/)
 assert.doesNotMatch(gateway,/apm.*canAssignPm/)
})

test('LYNX UI hides reassignment control from ordinary PMs; CHUCK denial is propagated',async()=>{
 const {readFileSync}=await import('node:fs')
 const page=readFileSync(new URL('../../features/pm-workspace/page.tsx',import.meta.url),'utf8')
 assert.match(page,/canAssignPm&&\(!selected\.meeting\.assignedPmMemberId\|\|access\.canReassignPm\)/)
 assert.match(page,/assignedPmMemberId\?'Reassign PM':'Assign PM'/)
 const f=fixture()
 f.env.CHUCK_OTP_DELIVERY={async fetch(){return Response.json({ok:false,error:'Only Baruch and Pedro can reassign an existing meeting PM.'},{status:403})}}
 const denied=await submitPmAssignment({...common,assignedPmMemberId:'U0B07Q1JREX'},'U0AVDCE4CNB','pm',f.env)
 assert.equal(denied.status,403)
 assert.match(denied.body.error,/Only Baruch and Pedro/)
})

test('Assigned PM filter works across every page, with exact IDs, Unassigned, and existing scope',async()=>{
 const db=new DatabaseSync(':memory:')
 const alice='U0000000001',bob='U0000000002',former='U0000000003',testOnly='U0000000004',idle='U0000000005',unknown='U0000000006'
 const qCols='id,account,company_name,prospect_name,prospect_email,phone_number,client_invited,invite_accepted,atl,email,actual_date,meeting_time,time_zone,meeting_datetime_ct,meeting_datetime_ist,verdict,canonical_status,is_approved,is_show,is_no_show,is_cancelled,is_rescheduled,updated_at,refresh_run_id,workflow_source_channel_id,workflow_submission_id,workflow_last_reschedule_json,workflow_qfr_source_schedule_json,qbo,record_type'.split(',')
 const aCols='response_id,qbo_type,approval_status,version,assigned_pm_member_id,sdr_followup_count,sdr_followup_1,sdr_followup_2,sdr_followup_3,sdr_followup_4,sdr_followup_5,reschedule_count,sdr_reschedule_1,sdr_reschedule_2,sdr_reschedule_3,pm_prospect_showed,pm_client_showed,pm_rating,pm_notes,pm_update_date_utc,pm_attempt_key,pm_actor_member_id,pm_latest_event_id,pm_outcome_history,journey_events_json'.split(',')
 try{
  db.exec('CREATE TABLE qbo_records('+qCols.join(',')+',PRIMARY KEY(id));CREATE TABLE qbo_activity('+aCols.join(',')+',PRIMARY KEY(response_id,qbo_type));CREATE INDEX idx_qbo_activity_assigned_pm ON qbo_activity(assigned_pm_member_id,qbo_type);CREATE TABLE org_people(member_id TEXT PRIMARY KEY,name TEXT,active INTEGER,role TEXT,team TEXT);CREATE TABLE sdr_reporting_mapping(active INTEGER,sdr_email TEXT,atl_name TEXT);CREATE TABLE qbo_admin_field_overrides(record_id,field_name,active,modified_at,actor_member_id,reason)')
  const person=db.prepare('INSERT INTO org_people VALUES(?,?,?,?,?)')
  person.run(alice,'Same Name',1,'PM','APM');person.run(bob,'Same Name',1,'PM','APM')
  person.run(former,'Former PM',0,'PM','APM');person.run(testOnly,'Test-only Former PM',0,'PM','APM')
  person.run(idle,'Available PM',1,'PM','APM')
  const addQ=db.prepare('INSERT INTO qbo_records VALUES('+qCols.map(()=>'?').join(',')+')')
  const addA=db.prepare('INSERT INTO qbo_activity VALUES('+aCols.map(()=>'?').join(',')+')')
  const meeting=(id,owner,overrides={},missingActivity=false)=>{
   const b={...base(id),email:'sdr@example.org',qbo:'Meeting',record_type:'Meeting',...overrides}
   addQ.run(...qCols.map(c=>b[c]??null))
   if(!missingActivity){
    const a={...b,response_id:id,qbo_type:b.qbo,version:4,assigned_pm_member_id:owner}
    addA.run(...aCols.map(c=>a[c]??null))
   }
  }
  for(let i=0;i<26;i++)meeting('A'+String(i).padStart(2,'0'),alice,
   i===0?{meeting_datetime_ct:'2026-11-25T12:00:00'}:
   i===1?{meeting_datetime_ct:'2026-11-25T08:30:00'}:
   i===2?{meeting_datetime_ct:null}:
   i===3?{meeting_datetime_ct:'2026-11-25'}:
   i===4?{meeting_datetime_ct:'2026-11-25T00:00:00'}:{})
  meeting('B01',bob);meeting('F01',former);meeting('U01',null);meeting('U02','')
  meeting('U03',null,{},true);meeting('M01',unknown)
  meeting('T01',testOnly,{refresh_run_id:'CHUCK_SLACK',workflow_source_channel_id:'C0CGFMA9E4E',workflow_submission_id:'test'})
  meeting('N01',alice,{qbo:'NDA',record_type:'NonMeeting'})
  meeting('O01',alice,{actual_date:'2026-12-01',meeting_datetime_ct:'2026-12-01T09:00:00'})
  meeting('L01',alice,{atl:'Another ATL'})
  let queries=0
  const d1={prepare(sql){return {bind(...args){return {
   async first(){queries++;return db.prepare(sql).get(...args)??null},
   async all(){queries++;return {results:db.prepare(sql).all(...args)}}
  }}}}}
  const env={LYNX_PM_TEST_CHANNEL_ID:'C0CGFMA9E4E'}
  const filter={from:'2026-11-25',to:'2026-11-25',pageSize:25,atl:'Karan P'}
  const first=await listPmMeetings(d1,{...filter,assignedPm:alice},env)
  assert.equal(first.status,200);assert.equal(first.body.total,26);assert.equal(first.body.rows.length,25)
  assert.equal(first.body.hasMore,true)
  assert.ok(first.body.rows.every(x=>x.assignedPmMemberId===alice))
  const last=await listPmMeetings(d1,{...filter,assignedPm:alice,offset:25},env)
  assert.equal(last.body.total,26);assert.equal(last.body.rows.length,1);assert.equal(last.body.hasMore,false)
  // Default chronology must precede LIMIT/OFFSET, not merely sort the visible page.
  const expected=['A04','A01',...Array.from({length:21},(_,i)=>'A'+String(i+5).padStart(2,'0')),'A00','A02','A03']
  assert.deepEqual([...first.body.rows,...last.body.rows].map(x=>x.id),expected)
  const descending=await listPmMeetings(d1,{...filter,assignedPm:alice,pageSize:50,sort:'date',direction:'desc'},env)
  assert.deepEqual(descending.body.rows.map(x=>x.id),['A00',...expected.slice(2,23).reverse(),'A01','A04','A03','A02'])
  const multiDay=await listPmMeetings(d1,{...filter,to:'2026-12-01',assignedPm:alice,pageSize:50},env)
  assert.deepEqual(multiDay.body.rows.map(x=>x.id),[...expected,'O01'])
  const byId=await listPmMeetings(d1,{...filter,assignedPm:alice,pageSize:50,sort:'id',direction:'asc'},env)
  assert.deepEqual(byId.body.rows.map(x=>x.id),Array.from({length:26},(_,i)=>'A'+String(i).padStart(2,'0')))
  const other=await listPmMeetings(d1,{...filter,assignedPm:bob},env)
  assert.equal(other.body.total,1);assert.equal(other.body.rows[0].id,'B01')
  const missing=await listPmMeetings(d1,{...filter,assignedPm:'__unassigned__'},env)
  assert.equal(missing.body.total,3);assert.deepEqual(missing.body.rows.map(x=>x.id),['U01','U02','U03'])
  assert.ok(missing.body.rows.every(x=>x.assignedPmName==='Unassigned'))
  const unmapped=await listPmMeetings(d1,{...filter,assignedPm:unknown},env)
  assert.equal(unmapped.body.rows[0].assignedPmName,'Unknown PM')
  const all=await listPmMeetings(d1,filter,env)
  assert.equal(all.body.total,32)
  const options=await listPmAtlOptions(d1,env)
  assert.deepEqual(new Set(options.body.assignedPmOptions.map(x=>x.value)),new Set([alice,bob,former,idle,unknown]))
  assert.equal(options.body.assignedPmOptions.find(x=>x.value===alice).label,'Same Name ('+alice+')')
  assert.equal(options.body.assignedPmOptions.find(x=>x.value===former).label,'Former PM')
  const before=queries
  const bad=await listPmMeetings(d1,{...filter,assignedPm:"' OR 1=1 --"},env)
  assert.equal(bad.status,400);assert.equal(queries,before)
 }finally{db.close()}
})
test('Assigned PM filter uses the existing read gateway, resets pagination and clears with other filters',()=>{
 const page=readFileSync(new URL('../../features/pm-workspace/page.tsx',import.meta.url),'utf8')
 const gateway=readFileSync(new URL('./gateway.ts',import.meta.url),'utf8')
 assert.match(page,/aria-label="Filter Assigned PM"/)
 assert.match(page,/setAssignedPmFilter\(e\.target\.value\);setOffset\(0\)/)
 assert.match(page,/assignedPm:assignedPmFilter/)
 assert.match(page,/setAtlFilter\(''\);setAssignedPmFilter\(''\)/)
 assert.match(page,/setAssignedPmFilterOptions\(\(atlData\.assignedPmOptions/)
 assert.match(gateway,/assignedPm:params\.get\('assignedPm'\)\|\|''/)
 assert.match(gateway,/'atl','assignedPm','followup'/)
})


test('integer CHUCK IDs preserve PM source and string API contract',async()=>{
 const row=base(261201001,'CHUCK_SLACK');
 const f=fixture(row);
 const detail=await getPmMeeting(f.db,'261201001',f.env);
 assert.equal(detail.status,200);
 const result=await submitPmAction(f.db,{...common,id:'261201001',prospectShowed:true,clientShowed:false,rating:8,notes:'integer ID'},actor,'outcome',f.env);
 assert.equal(result.status,200);
 assert.equal(f.requests.length,1);
});

test('verified sole owner can update invitation only, with honest owner audit attribution',async()=>{
 const {SUPER_ADMIN_OWNER_SLACK_ID}=await import('./superadmin-policy.ts')
 const payload={...common,accepted:true,reason:'Verified invitation acceptance'}
 const wrong=fixture()
 assert.equal((await updatePmInviteAccepted(wrong.db,payload,'U1234567890','pm',wrong.env,true)).status,403)
 assert.equal(wrong.calls.length,0)
 const unverified=fixture()
 assert.equal((await updatePmInviteAccepted(unverified.db,payload,SUPER_ADMIN_OWNER_SLACK_ID,'pm',unverified.env)).status,403)
 assert.equal(unverified.calls.length,0)
 const owner=fixture()
 const out=await updatePmInviteAccepted(owner.db,payload,SUPER_ADMIN_OWNER_SLACK_ID,'pm',owner.env,true)
 assert.equal(out.status,200)
 const audit=JSON.parse(owner.calls.find(x=>x.sql.startsWith('UPDATE qbo_activity')).args[0])
 assert.equal(audit.origin,'LYNX_SUPER_ADMIN')
 assert.equal(audit.data.actor_member_id,SUPER_ADMIN_OWNER_SLACK_ID)
 assert.equal(audit.data.actor_role,'SUPER_ADMIN')
 assert.equal(audit.data.actor_org_role,'PM')
 assert.equal(audit.data.source,'LYNX_VERIFIED_SUPER_ADMIN')
 const fs=await import('node:fs')
 const gateway=fs.readFileSync(new URL('./gateway.ts',import.meta.url),'utf8')
 assert.match(gateway,/if\(!ownerActor\?\.isOwner\)/)
 assert.match(gateway,/canPmWrite=\['pm','apm'\]\.includes\(role\)&&!ownerInviteMode/)
 assert.match(gateway,/canAssignPm=role==='pm'&&env\.LYNX_PM_WORKSPACE_WRITES_ENABLED==='true'&&!ownerInviteMode/)
 assert.match(gateway,/updatePmInviteAccepted\(db,input,found\.row\.slack_member_id,role,env,ownerInviteMode,role==='atl'/)
 assert.match(gateway,/\['\/api\/lynx-auth\/pm\/access','\/api\/lynx-auth\/pm\/meeting','\/api\/lynx-auth\/pm\/invite-accepted'\]\.includes\(path\)/)
})


test('Viktor evidence is separate from attendance and call slots; corrections and old attempts stay historical',async()=>{
 const slot='2026-11-25T15:00:00.000Z',vk=(id,status,category='INVITATION',extra={})=>({data:{event_type:'VIKTOR_MEETING_UPDATE',event_id:'viktor:'+id,external_event_id:id,actor_member_id:'U0C0FJBDRGC',source_system:'VIKTOR',category,status,party:'PROSPECT',summary:'Calendar evidence',happened_at_utc:'2026-11-24T13:00:00.000Z',schedule_key:slot,...extra}})
 const call={data:{event_type:'SDR_FOLLOWUP_UPDATE',event_id:'call1',status:'CONFIRMED',happened_at_utc:'2026-11-24T12:00:00.000Z',schedule_key:slot}}
 const row={...base(),journey_events_json:JSON.stringify([call,vk('old','DECLINED','INVITATION',{schedule_key:'2026-11-24T15:00:00.000Z'}),vk('current','DECLINED')])}
 const f=fixture(row),d=await getPmMeeting(f.db,row.id,f.env)
 assert.equal(d.body.meeting.followupCount,1);assert.equal(d.body.meeting.status,'Pending');assert.equal(d.body.meeting.viktorIntelligence.invitation,'prospect: declined');assert.equal(d.body.meeting.viktorIntelligence.discrepancy,true)
 assert.equal(d.body.timeline[0].actor,'Viktor');assert.match(d.body.timeline[0].notes,/Calendar evidence/)
 const corrected={...row,journey_events_json:JSON.stringify([call,vk('current','DECLINED'),vk('fix','CORRECTED','VERIFICATION',{correction_event_id:'current',happened_at_utc:'2026-11-24T14:00:00.000Z'})])}
 const c=fixture(corrected),a=await getPmMeeting(c.db,row.id,c.env);assert.equal(a.body.meeting.viktorIntelligence.invitation,'');assert.equal(a.body.meeting.viktorIntelligence.discrepancy,false)
 const finished=fixture({...row,pm_prospect_showed:1,pm_client_showed:1,pm_attempt_key:'qfr|2026-11-25|10:00 AM|America/New_York',pm_update_date_utc:'2026-11-25T16:00:00Z'}),b=await getPmMeeting(finished.db,row.id,finished.env);assert.equal(b.body.meeting.status,'Show');assert.equal(b.body.meeting.viktorIntelligence.discrepancy,false)
 const moved=fixture({...row,meeting_datetime_ist:'2026-11-26T20:30:00'}),m=await getPmMeeting(moved.db,row.id,moved.env);assert.equal(m.body.meeting.viktorIntelligence,null);assert.ok(m.body.timeline.some(x=>x.actor==='Viktor'))
})


test('PM cancellation is a separate authenticated action with no attendance, rating or assignment inputs',async()=>{
 const f=fixture();
 const detail=await getPmMeeting(f.db,'1087',f.env);
 assert.equal(detail.body.meeting.cancellationAllowed,true);
 const saved=await submitPmAction(f.db,common,actor,'cancel',f.env);
 assert.equal(saved.status,200);assert.equal(f.requests.length,1);
 assert.match(f.requests[0].url,/\/internal\/lynx-pm\/cancel$/);
 assert.deepEqual(f.requests[0].keys.sort(),[...Object.keys(common),'actor'].sort());
 const cancelled=fixture({...base(),is_cancelled:1,verdict:'Cancelled',canonical_status:'Cancelled'});
 const closed=await getPmMeeting(cancelled.db,'1087',cancelled.env);
 assert.equal(closed.body.meeting.status,'Cancelled');assert.equal(closed.body.meeting.cancellationAllowed,false);
 const completed=fixture({...base(),is_show:1,verdict:'Show',canonical_status:'Show'});
 assert.equal((await getPmMeeting(completed.db,'1087',completed.env)).body.meeting.cancellationAllowed,false);
})

test('declined and cancelled remain separate closed dispositions; no PM attendance update required',async()=>{
 for(const status of ['Declined','Cancelled']){
  const f=fixture({...base(),verdict:status,canonical_status:status,is_cancelled:status==='Cancelled'?1:0,is_rescheduled:1});
  const detail=await getPmMeeting(f.db,'1087',f.env);
  assert.equal(detail.body.meeting.status,status);assert.equal(detail.body.meeting.pmUpdateRequired,false);assert.equal(detail.body.meeting.writable,false);assert.equal(detail.body.meeting.cancellationAllowed,false);
  assert.equal(detail.body.meeting.pmOutcome,null);
 }
 const f=fixture();
 for(const status of ['declined','cancelled','pending'])assert.equal((await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-25',status},f.env)).status,200);
 const pending=f.calls.filter(x=>x.sql.startsWith('SELECT COUNT(*)')).at(-1).sql;
 assert.match(pending,/NOT .*declined/i);
})
