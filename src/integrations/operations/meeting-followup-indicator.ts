/** Read-only current-attempt follow-up indicator shared with SDR; no authorization or write rules. */
type Row=Record<string,unknown>
const clean=(x:unknown)=>String(x??'').trim()
export function storyFollowupIndicator(row:Row,actor:string,now=Date.now()){
 const {_schedule_ist,_scheduled_actions_json,...visible}=row
 const unknown={...visible,last_followup:null,followup_state:'Not recorded',next_followup:null,due_today:0,overdue:0,upcoming_callback:0,call_confirmed:0,awaiting_confirmation:0,followup_exhausted:0,followup_unknown:1}
 if(row.approval!=='Approved'||!['Pending / other','Rescheduled'].includes(clean(row.outcome)))return {...unknown,followup_state:'Closed / unapproved',followup_unknown:0}
 const wall=clean(_schedule_ist)
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(wall))return unknown
 const epoch=Date.parse(wall+'+05:30')
 if(!Number.isFinite(epoch))return unknown
 if(epoch<=now)return {...unknown,followup_state:'Meeting date passed',followup_unknown:0}
 const key=new Date(epoch).toISOString()
 let raw:unknown;try{raw=JSON.parse(clean(_scheduled_actions_json)||'[]')}catch{return unknown}
 if(!Array.isArray(raw))return unknown
 const tasks=raw.flatMap(v=>v&&typeof v==='object'&&v.data&&typeof v.data==='object'?[v.data as Row]:[])
 const recent=tasks.filter(t=>t.schedule_key===key&&t.task_status==='COMPLETED'&&t.call_result&&t.completed_at_utc).sort((a,b)=>clean(b.completed_at_utc).localeCompare(clean(a.completed_at_utc)))[0]
 const result=clean(recent?.call_result)
 const callConfirmed=result==='CONFIRMED',exhausted=Number(row.followups||0)>=5
 const candidates=tasks.filter(t=>t.schedule_key===key&&t.assigned_member_id===actor&&t.contact_target==='PROSPECT'&&t.contact_method==='CALL'&&t.task_status==='PLANNED'&&Number.isFinite(Date.parse(clean(t.due_at_utc)))&&(t.followup_stage==='CALLBACK'?result==='CALLBACK_REQUESTED':['D1','D2','H1','H2','ATL_APPROVAL'].includes(clean(t.followup_stage))&&(!result||result==='NO_ANSWER'))).sort((a,b)=>clean(a.due_at_utc).localeCompare(clean(b.due_at_utc))||clean(a.task_id).localeCompare(clean(b.task_id)))
 const selected=!exhausted?(candidates.filter(t=>Date.parse(clean(t.due_at_utc))<=now).at(-1)||candidates[0]):null
 const due=selected?Date.parse(clean(selected.due_at_utc)):null
 const istDay=(ms:number)=>new Date(ms+19800000).toISOString().slice(0,10)
 const state=callConfirmed?'Call confirmed':exhausted?'Escalate to ATL/TL':selected?(due!==null&&due<now?'Overdue':istDay(due!)===istDay(now)?'Due today':'Upcoming'):result==='CANCELLED'?'Cancelled':result==='DECLINED'?'Declined':result==='RESCHEDULE_REQUESTED'?'Reschedule requested':'No pending task'
 return {...visible,last_followup:result||null,followup_state:state,next_followup:selected?clean(selected.due_at_utc):null,due_today:due!==null&&istDay(due)===istDay(now)?1:0,overdue:due!==null&&due<now?1:0,upcoming_callback:selected?.followup_stage==='CALLBACK'&&due!==null&&due>=now?1:0,call_confirmed:callConfirmed?1:0,awaiting_confirmation:!callConfirmed&&!['DECLINED','RESCHEDULE_REQUESTED','CANCELLED'].includes(result)?1:0,followup_exhausted:exhausted&&!callConfirmed?1:0,followup_unknown:0}
}
