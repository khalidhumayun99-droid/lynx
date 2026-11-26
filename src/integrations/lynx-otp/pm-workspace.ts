/**
 * PM workspace: live Meeting-only projection of qbo_records + qbo_activity.
 *
 * Never edits Microsoft/QFR-owned qbo_records. CHUCK-owned Meetings use
 * established qbo_records triggers for canonical writes and immutable Journey
 * audit; numeric QFR Meetings write PM events to qbo_activity via CAS.
 * A QFR reschedule is explicitly a request awaiting source confirmation.
 */
const clean=(value:unknown)=>String(value??'').trim()
const dateKey=(value:unknown)=>{
 const text=clean(value)
 if(!/^\d{4}-\d{2}-\d{2}$/.test(text))return ''
 const d=new Date(text+'T12:00:00.000Z')
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===text?text:''
}
const isNumeric=(id:string)=>/^[1-9][0-9]{0,14}$/.test(id)
const isChuck=(id:string)=>/^A[1-9][0-9]*$/.test(id)||/^\d{6}-[1-9]\d*$/.test(id)
const json=(value:unknown,fallback:unknown=[]):any=>{
 try{
  if(typeof value==='string')return JSON.parse(value)
  return value??fallback
 }catch{return fallback}
}
const event=(entry:any)=>entry?.data&&typeof entry.data==='object'?entry.data:null
const eventsFor=(row:any):any[]=>{
 const values=json(row.journey_events_json,[])
 return Array.isArray(values)?values:[]
}
const rowSource=(row:any)=>clean(row.refresh_run_id)==='CHUCK_SLACK'?'CHUCK':'QFR'
const recordApproved=(row:any)=>Number(row.is_approved)===1&&row.approval_status==='APPROVED'
const permittedSource=(row:any,env:{LYNX_PM_TEST_CHANNEL_ID?:string})=>
 rowSource(row)!=='CHUCK'||Boolean(env.LYNX_PM_TEST_CHANNEL_ID&&
  clean(row.workflow_source_channel_id)!==env.LYNX_PM_TEST_CHANNEL_ID&&
  clean(row.workflow_submission_id))
const writeable=(row:any,env:{LYNX_PM_TEST_CHANNEL_ID?:string})=>
 recordApproved(row)&&permittedSource(row,env)&&
 (rowSource(row)==='CHUCK'?isChuck(clean(row.id)):isNumeric(clean(row.id)))
