import type {CampaignDetail,CampaignRecord} from './campaign-client.ts';
import {collaborativeGroups} from './campaign-task-groups.ts';
import {studioDate,studioLate,studioOpen,studioWaiting} from './campaign-studio-model.ts';

export const LANE_LABEL_WIDTH=210,HEADER_HEIGHT=62,NODE_WIDTH=184,TRACK_HEIGHT=60,LANE_PADDING=10,AXIS_PADDING=20;
const DAY=86400000;
const day=(v:string)=>Math.round(Date.parse(v+'T00:00:00Z')/DAY);
export const calendarDate=(n:number)=>new Date(n*DAY).toISOString().slice(0,10);
export type TimelineTone='complete'|'progress'|'approval'|'pending'|'blocked'|'overdue'|'evidence'|'closed';
export function timelineTone(detail:CampaignDetail,t:CampaignRecord,today:string):TimelineTone{
 if(t.status==='COMPLETED')return detail.workflow?.[t.record_id]?.validated===true?'complete':'evidence';
 if(!studioOpen(t))return 'closed';
 if(t.status==='BLOCKED')return 'blocked';
 if(studioLate(t,today))return 'overdue';
 if(t.status==='IN_PROGRESS')return 'progress';
 if(t.status==='AWAITING_APPROVAL')return 'approval';
 return 'pending';
}
export function timelineStatus(detail:CampaignDetail,t:CampaignRecord,today:string){
 const tone=timelineTone(detail,t,today);
 if(tone==='evidence')return detail.workflow?.[t.record_id]?.historicalGap?'Evidence review':'Recorded complete';
 if(tone==='overdue')return 'Overdue';
 if(tone==='pending'&&studioWaiting(detail,t))return 'Prerequisites pending';
 if(tone==='closed')return 'Cancelled';
 return {complete:'Completed',progress:'In progress',approval:'Awaiting approval',pending:'Pending',blocked:'Blocked'}[tone];
}
export function timelineDomain(detail:CampaignDetail,today:string,outcomeDates:readonly (string|null)[]=[]){
 const groups=collaborativeGroups(detail);
 const dates=groups.flatMap(g=>g.responsibilities.flatMap(r=>r.rows.map(t=>studioDate(t.due_date)))).filter((d):d is string=>!!d).map(day);
 const launch=studioDate(detail.campaign.payload.actualLaunchDate)||studioDate(detail.campaign.due_date);
 if(launch)dates.push(day(launch));
 for(const d of outcomeDates)if(studioDate(d))dates.push(day(d!));
 const fallback=studioDate(today)||'2026-01-01';
 const min=dates.length?Math.min(...dates):day(fallback),max=dates.length?Math.max(...dates):day(fallback);
 // Keep long historical gaps honest. Today appears on the axis only when near the campaign's range.
 const current=studioDate(today)?day(today):null;
 return {start:Math.min(min,current!==null&&current>=min-7&&current<=max+7?current:min)-1,end:Math.max(max,current!==null&&current>=min-7&&current<=max+7?current:max)+1,current,launch:launch?day(launch):null};
}
export type TimelineNode={task:CampaignRecord;label:string;laneId:string;date:string|null;x:number;y:number;track:number};
export type TimelineLane={id:string;title:string;top:number;height:number;nodes:TimelineNode[];validated:number;recorded:number;total:number;issues:string[]};
export type TimelineLayout={lanes:TimelineLane[];nodes:TimelineNode[];axisWidth:number;height:number;scale:number;start:number;end:number;currentX:number|null;launchX:number|null;undatedX:number|null;ticks:{day:number;x:number;label:string}[];months:{day:number;x:number;label:string}[]};
export function timelineLayout(detail:CampaignDetail,today:string,available:number,zoom:number,outcomeDates:readonly (string|null)[]=[]):TimelineLayout{
 const domain=timelineDomain(detail,today,outcomeDates),span=Math.max(1,domain.end-domain.start),groups=collaborativeGroups(detail);
 const scale=Math.max(0.001,Math.min(120,Math.max(28,(available-NODE_WIDTH-2*AXIS_PADDING)/span)*zoom,40000/span));
 const undated=outcomeDates.some(d=>!studioDate(d))||groups.some(g=>g.responsibilities.some(r=>r.rows.some(t=>!studioDate(t.due_date))));
 const axisEnd=AXIS_PADDING+span*scale,undatedX=undated?axisEnd+48:null;
 const axisWidth=Math.ceil(Math.max(available,(undatedX??axisEnd)+NODE_WIDTH+AXIS_PADDING));
 const xFor=(d:number)=>AXIS_PADDING+(d-domain.start)*scale;
 let top=0;
 const lanes:TimelineLane[]=groups.map(g=>{
  const nodes:TimelineNode[]=[],ends:number[]=[],issues:string[]=[];
  const rows=g.responsibilities.flatMap(r=>{
   if(r.rows.length!==1)issues.push(r.label+': '+(r.rows.length?'duplicate checkpoints':'not recorded'));
   return r.rows.map(task=>({task,label:r.label,date:studioDate(task.due_date)}));
  }).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.task.record_id.localeCompare(b.task.record_id));
  for(const row of rows){
   const x=row.date?xFor(day(row.date)):undatedX!;
   let track=ends.findIndex(end=>end<=x-10);if(track<0)track=ends.length;
   ends[track]=x+NODE_WIDTH;
   nodes.push({...row,laneId:g.id,x,y:top+LANE_PADDING+track*TRACK_HEIGHT+TRACK_HEIGHT/2,track});
  }
  const height=Math.max(80,Math.max(1,ends.length)*TRACK_HEIGHT+LANE_PADDING*2,issues.length?108:0);
  const lane={id:g.id,title:g.title,top,height,nodes,validated:g.responsibilities.filter(r=>r.rows.length===1&&r.rows[0].status==='COMPLETED'&&detail.workflow?.[r.rows[0].record_id]?.validated===true).length,recorded:g.recordedCount,total:g.responsibilities.length,issues};
  top+=height;return lane;
 });
 const step=[1,2,3,5,7,14,28,60,90,180,365,730,1825,3650,36500].find(n=>n*scale>=48)??Math.max(1,Math.ceil(48/scale));
 const tickDays=Array.from({length:Math.floor(span/step)+1},(_,i)=>domain.start+i*step);
 const label=(d:number)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d*DAY));
 const monthFmt=new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
 const months:TimelineLayout['months']=[];
 // Use actual month boundaries where the available calendar scale makes them readable.
 if(scale>=1.7){const first=new Date(domain.start*DAY);let m=Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,1)/DAY;months.push({day:domain.start,x:xFor(domain.start),label:monthFmt.format(first)});while(m<=domain.end){if(xFor(m)-months[months.length-1].x>=66)months.push({day:m,x:xFor(m),label:monthFmt.format(new Date(m*DAY))});const dt=new Date(m*DAY);m=Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,1)/DAY}}
 const inDomain=(d:number|null)=>d!==null&&d>=domain.start&&d<=domain.end?xFor(d):null;
 return {lanes,nodes:lanes.flatMap(l=>l.nodes),axisWidth,height:top,scale,start:domain.start,end:domain.end,currentX:inDomain(domain.current),launchX:inDomain(domain.launch),undatedX,ticks:tickDays.map(d=>({day:d,x:xFor(d),label:label(d)})),months};
}
/** Quintic Bezier with zero curvature at endpoints, approximated by a polyline.
 * Every endpoint is an actual recorded dependency; no lane-to-lane invented links. */
