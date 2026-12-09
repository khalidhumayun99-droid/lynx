import test from 'node:test'
import assert from 'node:assert/strict'
import {projectPmMeetingRegister,projectUniversalMeetingRegister,restrictMeetingRegisterNotes} from './pm-meeting-register.ts'
const slot='2026-12-08T15:00:00.000Z',id=261204019
const base={response_id:id,approval:'Approved',outcome:'Pending / other',reschedule_count:0,_source_date:'2026-12-08',_schedule_ist:'2026-12-08T20:30:00',_legacy_confirmation:0,_prospect_showed:null,_client_showed:null}
const wrap=data=>({origin:'CHUCK_RUNTIME',data})
const call=(status,time='2026-12-08T13:51:03.901Z',extra={})=>wrap({meeting_id:id,event_id:'sdr:'+time,event_type:'SDR_FOLLOWUP_UPDATE',schedule_key:slot,happened_at_utc:time,status,...extra})
const rsvp=(prospect='ACCEPTED',client='ACCEPTED',extra={})=>wrap({response_id:id,event_type:'VIKTOR_RSVP_SNAPSHOT',event_id:'snap:1',source_system:'VIKTOR',actor_member_id:'U0C0FJBDRGC',observation_basis:'SLACK_REPORTED',schedule_key:slot,happened_at_utc:'2026-12-08T12:00:00.000Z',prospect_rsvp:{status:prospect,participants:[{attendee:'never-expose@example.test'}]},client_rsvp:{status:client},...extra})
const project=(events,row={})=>projectPmMeetingRegister({...base,...row,_journey:JSON.stringify(events)})
test('SDR confirmation is projected from current journey even if the legacy flag is zero',()=>{
 const r=project([rsvp(),call('CONFIRMED',undefined,{notes:'Confirmed on call'})])
 assert.equal(r.call_confirmation,'Confirmed')
 assert.equal(r.sdr_update,'Confirmed')
 assert.equal(r.prospect_rsvp,'Accepted')
 assert.equal(r.client_rsvp,'Accepted')
 assert.equal(r.readiness,'Ready')
 assert.equal(r.last_call_notes,'Confirmed on call')
 assert.equal(r.legacy_confirmation,null)
 assert.ok(!JSON.stringify(r).includes('never-expose'))
 assert.ok(!Object.hasOwn(r,'_journey'))
})
test('confirmation, RSVP, readiness and recorded outcome stay separate',()=>{
 const r=project([rsvp('ACCEPTED','NO_RSVP')])
 assert.equal(r.call_confirmation,'Not recorded')
 assert.equal(r.client_rsvp,'No response')
 assert.equal(r.readiness,'Needs attention')
 const c=project([rsvp('DECLINED'),call('CONFIRMED')])
 assert.equal(c.readiness,'Conflicting evidence')
 assert.equal(c.prospect_rsvp,'Declined')
 assert.equal(c.call_confirmation,'Confirmed')
 assert.equal(project([rsvp(),call('CONFIRMED')],{outcome:'Show',_prospect_showed:1,_client_showed:1}).prospect_attendance,'Attended')
})
test('stale attempts, mismatched IDs, unverified actors and return-to-same-slot confirmations are ignored',()=>{
 const move=wrap({event_type:'RESCHEDULED',happened_at_utc:'2026-12-08T14:30:00Z',old:{date:'2026-12-07'}})
 const r=project([call('CONFIRMED'),rsvp(),move,call('CONFIRMED','2026-12-08T14:45:00Z',{meeting_id:123}),rsvp('ACCEPTED','ACCEPTED',{happened_at_utc:'2026-12-08T14:50:00Z',actor_member_id:'imposter'})],{reschedule_count:1,_legacy_confirmation:1})
 assert.equal(r.call_confirmation,'Not recorded')
 assert.equal(r.prospect_rsvp,'Not recorded')
 assert.equal(r.original_date,'2026-12-07')
 assert.equal(r.legacy_confirmation,'Confirmed')
 assert.equal(project([call('CONFIRMED',undefined,{schedule_key:'2026-12-07T15:00:00Z'})]).call_confirmation,'Not recorded')
})
test('a nondecisive call does not erase confirmation; latest decisive status wins',()=>{
 const r=project([call('CONFIRMED'),call('NO_ANSWER','2026-12-08T14:00:00Z')])
 assert.equal(r.call_confirmation,'Confirmed')
 assert.equal(r.sdr_update,'No answer')
 assert.equal(project([call('CONFIRMED'),call('RESCHEDULE_REQUESTED','2026-12-08T14:00:00Z')]).call_confirmation,'Reschedule requested')
})
test('newer direct authenticated Viktor RSVP overrides older daily snapshot; historical direct evidence cannot',()=>{
 const update=wrap({response_id:id,event_id:'viktor:direct',external_event_id:'direct',event_type:'VIKTOR_MEETING_UPDATE',source_system:'VIKTOR',actor_member_id:'U0C0FJBDRGC',schedule_key:slot,happened_at_utc:'2026-12-08T14:00:00Z',category:'INVITATION',party:'PROSPECT',status:'DECLINED'})
 assert.equal(project([rsvp(),update]).prospect_rsvp,'Declined')
 assert.equal(project([rsvp(),wrap({...update.data,history_only:true})]).prospect_rsvp,'Accepted')
})

test('universal register adds only current owner task state to canonical evidence',()=>{
 const pending={origin:'CHUCK_RUNTIME',data:{schedule_key:slot,task_status:'PLANNED',assigned_member_id:'U0000000001',contact_target:'PROSPECT',contact_method:'CALL',followup_stage:'H2',due_at_utc:'2026-12-08T14:00:00Z',task_id:'hidden-task-id'}}
 const source={...base,followup_count:0,pm_notes:'AM-only',assignment_version:4,assignment_updated_at:'2026-12-08T12:00:00Z',_journey:JSON.stringify([rsvp()]),_owner_member_id:'U0000000001',_scheduled_actions_json:JSON.stringify([pending])}
 const now=Date.parse('2026-12-08T14:15:00Z')
 const r=projectUniversalMeetingRegister(source,now)
 assert.equal(r.prospect_rsvp,'Accepted');assert.equal(r.followup_state,'Overdue');assert.equal(r.overdue,1);assert.equal(r.next_followup,'2026-12-08T14:00:00Z')
 assert.ok(!JSON.stringify(r).includes('hidden-task-id'));assert.equal(Object.hasOwn(r,'_owner_member_id'),false)
 const m=restrictMeetingRegisterNotes(r,false);assert.equal(m.followup_state,r.followup_state);assert.equal(m.prospect_rsvp,r.prospect_rsvp);assert.equal(Object.hasOwn(m,'pm_notes'),false);assert.equal(Object.hasOwn(m,'assignment_version'),false)
 assert.equal(projectUniversalMeetingRegister({...source,_owner_member_id:null},now).next_followup,null)
 assert.equal(projectUniversalMeetingRegister({...source,_journey:JSON.stringify([rsvp(),call('CONFIRMED')])},now).next_followup,null)
 assert.equal(projectUniversalMeetingRegister({...source,outcome:'Declined'},now).followup_state,'Closed / unapproved')
})
