/** Super Admin campaign controls. Every mutation is scoped, revision checked and audited.
 * Archive is reversible; it never deletes a QBO, workbook, campaign record or R2 object.
 */
import {numericId,validDate,TASK_STATES,istParts} from './campaign-core.ts';
export const CAMPAIGN_LIFECYCLE=['DRAFT','PLANNING','PROSPECTING','LIVE','IN_REVIEW','CLOSED'] as const;
type AdminActor={user_id:number;role:string};
type Row={record_id:string;campaign_id:string;client_id:number;record_type:string;title:string;owner_user_id:number|null;status:string;due_date:string|null;record_version:number;payload_json:string};
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(error:string,status:number)=>reply({ok:false,error},status);
const parse=(s:string):Record<string,unknown>=>JSON.parse(s);
export const isSimulation=(root:{payload_json?:string})=>{try{return !!root.payload_json&&parse(root.payload_json).simulation===true}catch{return false}};
const lifecycle=(v:unknown)=>typeof v==='string'&&(CAMPAIGN_LIFECYCLE as readonly string[]).includes(v);
const taskState=(v:unknown)=>typeof v==='string'&&(TASK_STATES as readonly string[]).includes(v);
const shortText=(v:unknown,max:number,min=0):v is string=>typeof v==='string'&&v.length<=max&&v.trim().length>=min;
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function activeOwner(db:D1Database,v:unknown,allowNull:boolean){return (allowNull&&v===null)||(numericId(v)&&!!await db.prepare("SELECT 1 ok FROM user_registry WHERE user_id=? AND operational_active=1").bind(v).first())}
const auditInsert="INSERT INTO campaign_records(record_id,campaign_id,client_id,record_type,title,owner_user_id,status,payload_json,created_by_user_id) ";
export async function handleCampaignAdmin(req:Request,db:D1Database,actor:AdminActor,root:Row){
 if(actor.role!=='super_admin')return fail('Verified Super Admin required',403);
 if(req.method==='GET'){
  const people=(await db.prepare("SELECT user_id,display_name,primary_role_code role FROM user_registry WHERE operational_active=1 ORDER BY lower(display_name),user_id LIMIT 501").all()).results;
  return reply({ok:true,people:people.slice(0,500),truncated:people.length>500});
 }
 if(req.method!=='POST')return fail('Method not allowed',405);
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return fail('Expected JSON',415);
 const raw=await req.text();if(raw.length>12000)return fail('Administrative request too large',413);
 let b:Record<string,unknown>;try{const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error();b=value}catch{return fail('Invalid administrative request',400)}
 const {action,expectedVersion,requestId,reason}=b;
 const common=['action','expectedVersion','requestId','reason'];
 const fields=action==='UPDATE_CAMPAIGN'?['title','ownerUserId','status','launchDate','decision','actualLaunchDate']:action==='UPDATE_TASK'?['taskId','title','ownerUserId','status','dueDate']:action==='ARCHIVE'||action==='RESTORE'?[]:null;
 if(!fields||Object.keys(b).some(k=>!common.includes(k)&&!fields.includes(k))||!uuid(requestId)||!Number.isSafeInteger(expectedVersion)||Number(expectedVersion)<0||!shortText(reason,1000,3))return fail('Administrative changes require a valid revision and reason',400);
 const eventId=root.campaign_id+':EVENT:ADMIN:'+requestId;
 const fingerprint=JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));
 const existing=await db.prepare("SELECT created_by_user_id,json_extract(payload_json,'$.fingerprint') fingerprint FROM campaign_records WHERE record_id=? AND record_type='EVENT'").bind(eventId).first<{created_by_user_id:number;fingerprint:string}>();
 if(existing)return existing.created_by_user_id===actor.user_id&&existing.fingerprint===fingerprint?reply({ok:true,already:true}):fail('Request ID already used',409);
 const scheduled=(parse(root.payload_json).scheduleV2 as {version?:number}|undefined)?.version===2;
 // V2 critical corrections must go through the schedule transaction. Legacy
 // admin actions may not silently release workbook receipts or alter frozen dates.
 if(scheduled&&(action==='ARCHIVE'||action==='RESTORE'))return fail('Scheduled campaign archive/restore requires schedule-aware administration',409);
 const archived=root.status==='ARCHIVED';
 if(archived&&action!=='RESTORE')return fail('Restore the archived campaign before editing',409);
 if(action==='RESTORE'&&!archived)return fail('Campaign is not archived',409);
 const statements:D1PreparedStatement[]=[];
 const rootGuard="EXISTS(SELECT 1 FROM campaign_records p WHERE p.record_id=? AND p.record_type='CAMPAIGN' AND p.status<>'ARCHIVED')";
 let expected=expectedVersion as number;
 if(action==='UPDATE_TASK'){
  if(typeof b.taskId!=='string'||!b.taskId.startsWith(root.campaign_id+':TASK:')||!shortText(b.title,300,3)||!taskState(b.status)||!(b.dueDate===null||validDate(b.dueDate))||!await activeOwner(db,b.ownerUserId,true))return fail('Invalid task fields or employee',400);
  const row=await db.prepare("SELECT * FROM campaign_records WHERE campaign_id=? AND record_id=? AND record_type='TASK'").bind(root.campaign_id,b.taskId).first<Row>();
  if(!row)return fail('Task not found',404);
  if(row.record_version!==expected)return fail('Task changed; refresh before editing',409);
  if(scheduled&&['LIST-01','LIST-02','REVIEW-01','REVIEW-02','LAUNCH-01'].includes(String(parse(row.payload_json).taskCode))&&(b.ownerUserId!==row.owner_user_id||b.status!==row.status||b.dueDate!==row.due_date))return fail('Use schedule-aware administration for this milestone',409);
  const next={title:b.title.trim(),ownerUserId:b.ownerUserId,status:b.status,dueDate:b.dueDate};
  const event={action:'ADMIN_TASK_UPDATED',actorUserId:actor.user_id,taskId:row.record_id,reason:reason.trim(),previous:{title:row.title,ownerUserId:row.owner_user_id,status:row.status,dueDate:row.due_date},next,fingerprint};
  statements.push(db.prepare(auditInsert+"SELECT ?,campaign_id,client_id,'EVENT','ADMIN_TASK_UPDATED',?,'RECORDED',?,? FROM campaign_records WHERE record_id=? AND record_type='TASK' AND record_version=? AND "+rootGuard).bind(eventId,actor.user_id,JSON.stringify(event),actor.user_id,row.record_id,expected,root.campaign_id));
  statements.push(db.prepare("UPDATE campaign_records SET title=?,owner_user_id=?,status=?,due_date=?,record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND record_type='TASK' AND record_version=? AND "+rootGuard).bind(next.title,next.ownerUserId,next.status,next.dueDate,actor.user_id,row.record_id,expected,root.campaign_id));
 }else{
  if(root.record_version!==expected)return fail('Campaign changed; refresh before editing',409);
  const payload=parse(root.payload_json);
  const previous={title:root.title,ownerUserId:root.owner_user_id,status:root.status,launchDate:root.due_date,decision:payload.decision??null,actualLaunchDate:payload.actualLaunchDate??null};
  let next={...previous},nextPayload={...payload};
  if(action==='UPDATE_CAMPAIGN'){
   if(!shortText(b.title,160,3)||!lifecycle(b.status)||!validDate(b.launchDate)||!await activeOwner(db,b.ownerUserId,false)||!(b.decision===null||['RETAIN','REFINE','REPLACE','STOP'].includes(String(b.decision))))return fail('Invalid campaign fields or employee',400);
   const {year,month,day}=istParts(new Date()),today=[year,String(month).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
   if(b.actualLaunchDate!==undefined&&b.actualLaunchDate!==null&&(!validDate(b.actualLaunchDate)||b.actualLaunchDate>today))return fail('Actual launch date cannot be in the future',400);
   next={title:b.title.trim(),ownerUserId:b.ownerUserId as number,status:b.status as string,launchDate:b.launchDate,decision:b.decision as string|null,actualLaunchDate:b.actualLaunchDate===undefined?previous.actualLaunchDate:b.actualLaunchDate};
   if(scheduled&&(next.ownerUserId!==previous.ownerUserId||next.status!==previous.status||next.launchDate!==previous.launchDate||next.actualLaunchDate!==previous.actualLaunchDate||next.decision!==previous.decision))return fail('Use schedule-aware administration for lifecycle, launch and assignment corrections',409);
   nextPayload={...payload,launchDate:b.launchDate,decision:b.decision,...(b.actualLaunchDate!==undefined?{actualLaunchDate:b.actualLaunchDate}:{})};
   // A changed month is also an audited brief revision; do not erase the starting strategy.
   if(payload.brief&&typeof payload.brief==='object'&&!Array.isArray(payload.brief)){
    const brief=payload.brief as Record<string,unknown>;
    if(brief.executionMonth!==b.launchDate.slice(0,7)){
     const updated={...brief,executionMonth:b.launchDate.slice(0,7)};
     const briefVersion=Number(payload.briefVersion||0)+1;
     nextPayload={...nextPayload,brief:updated,briefVersion};
     statements.push(db.prepare(auditInsert+"SELECT ?,campaign_id,client_id,'EVENT','CAMPAIGN_BRIEF_REVISED',?,'RECORDED',?,? FROM campaign_records WHERE record_id=? AND record_type='CAMPAIGN' AND record_version=?").bind(eventId+':BRIEF',actor.user_id,JSON.stringify({action:'CAMPAIGN_BRIEF_REVISED',kind:'BRIEF',revision:expected+1,briefVersion,previous:brief,content:updated,reason:reason.trim(),actorUserId:actor.user_id}),actor.user_id,root.record_id,expected));
    }
   }
  }else if(action==='ARCHIVE'){
   next.status='ARCHIVED';nextPayload={...payload,archivedFrom:root.status};
  }else{
   next.status=lifecycle(payload.archivedFrom)?String(payload.archivedFrom):'DRAFT';
   delete nextPayload.archivedFrom;
  }
  const auditAction=action==='ARCHIVE'?'CAMPAIGN_ARCHIVED':action==='RESTORE'?'CAMPAIGN_RESTORED':'ADMIN_CAMPAIGN_UPDATED';
  const event={action:auditAction,actorUserId:actor.user_id,reason:reason.trim(),previous,next,fingerprint,...(action==='ARCHIVE'?{mappingPolicy:'RELEASE_ACTIVE_LINKS; restore requires explicit remapping'}:{})};
  statements.push(db.prepare(auditInsert+"SELECT ?,campaign_id,client_id,'EVENT',?,?,'RECORDED',?,? FROM campaign_records WHERE record_id=? AND record_type='CAMPAIGN' AND record_version=?").bind(eventId,auditAction,actor.user_id,JSON.stringify(event),actor.user_id,root.record_id,expected));
  statements.push(db.prepare("UPDATE campaign_records SET title=?,owner_user_id=?,status=?,due_date=?,payload_json=?,record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND record_type='CAMPAIGN' AND record_version=?").bind(next.title,next.ownerUserId,next.status,next.launchDate,JSON.stringify(nextPayload),actor.user_id,root.record_id,expected));
  if(action==='ARCHIVE'){
   // Capture each released link in immutable history, then release uniqueness reservations.
   const linked="record_type='METRIC' AND status='LINKED' AND json_extract(payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK')";
   const guard="EXISTS(SELECT 1 FROM campaign_records WHERE record_id=? AND record_type='EVENT')";
   statements.push(db.prepare(auditInsert+"SELECT record_id||':EVENT:ARCHIVE:'||?,campaign_id,client_id,'EVENT','CAMPAIGN_EVIDENCE_UNLINKED',?,'RECORDED',json_object('action','CAMPAIGN_EVIDENCE_UNLINKED','evidenceKind',json_extract(payload_json,'$.evidenceKind'),'sourceId',json_extract(payload_json,'$.sourceId'),'fromCampaign',campaign_id,'toCampaign',NULL,'reason',?,'actorUserId',?),? FROM campaign_records WHERE campaign_id=? AND "+linked+" AND "+guard).bind(requestId,actor.user_id,'Campaign archived: '+reason.trim(),actor.user_id,actor.user_id,root.campaign_id,eventId));
   statements.push(db.prepare("UPDATE campaign_records SET status='UNLINKED',payload_json=json_set(payload_json,'$.releasedByRequest',?),record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE campaign_id=? AND "+linked+" AND "+guard).bind(requestId,actor.user_id,root.campaign_id,eventId));
  }
 }
 try{
  const result=await db.batch(statements);
  const required=action==='ARCHIVE'?result.slice(0,-2):result;
  if(required.some(r=>r.meta.changes!==1))return fail('Record changed; refresh before retrying',409);
 }catch{return fail('Administrative update rejected; refresh before retrying',409)}
 return reply({ok:true});
}