export function timelineConnector(a:TimelineNode,b:TimelineNode){
 const dx=b.x-a.x,dy=b.y-a.y;
 if(Math.abs(dx)<2)return 'M '+a.x+' '+a.y+' L '+b.x+' '+b.y;
 const points=Array.from({length:33},(_,i)=>{const t=i/32,s=t*t*t*(10+t*(-15+6*t));return (a.x+dx*t).toFixed(2)+' '+(a.y+dy*s).toFixed(2)});
 return 'M '+points.join(' L ');
}

/** Pack grouped outcome milestones on the existing date scale, independently
 * from task tracks. Each dated group gets the exact same x as a task that day. */
export function layoutTimelineOutcomes(layout:TimelineLayout,dates:readonly (string|null)[]){
 const ends:number[]=[];
 const nodes=dates.map(date=>{
  const x=studioDate(date)?AXIS_PADDING+(day(date!)-layout.start)*layout.scale:layout.undatedX!;
  let track=ends.findIndex(end=>end<=x-10);if(track<0)track=ends.length;
  ends[track]=x+NODE_WIDTH;
  return {date,x,y:LANE_PADDING+track*TRACK_HEIGHT+TRACK_HEIGHT/2,track};
 });
 return {nodes,height:Math.max(80,Math.max(1,ends.length)*TRACK_HEIGHT+LANE_PADDING*2)};
}
