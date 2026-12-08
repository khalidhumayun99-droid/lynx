import test from 'node:test'
import assert from 'node:assert/strict'
import {meetingColumns,meetingDefaultHidden,universalMeetingRow,assignmentEligible,assignMeetingBatch,BULK_ASSIGN_LIMIT} from '../../features/prototype/story-meeting-register-model.ts'
const target='U0000000007'
const row=(id,assignee='')=>universalMeetingRow({response_id:id,client_name:'Client',company:'Prospect',activity_version:3,master_updated_at:'2026-12-08T10:00:00Z',assigned_pm_member_id:assignee,prospect_rsvp:'Accepted',client_rsvp:'No response',call_confirmation:'Confirmed',followup_state:'Upcoming'})
test('canonical manager columns remain identical while initial visibility differs',()=>{
 const r=row(101)
 assert.equal(meetingColumns.length,53)
 assert.equal(new Set(meetingColumns.map(c=>c.key)).size,meetingColumns.length)
 assert.equal(r.prospect_rsvp,'Accepted');assert.equal(r.client_rsvp,'No response');assert.equal(r.call,'Confirmed')
 for(const management of [true,false])assert.equal(meetingDefaultHidden(management).includes('prospect_rsvp'),false)
 assert.ok(!meetingColumns.some(c=>['assignment_version','assignment_updated_at','assigned_member_id'].includes(c.key)))
})
test('bulk assignments use exact reviewed revisions and distinct request IDs; stale rows reported individually',async()=>{
 const calls=[]
 const results=await assignMeetingBatch([row(101),row(102),row(103)],target,false,async payload=>{
  calls.push(payload)
  return payload.id==='102'?{ok:false,status:409,body:{error:'Meeting changed'}}:{ok:true,status:200,body:{ok:true,saved:true,assignedPmMemberId:target,notification:'SENT'}}
 },new AbortController().signal)
 assert.deepEqual(results.map(r=>r.status),['assigned','failed','assigned'])
 assert.equal(new Set(calls.map(c=>c.requestId)).size,3)
 assert.ok(calls.every(c=>c.expectedVersion===3&&c.expectedUpdatedAt==='2026-12-08T10:00:00Z'&&!('actor' in c)))
})
test('bulk stops on rate limit or ambiguous write; denies unauthorized reassignment and oversized batches',async()=>{
 assert.equal(assignmentEligible(row(101,'U0000000008'),false),false)
 assert.equal(assignmentEligible(row(101,'U0000000008'),true),true)
 const signal=new AbortController().signal
 for(const status of [429,503,403]){
  let calls=0
  const result=await assignMeetingBatch([row(101),row(102)],target,false,async()=>{calls++;return {ok:false,status,body:{error:'Unavailable'}}},signal)
  assert.equal(calls,1);assert.equal(result[1].status,'not_attempted')
 }
 await assert.rejects(assignMeetingBatch([row(101,'U0000000008')],target,false,async()=>{throw Error('Must not write')},signal))
 await assert.rejects(assignMeetingBatch(Array.from({length:BULK_ASSIGN_LIMIT+1},(_,i)=>row(i+1)),target,true,async()=>{throw Error('Must not write')},signal))
})
