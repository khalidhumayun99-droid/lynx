import type {Portfolio,Task} from './story-pm-model.ts';
import {openTask} from './story-pm-model.ts';
export type CanvasKind='meeting'|'campaign'|'research'|'qbo';
export type CanvasEvent={id:string;kind:CanvasKind;date:string|null;dateLabel:string;title:string;label:string;owner?:string;status?:string;description:string;responseId?:number;campaignId?:string};
export type CanvasTask={id:string;title:string;due:string|null;owner:string;status:string;stage:string;code?:string;requirements?:string[];missing?:string[];dependencies?:string[];historicalGap?:boolean};
export const CANVAS_LIMIT=80;
export const validDay=(v:unknown):string|null=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.slice(0,10))&&Number.isFinite(Date.parse(v.slice(0,10)+'T00:00:00Z'))?v.slice(0,10):null;
const inside=(date:string|null,from:string,to:string)=>!!date&&date>=from&&date<=to;
const label=(v:unknown,fallback:string)=>typeof v==='string'&&v.trim()?v:fallback;
export function buildClientCanvas(d:Portfolio,id:number){
 const events:CanvasEvent[]=[];
 const meetings=new Map(d.meetings.filter(m=>m.client_id===id).map(m=>[m.response_id,m]));
 for(const e of d.evidence.filter(e=>e.client_id===id)){
  const day=validDay(e.achievement_date);
  if(e.eligible!==1||!inside(day,d.from,d.to))continue;
  const meeting=e.qbo.toLowerCase()==='meeting';
  events.push({id:'qbo:'+e.response_id,kind:meeting?'meeting':'qbo',date:day,dateLabel:'Recorded achievement date',title:label(e.company,'Prospect not recorded'),label:e.qbo+' achieved',status:e.approval,description:'Response '+e.response_id+(e.booked_date?' · Booked '+e.booked_date:''),responseId:e.response_id,...(meeting&&meetings.has(e.response_id)?{owner:meetings.get(e.response_id)!.pm}:{})});
 }
 for(const m of meetings.values()){
  const day=validDay(m.date_ct);if(!inside(day,d.meeting_from,d.meeting_to))continue;
  events.push({id:'meeting:'+m.response_id,kind:'meeting',date:day,dateLabel:'Scheduled date (CT)',title:label(m.company,'Prospect not recorded'),label:'Meeting scheduled',owner:label(m.pm,'Unassigned'),status:m.outcome,description:'Response '+m.response_id+' · '+(m.time_ct||'Time not recorded')+' CT · '+m.approval,responseId:m.response_id});
 }
 for(const c of d.campaigns.filter(c=>c.client_id===id&&c.status!=='ARCHIVED')){
  const created=validDay(c.created_at),due=validDay(c.due_date);
  const inPeriod=inside(created,d.from,d.to);
  if(!inPeriod&&c.status==='CLOSED')continue;
  const tasks=d.tasks.filter(t=>t.client_id===id&&t.campaign_id===c.campaign_id);
  events.push({id:'campaign:'+c.campaign_id,kind:'campaign',date:inPeriod?created:due,dateLabel:inPeriod?'Created date (UTC)':'Planned launch date (IST)',title:c.title,label:inPeriod?'Campaign created':'Campaign plan',owner:label(c.owner,'Unassigned'),status:c.status,description:tasks.filter(t=>t.status==='COMPLETED').length+' / '+tasks.length+' recorded tasks completed',campaignId:c.campaign_id});
 }
 for(const [i,w] of (d.workbooks||[]).entries()){
  if(w.client_id!==id||!inside(validDay(w.processed_at),d.from,d.to))continue;
  events.push({id:'workbook:'+(w.workbook_id??'unknown')+':'+i,kind:'research',date:validDay(w.processed_at),dateLabel:'Processed date (UTC)',title:label(w.workbook_name,'Workbook name not recorded'),label:'Workbook processed',status:w.verification_status||'Verification not recorded',description:(typeof w.total_rows==='number'?w.total_rows+' prepared rows':'Row count not recorded')+' · '+(w.sharing_status||'Sharing not recorded')});
 }
 const unique=[...new Map(events.map(e=>[e.id,e])).values()].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.id.localeCompare(b.id));
 const limited=unique.slice(0,CANVAS_LIMIT).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.id.localeCompare(b.id));
 return {events:limited,total:unique.length,truncated:unique.length>limited.length,warnings:[...(d.evidence_truncated?['QBO evidence incomplete']:[]),...(d.meeting_truncated?['Meeting results incomplete']:[]),...(d.workbooks==null?['Research source unavailable']:[])]};
}
export function snapshotTasks(d:Portfolio,id:number,campaignId:string):CanvasTask[]{
 return d.tasks.filter(t=>t.client_id===id&&t.campaign_id===campaignId).map(t=>({id:t.record_id,title:t.title,due:validDay(t.due_date),owner:label(t.owner,'Unassigned'),status:t.status,stage:label(t.stage,'Stage not recorded')}));
}
export function taskOverdue(t:Pick<Task,'status'|'due_date'>,today:string){return openTask(t as Task)&&!!t.due_date&&t.due_date<today}
export function layoutDates<T extends {date:string|null}>(rows:readonly T[],cardW:number,cardH:number,originY:number){
 const days=[...new Set(rows.map(r=>r.date))].sort((a,b)=>(a||'9999').localeCompare(b||'9999'));
 const counts=new Map<string|null,number>();
 const points=rows.map(row=>{const n=counts.get(row.date)||0;counts.set(row.date,n+1);return {row,x:24+days.indexOf(row.date)*(cardW+24),y:originY+n*(cardH+12)}});
 return {days,points,width:Math.max(320,days.length*(cardW+24)+24),height:Math.max(originY+cardH+20,...points.map(p=>p.y+cardH+20))};
}