const response=(status:number,error:string)=>({status,body:{ok:false,error}})
const success=(body:Record<string,unknown>)=>({status:200,body:{ok:true,...body}})
const results=<T>(out:D1Result<T>)=>out.results||[]
const fields=[
 'q.id','q.account','q.company_name','q.prospect_name','q.prospect_email',
 'q.email AS sdr_email','q.actual_date','q.meeting_time','q.time_zone',
 'q.meeting_datetime_ct','q.meeting_datetime_ist','q.verdict','q.canonical_status',
 'q.is_approved','q.is_show','q.is_no_show','q.is_cancelled','q.is_rescheduled',
 'q.updated_at','q.refresh_run_id','q.workflow_source_channel_id','q.workflow_submission_id',
 'a.approval_status','a.version AS activity_version','a.sdr_followup_count',
 'a.sdr_followup_1','a.sdr_followup_2','a.sdr_followup_3',
 'a.sdr_followup_4','a.sdr_followup_5','a.reschedule_count',
 'a.sdr_reschedule_1','a.sdr_reschedule_2','a.sdr_reschedule_3',
 'a.pm_prospect_showed','a.pm_client_showed','a.pm_rating','a.pm_notes',
 'a.pm_update_date_utc','a.pm_attempt_key','a.pm_actor_member_id',
 'a.pm_latest_event_id','a.pm_outcome_history','a.journey_events_json'
].join(',')
const from=' FROM qbo_records q LEFT JOIN qbo_activity a ON a.response_id=q.id AND a.qbo_type=\'Meeting\' '
const base="q.qbo='Meeting' AND q.record_type='Meeting' "
const dateExpression="SUBSTR(COALESCE(NULLIF(q.meeting_datetime_ct,''),q.actual_date),1,10)"
const safeRecord=(row:any,env:{LYNX_PM_TEST_CHANNEL_ID?:string})=>{
 const journey=eventsFor(row)
 const changes=journey.map(event).filter(Boolean)
 const proposals=changes.filter((x:any)=>x.event_type==='PM_RESCHEDULE_REQUESTED')
 const latest=proposals[proposals.length-1]||null
 const currentCt=clean(row.meeting_datetime_ct).slice(0,10)||clean(row.actual_date)
 const proposal=latest&&dateKey(latest.new?.date) &&
  latest.new?.date!==currentCt?{
   requestedDate:latest.new.date,requestedTimeCt:clean(latest.new?.time_ct),
   reason:clean(latest.reason),requestedAt:clean(latest.happened_at_utc),
   awaitingSourceConfirmation:true
  }:null
 const follows=[1,2,3,4,5].map(i=>json(row['sdr_followup_'+i],null))
  .filter((x:any)=>x&&typeof x==='object')
  .sort((a:any,b:any)=>clean(a.date).localeCompare(clean(b.date)))
 const latestFollowup=follows[follows.length-1]||null
 const attemptKey=rowSource(row)==='QFR'
  ?['qfr',clean(row.actual_date),clean(row.meeting_time),clean(row.time_zone)].join('|')
  :null
 const hasCurrentOutcome=row.pm_prospect_showed!==null&&row.pm_prospect_showed!==undefined&&
  row.pm_client_showed!==null&&row.pm_client_showed!==undefined&&
  (!attemptKey||row.pm_attempt_key===attemptKey)
 let status=hasCurrentOutcome?(Number(row.pm_prospect_showed)===1&&Number(row.pm_client_showed)===1?'Show':'No Show'):
  clean(row.verdict)||clean(row.canonical_status)||'Pending'
 if(proposal)status='Reschedule requested'
 return {
  id:clean(row.id),account:clean(row.account),company:clean(row.company_name),
  prospect:clean(row.prospect_name),sdrEmail:clean(row.sdr_email),
  meetingDateCt:currentCt,meetingTimeCt:clean(row.meeting_datetime_ct).slice(11,16),
  meetingTimeLocal:clean(row.meeting_time),meetingTimezone:clean(row.time_zone),
  meetingDatetimeIst:clean(row.meeting_datetime_ist),
  approved:recordApproved(row),approval:clean(row.approval_status)||'UNVERIFIED',
  status,origin:rowSource(row),writable:writeable(row,env),proposal,
  followupCount:Number(row.sdr_followup_count||0),
  latestFollowup:latestFollowup?{
   at:clean(latestFollowup.date),status:clean(latestFollowup.outcome),
   notes:clean(latestFollowup.notes).slice(0,400)
  }:null,
  rescheduleCount:Number(row.reschedule_count||0),
  pmOutcome:hasCurrentOutcome?{
   prospectShowed:Number(row.pm_prospect_showed)===1,
   clientShowed:Number(row.pm_client_showed)===1,
   rating:row.pm_rating===null?null:Number(row.pm_rating),
   notes:clean(row.pm_notes),at:clean(row.pm_update_date_utc),
   actor:clean(row.pm_actor_member_id)
  }:null,
  activityVersion:Number(row.activity_version||0),masterUpdatedAt:clean(row.updated_at)
 }
}
export type PmWorkspaceEnv={LYNX_PM_TEST_CHANNEL_ID?:string}
async function readRow(db:D1Database,id:string,env:PmWorkspaceEnv){
 const row=await db.prepare('SELECT '+fields+from+' WHERE '+base+' AND q.id=? LIMIT 1')
  .bind(id).first<Record<string,unknown>>()
 return row&&permittedSource(row,env)?row:null
}
export async function listPmMeetings(db:D1Database,input:{
 from:string;to:string;search?:string;offset?:number
},env:PmWorkspaceEnv={}){
 const start=dateKey(input.from),end=dateKey(input.to)
 if(!start||!end||start>end||
  (Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))>31*86400000)
  return response(400,'Choose a valid Central Time date range of at most 31 days.')
 const search=clean(input.search).slice(0,60),offset=Math.min(5000,Math.max(0,Math.trunc(Number(input.offset)||0)))
 if(clean(input.search).length>60)return response(400,'Search is too long.')
 const where=base+' AND '+dateExpression+' BETWEEN ? AND ? '+
  (env.LYNX_PM_TEST_CHANNEL_ID?
   "AND (COALESCE(q.refresh_run_id,'')<>'CHUCK_SLACK' OR "+
   "(q.workflow_source_channel_id IS NOT NULL AND q.workflow_submission_id IS NOT NULL "+
   "AND q.workflow_source_channel_id<>?)) ":'')+
  (search?"AND (LOWER(q.id) LIKE ? OR LOWER(COALESCE(q.account,'')) LIKE ? "+
   "OR LOWER(COALESCE(q.company_name,'')) LIKE ? OR LOWER(COALESCE(q.prospect_name,'')) LIKE ?) ":'')
 const args:unknown[]=[start,end]
 if(env.LYNX_PM_TEST_CHANNEL_ID)args.push(env.LYNX_PM_TEST_CHANNEL_ID)
 if(search){const term='%'+search.toLowerCase().replace(/[%_\\]/g,'\\$&')+'%';args.push(term,term,term,term)}
 const limit=100
 const read=await db.prepare('SELECT '+fields+from+' WHERE '+where+
  ' ORDER BY '+dateExpression+' ASC,q.meeting_datetime_ct ASC,q.id ASC LIMIT ? OFFSET ?')
  .bind(...args,limit+1,offset).all<Record<string,unknown>>()
 const all=results(read)
 return success({rows:all.slice(0,limit).map(row=>safeRecord(row,env)),
  hasMore:all.length>limit,from:start,to:end,offset,nextOffset:offset+limit})
}
export async function getPmMeeting(db:D1Database,id:string,env:PmWorkspaceEnv={}){
 if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,24}$/.test(clean(id)))return response(400,'Invalid Response ID.')
 const row=await readRow(db,clean(id),env)
 if(!row)return response(404,'Meeting not found.')
 const timeline=eventsFor(row).map((x:any)=>({origin:clean(x?.origin),...event(x)}))
  .filter((x:any)=>x.event_type).slice(-60).reverse().map((x:any)=>({
   eventId:clean(x.event_id),type:clean(x.event_type),
   at:clean(x.happened_at_utc||x.recorded_at_utc||x.date),
   actor:clean(x.actor_member_id||x.recorded_by_member_id),
   notes:clean(x.notes||x.reason).slice(0,800),
   from:typeof x.old==='object'?x.old:null,to:typeof x.new==='object'?x.new:null,
   verdict:clean(x.verdict),status:clean(x.outcome||x.event_status)
  }))
 const followups=[1,2,3,4,5].map(i=>json((row as any)['sdr_followup_'+i],null))
  .filter((x:any)=>x&&typeof x==='object').map((x:any)=>({
   at:clean(x.date),status:clean(x.outcome),notes:clean(x.notes),
   actor:clean(x.actor_member_id),taskId:clean(x.task_id)
  }))
 return success({meeting:safeRecord(row,env),timeline,followups})
}
type ActionInput={id?:unknown;expectedVersion?:unknown;expectedUpdatedAt?:unknown;requestId?:unknown;
 prospectShowed?:unknown;clientShowed?:unknown;rating?:unknown;notes?:unknown;
 newDate?:unknown;newTimeCt?:unknown;reason?:unknown}
