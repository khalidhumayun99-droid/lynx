import type {CampaignRecord,CampaignDetail} from './campaign-client.ts';

export const COLLABORATIVE_GROUPS=[
 {id:'strategy',title:'Campaign Strategy',responsibilities:[['PLAN-01','Objective & hypothesis'],['PLAN-02','ICP & targeting']]},
 {id:'prospect',title:'Prospect Delivery',responsibilities:[['LIST-01','Research & workbook delivery'],['LIST-02','Prospect list approval']]},
 {id:'communication',title:'Campaign Communication',responsibilities:[['CONTENT-01','Email drafts'],['CONTENT-02','Calling playbook']]},
 {id:'launch',title:'Campaign Launch',responsibilities:[['PREP-01','SDR readiness'],['LAUNCH-01','Actual launch confirmation']]},
 {id:'review',title:'Campaign Review',responsibilities:[['REVIEW-01','Performance assessment'],['REVIEW-02','Continuation decision']]}
] as const;
export type TaskGroup={id:string;title:string;responsibilities:{code:string;label:string;rows:CampaignRecord[]}[];recordedComplete:boolean;validatedComplete:boolean;recordedCount:number;ambiguous:boolean};
export function collaborativeGroups(detail:Pick<CampaignDetail,'tasks'|'workflow'>):TaskGroup[]{
 return COLLABORATIVE_GROUPS.map(g=>{
  const responsibilities=g.responsibilities.map(([code,label])=>({code,label,rows:detail.tasks.filter(t=>t.payload.taskCode===code)}));
  const recordedCount=responsibilities.filter(r=>r.rows.length===1&&r.rows[0].status==='COMPLETED').length;
  const recordedComplete=recordedCount===responsibilities.length;
  const validatedComplete=recordedComplete&&responsibilities.every(r=>detail.workflow?.[r.rows[0].record_id]?.validated===true);
  return {id:g.id,title:g.title,responsibilities,recordedComplete,validatedComplete,recordedCount,ambiguous:responsibilities.some(r=>r.rows.length!==1)};
 });
}
export function additionalCheckpoints(tasks:CampaignRecord[]){
 const codes=new Set<string>(COLLABORATIVE_GROUPS.flatMap(g=>g.responsibilities.map(r=>r[0])));
 return tasks.filter(t=>typeof t.payload.taskCode!=='string'||!codes.has(t.payload.taskCode));
}
