/** Existing-table persistence for V2 cycle forecasts.
 * Internal service only: callers MUST authenticate and authorize the initiating
 * operation using the existing campaign gateway. Never expose arbitrary owner
 * IDs or plans through a public route. No legacy campaign is implicitly adopted.
 */
import {numericId,validDate} from './campaign-core.ts';
import {cycleRecordId,MAX_OWNER_CYCLES,planCycles,projectedTaskDates,type Cycle,type PlanningResult} from './campaign-schedule-v2.ts';

type Row={
 record_id:string;campaign_id:string;client_id:number;record_version:number;parent_version:number;
 schedule_json:string;payload_length:number;schedule_length:number;
};
export type ScheduleSnapshot={ownerId:number;simulation:boolean;rows:Row[];cycles:Cycle[]};
const MAX_TRANSACTION_CHANGES=40;
const requireRule=(ok:unknown,message:string)=>{if(!ok)throw Error(message)};
const ownerRows="SELECT r.record_id,r.campaign_id,r.client_id,r.record_version,p.record_version parent_version, "+
 "json_extract(r.payload_json,'$.scheduleV2') schedule_json,length(r.payload_json) payload_length,length(json_extract(r.payload_json,'$.scheduleV2')) schedule_length "+
 "FROM campaign_records r JOIN campaign_records p ON p.record_id=r.campaign_id AND p.record_type='CAMPAIGN' AND p.client_id=r.client_id "+
 "JOIN client_registry c ON c.client_id=p.client_id AND c.operational_active=1 "+
 "WHERE (r.record_type='CAMPAIGN' OR (r.record_type='DOCUMENT' AND json_extract(r.payload_json,'$.kind')='SCHEDULE_CYCLE')) "+
 "AND p.status NOT IN ('CLOSED','ARCHIVED') AND coalesce(json_extract(p.payload_json,'$.simulation'),0)=? "+
 "AND json_extract(r.payload_json,'$.scheduleV2.version')=2 AND json_extract(r.payload_json,'$.scheduleV2.coeId')=?";

export function cyclePayload(cycle:Cycle,rootPayload:Record<string,unknown>={}){
 const payload=cycle.cycleNumber===1?{...rootPayload,scheduleV2:cycle}:{kind:'SCHEDULE_CYCLE',scheduleV2:cycle};
 const value=JSON.stringify(payload);
 requireRule(value.length<=65536,'Campaign cycle exceeds existing JSON limit; reduce cycle size or use an extension');
 return value;
}
/** No partial owner schedule: the limit is an explicit failure boundary. */
export async function readOwnerSchedule(db:D1Database,ownerId:number,simulation=false):Promise<ScheduleSnapshot>{
 requireRule(numericId(ownerId),'Invalid schedule owner');
 const result=await db.prepare(ownerRows+' ORDER BY r.record_id LIMIT '+(MAX_OWNER_CYCLES+1)).bind(Number(simulation),ownerId).all<Row>();
 requireRule(result.success&&result.results.length<=MAX_OWNER_CYCLES,'Incomplete owner schedule; no changes permitted');
 const rows=result.results,cycles=rows.map(row=>{
  const c=JSON.parse(row.schedule_json) as Cycle;
  requireRule(c.version===2&&c.coeId===ownerId&&c.campaignId===row.campaign_id&&c.clientId===row.client_id&&cycleRecordId(c)===row.record_id,'Invalid stored cycle identity');
  return c;
 });
 return {ownerId,simulation,rows,cycles};
}
/** SQL snapshot guard catches changes to any cycle, parent, or matching row set,
 * including concurrently created cycles. A JSON array avoids huge bind lists. */
export function ownerSnapshotGuard(snapshot:ScheduleSnapshot){
 const expected=JSON.stringify(snapshot.rows.map(r=>[r.record_id,r.record_version,r.parent_version]));
 const args=[Number(snapshot.simulation),snapshot.ownerId];
 const sql='(SELECT count(*) FROM ('+ownerRows+'))=? AND NOT EXISTS(SELECT 1 FROM ('+ownerRows+
 ') s LEFT JOIN json_each(?) e ON json_extract(e.value,\'$[0]\')=s.record_id WHERE e.key IS NULL OR json_extract(e.value,\'$[1]\')<>s.record_version OR json_extract(e.value,\'$[2]\')<>s.parent_version)';
 return {sql,params:[...args,snapshot.rows.length,...args,expected]};
}
function auditChanges(before:Cycle,after:Cycle){
 const dates=(d:Cycle['deliveries'][number])=>({originalStart:d.originalStart,originalDue:d.originalDue,forecastStart:d.forecastStart,forecastDue:d.forecastDue});
 return {
  deliveries:after.deliveries.flatMap((d,i)=>JSON.stringify(dates(d))===JSON.stringify(dates(before.deliveries[i]))?[]:[{id:d.id,before:dates(before.deliveries[i]),after:dates(d)}]),
  reviews:after.reviews.flatMap((r,i)=>r.forecastDue===before.reviews[i].forecastDue?[]:[{id:r.id,before:before.reviews[i].forecastDue,after:r.forecastDue}]),
 };
}
export type ForecastWrite={actorId:number;requestId:string;reason:string;today:string};
export type ForecastWriteResult={applied:boolean;changed:number;plan:PlanningResult};
/** Recompute, never accept client-authored dates. The first audit event is the
 * transaction sentinel; all later writes require this exact attempt token.
 * D1 batch is atomic. If the snapshot is stale every statement is a no-op.
 */
