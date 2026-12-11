import {isCampaignCollaborator,campaignCollaboratorGuard} from './campaign-collaboration.ts';
/** Campaign attribution is a link, never a mutation of source QBO/Cleaner records.
 * All operations use the verified campaign actor and existing central client ID.
 */
import type {OperationsPilotEnv} from './private-gateway.ts';
import {numericId,validDate,isPortfolioManager} from './campaign-core.ts';
import {isSimulation} from './campaign-admin.ts';
import {isResearchRole,researchClientScope,researchScopeIncludes} from './campaign-research.ts';
export type EvidenceKind='QBO'|'WORKBOOK';
export type EvidenceActor={user_id:number;role:string};
export type EvidenceRoot={campaign_id:string;client_id:number;status:string;payload_json?:string};
export type EvidenceLink={record_id:string;campaign_id:string;client_id:number;record_version:number;created_by_user_id:number;created_at_utc:string;evidenceKind:EvidenceKind;sourceId:number;mapper:string|null};
export type EvidenceSource={id:number;label:string;date:string|null;owner:string|null;kind:EvidenceKind;qboType?:string;approval?:string;outcome?:string;eligible?:boolean;preparedRows?:number|null;sharing?:string|null;verification?:string|null};
export type EvidenceEntry={link:EvidenceLink;source:EvidenceSource|null};
export type EvidencePermissions={qbo:boolean;workbook:boolean;correct:boolean};
const isKind=(v:unknown):v is EvidenceKind=>v==='QBO'||v==='WORKBOOK';
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const fail=(error:string,status:number)=>reply({ok:false,error},status);
const linkWhere="r.record_type='METRIC' AND r.status='LINKED' AND json_extract(r.payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK')";
const linkFields="r.record_id,r.campaign_id,r.client_id,r.record_version,r.created_by_user_id,r.created_at_utc,json_extract(r.payload_json,'$.evidenceKind') evidenceKind,json_extract(r.payload_json,'$.sourceId') sourceId,u.display_name mapper";
const linkFrom=" FROM campaign_records r LEFT JOIN user_registry u ON u.user_id=r.created_by_user_id WHERE "+linkWhere;
const qboSafe="q.qbo IN ('Meeting','NDA','RFQ') AND lower(trim(coalesce(q.account,'')))<>'test manufacturing' AND lower(trim(coalesce(q.company_name,'')))<>'test' AND NOT (coalesce(q.refresh_run_id,'')='CHUCK_SLACK' AND coalesce(q.workflow_source_channel_id,'')='C0CGFMA9E4E')";
const approved="q.is_approved=1 AND a.approval_status='APPROVED'";
const eligible="((q.record_type='NonMeeting' AND q.qbo IN ('NDA','RFQ')) OR (q.record_type='Meeting' AND q.qbo='Meeting' AND q.is_approved=1))";
const currentOutcome="(a.pm_prospect_showed IN (0,1) AND a.pm_client_showed IN (0,1) AND (q.refresh_run_id='CHUCK_SLACK' OR a.pm_attempt_key='qfr|'||trim(coalesce(q.actual_date,''))||'|'||trim(coalesce(q.meeting_time,''))||'|'||trim(coalesce(q.time_zone,''))))";
const outcome="CASE WHEN coalesce(q.is_cancelled,0)=1 THEN 'Cancelled' WHEN "+currentOutcome+" THEN CASE WHEN a.pm_prospect_showed=1 AND a.pm_client_showed=1 THEN 'Show' ELSE 'No Show' END WHEN lower(trim(coalesce(nullif(q.verdict,''),q.canonical_status,''))) IN ('show','showed','attended','completed') THEN 'Show' WHEN lower(trim(coalesce(nullif(q.verdict,''),q.canonical_status,''))) IN ('no show','no-show','noshow') THEN 'No Show' WHEN coalesce(q.is_rescheduled,0)=1 OR lower(coalesce(q.canonical_status,'')) LIKE '%reschedul%' OR lower(coalesce(q.verdict,'')) LIKE '%reschedul%' THEN 'Rescheduled' ELSE 'Pending / other' END";
const qboFields="q.id id,coalesce(nullif(q.company_name,''),'Company not recorded') label,q.achievement_date date,CASE WHEN q.workflow_sdr_member_id IS NOT NULL AND (w.user_id IS NULL OR (e.historically_recorded_sdr_user_id IS NOT NULL AND w.user_id<>e.historically_recorded_sdr_user_id)) THEN NULL ELSE coalesce(h.display_name,w.display_name) END owner,'QBO' kind,q.qbo qboType,CASE WHEN "+approved+" THEN 'Approved' WHEN a.approval_status='REJECTED' THEN 'Rejected' ELSE 'Pending / unverified' END approval,CASE WHEN q.qbo='Meeting' THEN "+outcome+" ELSE NULL END outcome,CASE WHEN "+eligible+" THEN 1 ELSE 0 END eligible";
const qboFrom=" FROM qbo_records q LEFT JOIN qbo_activity a ON a.response_id=q.id LEFT JOIN v_canonical_qbo_evidence e ON e.response_id=q.id LEFT JOIN user_registry h ON h.user_id=e.historically_recorded_sdr_user_id LEFT JOIN user_registry w ON w.slack_member_id=q.workflow_sdr_member_id WHERE q.client_id=? AND "+qboSafe;
const ctDay=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(v=>v.type===k)?.value).join('-')};
function canonicalQbo(row:Omit<EvidenceSource,'eligible'>&{eligible?:boolean|number}):EvidenceSource{return {...row,eligible:Boolean(row.eligible)&&typeof row.date==='string'&&validDate(row.date)&&row.date<=ctDay()}}
const idOf=(v:unknown)=>{const n=typeof v==='string'&&/^[1-9]\d*$/.test(v)?Number(v):v;return numericId(n)?n as number:null};
const stringOrNull=(v:unknown)=>typeof v==='string'?v:null;
async function workbookSources(env:OperationsPilotEnv,clientId:number):Promise<EvidenceSource[]>{
 if(!env.OPERATIONS_API||!env.OPS_PILOT_SHARED_SECRET||env.OPS_PILOT_SHARED_SECRET.length<32)throw Error('Cleaner source unavailable');
 let offset=0;const all:EvidenceSource[]=[];const seen=new Set<number>(),duplicates=new Set<number>();
 for(let page=0;page<20;page++){
  const response=await env.OPERATIONS_API.fetch(new Request('https://operations.internal/api/operations/sheets?limit=100&offset='+offset,{headers:{'X-Lynx-Ops-Internal':env.OPS_PILOT_SHARED_SECRET}}));
  if(!response.ok)throw Error('Cleaner source unavailable');
  const data=await response.json() as {ok?:boolean;sheets?:Record<string,unknown>[];total?:number;scan_truncated?:boolean};
  if(data.ok!==true||!Array.isArray(data.sheets)||!Number.isSafeInteger(data.total)||data.total!<0||data.total!>2000||data.scan_truncated===true)throw Error('Cleaner identity scan incomplete');
  for(const row of data.sheets){
   const id=idOf(row.canonical_workbook_id);
   if(!id)continue;
   if(seen.has(id))duplicates.add(id);seen.add(id);
   if(idOf(row.client_id)!==clientId)continue;
   all.push({id,label:stringOrNull(row.workbook_name)||'Workbook '+id,date:stringOrNull(row.processed_at),owner:null,kind:'WORKBOOK',preparedRows:typeof row.total_leads==='number'&&Number.isSafeInteger(row.total_leads)&&row.total_leads>=0?row.total_leads:null,sharing:stringOrNull(row.sdr_sharing_status),verification:stringOrNull(row.client_verification_status)});
  }
  offset+=data.sheets.length;
  if(offset>=data.total!)return all.filter(r=>!duplicates.has(r.id));
  if(!data.sheets.length)throw Error('Cleaner pagination incomplete');
 }
 throw Error('Cleaner pagination incomplete');
}
/** Only trusted canonical Cleaner sources; processed time is evidence of
 * processing, not proof of first discovery or globally unique contacts. */
