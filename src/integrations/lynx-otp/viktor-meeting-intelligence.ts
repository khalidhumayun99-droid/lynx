// Read-only projection: external observations never imply attendance or consume an SDR slot.
type EventData=Record<string,unknown>
const clean=(x:unknown)=>typeof x==='string'?x.trim():''
const eventData=(x:unknown):EventData|null=>{
 if(!x||typeof x!=='object'||Array.isArray(x))return null
 const d=(x as {data?:unknown}).data
 return d&&typeof d==='object'&&!Array.isArray(d)?d as EventData:null
}
const isViktor=(x:EventData)=>x.event_type==='VIKTOR_MEETING_UPDATE'&&x.source_system==='VIKTOR'&&x.actor_member_id==='U0C0FJBDRGC'
const dateMs=(x:unknown)=>Date.parse(clean(x))
const latest=(xs:EventData[])=>xs.slice().sort((a,b)=>dateMs(b.happened_at_utc)-dateMs(a.happened_at_utc)||clean(b.event_id).localeCompare(clean(a.event_id)))[0]
const label=(x:unknown)=>clean(x).replaceAll('_',' ').toLowerCase()
function scheduleUtc(value:unknown){
 const s=clean(value).replace(' ','T')
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?$/.test(s))return null
 const d=new Date(s+'+05:30')
 return Number.isFinite(d.getTime())?d.toISOString():null
}
export type ViktorIntelligence={invitation:string;meeting:string;communication:string;verification:string;observedAt:string;discrepancy:boolean}
export function projectViktorMeetingIntelligence(row:Record<string,unknown>,journey:unknown[]):ViktorIntelligence|null{
 const key=scheduleUtc(row.meeting_datetime_ist)
 if(!key)return null
 const events=journey.map(eventData).filter((e):e is EventData=>!!e&&e.schedule_key===key&&Number.isFinite(dateMs(e.happened_at_utc)))
 const vk=events.filter(isViktor)
 if(!vk.length)return null
 const corrected=new Set(vk.filter(e=>e.category==='VERIFICATION'&&['CORRECTED','RESOLVED'].includes(clean(e.status))).map(e=>clean(e.correction_event_id)))
 const live=vk.filter(e=>!corrected.has(clean(e.external_event_id)))
 const party=(e:EventData)=>['PROSPECT','BOTH'].includes(clean(e.party))
 const invitation=['CLIENT','PROSPECT'].flatMap(p=>{
  const e=latest(live.filter(e=>e.category==='INVITATION'&&(e.party===p||e.party==='BOTH')))
  return e?[p.toLowerCase()+': '+label(e.status)]:[]
 }).join(' · ')
 const meeting=latest(live.filter(e=>e.category==='MEETING'&&e.status!=='LINK_UPDATED'))
 const comm=latest(live.filter(e=>e.category==='COMMUNICATION'))
 const verify=latest(live.filter(e=>e.category==='VERIFICATION'))
 const sdr=latest(events.filter(e=>e.event_type==='SDR_FOLLOWUP_UPDATE'&&['CONFIRMED','DECLINED','RESCHEDULE_REQUESTED'].includes(clean(e.status))))
 const v=latest(live.filter(e=>party(e)&&((e.category==='INVITATION'&&['DECLINED','ACCEPTED','TENTATIVE','NO_RSVP','UNKNOWN'].includes(clean(e.status)))||(e.category==='MEETING'&&['CONFIRMED','CANNOT_ATTEND','CANCEL_REQUESTED','CANCELLED','RESCHEDULE_REQUESTED','RESCHEDULED'].includes(clean(e.status))))))
 const terminal=!!row.pm_update_date_utc||Number(row.is_show)===1||Number(row.is_no_show)===1||/^(show|no show)$/i.test(clean(row.verdict))
 const conflicting=!!sdr&&!!v&&((sdr.status==='CONFIRMED'&&['DECLINED','CANNOT_ATTEND','CANCEL_REQUESTED','CANCELLED','RESCHEDULE_REQUESTED'].includes(clean(v.status)))||(['DECLINED','RESCHEDULE_REQUESTED'].includes(clean(sdr.status))&&v.category==='MEETING'&&v.status==='CONFIRMED'))
 const resolved=conflicting&&events.some(e=>e.event_type==='VIKTOR_SDR_DISCREPANCY_RESOLVED'&&e.conflict_key===key+'|'+sdr?.event_id+'|'+v?.event_id)
 return {invitation,meeting:meeting?label(meeting.status):'',communication:comm?label(comm.status):'',verification:verify?label(verify.status):'',observedAt:clean(latest(vk)?.happened_at_utc),discrepancy:!terminal&&conflicting&&!resolved}
}
export function isViktorTimelineEvent(x:EventData){return isViktor(x)}
export function viktorTimelineNotes(x:EventData){
 return [clean(x.summary),clean(x.reason)&&'Reason: '+clean(x.reason),clean(x.proposed_availability)&&'Proposed: '+clean(x.proposed_availability),clean(x.new_meeting_at_utc)&&'New time (UTC): '+clean(x.new_meeting_at_utc),clean(x.next_action)&&'Next action: '+clean(x.next_action)].filter(Boolean).join('\n').slice(0,800)
}