export async function commitOwnerForecast(db:D1Database,snapshot:ScheduleSnapshot,input:ForecastWrite):Promise<ForecastWriteResult>{
 requireRule(numericId(input.actorId)&&validDate(input.today)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)&&typeof input.reason==='string'&&input.reason.trim().length>=3&&input.reason.length<=1000,'Invalid forecast request');
 const plan=planCycles(snapshot.cycles,input.today);
 const changes=plan.cycles.flatMap((after,i)=>{
  const before=snapshot.cycles[i],row=snapshot.rows[i];
  if(JSON.stringify(before)===JSON.stringify(after))return [];
  const value=JSON.stringify(after);
  requireRule(row.payload_length-row.schedule_length+value.length<=65536,'Campaign cycle exceeds existing JSON limit');
  return [{before,after,row,value,eventId:row.campaign_id+':EVENT:SCHEDULE:'+input.requestId+':'+after.cycleNumber}];
 });
 if(!changes.length)return {applied:true,changed:0,plan};
 requireRule(changes.length<=MAX_TRANSACTION_CHANGES,'Forecast touches too many cycles; no partial changes permitted');
 const token=crypto.randomUUID(),sentinel=changes[0].eventId,guard=ownerSnapshotGuard(snapshot);
 const sentinelSql="EXISTS(SELECT 1 FROM campaign_records WHERE record_id=? AND record_type='EVENT' AND json_extract(payload_json,'$.attemptToken')=?)";
 const insert="INSERT INTO campaign_records(record_id,campaign_id,client_id,record_type,title,owner_user_id,status,payload_json,created_by_user_id) SELECT ?,?,?,'EVENT','CAMPAIGN_SCHEDULE_REPLANNED',?,'RECORDED',?,? WHERE ";
 const events=changes.map((c,i)=>db.prepare(insert+(i===0?guard.sql:sentinelSql)).bind(c.eventId,c.row.campaign_id,c.row.client_id,input.actorId,JSON.stringify({
  action:'CAMPAIGN_SCHEDULE_REPLANNED',requestId:input.requestId,attemptToken:token,actorId:input.actorId,reason:input.reason.trim(),today:input.today,
  ownerId:snapshot.ownerId,cycleNumber:c.after.cycleNumber,previousVersion:c.row.record_version,changes:auditChanges(c.before,c.after),
 }),input.actorId,...(i===0?guard.params:[sentinel,token])));
 const writes=changes.map(c=>db.prepare("UPDATE campaign_records SET payload_json=json_set(payload_json,'$.scheduleV2',json(?)),record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND record_version=? AND "+sentinelSql)
  .bind(c.value,input.actorId,c.row.record_id,c.row.record_version,sentinel,token));
 const result=await db.batch([...events,...writes]);
 if(result.every(r=>r.meta.changes===1))return {applied:true,changed:changes.length,plan};
 if(result.every(r=>r.meta.changes===0))return {applied:false,changed:0,plan};
 // Under the atomic guarded batch this is an invariant violation, not a
 // recoverable partial-success response. Never claim the forecast is current.
 throw Error('Unexpected schedule transaction result');
}


export type ScheduleRow=Row;
export const MAX_CAMPAIGN_CYCLES=200;
/** Reads all cycles for one already-authorized campaign, including history. */
export async function readCampaignCycles(db:D1Database,campaignId:string,clientId:number):Promise<{rows:Row[];cycles:Cycle[]}>{
 const result=await db.prepare("SELECT r.record_id,r.campaign_id,r.client_id,r.record_version,p.record_version parent_version,json_extract(r.payload_json,'$.scheduleV2') schedule_json,length(r.payload_json) payload_length,length(json_extract(r.payload_json,'$.scheduleV2')) schedule_length FROM campaign_records r JOIN campaign_records p ON p.record_id=r.campaign_id AND p.record_type='CAMPAIGN' AND p.client_id=r.client_id WHERE r.campaign_id=? AND r.client_id=? AND (r.record_type='CAMPAIGN' OR (r.record_type='DOCUMENT' AND json_extract(r.payload_json,'$.kind')='SCHEDULE_CYCLE')) AND json_extract(r.payload_json,'$.scheduleV2.version')=2 ORDER BY CAST(json_extract(r.payload_json,'$.scheduleV2.cycleNumber') AS INTEGER),r.record_id LIMIT "+(MAX_CAMPAIGN_CYCLES+1)).bind(campaignId,clientId).all<Row>();
 requireRule(result.success&&result.results.length<=MAX_CAMPAIGN_CYCLES,'Incomplete campaign schedule');
 const rows=result.results,cycles=rows.map(r=>JSON.parse(r.schedule_json) as Cycle);
 requireRule(cycles.every((c,i)=>c.version===2&&c.campaignId===campaignId&&c.clientId===clientId&&c.cycleNumber===i+1&&cycleRecordId(c)===rows[i].record_id),'Invalid or incomplete cycle sequence');
 return {rows,cycles};
}
export type ScheduleGate={sql:string;params:(string|number|null)[]};
export type ScheduleOperation={actorId:number;requestId:string;reason:string;today:string;action:string};
/** Prepare updates to existing cycle rows after a caller inserts a uniquely
 * guarded transaction sentinel (creation root or immutable event).
 * Include the caller's other writes in the SAME atomic batch. No public use.
 * The caller must compare the exact owner snapshot BEFORE inserting sentinel.
 */
