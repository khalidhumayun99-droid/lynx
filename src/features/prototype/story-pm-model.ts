import {dayOffset,weekdayCount,percentage,growth} from './story-simple-model.ts'
export type Client={client_id:number;client_name:string}
export type Assignment={client_id:number;responsibility:string;display_name:string}
export type Production={client_id:number;month:string;qbos:number;approved_meetings:number;ndas:number;rfqs:number}
export type Booking={client_id:number;booked:number;approved:number;rejected:number}
export type Outcome={client_id:number;outcome:string;n:number}
export type Campaign={client_id:number;campaign_id:string;title:string;status:string;due_date:string|null;owner:string|null;objective:string|null;hypothesis:string|null;industry:string|null;geography:string|null;created_at?:string|null;updated_at?:string|null}
export type Task={client_id:number;campaign_id:string;record_id:string;title:string;status:string;due_date:string|null;owner:string|null;stage:string|null}
export type Meeting={response_id:number;client_id:number;client_name:string;company:string|null;date_ct:string;time_ct:string|null;pm:string;approval:string;outcome:string;outcome_source:string;rating:number|null;invite_confirmation?:string;call_confirmation?:string;followup_count?:number;reschedule_count?:number;next_followup?:string|null}
export type Target={client_id:number;target_qbos:number|null;actual:number;version:number}
export type Evidence={response_id:number;client_id:number;company:string|null;qbo:string;booked_date:string|null;achievement_date:string|null;approval:string;eligible:number}
export type Workbook={workbook_id:number|null;client_id:number|null;workbook_name:string|null;processed_at:string|null;total_rows:number|null;sharing_status:string|null;verification_status:string|null}
export type Portfolio={ok:true;from:string;to:string;today:string;generated_at:string;prior_from:string;prior_to:string;meeting_from:string;meeting_to:string;clients:Client[];assignments:Assignment[];qbos:Production[];prior_qbos:Production[];bookings:Booking[];prior_bookings:Booking[];outcomes:Outcome[];prior_outcomes:Outcome[];trend:Production[];trend_from:string;campaigns:Campaign[];tasks:Task[];meetings:Meeting[];meeting_truncated:boolean;targets:Target[]|null;target_month:string|null;evidence:Evidence[];evidence_truncated:boolean;excluded_qbos:number;workbooks?:Workbook[]|null}
const total=<T>(items:T[],f:(r:T)=>number)=>items.reduce((n,r)=>n+f(r),0)
export const openTask=(t:Task)=>!['COMPLETED','CANCELLED','CANCELED'].includes(t.status)
export function campaignProgress(d:Portfolio,c:Campaign){const tasks=d.tasks.filter(t=>t.client_id===c.client_id&&t.campaign_id===c.campaign_id);return {tasks,done:tasks.filter(t=>t.status==='COMPLETED').length,overdue:tasks.filter(t=>openTask(t)&&t.due_date!==null&&t.due_date<d.today).length,blocked:tasks.filter(t=>t.status==='BLOCKED').length}}
export function cohort(production:Production[],bookings:Booking[],outcomes:Outcome[]){
 const qbos=total(production,x=>x.qbos),meetings=total(production,x=>x.approved_meetings),nda=total(production,x=>x.ndas),rfq=total(production,x=>x.rfqs)
 const booked=total(bookings,x=>x.booked),approved=total(bookings,x=>x.approved),rejected=total(bookings,x=>x.rejected)
 const scheduled=total(outcomes,x=>x.n),shows=total(outcomes.filter(x=>x.outcome==='Show'),x=>x.n),noShows=total(outcomes.filter(x=>x.outcome==='No Show'),x=>x.n),cancelled=total(outcomes.filter(x=>x.outcome==='Cancelled'),x=>x.n)
 return {qbos,meetings,nda,rfq,booked,approved,rejected,pending:Math.max(0,booked-approved-rejected),scheduled,shows,noShows,cancelled,other:Math.max(0,scheduled-shows-noShows-cancelled),approvalRate:percentage(approved,approved+rejected),showRate:percentage(shows,shows+noShows),cancellationRate:percentage(cancelled,scheduled)}
}
export function clientStats(d:Portfolio,ids:number[]){
 const scope=new Set(ids),filter=<T extends {client_id:number}>(v:T[])=>v.filter(x=>scope.has(x.client_id))
 const current=cohort(filter(d.qbos),filter(d.bookings),filter(d.outcomes)),prior=cohort(filter(d.prior_qbos),filter(d.prior_bookings),filter(d.prior_outcomes))
 const weekdays=weekdayCount(d.from,d.to),priorDays=weekdayCount(d.prior_from,d.prior_to),pace=weekdays?current.qbos/weekdays:null,priorPace=priorDays?prior.qbos/priorDays:null
 const targetRows=d.targets?filter(d.targets):null,configured=targetRows?.filter(x=>x.target_qbos!==null)??[],target=targetRows&&ids.length>0&&configured.length===ids.length?total(configured,x=>x.target_qbos??0):null
 const targetActual=target!==null?total(configured,x=>x.actual):null
 const month=d.target_month,last=month?new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10):null
 const monthThrough=last&&last<d.today?last:d.today
 const elapsed=month?weekdayCount(month+'-01',monthThrough):0,remaining=last?weekdayCount(dayOffset(monthThrough,1),last):0
 const required=target!==null&&targetActual!==null&&remaining?Math.max(0,target-targetActual)/remaining:null
 const projection=month===d.today.slice(0,7)&&targetActual!==null&&last&&elapsed?targetActual/elapsed*weekdayCount(month+'-01',last):null
 const campaigns=filter(d.campaigns),tasks=filter(d.tasks),overdue=tasks.filter(t=>openTask(t)&&t.due_date!==null&&t.due_date<d.today).length,blocked=tasks.filter(t=>t.status==='BLOCKED').length
 return {current,prior,weekdays,priorDays,pace,priorPace,change:growth(current.qbos,prior.qbos),target,targetActual,targetCoverage:configured.length,required,projection,remaining,achievement:target!==null&&targetActual!==null?percentage(targetActual,target):null,campaigns:campaigns.length,live:campaigns.filter(c=>c.status==='LIVE').length,overdue,blocked}
}
export type Stats=ReturnType<typeof clientStats>
/** Provisional explainable review signals; no composite score or causal inference.
 * Compare pace only when both periods have >=5 weekdays and >=5 prior QBOs.
 * Rate alerts require at least five observations in the relevant denominator. */
