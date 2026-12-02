/** Calendar periods are Chicago reporting dates; date windows remain independent. */
export type Period='today'|'yesterday'|'week'|'month'|'custom'
export type Range={from:string;to:string}
type Row={id:string;[key:string]:string|number|null}
export const dayOffset=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
export function chicagoDay(now=new Date()){const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(v=>v.type===k)?.value||'').join('-')}
export function periodRange(period:Exclude<Period,'custom'>,today:string):Range{
 if(period==='yesterday'){const d=dayOffset(today,-1);return {from:d,to:d}}
 if(period==='week'){const dow=new Date(today+'T00:00:00Z').getUTCDay();return {from:dayOffset(today,-((dow+6)%7)),to:today}}
 return {from:period==='month'?today.slice(0,7)+'-01':today,to:today}
}
export function validRange(r:Range){const valid=(s:string)=>/^20\d{2}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;return valid(r.from)&&valid(r.to)&&r.from<=r.to&&Date.parse(r.to)-Date.parse(r.from)<=365*86400000}
export const percentage=(a:number,b:number)=>b>0?Math.round(100*a/b):null
export function qboMetrics(rows:Row[],range:Range,today:string,truncated:boolean){
 if(truncated)return null
 const earned=rows.filter(r=>Number(r.qualifying)===1&&typeof r.achievement==='string'&&r.achievement>=range.from&&r.achievement<=range.to)
 const booked=rows.filter(r=>r.type==='Meeting'&&typeof r.booked==='string'&&r.booked>=range.from&&r.booked<=range.to)
 const approved=booked.filter(r=>r.approval==='Approved').length,rejected=booked.filter(r=>r.approval==='Rejected').length
 const meetings=earned.filter(r=>r.type==='Meeting').length,ndas=earned.filter(r=>r.type==='NDA').length,rfqs=earned.filter(r=>r.type==='RFQ').length
 let weekdays=0;for(let d=range.from;d<=range.to&&d<=today;d=dayOffset(d,1)){const w=new Date(d+'T00:00:00Z').getUTCDay();if(w!==0&&w!==6)weekdays++}
 return {total:earned.length,meetings,ndas,rfqs,booked:booked.length,approved,rejected,pending:booked.length-approved-rejected,approvalRate:percentage(approved,approved+rejected),pace:weekdays?earned.length/weekdays:null,weekdays}
}
export function meetingMetrics(rows:Row[],today:string,truncated:boolean){
 if(truncated)return null
 const approved=rows.filter(r=>r.approval==='Approved'),shows=approved.filter(r=>r.outcome==='Show').length,noShows=approved.filter(r=>r.outcome==='No Show').length
 return {scheduled:rows.length,approved:approved.length,shows,noShows,showRate:percentage(shows,shows+noShows),upcoming:approved.filter(r=>typeof r.meeting_date==='string'&&r.meeting_date>=today&&r.outcome==='Pending / other').length,pending:approved.filter(r=>typeof r.meeting_date==='string'&&r.meeting_date<today&&r.outcome==='Pending / other').length}
}