export function preparePortfolioWrites(db:D1Database,snapshot:ScheduleSnapshot,after:readonly Cycle[],input:ScheduleOperation,gate:ScheduleGate){
 const byId=new Map(after.map(c=>[cycleRecordId(c),c]));
 requireRule(numericId(input.actorId)&&validDate(input.today)&&byId.size===after.length,'Invalid portfolio operation');
 const changed=snapshot.rows.flatMap((r,i)=>{
  const before=snapshot.cycles[i],next=byId.get(r.record_id);
  if(!next)throw Error('Existing cycle cannot disappear from a forecast');
  requireRule(next.campaignId===before.campaignId&&next.clientId===before.clientId&&next.cycleNumber===before.cycleNumber&&next.coeId===before.coeId,'Frozen cycle identity changed');
  if(JSON.stringify(before)===JSON.stringify(next))return [];
  const value=JSON.stringify(next);
  requireRule(r.payload_length-r.schedule_length+value.length<=65536,'Campaign cycle exceeds existing JSON limit');
  return [{r,before,next,value}];
 });
 requireRule(changed.length<=MAX_TRANSACTION_CHANGES,'Forecast touches too many cycles; no partial changes permitted');
 const insert="INSERT INTO campaign_records(record_id,campaign_id,client_id,record_type,title,owner_user_id,status,payload_json,created_by_user_id) SELECT ?,?,?,'EVENT','CAMPAIGN_SCHEDULE_REPLANNED',?,'RECORDED',?,? WHERE "+gate.sql;
 const statements:D1PreparedStatement[]=[],projections:D1PreparedStatement[]=[];
 for(const {r,before,next,value} of changed){
  const eventId=r.campaign_id+':EVENT:SCHEDULE:'+input.requestId+':'+next.cycleNumber;
  const changes=auditChanges(before,next);
  const deliveryChanges=next.deliveries.flatMap((d,i)=>{
   const old=before.deliveries[i];
   if(!old||JSON.stringify([old.status,old.reason,old.actualCompletedAtUtc,old.submissions])===JSON.stringify([d.status,d.reason,d.actualCompletedAtUtc,d.submissions]))return [];
   return [{id:d.id,previousStatus:old.status,status:d.status,reason:d.reason,actualCompletedAtUtc:d.actualCompletedAtUtc,newSubmissions:d.submissions.slice(old.submissions.length)}];
  });
  statements.push(db.prepare(insert).bind(eventId,r.campaign_id,r.client_id,input.actorId,JSON.stringify({action:input.action,requestId:input.requestId,reason:input.reason,actorId:input.actorId,today:input.today,cycleNumber:next.cycleNumber,previousVersion:r.record_version,changes,deliveryChanges,previousPriority:before.priority,priority:next.priority,previousState:before.state,state:next.state}),input.actorId,...gate.params));
  statements.push(db.prepare("UPDATE campaign_records SET payload_json=json_set(payload_json,'$.scheduleV2',json(?)),record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND record_version=? AND "+gate.sql).bind(value,input.actorId,r.record_id,r.record_version,...gate.params));
  if(next.cycleNumber===1){
   const dates=projectedTaskDates(next);
   // Pending legacy handoff/review tasks are a projection of the cycle, not a
   // second date authority. Never update a completed task or its receipt.
   projections.push(db.prepare("UPDATE campaign_records SET due_date=json_extract(?, '$.'||json_extract(payload_json,'$.taskCode')),record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE campaign_id=? AND record_type='TASK' AND status<>'COMPLETED' AND json_extract(payload_json,'$.taskCode') IN (SELECT key FROM json_each(?)) AND due_date IS NOT json_extract(?, '$.'||json_extract(payload_json,'$.taskCode')) AND "+gate.sql).bind(JSON.stringify(dates),input.actorId,next.campaignId,JSON.stringify(dates),JSON.stringify(dates),...gate.params));
   const status=next.deliveries[0]?.status;
   if(status&&['PENDING','IN_PROGRESS','BLOCKED'].includes(status))projections.push(db.prepare("UPDATE campaign_records SET status=?,record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND status<>'COMPLETED' AND status<>? AND "+gate.sql).bind(status,input.actorId,next.campaignId+':TASK:LIST-01',status,...gate.params));
  }
 }
 return {statements,projections,changed:changed.length};
}