const validAction=(input:any)=>{
 if(!input||typeof input!=='object'||Array.isArray(input))return false
 return /^[A-Za-z0-9][A-Za-z0-9-]{0,24}$/.test(clean(input.id))&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clean(input.requestId))&&
  Number.isSafeInteger(input.expectedVersion)&&input.expectedVersion>=1&&
  typeof input.expectedUpdatedAt==='string'&&input.expectedUpdatedAt.length<80
}
async function checkedAction(db:D1Database,input:ActionInput,env:PmWorkspaceEnv){
 if(!validAction(input))return {error:response(400,'Invalid or incomplete action request.')} as const
 const row=await readRow(db,clean(input.id),env)
 if(!row)return {error:response(404,'Meeting not found.')} as const
 if(!writeable(row,env))return {error:response(403,'Only approved, source-verified Meeting records can be updated.')} as const
 if(Number(row.activity_version)!==input.expectedVersion||row.updated_at!==input.expectedUpdatedAt)
  return {error:response(409,'Meeting has changed. Refresh before saving.')} as const
 return {row} as const
}
const latestAttempt=(row:any)=>{
 if(rowSource(row)==='QFR')
  return ['qfr',clean(row.actual_date),clean(row.meeting_time),clean(row.time_zone)].join('|')
 const reschedules=eventsFor(row).map(event).filter((x:any)=>x?.event_type==='RESCHEDULED')
 return reschedules.length?clean(reschedules[reschedules.length-1].event_id):'original'
}
export async function recordPmOutcome(db:D1Database,input:ActionInput,actor:string,env:PmWorkspaceEnv={}){
 const found=await checkedAction(db,input,env)
 if(found.error)return found.error
 const row=found.row as any
 if(typeof input.prospectShowed!=='boolean'||typeof input.clientShowed!=='boolean')
  return response(400,'Record attendance separately for prospect and client.')
 const rating=input.rating===null||input.rating===''?null:Number(input.rating)
 if((rating!==null&&(!Number.isInteger(rating)||rating<1||rating>10))||
   (input.prospectShowed&&rating===null))
  return response(400,'A 1–10 PM rating is required when the prospect attended.')
 const notes=clean(input.notes)
 if(typeof input.notes!=='string'||notes.length>2000)
  return response(400,'PM notes cannot exceed 2000 characters.')
 const id=clean(row.id),source=rowSource(row),now=new Date().toISOString()
 const eventId='lynx-pm-outcome:v1:'+id+':'+clean(input.requestId)
 const ps=input.prospectShowed?1:0,cs=input.clientShowed?1:0
 const verdict=ps&&cs?'Show':'No Show',attemptKey=latestAttempt(row)
 const history=eventsFor(row)
 if(history.some((entry:any)=>event(entry)?.event_id===eventId))
  return success({saved:true,already:true,verdict})
 if(source==='CHUCK'){
  const prior=history.map(event).filter((x:any)=>x?.event_type==='OPS_MEETING_OUTCOME'&&x.attempt_key===attemptKey).pop()||null
  const audit={event_id:eventId,event_type:'OPS_MEETING_OUTCOME',happened_at_utc:now,
   actor_member_id:actor,source:'LYNX_PM_WORKSPACE',response_id:id,attempt_key:attemptKey,
   prospect_showed:ps,client_showed:cs,rating,notes,previous:prior?{event_id:prior.event_id}:null,
   meeting:{date:row.actual_date,time:row.meeting_time,timezone:row.time_zone,
    ct:row.meeting_datetime_ct,ist:row.meeting_datetime_ist}}
  const at=new Date(Math.max(Date.now(),Date.parse(clean(row.updated_at))+1||0)).toISOString()
  const updated=await db.prepare("UPDATE qbo_records SET verdict=?,canonical_status=?,"+
   "is_show=?,is_no_show=?,is_cancelled=0,workflow_last_pm_event_json=?,updated_at=? "+
   "WHERE id=? AND refresh_run_id='CHUCK_SLACK' AND qbo='Meeting' AND is_approved=1 "+
   "AND updated_at=? AND EXISTS(SELECT 1 FROM qbo_activity a "+
   "WHERE a.response_id=qbo_records.id AND a.approval_status='APPROVED' AND a.version=?)")
   .bind(verdict,verdict,verdict==='Show'?1:0,verdict==='No Show'?1:0,
    JSON.stringify(audit),at,id,row.updated_at,input.expectedVersion).run()
  if(updated.meta.changes!==1)return response(409,'Meeting changed during update. Refresh and retry.')
 }else{
  const outcome={event_id:eventId,response_id:id,source_system:'QFR',event_type:'OPS_QFR_OUTCOME',
   attempt_key:attemptKey,source_event_id:eventId,event_kind:row.pm_latest_event_id?'CORRECTION':'RECORD',
   prospect_showed:ps,client_showed:cs,verdict,ops_rating:rating,notes,
   recorded_by_member_id:actor,recorded_at_utc:now,
   previous_event_id:row.pm_latest_event_id||null,
   meeting_date_snapshot:row.actual_date,meeting_time_snapshot:row.meeting_time,
   time_zone_snapshot:row.time_zone}
  const oldHistory=json(row.pm_outcome_history,[])
  const old=Array.isArray(oldHistory)?oldHistory:[]
  if(row.pm_latest_event_id)old.push({
   event_id:row.pm_latest_event_id,attempt_key:row.pm_attempt_key,
   date:row.pm_update_date_utc,prospect_showed:row.pm_prospect_showed,
   client_showed:row.pm_client_showed,rating:row.pm_rating,notes:row.pm_notes,
   actor_member_id:row.pm_actor_member_id
  })
  const updated=await db.prepare(
   "UPDATE qbo_activity SET journey_events_json=?,pm_outcome_history=?,"+
   "pm_prospect_showed=?,pm_client_showed=?,pm_rating=?,pm_notes=?,"+
   "pm_update_date_utc=?,pm_attempt_key=?,pm_actor_member_id=?,"+
   "pm_latest_event_id=?,updated_at_utc=?,version=version+1 "+
   "WHERE response_id=? AND qbo_type='Meeting' AND approval_status='APPROVED' AND version=? "+
   "AND EXISTS(SELECT 1 FROM qbo_records q WHERE q.id=qbo_activity.response_id "+
   "AND q.id NOT GLOB '*[^0-9]*' AND q.qbo='Meeting' AND q.is_approved=1 "+
   "AND COALESCE(q.refresh_run_id,'')<>'CHUCK_SLACK' AND q.updated_at=? "+
   "AND COALESCE(q.actual_date,'')=? AND COALESCE(q.meeting_time,'')=? "+
   "AND COALESCE(q.time_zone,'')=?)"
  ).bind(JSON.stringify([...history,{origin:'CHUCK_RUNTIME',data:outcome}]),
   JSON.stringify(old),ps,cs,rating,notes,now,attemptKey,actor,eventId,now,
   id,input.expectedVersion,row.updated_at,clean(row.actual_date),
   clean(row.meeting_time),clean(row.time_zone)).run()
  if(updated.meta.changes!==1)return response(409,'Meeting changed during update. Refresh and retry.')
 }
 return success({saved:true,already:false,verdict,eventId})
}
const clock=(time:string)=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
const fmtClock=(raw:string)=>{
 const [hh,mm]=raw.split(':').map(Number)
 return String(hh%12||12)+':'+String(mm).padStart(2,'0')+' '+(hh>=12?'PM':'AM')
}
function local(epoch:number,zone:string){
 const map:Record<string,string>={}
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',
  day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(epoch))
 for(const p of parts)if(p.type!=='literal')map[p.type]=p.value
 return map.year+'-'+map.month+'-'+map.day+'T'+map.hour+':'+map.minute+':00'
}
function ctInstant(date:string,time:string){
 const origin=Date.parse(date+'T'+time+':00.000Z'),matches:number[]=[]
 for(let delta=-12*60;delta<=12*60;delta+=30){
  const value=origin+delta*60000
  if(local(value,'America/Chicago')===date+'T'+time+':00')matches.push(value)
 }
 return matches.length===1?new Date(matches[0]).toISOString():null
}
export async function requestPmReschedule(db:D1Database,input:ActionInput,actor:string,env:PmWorkspaceEnv={}){
 const found=await checkedAction(db,input,env)
 if(found.error)return found.error
 const row=found.row as any,id=clean(row.id)
 const newDate=dateKey(input.newDate),newTime=clean(input.newTimeCt)
 const reason=clean(input.reason)
 if(!newDate||!clock(newTime)||reason.length<8||reason.length>500)
  return response(400,'Enter a valid new CT meeting date, 24-hour CT time and reason (8–500 characters).')
 if(row.meeting_datetime_ct===newDate+'T'+newTime+':00')
  return response(400,'Choose a date or time different from the existing meeting.')
 if(Number(row.is_show)===1||clean(row.verdict).toLowerCase()==='show')
  return response(409,'Completed Show meetings cannot be rescheduled.')
 const nextUtc=ctInstant(newDate,newTime)
 if(!nextUtc)return response(400,'New CT time falls in an ambiguous or missing daylight-saving interval.')
 const currentCt=clean(row.meeting_datetime_ct)
 const oldDate=dateKey(currentCt.slice(0,10)),oldClock=currentCt.slice(11,16)
 const oldUtc=oldDate&&clock(oldClock)?ctInstant(oldDate,oldClock):null
 const now=new Date().toISOString(),source=rowSource(row)
 const eventId='lynx-pm-reschedule:v1:'+id+':'+clean(input.requestId)
 const history=eventsFor(row)
 if(history.some((entry:any)=>event(entry)?.event_id===eventId))
  return success({saved:true,already:true,sourceConfirmed:source==='CHUCK'})
 const next={date:newDate,time:fmtClock(newTime),timezone:'America/Chicago',
  ct:newDate+'T'+newTime+':00',ist:local(Date.parse(nextUtc),'Asia/Kolkata')}
 const old={date:row.actual_date,time:row.meeting_time,timezone:row.time_zone,
  ct:row.meeting_datetime_ct,ist:row.meeting_datetime_ist,
  status:row.canonical_status,verdict:row.verdict}
 if(source==='CHUCK'){
  if(!oldUtc)return response(409,'Old meeting time is incomplete; scheduling must be reviewed manually.')
  const updatedAt=new Date(Math.max(Date.now(),Date.parse(clean(row.updated_at))+1||0)).toISOString()
  const audit={event_id:eventId,event_type:'RESCHEDULED',happened_at_utc:updatedAt,
   actor_member_id:actor,source:'LYNX_PM_WORKSPACE',request_id:clean(input.requestId),
   old_meeting_utc:oldUtc,old,new:next,reason}
  const out=await db.prepare(
   "UPDATE qbo_records SET actual_date=?,meeting_time=?,time_zone='America/Chicago',"+
   "meeting_datetime_ct=?,meeting_datetime_ist=?,slot_ct=?,"+
   "canonical_status='Rescheduled',is_rescheduled=1,is_show=0,is_no_show=0,"+
   "is_cancelled=0,verdict=NULL,workflow_last_reschedule_json=?,updated_at=? "+
   "WHERE id=? AND refresh_run_id='CHUCK_SLACK' AND qbo='Meeting' "+
   "AND is_approved=1 AND approved='Yes' AND updated_at=? "+
   "AND COALESCE(is_show,0)=0 AND EXISTS(SELECT 1 FROM qbo_activity a "+
   "WHERE a.response_id=qbo_records.id AND a.approval_status='APPROVED' AND a.version=?)")
   .bind(newDate,next.time,next.ct,next.ist,fmtClock(newTime),
    JSON.stringify(audit),updatedAt,id,row.updated_at,input.expectedVersion).run()
  if(out.meta.changes!==1)return response(409,'Meeting changed during reschedule. Refresh and retry.')
  return success({saved:true,sourceConfirmed:true,newDate,eventId,
   warning:'External calendar invitations must be checked with the meeting owner.'})
 }
 const audit={event_id:eventId,event_type:'PM_RESCHEDULE_REQUESTED',
  happened_at_utc:now,actor_member_id:actor,source:'LYNX_PM_WORKSPACE',
  response_id:id,request_id:clean(input.requestId),old,
  new:{date:newDate,time_ct:newTime,timezone:'America/Chicago',utc:nextUtc},
  reason,source_system:'QFR',approval_status:'PENDING_QFR_SYNC'}
 const updated=await db.prepare(
  "UPDATE qbo_activity SET journey_events_json=?,updated_at_utc=?,version=version+1 "+
  "WHERE response_id=? AND qbo_type='Meeting' AND approval_status='APPROVED' "+
  "AND version=? AND EXISTS(SELECT 1 FROM qbo_records q "+
  "WHERE q.id=qbo_activity.response_id AND q.id NOT GLOB '*[^0-9]*' "+
  "AND q.qbo='Meeting' AND q.is_approved=1 AND q.updated_at=? "+
  "AND COALESCE(q.refresh_run_id,'')<>'CHUCK_SLACK')")
  .bind(JSON.stringify([...history,{origin:'CHUCK_RUNTIME',data:audit}]),
   now,id,input.expectedVersion,row.updated_at).run()
 if(updated.meta.changes!==1)return response(409,'Meeting changed during update. Refresh and retry.')
 return success({saved:true,sourceConfirmed:false,newDate,eventId,
  warning:'Reschedule request recorded in CHUCK. Update and confirm the QFR calendar/source schedule separately.'})
}