export async function verifiedScheduleWorkbooks(env:OperationsPilotEnv,clientId:number){
 const sources=await workbookSources(env,clientId),result=new Map<number,{processedAtUtc:string;preparedRows:number;label:string}>();
 for(const source of sources){
  const raw=source.date;
  if(typeof raw!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)||!Number.isFinite(Date.parse(raw))||Date.parse(raw)>Date.now()||typeof source.preparedRows!=='number'||source.preparedRows<=0)continue;
  result.set(source.id,{processedAtUtc:new Date(raw).toISOString(),preparedRows:source.preparedRows,label:source.label});
 }
 return result;
}
export async function verifiedScheduleWorkbook(env:OperationsPilotEnv,clientId:number,id:number){return (await verifiedScheduleWorkbooks(env,clientId)).get(id)||null}
const scheduled=(root:EvidenceRoot)=>{try{return JSON.parse(root.payload_json||'{}').scheduleV2?.version===2}catch{return false}};
/** V1 research handoff may only be attributed by the recorded, verified COE owner.
 * V2 uses its separately guarded cycle submission path (not manual mapping). */
function workbookOwnerGuard(actor:EvidenceActor,campaignId:string,clientId:number){
 return {sql:"EXISTS(SELECT 1 FROM campaign_records t JOIN user_registry u ON u.user_id=t.owner_user_id AND u.operational_active=1 WHERE t.campaign_id=? AND t.client_id=? AND t.record_type='TASK' AND json_extract(t.payload_json,'$.taskCode')='LIST-01' AND json_extract(t.payload_json,'$.responsibility')='COE' AND t.owner_user_id=? AND u.primary_role_code=?) AND (SELECT COUNT(*) FROM campaign_records t WHERE t.campaign_id=? AND t.record_type='TASK' AND json_extract(t.payload_json,'$.taskCode')='LIST-01')=1 AND (SELECT CASE WHEN COUNT(DISTINCT a.user_id)=1 AND MIN(a.user_id)=? AND SUM(CASE WHEN a.evidence_status IS NULL OR a.evidence_status='CONFLICT_REVIEW' OR coalesce(u.operational_active,0)<>1 OR coalesce(u.primary_role_code,'') NOT IN ('COE','COE_ATL','COE_TL') THEN 1 ELSE 0 END)=0 THEN 1 ELSE 0 END FROM v_client_team_assignment_rows a LEFT JOIN user_registry u ON u.user_id=a.user_id WHERE a.client_id=? AND a.responsibility='COE' AND a.effective_to_utc IS NULL)=1",params:[campaignId,clientId,actor.user_id,actor.role.toUpperCase(),campaignId,actor.user_id,clientId]};
}
export async function evidencePermissions(db:D1Database,actor:EvidenceActor,root:EvidenceRoot):Promise<EvidencePermissions>{
 const denied={qbo:false,workbook:false,correct:false};
 if(root.status==='ARCHIVED'||root.status==='CLOSED'&&actor.role!=='super_admin'||isSimulation(root)&&actor.role!=='super_admin'||!(await db.prepare("SELECT 1 ok FROM client_registry WHERE client_id=? AND operational_active=1").bind(root.client_id).first()))return denied;
 if(actor.role==='super_admin')return {qbo:true,workbook:true,correct:true};
 let fixed=false;try{fixed=JSON.parse(root.payload_json||'{}').scheduleV2?.policy==='FIXED_WEEKLY'}catch{/* malformed payload */}
 if(fixed&&isCampaignCollaborator(actor.role)){
  const guard=campaignCollaboratorGuard(actor,root.client_id),verified=await db.prepare('SELECT 1 ok WHERE '+guard.sql).bind(...guard.args).first();
  if(verified)return {qbo:isPortfolioManager(actor.role),workbook:true,correct:isPortfolioManager(actor.role)};
 }
 if(isPortfolioManager(actor.role)){
  const verified=await db.prepare("SELECT 1 ok FROM user_registry WHERE user_id=? AND operational_active=1 AND primary_role_code=?").bind(actor.user_id,actor.role.toUpperCase()).first();
  return verified?{qbo:true,workbook:false,correct:true}:denied;
 }
 if(isResearchRole(actor.role)){
  const guard=workbookOwnerGuard(actor,root.campaign_id,root.client_id);
  const scoped=await researchScopeIncludes(db,actor,root.client_id);
  return {qbo:false,workbook:scoped&&(scheduled(root)||!!await db.prepare('SELECT 1 ok WHERE '+guard.sql).bind(...guard.params).first()),correct:false};
 }
 return denied;
}
const allowed=(p:EvidencePermissions,kind:EvidenceKind)=>kind==='QBO'?p.qbo:p.workbook;
export async function indexReady(db:D1Database){return !!await db.prepare("SELECT count(*) ok FROM sqlite_master WHERE name IN ('campaign_evidence_one_active_source','campaign_evidence_current','campaign_evidence_validate_insert','campaign_evidence_preserve_source','campaign_simulation_immutable') HAVING count(*)=5").first()}
async function activeLink(db:D1Database,kind:EvidenceKind,id:number,simulation:number){return db.prepare("SELECT "+linkFields+linkFrom+" AND json_extract(r.payload_json,'$.evidenceKind')=? AND json_extract(r.payload_json,'$.sourceId')=? AND coalesce(json_extract(r.payload_json,'$.simulation'),0)=? LIMIT 1").bind(kind,id,simulation).first<EvidenceLink>()}
async function currentSources(db:D1Database,env:OperationsPilotEnv,root:EvidenceRoot,links:EvidenceLink[]){
 const qbos=new Map<number,EvidenceSource>(),books=new Map<number,EvidenceSource>();let workbookUnavailable=false;
 const ids=links.filter(l=>l.evidenceKind==='QBO').map(l=>l.sourceId);
 for(let i=0;i<ids.length;i+=80){const batch=ids.slice(i,i+80);const q=await db.prepare("SELECT "+qboFields+qboFrom+" AND q.id IN ("+batch.map(()=>'?').join(',')+")").bind(root.client_id,...batch).all<Omit<EvidenceSource,'eligible'>&{eligible?:number}>();for(const row of q.results)qbos.set(row.id,canonicalQbo(row))}
 if(links.some(l=>l.evidenceKind==='WORKBOOK'))try{for(const row of await workbookSources(env,root.client_id))books.set(row.id,row)}catch{workbookUnavailable=true}
 return {entries:links.map(link=>({link,source:(link.evidenceKind==='QBO'?qbos:books).get(link.sourceId)||null})),workbookUnavailable};
}
export function evidenceMetrics(entries:EvidenceEntry[],truncated:boolean,workbookUnavailable:boolean){
 const qbos=entries.filter(e=>e.link.evidenceKind==='QBO'),books=entries.filter(e=>e.link.evidenceKind==='WORKBOOK');
 const unresolvedQbos=qbos.filter(e=>!e.source).length,unresolvedWorkbooks=books.filter(e=>!e.source).length;
 const qualifying=qbos.flatMap(e=>e.source?.eligible?[e.source]:[]);
 const days=new Map<string,number>();
 for(const q of qualifying)if(q.date)days.set(q.date,(days.get(q.date)||0)+1);
 let cumulative=0;
 const daily=[...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([day,total])=>({day,total,cumulative:cumulative+=total}));
 const meetings=qbos.flatMap(e=>e.source?.qboType==='Meeting'?[e.source]:[]);
 const approvals=meetings.filter(q=>q.approval==='Approved').length,rejected=meetings.filter(q=>q.approval==='Rejected').length;
 const shows=meetings.filter(q=>q.approval==='Approved'&&q.outcome==='Show').length,noShows=meetings.filter(q=>q.approval==='Approved'&&q.outcome==='No Show').length;
 const qboComplete=!truncated&&!unresolvedQbos,workbookComplete=!truncated&&!workbookUnavailable&&!unresolvedWorkbooks;
 return {mappedQbos:truncated?null:qbos.length,mappedWorkbooks:truncated?null:books.length,qualifyingQbos:qboComplete?qualifying.length:null,meetings:qboComplete?qualifying.filter(q=>q.qboType==='Meeting').length:null,ndas:qboComplete?qualifying.filter(q=>q.qboType==='NDA').length:null,rfqs:qboComplete?qualifying.filter(q=>q.qboType==='RFQ').length:null,approvalRate:qboComplete&&approvals+rejected?Math.round(approvals/(approvals+rejected)*1000)/10:null,showRate:qboComplete&&shows+noShows?Math.round(shows/(shows+noShows)*1000)/10:null,preparedRows:workbookComplete&&books.every(e=>e.source?.preparedRows!=null)?books.reduce((n,e)=>n+(e.source?.preparedRows||0),0):null,unresolvedQbos,unresolvedWorkbooks,daily:qboComplete?daily:[]};
}
async function choices(db:D1Database,env:OperationsPilotEnv,root:EvidenceRoot,p:EvidencePermissions,url:URL){
 const kind=url.searchParams.get('kind');if(!isKind(kind)||!allowed(p,kind))return fail('Mapping permission required',403);
 const query=(url.searchParams.get('q')||'').trim().slice(0,100);let sources:EvidenceSource[],truncated=false;
 if(kind==='QBO'){
  const exact=/^[1-9]\d*$/.test(query)?idOf(query):null;
  const statement=db.prepare("SELECT "+qboFields+qboFrom+(exact?" AND q.id=?":query?" AND instr(lower(coalesce(q.company_name,'')),lower(?))>0":"")+" ORDER BY coalesce(q.achievement_date,q.booked_date,'') DESC,q.id DESC LIMIT 101");
  const rows=(await statement.bind(root.client_id,...(exact?[exact]:query?[query]:[])).all<Omit<EvidenceSource,'eligible'>&{eligible?:number}>()).results;
  truncated=rows.length>100;sources=rows.slice(0,100).map(canonicalQbo);
 }else{
  const rows=(await workbookSources(env,root.client_id)).filter(w=>!query||String(w.id)===query||w.label.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.id-a.id);
  truncated=rows.length>100;sources=rows.slice(0,100);
 }
 const mapped=new Map<number,EvidenceLink>();
 for(let i=0;i<sources.length;i+=80){const batch=sources.slice(i,i+80);const links=(await db.prepare("SELECT "+linkFields+linkFrom+" AND json_extract(r.payload_json,'$.evidenceKind')=? AND coalesce(json_extract(r.payload_json,'$.simulation'),0)=? AND json_extract(r.payload_json,'$.sourceId') IN ("+batch.map(()=>'?').join(',')+")").bind(kind,Number(isSimulation(root)),...batch.map(x=>x.id)).all<EvidenceLink>()).results;for(const link of links)mapped.set(link.sourceId,link)}
 // Never reveal the identity of a mapped campaign in an unrelated client.
 return reply({ok:true,choices:sources.map(source=>{const m=mapped.get(source.id);return {source,mapping:m&&m.client_id===root.client_id?m:null,unavailable:!!m&&m.client_id!==root.client_id}}),truncated});
}
export type EvidenceMutation={kind:EvidenceKind;sourceId:number;action:'MAP'|'UNLINK';previousMappingId:string|null;previousVersion:number|null;reason:string;requestId:string};
function mutation(value:unknown):EvidenceMutation|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(Object.keys(v).some(k=>!['kind','sourceId','action','previousMappingId','previousVersion','reason','requestId'].includes(k))||!isKind(v.kind)||!numericId(v.sourceId)||!['MAP','UNLINK'].includes(String(v.action))||typeof v.reason!=='string'||v.reason.length>1000||typeof v.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.requestId))return null;
 if(v.previousMappingId===null?v.previousVersion!==null:typeof v.previousMappingId!=='string'||v.previousMappingId.length>200||typeof v.previousVersion!=='number'||!Number.isSafeInteger(v.previousVersion)||v.previousVersion<0)return null;
 return {...v,reason:v.reason.trim()} as EvidenceMutation;
}
async function change(db:D1Database,env:OperationsPilotEnv,actor:EvidenceActor,root:EvidenceRoot,p:EvidencePermissions,req:Request){
 if(!await indexReady(db))return fail('Campaign attribution integrity migration not installed; writes disabled',503);
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return fail('Expected JSON',415);
 const raw=await req.text();if(raw.length>5000)return fail('Mapping request too large',413);
 let x:EvidenceMutation|null;try{x=mutation(JSON.parse(raw))}catch{x=null}
 if(!x)return fail('Invalid mapping request',400);
 if(!allowed(p,x.kind))return fail('Mapping permission required',403);
 if(x.kind==='WORKBOOK'&&scheduled(root))return fail('Select a weekly delivery in the campaign schedule to submit a workbook',409);
 const eventId=root.campaign_id+':EVENT:EVIDENCE:'+x.requestId;
 const fingerprint=JSON.stringify([root.campaign_id,x.kind,x.sourceId,x.action,x.previousMappingId,x.previousVersion,x.reason]);
 const existing=await db.prepare("SELECT created_by_user_id,json_extract(payload_json,'$.fingerprint') fingerprint FROM campaign_records WHERE record_id=? AND record_type='EVENT'").bind(eventId).first<{created_by_user_id:number;fingerprint:string}>();
 if(existing)return existing.created_by_user_id===actor.user_id&&existing.fingerprint===fingerprint?reply({ok:true,already:true}):fail('Request ID already used',409);
 const old=await activeLink(db,x.kind,x.sourceId,Number(isSimulation(root)));
 if((old?.record_id||null)!==x.previousMappingId||(old?.record_version??null)!==x.previousVersion)return fail('Attribution changed; refresh and review before retrying',409);
 if(old&&old.client_id!==root.client_id)return fail('Source has an attribution conflict requiring Super Admin review',409);
 if(x.action==='UNLINK'&&(!old||old.campaign_id!==root.campaign_id))return fail('No active mapping in this campaign',409);
 if(x.action==='MAP'&&old?.campaign_id===root.campaign_id)return reply({ok:true,already:true});
 if(old&&(!p.correct||x.reason.length<3))return fail('Campaign correction permission and a reason are required',403);
 if(old&&old.campaign_id!==root.campaign_id){
  const previous=await db.prepare("SELECT campaign_id,client_id,status,payload_json FROM campaign_records WHERE record_id=? AND record_type='CAMPAIGN'").bind(old.campaign_id).first<EvidenceRoot>();
  if(!previous||!(await evidencePermissions(db,actor,previous)).correct)return fail('Correction is not permitted in the previous campaign',403);
  if(x.kind==='WORKBOOK'&&scheduled(previous))return fail('Scheduled workbook history requires an audited schedule correction',409);
 }
 if(x.action==='MAP'){
  const valid=x.kind==='QBO'?!!await db.prepare("SELECT q.id FROM qbo_records q WHERE q.client_id=? AND q.id=? AND "+qboSafe).bind(root.client_id,x.sourceId).first():(await workbookSources(env,root.client_id)).some(w=>w.id===x.sourceId);
  if(!valid)return fail('Canonical source not verified for this client',400);
 }
 const newId=root.campaign_id+':METRIC:EVIDENCE:'+x.requestId;
 const payload={evidenceKind:x.kind,sourceId:x.sourceId,simulation:isSimulation(root),previousMappingId:old?.record_id||null,requestId:x.requestId};
 const event={action:x.action==='UNLINK'?'CAMPAIGN_EVIDENCE_UNLINKED':old?'CAMPAIGN_EVIDENCE_MOVED':'CAMPAIGN_EVIDENCE_MAPPED',evidenceKind:x.kind,sourceId:x.sourceId,fromCampaign:old?.campaign_id||null,toCampaign:x.action==='MAP'?root.campaign_id:null,reason:x.reason,actorUserId:actor.user_id,fingerprint};
 const researchScope=isResearchRole(actor.role)?researchClientScope(actor):null;
 const rootGuard="EXISTS(SELECT 1 FROM campaign_records c JOIN client_registry d ON d.client_id=c.client_id AND d.operational_active=1 WHERE c.record_id=? AND c.record_type='CAMPAIGN' AND c.client_id=? AND c.status<>'ARCHIVED'"+(actor.role==='super_admin'?"":" AND c.status<>'CLOSED' AND coalesce(json_extract(c.payload_json,'$.simulation'),0)=0")+(researchScope?" AND c.client_id IN ("+researchScope.sql+")":"")+")";
 const researchArgs=researchScope?.params||[];
 const ownerGuard=x.kind==='WORKBOOK'&&actor.role!=='super_admin'?workbookOwnerGuard(actor,root.campaign_id,root.client_id):null;
 const writeRootGuard=rootGuard+(ownerGuard?' AND '+ownerGuard.sql:'');
 const writeRootArgs=[...researchArgs,...(ownerGuard?.params||[])];
 const sourceGuard=x.action==='MAP'&&x.kind==='QBO'?" AND EXISTS(SELECT 1 FROM qbo_records q WHERE q.client_id=? AND q.id=? AND "+qboSafe+")":"";
 const sourceArgs=sourceGuard?[root.client_id,x.sourceId]:[];
 const statements:D1PreparedStatement[]=[];
 if(old)statements.push(db.prepare("UPDATE campaign_records SET status='UNLINKED',payload_json=json_set(payload_json,'$.releasedByRequest',?),record_version=record_version+1,updated_by_user_id=?,updated_at_utc=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE record_id=? AND record_version=? AND status='LINKED' AND "+rootGuard+" AND "+rootGuard+sourceGuard).bind(x.requestId,actor.user_id,old.record_id,old.record_version,root.campaign_id,root.client_id,...researchArgs,old.campaign_id,root.client_id,...researchArgs,...sourceArgs));
 const releasedGuard="EXISTS(SELECT 1 FROM campaign_records WHERE record_id=? AND status='UNLINKED' AND json_extract(payload_json,'$.releasedByRequest')=?)";
 const insert="INSERT INTO campaign_records(record_id,campaign_id,client_id,record_type,title,owner_user_id,status,payload_json,created_by_user_id) ";
 if(x.action==='MAP')statements.push(db.prepare(insert+"SELECT ?,?,?,'METRIC',?,?,'LINKED',?,? WHERE "+writeRootGuard+sourceGuard+(old?" AND "+releasedGuard:"")).bind(newId,root.campaign_id,root.client_id,x.kind+' attribution',actor.user_id,JSON.stringify(payload),actor.user_id,root.campaign_id,root.client_id,...writeRootArgs,...sourceArgs,...(old?[old.record_id,x.requestId]:[])));
 const auditGuard=x.action==='MAP'?"EXISTS(SELECT 1 FROM campaign_records WHERE record_id=? AND status='LINKED')":releasedGuard;
 const auditArgs=x.action==='MAP'?[newId]:[old!.record_id,x.requestId];
 const audit=(id:string,campaign:string)=>db.prepare(insert+"SELECT ?,?,?,'EVENT',?,?,'RECORDED',?,? WHERE "+auditGuard).bind(id,campaign,root.client_id,event.action,actor.user_id,JSON.stringify(event),actor.user_id,...auditArgs);
 statements.push(audit(eventId,root.campaign_id));
 if(old&&old.campaign_id!==root.campaign_id)statements.push(audit(old.campaign_id+':EVENT:EVIDENCE:'+x.requestId,old.campaign_id));
 try{const results=await db.batch(statements);if(results.some(r=>r.meta.changes!==1))return fail('Attribution changed; refresh before retrying',409)}
 catch{return fail('Attribution conflict or source changed; refresh before retrying',409)}
 return reply({ok:true});
}
export async function handleCampaignEvidence(req:Request,env:OperationsPilotEnv,db:D1Database,actor:EvidenceActor,root:EvidenceRoot,choiceRoute:boolean){
 const p=await evidencePermissions(db,actor,root);
 if(req.method==='GET'&&choiceRoute)return choices(db,env,root,p,new URL(req.url));
 if(req.method==='POST'&&!choiceRoute)return change(db,env,actor,root,p,req);
 if(req.method!=='GET'||choiceRoute)return fail('Method not allowed',405);
 const links=(await db.prepare("SELECT "+linkFields+linkFrom+" AND r.campaign_id=? ORDER BY r.created_at_utc DESC,r.record_id DESC LIMIT 1001").bind(root.campaign_id).all<EvidenceLink>()).results;
 const truncated=links.length>1000;
 const {entries,workbookUnavailable}=await currentSources(db,env,root,links.slice(0,1000));
 return reply({ok:true,permissions:p,integrityReady:await indexReady(db),entries,metrics:evidenceMetrics(entries,truncated,workbookUnavailable),truncated,workbookUnavailable});
}

/** Reverify prospect sources at completion, not merely because a link exists.
 * Return mapping revisions for the atomic D1 snapshot guard. Cleaner is a
 * point-in-time external check and is not written by this workflow. */
export async function verifiedWorkflowWorkbooks(env:OperationsPilotEnv,root:EvidenceRoot,links:readonly {record_id:string;record_version:number;sourceId:number}[]){
 if(!links.length)return [];
 const sources=await workbookSources(env,root.client_id);
 const eligible=new Set(sources.filter(s=>typeof s.preparedRows==='number'&&s.preparedRows>0).map(s=>s.id));
 return links.filter(l=>eligible.has(l.sourceId)).map(l=>({id:l.record_id,version:l.record_version}));
}
