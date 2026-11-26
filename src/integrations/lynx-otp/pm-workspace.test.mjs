import test from 'node:test'
import assert from 'node:assert/strict'
import {listPmMeetings,getPmMeeting,recordPmOutcome,requestPmReschedule} from './pm-workspace.ts'

const base=(id='1087',origin='QFR')=>({
 id,account:'Sigma',company_name:'SEW-Eurodrive',prospect_name:'David Ramirez',
 sdr_email:'',actual_date:'2026-11-25',meeting_datetime_ct:'2026-11-25T09:00:00',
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
 pm_outcome_history:'[]',journey_events_json:'[]'
})
const env={LYNX_PM_TEST_CHANNEL_ID:'C0CGFMA9E4E'}
function fixture(row=base()){
 const writes=[],queries=[]
 const db={
  prepare(sql){
   const statement={sql,args:[],bind(...args){this.args=args;return this},
    async first(){queries.push(this);return row},
    async all(){queries.push(this);return {results:[row]}},
    async run(){writes.push(this);return {meta:{changes:1}}}
   }
   return statement
  }
 }
 return {db,writes,queries}
}
const input={id:'1087',expectedVersion:4,expectedUpdatedAt:'2026-11-26T08:00:00Z',
 requestId:'12345678-1234-4123-8123-123456789abc'}
test('read projection selects only Meeting by current CT schedule, not booked date',async()=>{
 const f=fixture()
 const result=await listPmMeetings(f.db,{from:'2026-11-25',to:'2026-11-30'},env)
 assert.equal(result.status,200)
 assert.equal(result.body.rows.length,1)
 assert.equal(result.body.rows[0].id,'1087')
 assert.equal(result.body.rows[0].meetingDateCt,'2026-11-25')
 assert.equal(result.body.rows[0].latestFollowup.status,'CONFIRMED')
 assert.match(f.queries[0].sql,/q\.qbo='Meeting'/)
 assert.match(f.queries[0].sql,/meeting_datetime_ct/)
 assert.doesNotMatch(f.queries[0].sql,/booked_date/)
 const denied=await listPmMeetings(f.db,{from:'2026-11-25',to:'2027-12-31'},env)
 assert.equal(denied.status,400)
})
test('details include persisted follow-ups, not synthetic updates',async()=>{
 const f=fixture()
 const r=await getPmMeeting(f.db,'1087',env)
 assert.equal(r.status,200)
 assert.equal(r.body.meeting.id,'1087')
 assert.equal(r.body.followups[0].status,'CONFIRMED')
})
test('QFR PM outcome uses qbo_activity audit and never overwrites source-owned qbo_records',async()=>{
 const f=fixture()
 const r=await recordPmOutcome(f.db,{...input,prospectShowed:false,
  clientShowed:true,rating:null,notes:'Prospect absent'},'U0C0FJBDRGC',env)
 assert.equal(r.status,200)
 assert.equal(r.body.verdict,'No Show')
 assert.equal(f.writes.length,1)
 assert.match(f.writes[0].sql,/UPDATE qbo_activity/)
 assert.doesNotMatch(f.writes[0].sql,/UPDATE qbo_records/)
 const audit=JSON.parse(f.writes[0].args[0])
 assert.equal(audit.at(-1).data.event_type,'OPS_QFR_OUTCOME')
 assert.equal(audit.at(-1).data.verdict,'No Show')
})
test('invalid source, pending approval and concurrency mismatch fail closed',async()=>{
 const f=fixture({...base(),approval_status:'PENDING'})
 assert.equal((await recordPmOutcome(f.db,{...input,prospectShowed:false,
  clientShowed:false,rating:null,notes:''},'U0C0FJBDRGC',env)).status,403)
 const g=fixture()
 assert.equal((await recordPmOutcome(g.db,{...input,expectedVersion:1,prospectShowed:true,
  clientShowed:true,rating:8,notes:''},'U0C0FJBDRGC',env)).status,409)
 assert.equal(g.writes.length,0)
})
test('QFR reschedule is a pending audited request, not a forged canonical date change',async()=>{
 const f=fixture()
 const r=await requestPmReschedule(f.db,{...input,newDate:'2026-12-02',
  newTimeCt:'11:00',reason:'Prospect requested a new date'},'U0C0FJBDRGC',env)
 assert.equal(r.status,200)
 assert.equal(r.body.sourceConfirmed,false)
 assert.equal(f.writes.length,1)
 assert.match(f.writes[0].sql,/UPDATE qbo_activity/)
 const events=JSON.parse(f.writes[0].args[0])
 assert.equal(events.at(-1).data.event_type,'PM_RESCHEDULE_REQUESTED')
 assert.equal(events.at(-1).data.new.date,'2026-12-02')
})
test('CHUCK source reschedule uses existing canonical master->activity trigger',async()=>{
 const f=fixture(base('261125-2','CHUCK_SLACK'))
 const r=await requestPmReschedule(f.db,{...input,id:'261125-2',newDate:'2026-12-02',
  newTimeCt:'11:00',reason:'Prospect rescheduled the session'},'U0C0FJBDRGC',env)
 assert.equal(r.status,200)
 assert.equal(r.body.sourceConfirmed,true)
 assert.match(f.writes[0].sql,/UPDATE qbo_records/)
 assert.match(f.writes[0].sql,/workflow_last_reschedule_json/)
})
test('DST gap and overlap cannot be scheduled as authoritative CT dates',async()=>{
 for(const date of ['2026-03-08','2026-11-01']){
  const f=fixture()
  const r=await requestPmReschedule(f.db,{...input,newDate:date,
   newTimeCt:date.endsWith('03-08')?'02:30':'01:30',
   reason:'Prospect requested a new date'},'U0C0FJBDRGC',env)
  assert.equal(r.status,400)
  assert.equal(f.writes.length,0)
 }
})
