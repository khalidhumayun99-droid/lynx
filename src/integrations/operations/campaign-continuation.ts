/** Legacy campaigns keep calendar-day review horizons. They never enter the
 * COE capacity planner implicitly. V2 continuation stays in the cycle engine. */
import {dateShift,validDate} from './campaign-core.ts';
import {DECISIONS,type ReviewDecision} from './campaign-workflow.ts';
export type LegacyCycle={number:number;start:string;through:string;weeks:number;strategyVersion:number;reason:string;createdAtUtc:string;actorId:number;review?:{decision:ReviewDecision;reason:string;atUtc:string;briefVersion:number;actorId:number}};
export type LegacyContinuation={cycles:LegacyCycle[];plannedThrough:string|null;decision:ReviewDecision|null;reviewVersion:number|null;reviewDue:string|null;canManage:boolean;expectedVersion:number;today:string;briefVersion:number};
export type LegacyMutation={action:'EXTEND'|'REVIEW'|'END';expectedVersion:number;requestId:string;reason:string;weeks?:number;decision?:ReviewDecision};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const decision=(v:unknown):v is ReviewDecision=>DECISIONS.includes(v as ReviewDecision);
const requireRule=(condition:unknown,message:string)=>{if(!condition)throw Error(message)};
const whole=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function legacyMutation(v:unknown):LegacyMutation|null{
 if(!object(v)||!['EXTEND','REVIEW','END'].includes(String(v.action))||!whole(v.expectedVersion,0,1000000000)||typeof v.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.requestId)||typeof v.reason!=='string'||v.reason.trim().length<10||v.reason.length>1000)return null;
 const keys=['action','expectedVersion','requestId','reason',...(v.action==='EXTEND'?['weeks']:v.action==='REVIEW'?['decision']:[])];
 if(Object.keys(v).some(k=>!keys.includes(k))||v.action==='EXTEND'&&!whole(v.weeks,1,26)||v.action==='REVIEW'&&!decision(v.decision))return null;
 return v as unknown as LegacyMutation;
}
export function legacyCycles(v:unknown):LegacyCycle[]{
 if(v===undefined)return [];
 requireRule(Array.isArray(v)&&v.length<=100,'Invalid legacy continuation history');
 const cycles=v as LegacyCycle[];
 for(const [i,c] of cycles.entries()){
  requireRule(object(c)&&c.number===i+1&&validDate(c.start)&&validDate(c.through)&&whole(c.weeks,1,26)&&c.through===dateShift(c.start,c.weeks*7-1)&&whole(c.strategyVersion,1,1000000)&&(!i||c.start>cycles[i-1].through),'Invalid legacy cycle');
  if(c.review)requireRule(object(c.review)&&decision(c.review.decision)&&whole(c.review.briefVersion,1,1000000),'Invalid legacy review');
 }
 return cycles;
}
export function legacyView(p:Record<string,unknown>,initialReview:{decision:ReviewDecision;briefVersion:number}|null,today:string,expectedVersion:number,canManage:boolean):LegacyContinuation{
 const cycles=legacyCycles(p.continuationV1),latest=cycles[cycles.length-1],brief=object(p.brief)?p.brief:{};
 const baseline=validDate(p.actualLaunchDate)?dateShift(p.actualLaunchDate,Math.max(21,whole(brief.minimumRunDays,1,366)?brief.minimumRunDays:21)):null;
 // Freeze the first recorded horizon; later strategy revisions must not rewrite it.
 const initialEnd=validDate(p.continuationV1InitialEnd)?p.continuationV1InitialEnd:baseline;
 return {cycles,plannedThrough:latest?.through??initialEnd,decision:latest?latest.review?.decision??null:initialReview?.decision??null,reviewVersion:latest?latest.review?.briefVersion??null:initialReview?.briefVersion??null,reviewDue:latest&&!latest.review?latest.through:null,canManage,expectedVersion,today,briefVersion:whole(p.briefVersion,1,1000000)?p.briefVersion:0};
}
export function applyLegacy(view:LegacyContinuation,b:LegacyMutation,actorId:number,atUtc:string){
 requireRule(view.canManage&&view.plannedThrough&&view.briefVersion>0,'Responsible PM, confirmed launch and structured brief required');
 const cycles=structuredClone(view.cycles),last=cycles[cycles.length-1];
 let status:'LIVE'|'IN_REVIEW'|'CLOSED';
 if(b.action==='EXTEND'){
  requireRule(view.decision==='RETAIN'||view.decision==='REFINE','Record a Continue or Refine decision first');
  requireRule(view.reviewVersion!==null&&(view.decision==='RETAIN'?view.briefVersion===view.reviewVersion:view.briefVersion>view.reviewVersion),'Strategy revision does not match the recorded continuation decision');
  requireRule(cycles.length<100&&whole(b.weeks,1,26),'Extension limit reached');
  const next=dateShift(view.plannedThrough!,1),start=next>view.today?next:view.today,weeks=b.weeks!;
  cycles.push({number:cycles.length+1,start,through:dateShift(start,weeks*7-1),weeks,strategyVersion:view.briefVersion,reason:b.reason.trim(),createdAtUtc:atUtc,actorId});status='LIVE';
 }else if(b.action==='REVIEW'){
  requireRule(last&&!last.review&&view.today>=last.through&&decision(b.decision),'Review is available at the latest extension end');
  last.review={decision:b.decision!,reason:b.reason.trim(),atUtc,briefVersion:view.briefVersion,actorId};status='IN_REVIEW';
 }else{
  requireRule(view.decision==='STOP'||view.decision==='REPLACE','Record a Stop or Replace decision first');status='CLOSED';
 }
 return {cycles,status};
}
