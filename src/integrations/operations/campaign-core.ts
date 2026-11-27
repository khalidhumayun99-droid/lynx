/** Campaign Launcher: numeric identifiers and deterministic task templates.
 * Asia/Kolkata Monday-start calendar weeks; week 1 contains the first of month.
 * No AI and no assumptions from workbook file names.
 */
export type CampaignRole='OWNER'|'COE'|'ATL';
export type CampaignTaskTemplate={code:string;stage:string;title:string;responsibility:CampaignRole;daysFromLaunch:number;requiresApproval:boolean};
export const CAMPAIGN_TASKS:readonly CampaignTaskTemplate[]=[
 {code:'PLAN-01',stage:'Planning',title:'Finalize campaign objective and hypothesis',responsibility:'OWNER',daysFromLaunch:-10,requiresApproval:false},
 {code:'PLAN-02',stage:'Planning',title:'Confirm ICP, industry and geography',responsibility:'ATL',daysFromLaunch:-9,requiresApproval:true},
 {code:'LIST-01',stage:'Prospect List',title:'Prepare prospect list',responsibility:'COE',daysFromLaunch:-7,requiresApproval:false},
 {code:'LIST-02',stage:'Prospect List',title:'Review and approve prospect list',responsibility:'ATL',daysFromLaunch:-5,requiresApproval:true},
 {code:'CONTENT-01',stage:'Content',title:'Prepare campaign email copy',responsibility:'OWNER',daysFromLaunch:-5,requiresApproval:false},
 {code:'CONTENT-02',stage:'Content',title:'Prepare calling script',responsibility:'ATL',daysFromLaunch:-5,requiresApproval:false},
 {code:'PREP-01',stage:'Preparation',title:'Confirm SDR training and readiness',responsibility:'ATL',daysFromLaunch:-2,requiresApproval:false},
 {code:'LAUNCH-01',stage:'Launch',title:'Confirm campaign launch',responsibility:'ATL',daysFromLaunch:0,requiresApproval:true},
 {code:'REVIEW-01',stage:'Review',title:'Review day-14 campaign performance',responsibility:'OWNER',daysFromLaunch:14,requiresApproval:false},
 {code:'REVIEW-02',stage:'Review',title:'Record day-21 continue, change or stop decision',responsibility:'OWNER',daysFromLaunch:21,requiresApproval:true}
] as const;

export const numericId=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export const validDate=(s:unknown):s is string=>{
 if(typeof s!=='string'||!/^[12]\d{3}-\d{2}-\d{2}$/.test(s))return false;
 const [year,month,day]=s.split('-').map(Number);
 const t=new Date(Date.UTC(year,month-1,day));
 return t.getUTCFullYear()===year&&t.getUTCMonth()+1===month&&t.getUTCDate()===day;
};
export function istParts(time:Date){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(time);
 const find=(type:string)=>Number(parts.find(x=>x.type===type)?.value);
 return {year:find('year'),month:find('month'),day:find('day')};
}
export function weekOfMonthMonday(year:number,month:number,day:number):number{
 const firstDay=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 return Math.floor((day+(firstDay+6)%7-1)/7)+1;
}
export function campaignBaseId(clientId:number,time:Date):string{
 if(!numericId(clientId)||Number.isNaN(time.getTime()))throw Error('Invalid campaign ID input');
 const {year,month,day}=istParts(time);
 const w=weekOfMonthMonday(year,month,day);
 return [clientId,String(w).padStart(2,'0'),String(month).padStart(2,'0'),year].join('-');
}
export function campaignCandidate(base:string,index:number):string{
 if(!/^\d+-\d{2}-\d{2}-\d{4}$/.test(base)||!Number.isInteger(index)||index<1||index>99)
  throw Error('Invalid campaign sequence');
 return index===1?base:base+'-'+String(index).padStart(2,'0');
}
export function storagePrefix(clientId:number,campaignId:string):string{
 if(!numericId(clientId)||!/^\d+-\d{2}-\d{2}-\d{4}(?:-\d{2})?$/.test(campaignId)||
  !campaignId.startsWith(String(clientId)+'-'))throw Error('Invalid campaign storage key');
 return 'clients/'+clientId+'/'+campaignId+'/';
}
export function dateShift(yyyyMmDd:string,days:number):string{
 if(!validDate(yyyyMmDd)||!Number.isInteger(days)||Math.abs(days)>3660)throw Error('Invalid deadline');
 const t=new Date(yyyyMmDd+'T00:00:00Z');
 t.setUTCDate(t.getUTCDate()+days);
 return t.toISOString().slice(0,10);
}
export const TASK_STATES=['PENDING','IN_PROGRESS','BLOCKED','AWAITING_APPROVAL','COMPLETED'] as const;
export type TaskState=(typeof TASK_STATES)[number];
export function taskTransition(previous:TaskState,next:TaskState,reason:string):boolean{
 if(!TASK_STATES.includes(previous)||!TASK_STATES.includes(next)||previous===next)return false;
 if(previous==='COMPLETED')return next==='IN_PROGRESS'&&reason.trim().length>=3;
 if(next==='COMPLETED'&&previous==='BLOCKED')return false;
 return true;
}
