import type {CampaignDetail,CampaignRecord} from './campaign-client';
import {validDate} from '../../integrations/operations/campaign-core.ts';
export const STUDIO_STAGES=['Planning','Prospect List','Content','Preparation','Launch','Review'] as const;
export const studioStage=(s:unknown)=>typeof s==='string'&&s.trim()?s:'Unclassified';
export const studioText=(v:unknown)=>typeof v==='string'?v:'';
export const studioStatus=(s:string)=>s.replaceAll('_',' ').toLowerCase().replace(/^\w/,c=>c.toUpperCase());
export const studioOwner=(t:CampaignRecord)=>t.owner_user_id===null?'Unassigned':t.owner_name||'Owner name unavailable';
export const studioDate=(s:unknown)=>validDate(s)?s:null;
export const studioOpen=(t:CampaignRecord)=>!['COMPLETED','CANCELLED','CANCELED'].includes(t.status);
export const studioLate=(t:CampaignRecord,today:string)=>studioOpen(t)&&!!studioDate(t.due_date)&&t.due_date!<today;
export const studioWaiting=(d:CampaignDetail,t:CampaignRecord)=>studioOpen(t)&&!!d.workflow?.[t.record_id]?.missing.length;
export function studioSummary(d:CampaignDetail,today:string){
 const rows=d.tasks,open=rows.filter(studioOpen),completed=rows.filter(t=>t.status==='COMPLETED');
 const late=open.filter(t=>studioLate(t,today)),unassigned=open.filter(t=>t.owner_user_id===null),blocked=open.filter(t=>t.status==='BLOCKED'),waiting=open.filter(t=>studioWaiting(d,t));
 const gaps=completed.filter(t=>d.workflow?.[t.record_id]?.historicalGap);
 const next=open.filter(t=>t.owner_user_id!==null&&['PENDING','IN_PROGRESS','AWAITING_APPROVAL'].includes(t.status)&&d.workflow?.[t.record_id]?.missing.length===0)
 .sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'))[0]||null;
 const actualLaunch=studioDate(d.campaign.payload.actualLaunchDate);
 const stages=[...new Set([...STUDIO_STAGES,...rows.map(t=>studioStage(t.payload.stage))])].map(name=>({name,rows:rows.filter(t=>studioStage(t.payload.stage)===name)})).filter(s=>s.rows.length>0);
 const historical=['CLOSED','ARCHIVED'].includes(d.campaign.status);
 return {rows,open,completed,late,unassigned,blocked,waiting,gaps,next:historical?null:next,actualLaunch,stages,historical};
}
export type StudioFilter='all'|'overdue'|'unassigned'|'waiting'|'complete';
export function studioFilterRows(d:CampaignDetail,today:string,query:string,owner:string,status:StudioFilter){
 const q=query.trim().toLowerCase();
 return d.tasks.filter(t=>(owner==='all'||studioOwner(t)===owner)&&(!q||[t.title,studioOwner(t),studioText(t.payload.taskCode),studioText(t.payload.stage),t.status].join(' ').toLowerCase().includes(q))&&(status==='all'||status==='overdue'&&studioLate(t,today)||status==='unassigned'&&t.owner_user_id===null||status==='waiting'&&studioWaiting(d,t)||status==='complete'&&t.status==='COMPLETED'));
}
export function studioEdges(d:CampaignDetail,visible:readonly CampaignRecord[]){
 const codes=new Map<string,CampaignRecord[]>();
 for(const t of d.tasks){const code=studioText(t.payload.taskCode);if(code)codes.set(code,[...(codes.get(code)||[]),t])}
 // Only the authenticated workflow supplies dependency truth; duplicate codes are ambiguous.
 return visible.flatMap(t=>(d.workflow?.[t.record_id]?.dependencies||[]).flatMap(code=>{const from=codes.get(code);return from?.length===1&&from[0].record_id!==t.record_id&&visible.some(v=>v.record_id===from[0].record_id)?[{from:from[0].record_id,to:t.record_id}]:[]}));
}
export const studioActivity=(d:CampaignDetail)=>[...d.notes,...d.events].sort((a,b)=>b.created_at_utc.localeCompare(a.created_at_utc)||a.record_id.localeCompare(b.record_id));
