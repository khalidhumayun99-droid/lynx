import {formatMeetingClock,formatMeetingInstant} from '../../lib/meeting-time-display.ts'
import type {Column,RegisterRow} from './story-dense-register'

/** Shared manager register: data definitions are independent of the role's scope or actions. */
export const meetingColumns:Column[]=[
 {
  "key": "id",
  "label": "Response ID",
  "width": 112,
  "group": "Meeting"
 },
 {
  "key": "client",
  "label": "Client",
  "width": 152,
  "group": "Meeting"
 },
 {
  "key": "company",
  "label": "Prospect company",
  "width": 180,
  "group": "Meeting"
 },
 {
  "key": "date",
  "label": "Meeting date CT",
  "width": 122,
  "group": "Meeting"
 },
 {
  "key": "time",
  "label": "Time CT",
  "width": 100,
  "group": "Meeting"
 },
 {
  "key": "pm",
  "label": "Assigned AM",
  "width": 144,
  "group": "Meeting"
 },
 {
  "key": "prospect_rsvp",
  "label": "Prospect RSVP",
  "width": 128,
  "group": "Meeting"
 },
 {
  "key": "client_rsvp",
  "label": "Client RSVP",
  "width": 128,
  "group": "Meeting"
 },
 {
  "key": "call",
  "label": "SDR confirmation",
  "width": 150,
  "group": "Meeting"
 },
 {
  "key": "outcome",
  "label": "Meeting outcome",
  "width": 138,
  "group": "Meeting"
 },
 {
  "key": "prospect_name",
  "label": "Prospect name",
  "width": 175,
  "group": "Prospect information"
 },
 {
  "key": "prospect_title",
  "label": "Designation",
  "width": 180,
  "group": "Prospect information"
 },
 {
  "key": "prospect_email",
  "label": "Prospect email",
  "width": 220,
  "group": "Prospect information"
 },
 {
  "key": "contact_number",
  "label": "Mobile / contact number",
  "width": 165,
  "group": "Prospect information"
 },
 {
  "key": "sdr_name",
  "label": "SDR name",
  "width": 160,
  "group": "SDR ownership"
 },
 {
  "key": "recorded_sdr_email",
  "label": "Recorded SDR email",
  "width": 210,
  "group": "SDR ownership"
 },
 {
  "key": "recorded_atl",
  "label": "Recorded ATL / cluster",
  "width": 170,
  "group": "SDR ownership"
 },
 {
  "key": "recorded_tl",
  "label": "Recorded TL",
  "width": 150,
  "group": "SDR ownership"
 },
 {
  "key": "last_call_at",
  "label": "Last follow-up (CT)",
  "width": 175,
  "group": "Follow-up intelligence"
 },
 {
  "key": "sdr_update",
  "label": "Latest SDR update",
  "width": 155,
  "group": "Follow-up intelligence"
 },
 {
  "key": "last_call_notes",
  "label": "SDR notes",
  "width": 300,
  "group": "Follow-up intelligence"
 },
 {
  "key": "followups",
  "label": "Recorded follow-ups",
  "width": 150,
  "group": "Follow-up intelligence"
 },
 {
  "key": "next",
  "label": "Next SDR follow-up (CT)",
  "width": 185,
  "group": "Follow-up intelligence"
 },
 {
  "key": "followup_state",
  "label": "Follow-up status",
  "width": 155,
  "group": "Follow-up intelligence"
 },
 {
  "key": "last_call_result",
  "label": "Last completed call task result",
  "width": 190,
  "group": "Follow-up intelligence"
 },
 {
  "key": "recorded_next_followup",
  "label": "Stored next follow-up (CT)",
  "width": 185,
  "group": "Follow-up intelligence"
 },
 {
  "key": "readiness",
  "label": "Meeting readiness",
  "width": 160,
  "group": "Meeting intelligence"
 },
 {
  "key": "conflict",
  "label": "Conflicting evidence",
  "width": 175,
  "group": "Meeting intelligence"
 },
 {
  "key": "viktor_update",
  "label": "Latest Viktor update",
  "width": 300,
  "group": "Meeting intelligence"
 },
 {
  "key": "viktor_at",
  "label": "Viktor observation (CT)",
  "width": 180,
  "group": "Meeting intelligence"
 },
 {
  "key": "confirmation_at",
  "label": "Last confirmation (CT)",
  "width": 180,
  "group": "Meeting intelligence"
 },
 {
  "key": "prospect_rsvp_at",
  "label": "Prospect RSVP observation (CT)",
  "width": 200,
  "group": "Meeting intelligence"
 },
 {
  "key": "client_rsvp_at",
  "label": "Client RSVP observation (CT)",
  "width": 200,
  "group": "Meeting intelligence"
 },
 {
  "key": "invite",
  "label": "Legacy invite acceptance",
  "width": 175,
  "group": "Meeting intelligence"
 },
 {
  "key": "legacy_confirmation",
  "label": "Stored confirmation flag",
  "width": 175,
  "group": "Meeting intelligence"
 },
 {
  "key": "original_date",
  "label": "Original meeting date (recorded)",
  "width": 205,
  "group": "Rescheduling"
 },
 {
  "key": "reschedules",
  "label": "Recorded reschedules",
  "width": 165,
  "group": "Rescheduling"
 },
 {
  "key": "reschedule_reason",
  "label": "Reschedule reason",
  "width": 260,
  "group": "Rescheduling"
 },
 {
  "key": "sdr_rating",
  "label": "SDR rating",
  "width": 110,
  "group": "Quality"
 },
 {
  "key": "tl_rating",
  "label": "TL rating",
  "width": 110,
  "group": "Quality"
 },
 {
  "key": "rating",
  "label": "AM rating",
  "width": 110,
  "group": "Quality"
 },
 {
  "key": "approval",
  "label": "Approval status",
  "width": 150,
  "group": "Quality"
 },
 {
  "key": "material",
  "label": "Material",
  "width": 155,
  "group": "Commercial intelligence"
 },
 {
  "key": "commodity_offered",
  "label": "Commodity",
  "width": 175,
  "group": "Commercial intelligence"
 },
 {
  "key": "specific_part",
  "label": "Specific part",
  "width": 210,
  "group": "Commercial intelligence"
 },
 {
  "key": "volume",
  "label": "Volume",
  "width": 130,
  "group": "Commercial intelligence"
 },
 {
  "key": "urgency",
  "label": "Urgency",
  "width": 135,
  "group": "Commercial intelligence"
 },
 {
  "key": "prospect_attendance",
  "label": "Prospect attendance",
  "width": 170,
  "group": "Meeting outcome"
 },
 {
  "key": "client_attendance",
  "label": "Client attendance",
  "width": 170,
  "group": "Meeting outcome"
 },
 {
  "key": "pm_notes",
  "label": "AM notes",
  "width": 300,
  "group": "Meeting outcome"
 },
 {
  "key": "outcome_source",
  "label": "Outcome source",
  "width": 180,
  "group": "Meeting outcome"
 },
 {
  "key": "booked",
  "label": "Booked date",
  "width": 125,
  "group": "Meeting"
 },
 {
  "key": "earned",
  "label": "Achievement date",
  "width": 135,
  "group": "Quality"
 }
]
const sourceKeys:Record<string,string>={"id":"response_id","client":"client_name","date":"date_ct","time":"time_ct","call":"call_confirmation","followups":"followup_count","next":"next_followup","invite":"invite_confirmation","reschedules":"reschedule_count","booked":"booked_date","earned":"achievement_date"}
const scalar=(v:unknown):string|number|null=>typeof v==='string'||typeof v==='number'?v:null
export const meetingSchedule={dateKey:'date',timeKey:'time',instantKeys:{next:'America/Chicago',recorded_next_followup:'America/Chicago',last_call_at:'America/Chicago',confirmation_at:'America/Chicago',viktor_at:'America/Chicago',prospect_rsvp_at:'America/Chicago',client_rsvp_at:'America/Chicago'}}
const base=['id','client','company','date','time','pm','prospect_rsvp','client_rsvp','call','outcome']
export function meetingDefaultHidden(management:boolean){
 const visible=new Set([...base,...(management?['contact_number','sdr_name','recorded_atl','followup_state','next','approval','last_call_result']:[])])
 return meetingColumns.filter(c=>!visible.has(c.key)).map(c=>c.key)
}
export function universalMeetingRow(source:object):RegisterRow{
 const r=source as Record<string,unknown>
 const result:RegisterRow={id:String(r.response_id??r.id??'')}
 // The server emits canonical keys in all three roles. Compatibility aliases are
 // for older scoped snapshots only; they never fabricate RSVP or confirmation.
 const aliases:Record<string,string>={client_name:'client',date_ct:'meeting_date',time_ct:'meeting_time',prospect_name:'prospect',followup_count:'followups',booked_date:'booked',achievement_date:'achievement'}
 for(const c of meetingColumns){if(c.key==='id')continue;const key=sourceKeys[c.key]??c.key;result[c.key]=scalar(r[key]??r[aliases[key]])}
 result.assignment_version=scalar(r.activity_version)
 result.assignment_updated_at=scalar(r.master_updated_at)
 result.assigned_member_id=scalar(r.assigned_pm_member_id)
 return result
}
export function meetingDisplayValue(row:RegisterRow,key:string){
 const v=row[key],zones:Record<string,string>=meetingSchedule.instantKeys
 return (key==='time'?formatMeetingClock(v):zones[key]?formatMeetingInstant(v,zones[key]):v)??'Not recorded'
}
export const BULK_ASSIGN_LIMIT=10
export function assignmentEligible(row:RegisterRow,canReassign:boolean){
 return /^[1-9][0-9]{0,14}$|^A[1-9][0-9]*$|^[0-9]{6}-[1-9][0-9]*$/.test(row.id)&&typeof row.assignment_version==='number'&&Number.isSafeInteger(row.assignment_version)&&row.assignment_version>=1&&typeof row.assignment_updated_at==='string'&&row.assignment_updated_at.trim().length>0&&typeof row.assigned_member_id==='string'&&(!row.assigned_member_id||canReassign)
}
export type BulkAssignmentResult={id:string;status:'assigned'|'unchanged'|'failed'|'unverified'|'not_attempted';detail:string}
export type AssignmentSender=(payload:{id:string;expectedVersion:number;expectedUpdatedAt:string;assignedPmMemberId:string;requestId:string},signal:AbortSignal)=>Promise<{ok:boolean;status:number;body:Record<string,unknown>}>
/** Use the exact reviewed revision for each row. Never retry an ambiguous write or
 * bypass existing CHUCK single-assignment authorization, CAS, audit, or rate limits. */
