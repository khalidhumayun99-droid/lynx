import {validDate} from './campaign-core.ts';

export const ACTIVITY_FIELDS=['callsMade','callsConnected','emailsSent','repliesReceived'] as const;
export type ActivityField=typeof ACTIVITY_FIELDS[number];
export type ActivityCounts=Record<ActivityField,number>;
export type DailyActivity=ActivityCounts&{updatedBy:number;updatedAtUtc:string;source:'ATL_MANUAL'};
export type ActivityLedger=Record<string,DailyActivity>;
export type ActivityInput=ActivityCounts&{date:string;expectedVersion:number;requestId:string};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseActivityInput(v:unknown,launch:unknown,today:string):ActivityInput|null{
 if(!object(v)||Object.keys(v).length!==7||Object.keys(v).some(k=>!['date','expectedVersion','requestId',...ACTIVITY_FIELDS].includes(k))||!validDate(v.date)||!validDate(launch)||!validDate(today)||v.date<launch||v.date>today||typeof v.expectedVersion!=='number'||!Number.isSafeInteger(v.expectedVersion)||v.expectedVersion<0||typeof v.requestId!=='string'||!uuid.test(v.requestId))return null;
 const {callsMade,callsConnected,emailsSent,repliesReceived}=v;
 if(!count(callsMade)||!count(callsConnected)||!count(emailsSent)||!count(repliesReceived)||callsConnected>callsMade)return null;
 // A reply may relate to an email sent on an earlier date.
 return {date:v.date,expectedVersion:v.expectedVersion,requestId:v.requestId,callsMade,callsConnected,emailsSent,repliesReceived};
}
export function readActivity(v:unknown):ActivityLedger{
 if(v===undefined)return {};
 if(!object(v)||Object.keys(v).length>3660)throw Error('Invalid activity ledger');
 const rows:ActivityLedger={};
 for(const [date,r] of Object.entries(v)){
  if(!validDate(date)||!object(r)||!ACTIVITY_FIELDS.every(k=>count(r[k]))||Number(r.callsConnected)>Number(r.callsMade)||typeof r.updatedBy!=='number'||!Number.isSafeInteger(r.updatedBy)||r.updatedBy<=0||typeof r.updatedAtUtc!=='string'||!Number.isFinite(Date.parse(r.updatedAtUtc))||r.source!=='ATL_MANUAL')throw Error('Invalid recorded campaign activity');
  rows[date]=r as DailyActivity;
 }
 return rows;
}
export function activityTotals(rows:ActivityLedger):ActivityCounts{
 return Object.values(rows).reduce((total,row)=>{for(const k of ACTIVITY_FIELDS)total[k]+=row[k];return total},{callsMade:0,callsConnected:0,emailsSent:0,repliesReceived:0});
}
export function activityEditorGuard(clientId:number,actorId:number){
 return {sql:"(SELECT CASE WHEN COUNT(DISTINCT a.user_id)=1 AND MIN(a.user_id)=? AND SUM(CASE WHEN a.evidence_status IS NULL OR a.evidence_status='CONFLICT_REVIEW' OR coalesce(u.primary_role_code,'')<>'ATL' OR coalesce(u.operational_active,0)<>1 THEN 1 ELSE 0 END)=0 THEN 1 ELSE 0 END FROM v_client_team_assignment_rows a LEFT JOIN user_registry u ON u.user_id=a.user_id WHERE a.client_id=? AND a.responsibility='ATL' AND a.effective_to_utc IS NULL)=1",args:[actorId,clientId]};
}
