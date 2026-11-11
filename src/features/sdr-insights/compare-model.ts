/** Deterministic QBO comparison engine. All dates are canonical YYYY-MM-DD achievement keys. */
export type DateRange={start:string;end:string}
export type Dimension='organization'|'tl'|'atl'|'sdr'|'client'
export type CrossClusterDaily={atl:string;date:string;eligibleQbos:number;meetings:number;ndas:number;rfqs:number}
export type QboLike={
 id:string;achievement_date:string|null;qbo?:string|null;record_type?:string|null
 email?:string|null;account?:string|null;atl?:string|null;team_lead?:string|null
 approved?:string|null;verdict?:string|null;event?:string|null;actual_date?:string|null
 updated_at?:string|null;refresh_run_id?:string|null
}
export type Counts={
 total:number;meetings:number;ndas:number;rfqs:number;meetingApproved:number
 meetingRejected:number;meetingApprovalUnrecorded:number;approvalRate:number|null
 show:number;noShow:number;cancelled:number;rescheduled:number;unresolved:number;showRate:number|null
 eligibleWorkingDays:number;pacePerWorkingDay:number|null
}
const DAY=86400000
function asUTC(s:string):Date{
 if(!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s))throw Error('Invalid YYYY-MM-DD date')
 const d=new Date(s+'T00:00:00.000Z')
 if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==s)throw Error('Invalid calendar date')
 return d
}
const key=(d:Date)=>d.toISOString().slice(0,10)
const plus=(s:string,n:number)=>key(new Date(asUTC(s).getTime()+n*DAY))
const length=(r:DateRange)=>1+Math.round((asUTC(r.end).getTime()-asUTC(r.start).getTime())/DAY)
export function dateRange(start:string,end:string):DateRange{
 const a=asUTC(start),b=asUTC(end)
 if(a>b)throw Error('Range start cannot be after end')
 if((b.getTime()-a.getTime())/DAY>731)throw Error('Requested range too large')
 return {start,end}
}
export function rollingWindow(end:string,days:number):DateRange{
 if(!Number.isInteger(days)||days<1||days>366)throw Error('Days must be 1-366')
 return dateRange(plus(end,1-days),end)
}
export function previousWindow(r:DateRange):DateRange{
 const n=length(dateRange(r.start,r.end))
 return dateRange(plus(r.start,-n),plus(r.start,-1))
}
export function workingDays(r:DateRange,holidays:readonly string[]=[]):number{
 const n=length(dateRange(r.start,r.end)),skip=new Set(holidays)
 let total=0
 for(let i=0;i<n;i++){
  const d=plus(r.start,i),day=asUTC(d).getUTCDay()
  if(day!==0&&day!==6&&!skip.has(d))total++
 }
 return total
}
export function priorMonthMatchedWorkdays(asOf:string,holidays:readonly string[]=[]){
 const d=asUTC(asOf),y=d.getUTCFullYear(),m=d.getUTCMonth()
 const start=key(new Date(Date.UTC(y,m-1,1))),end=key(new Date(Date.UTC(y,m,0)))
 const currentStart=key(new Date(Date.UTC(y,m,1)))
 const matchedWorkdays=workingDays(dateRange(currentStart,asOf),holidays)
 const eligible:string[]=[]
 for(let v=start;v<=end;v=plus(v,1)){
  const day=asUTC(v).getUTCDay()
  if(day!==0&&day!==6&&!holidays.includes(v))eligible.push(v)
 }
 return {start,end:eligible[Math.min(Math.max(0,matchedWorkdays-1),eligible.length-1)]||start,matchedWorkdays}
}
const norm=(v:unknown)=>String(v??'').trim().toLowerCase()
function kind(r:QboLike):'Meeting'|'NDA'|'RFQ'|null{
 const value=norm(r.qbo)
 return value==='meeting'?'Meeting':value==='nda'?'NDA':value==='rfq'?'RFQ':null
}
function eligibleQbo(row:QboLike){const q=kind(row);return q==='NDA'||q==='RFQ'||(q==='Meeting'&&norm(row.approved)==='yes')}
function unique(rows:readonly QboLike[]):QboLike[]{
 const map=new Map<string,QboLike>()
 for(const r of rows){
  if(!r.id||!kind(r))continue
  const prev=map.get(r.id)
  if(!prev||String(r.updated_at||'')>String(prev.updated_at||''))map.set(r.id,r)
 }
 return [...map.values()]
}
function matches(r:QboLike,entity:Dimension,value?:string){
 if(entity==='organization')return true
 if(!value?.trim())return false
 const field={tl:r.team_lead,atl:r.atl,sdr:r.email,client:r.account}[entity]
 return !!norm(field)&&norm(field)===norm(value)
}
function select(rows:readonly QboLike[],range:DateRange,entity:Dimension,value?:string){
 dateRange(range.start,range.end)
 return unique(rows).filter(r=>!!r.achievement_date&&r.achievement_date>=range.start&&
  r.achievement_date<=range.end&&matches(r,entity,value))
}
const rate=(a:number,b:number)=>b?Math.round(a/b*1000)/10:null
function count(rows:readonly QboLike[],range:DateRange,holidays:readonly string[]=[]):Counts{
 let eligibleTotal=0,meetings=0,ndas=0,rfqs=0,meetingApproved=0,meetingRejected=0,meetingApprovalUnrecorded=0
 let show=0,noShow=0,cancelled=0,rescheduled=0,unresolved=0
 for(const row of rows){
  const q=kind(row)
  if(q==='NDA'){ndas++;eligibleTotal++;continue}
  if(q==='RFQ'){rfqs++;eligibleTotal++;continue}
  if(q!=='Meeting')continue
  const appr=norm(row.approved)
  if(appr==='yes'){meetingApproved++;meetings++;eligibleTotal++}
  else if(['no','rejected','false','0'].includes(appr))meetingRejected++
  else meetingApprovalUnrecorded++
  const v=norm(row.verdict).replace(/[-_]/g,' '),e=norm(row.event).replace(/[-_]/g,' ')
  if(v.includes('reschedul')||e.includes('reschedul'))rescheduled++
  else if(['cancelled','canceled'].includes(v)||e.includes('cancel'))cancelled++
  else if(row.actual_date&&row.actual_date>range.end)unresolved++
  else if(['show','showed'].includes(v))show++
  else if(['no show','noshow'].includes(v))noShow++
  else unresolved++
 }
 const eligibleWorkingDays=workingDays(range,holidays)
 return {
  total:eligibleTotal,meetings,ndas,rfqs,meetingApproved,meetingRejected,
  meetingApprovalUnrecorded,approvalRate:rate(meetingApproved,meetingApproved+meetingRejected),
  show,noShow,cancelled,rescheduled,unresolved,showRate:rate(show,show+noShow),
  eligibleWorkingDays,pacePerWorkingDay:eligibleWorkingDays?Math.round(eligibleTotal/eligibleWorkingDays*100)/100:null
 }
}
export function summarizeComparison(rows:readonly QboLike[],opts:{
 entity:Dimension;value?:string;current:DateRange;prior:DateRange;holidays?:readonly string[]
}){
 const {entity,value,current,prior,holidays=[]}=opts
 const a=count(select(rows,current,entity,value),current,holidays)
 const b=count(select(rows,prior,entity,value),prior,holidays)
 const absolute=a.total-b.total
 const percent=b.total?Math.round(absolute/b.total*1000)/10:null
 const direction=b.total===0&&a.total>0?'new':absolute>0?'up':absolute<0?'down':'flat'
 return {current:a,prior:b,change:{absolute,percent,direction},periods:{current,prior}}
}
export function forecastMonth(opts:{
 asOf:string;month:string;monthToDateQbos:number;sourceFresh:boolean;holidays?:readonly string[]
}){
 const {asOf,month,monthToDateQbos,sourceFresh,holidays=[]}=opts
 if(!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month')
 if(!Number.isFinite(monthToDateQbos)||monthToDateQbos<0)throw Error('Invalid QBO count')
 const y=Number(month.slice(0,4)),m=Number(month.slice(5,7))
 const first=month+'-01',last=key(new Date(Date.UTC(y,m,0)))
 const effective=asOf<first?null:(asOf>last?last:asOf)
 const elapsedWorkingDays=effective?workingDays(dateRange(first,effective),holidays):0
 const totalWorkingDays=workingDays(dateRange(first,last),holidays)
 const remainingWorkingDays=totalWorkingDays-elapsedWorkingDays
 const dailyPace=elapsedWorkingDays?Math.round(monthToDateQbos/elapsedWorkingDays*100)/100:null
 const reason=!sourceFresh?'Source data is stale':elapsedWorkingDays<3?'Insufficient completed working days':null
 const projectedTotal=reason?null:Math.round(monthToDateQbos+
  monthToDateQbos/elapsedWorkingDays*remainingWorkingDays)
 return {month,asOf,monthToDateQbos,elapsedWorkingDays,totalWorkingDays,remainingWorkingDays,dailyPace,projectedTotal,reason}
}
const monday=(iso:string)=>plus(iso,-((asUTC(iso).getUTCDay()+6)%7))
export function groupPace(rows:readonly QboLike[],range:DateRange,grain:'day'|'week'|'month',scope:{entity:Dimension;value?:string}={entity:'organization'}){
 const n=length(dateRange(range.start,range.end)),map=new Map<string,number>()
 const bucket=(iso:string)=>grain==='day'?iso:grain==='week'?monday(iso):iso.slice(0,7)
 for(let i=0;i<n;i++){const label=bucket(plus(range.start,i));if(!map.has(label))map.set(label,0)}
 for(const row of select(rows,range,scope.entity,scope.value).filter(eligibleQbo)){
  const label=bucket(row.achievement_date!)
  map.set(label,(map.get(label)||0)+1)
 }
 return [...map].map(([key,qbos])=>({key,qbos}))
}
export function clientContributors(rows:readonly QboLike[],current:DateRange,prior:DateRange){
 const a=select(rows,current,'organization').filter(eligibleQbo),b=select(rows,prior,'organization').filter(eligibleQbo)
 const map=new Map<string,{client:string;total:number;prior:number}>()
 let unattributed=0
 for(const row of a){
  const client=String(row.account||'').trim()
  if(!client){unattributed++;continue}
  const k=client.toLowerCase(),entry=map.get(k)||{client,total:0,prior:0}
  entry.total++;map.set(k,entry)
 }
 for(const row of b){
  const entry=map.get(String(row.account||'').trim().toLowerCase())
  if(entry)entry.prior++
 }
 const items=[...map.values()].map(c=>({
  ...c,sharePercent:Math.round(c.total/Math.max(a.length,1)*1000)/10,
  changePercent:c.prior?Math.round((c.total-c.prior)/c.prior*1000)/10:null
 })).sort((a,b)=>b.total-a.total||a.client.localeCompare(b.client))
 return {items,unattributed,allQbos:a.length}
}

/** Anonymous cross-ATL QBO totals. No employee/client/record details can be derived here. */
export function summarizeCrossClusterDaily(daily:readonly CrossClusterDaily[],atl:string,current:DateRange,prior:DateRange){
 const summarize=(range:DateRange):Counts=>{
  const workdays=workingDays(range)
  const chosen=daily.filter(x=>x.atl.toLowerCase()===atl.toLowerCase()&&x.date>=range.start&&x.date<=range.end)
  const total=chosen.reduce((sum,x)=>sum+x.eligibleQbos,0)
  return {
   total,meetings:chosen.reduce((sum,x)=>sum+x.meetings,0),
   ndas:chosen.reduce((sum,x)=>sum+x.ndas,0),rfqs:chosen.reduce((sum,x)=>sum+x.rfqs,0),
   meetingApproved:0,meetingRejected:0,meetingApprovalUnrecorded:0,approvalRate:null,
   show:0,noShow:0,cancelled:0,rescheduled:0,unresolved:0,showRate:null,
   eligibleWorkingDays:workdays,pacePerWorkingDay:workdays?Math.round(total/workdays*100)/100:null
  }
 }
 const a=summarize(dateRange(current.start,current.end)),b=summarize(dateRange(prior.start,prior.end))
 const absolute=a.total-b.total,percent=b.total?Math.round(absolute/b.total*1000)/10:null
 const direction=b.total===0&&a.total>0?'new':absolute>0?'up':absolute<0?'down':'flat'
 return {current:a,prior:b,change:{absolute,percent,direction},periods:{current,prior}}
}
