/** Presentation-only derivations. None of these establishes campaign/QBO attribution. */
export const STAGES=['Planning','Prospect List','Content','Preparation','Launch','Review'] as const
export type StageTask={stage:string|null;status:string;due_date:string|null;record_id:string}
export function stageProgress(tasks:StageTask[]){
 const order=[...STAGES,...[...new Set(tasks.map(t=>t.stage||'Unspecified'))].filter(s=>!STAGES.some(x=>x===s))]
 return order.map(stage=>{
  const rows=tasks.filter(t=>(t.stage||'Unspecified')===stage),done=rows.filter(t=>t.status==='COMPLETED').length
  const state=rows.length===0?'not recorded':done===rows.length?'complete':rows.some(t=>t.status==='BLOCKED')?'blocked':rows.some(t=>t.status==='IN_PROGRESS'||t.status==='AWAITING_APPROVAL')||done>0?'in progress':'open'
  return {stage,total:rows.length,done,state}
 })
}
export function nextStep<T extends StageTask>(tasks:T[]):T|undefined{
 const order=(stage:string|null)=>{const n=STAGES.findIndex(s=>s===stage);return n<0?STAGES.length:n}
 return [...tasks].filter(t=>t.status!=='COMPLETED').sort((a,b)=>Number(b.status==='BLOCKED')-Number(a.status==='BLOCKED')||order(a.stage)-order(b.stage)||(a.due_date||'9999').localeCompare(b.due_date||'9999')||a.record_id.localeCompare(b.record_id))[0]
}
export function percentage(n:number,d:number){return d>0?Math.round(100*n/d):null}
type MonthRow={month:string;qbos:number;approved_meetings:number;ndas:number;rfqs:number}
export function monthSeries(from:string,to:string,rows:MonthRow[]){
 const out:MonthRow[]=[]
 const start=new Date(from.slice(0,7)+'-01T00:00:00Z'),end=new Date(to.slice(0,7)+'-01T00:00:00Z')
 if(!Number.isFinite(+start)||!Number.isFinite(+end)||start>end)return out
 for(let d=start;d<=end&&out.length<14;d=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1))){
  const month=d.toISOString().slice(0,7),items=rows.filter(r=>r.month===month)
  out.push(items.reduce((acc,r)=>({...acc,qbos:acc.qbos+r.qbos,approved_meetings:acc.approved_meetings+r.approved_meetings,ndas:acc.ndas+r.ndas,rfqs:acc.rfqs+r.rfqs}),{month,qbos:0,approved_meetings:0,ndas:0,rfqs:0}))
 }
 return out
}
export function dayLabel(day:string){
 const d=new Date(day.slice(0,10)+'T12:00:00Z')
 return Number.isFinite(+d)?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d):'Not recorded'
}
export function clockLabel(time:string|null){
 const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(time||'')
 return m?(Number(m[1])%12||12)+':'+m[2]+' '+(Number(m[1])<12?'AM':'PM'):'Time not recorded'
}
export function dateOffset(day:string,offset:number){
 return new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10)
}
export function weekAgenda<T extends {next_due:string|null}>(today:string,rows:T[]){
 return Array.from({length:7},(_,i)=>{const date=dateOffset(today,i);return {date,items:rows.filter(r=>r.next_due===date)}})
}