export async function assignMeetingBatch(rows:readonly RegisterRow[],assignee:string,canReassign:boolean,send:AssignmentSender,signal:AbortSignal,onResult?:(r:BulkAssignmentResult)=>void):Promise<BulkAssignmentResult[]>{
 if(!rows.length||rows.length>BULK_ASSIGN_LIMIT||new Set(rows.map(r=>r.id)).size!==rows.length||!rows.every(r=>assignmentEligible(r,canReassign))||!/^[UW][A-Z0-9]{8,16}$/.test(assignee))throw Error('Review a valid selection of up to '+BULK_ASSIGN_LIMIT+' eligible meetings.')
 const results:BulkAssignmentResult[]=[]
 const add=(r:BulkAssignmentResult)=>{results.push(r);onResult?.(r)}
 let stop=false
 for(const row of rows){
  if(stop||signal.aborted){add({id:row.id,status:'not_attempted',detail:'Not attempted; refresh before retrying.'});continue}
  if(row.assigned_member_id===assignee){add({id:row.id,status:'unchanged',detail:'Already assigned to this AM.'});continue}
  try{
   const r=await send({id:row.id,expectedVersion:Number(row.assignment_version),expectedUpdatedAt:String(row.assignment_updated_at),assignedPmMemberId:assignee,requestId:crypto.randomUUID()},signal)
   if(r.ok&&r.body.ok===true&&r.body.assignedPmMemberId===assignee&&(r.body.saved===true||r.body.already===true||r.body.notification==='UNCHANGED')){
    add({id:row.id,status:r.body.notification==='UNCHANGED'?'unchanged':'assigned',detail:r.body.notification==='SENT'?'Slack DM sent.':r.body.notification==='UNCHANGED'?'Assignment unchanged.':'Saved; notification pending or failed.'})
   }else{
    const uncertain=r.status>=500||r.ok
    add({id:row.id,status:uncertain?'unverified':'failed',detail:typeof r.body.error==='string'?r.body.error:uncertain?'Result could not be verified; refresh before retrying.':'Assignment rejected.'})
    if(uncertain||[401,403,429].includes(r.status))stop=true
   }
  }catch{add({id:row.id,status:'unverified',detail:'Connection interrupted; check the current assignment before retrying.'});stop=true}
 }
 return results
}