export function health(s:Stats){
 const reasons:string[]=[],positive:string[]=[],c=s.current,p=s.prior
 let severe=false
 if(s.pace!==null&&s.priorPace!==null&&s.weekdays>=5&&s.priorDays>=5&&p.qbos>=5&&s.priorPace>0){
  const drop=1-s.pace/s.priorPace
  if(drop>=.3){reasons.push('QBO pace fell at least 30%');if(drop>=.5)severe=true}
  else if(drop<=-.2)positive.push('QBO pace improved at least 20%')
 }
 if(c.approved+c.rejected>=5&&c.approvalRate!==null&&c.approvalRate<70)reasons.push('Approval below 70% (at least 5 decisions)')
 if(c.scheduled>=5&&c.cancellationRate!==null&&c.cancellationRate>=25){reasons.push('Cancellation at least 25% (at least 5 approved scheduled meetings)');if(c.cancellationRate>=40)severe=true}
 if(c.shows+c.noShows>=5&&c.showRate!==null&&c.showRate<60)reasons.push('Show rate below 60% (at least 5 outcomes)')
 if(s.weekdays>=5&&c.qbos===0)reasons.push('No qualifying QBOs in at least 5 weekdays')
 if(s.target!==null&&s.targetActual!==null&&s.target>0&&s.projection!==null&&s.weekdays>=5&&s.projection<s.target*.8)reasons.push('Projected monthly production below 80% of target')
 if(s.blocked)reasons.push(s.blocked+' blocked campaign tasks')
 if(s.overdue)reasons.push(s.overdue+' overdue campaign tasks')
 if(c.approved+c.rejected>=5&&c.approvalRate!==null&&c.approvalRate>=90)positive.push('Approval at least 90%')
 if(c.shows+c.noShows>=5&&c.showRate!==null&&c.showRate>=80)positive.push('Show rate at least 80%')
 if(s.target!==null&&s.target>0&&s.targetActual!==null&&s.targetActual>=s.target)positive.push('Monthly target achieved')
 const sufficient=s.weekdays>=5||c.approved+c.rejected>=5||c.scheduled>=5||c.shows+c.noShows>=5
 return {status:severe||reasons.length>=3?'At risk':reasons.length?'Watch':positive.length?'Strong':sufficient?'Stable':'Insufficient data',reasons,positive}
}
export function trendSeries(d:Portfolio,id:number){
 const list:{month:string;qbos:number;meetings:number;nda:number;rfq:number}[]=[]
 const start=new Date(d.trend_from+'T00:00:00Z')
 for(let i=0;i<6;i++){const m=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+i,1)).toISOString().slice(0,7);const rows=d.trend.filter(x=>x.client_id===id&&x.month===m);list.push({month:m,qbos:total(rows,x=>x.qbos),meetings:total(rows,x=>x.approved_meetings),nda:total(rows,x=>x.ndas),rfq:total(rows,x=>x.rfqs)})}
 return list
}
