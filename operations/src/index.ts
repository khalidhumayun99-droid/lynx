import {actor} from "./auth";
async function pilotTokenOk(request:Request,secret:string|undefined):Promise<boolean>{
 const received=request.headers.get('X-Lynx-Ops-Internal');
 if(!secret||secret.length<32||!received||received.length!==secret.length)return false;
 const encode=new TextEncoder();
 const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',encode.encode(secret)),crypto.subtle.digest('SHA-256',encode.encode(received))]);
 const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;
 for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
 return diff===0;
}

import {parse,norm,dateOK,dayIST,presentWorkbookIdentity,type Account} from "./core";
type Statement={bind(...args:(string|number|null)[]):Statement;first<T>():Promise<T|null>;all<T>():Promise<{results:T[]}>;run():Promise<{meta?:{changes?:number}}>}
type DB={prepare(sql:string):Statement};
type Env={DB:DB;DIRECTORY_DB:DB;OPS_ACCESS_TEAM_DOMAIN?:string;OPS_ACCESS_AUD?:string;OPS_ALLOWED_EMAIL_DOMAIN?:string;OPS_MANAGER_EMAILS?:string;OPS_PILOT_MODE?:string;OPS_PILOT_SHARED_SECRET?:string};
type Sheet={workbook_id:string;workbook_name:string;processed_at:string|null;total_rows:number;sdr_sharing_status:string|null;sdr_shared_date:string|null;shared_to_atl_name:string|null;client_verification_status:string|null;client_shared_date:string|null;client_response_date:string|null;client_followup_due_date:string|null;campaign_focus:string|null;priority_notes:string|null;manager_notes:string|null;record_version:number|null};
const ok=(x:unknown,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const error=(msg:string,status:number)=>ok({ok:false,error:msg},status);
const columns="w.workbook_id,w.workbook_name,w.processed_at,w.total_rows,t.sdr_sharing_status,t.sdr_shared_date,t.shared_to_atl_name,t.client_verification_status,t.client_shared_date,t.client_response_date,t.client_followup_due_date,t.campaign_focus,t.priority_notes,t.manager_notes,t.record_version";

type CleanedRow=Pick<Sheet,"workbook_id"|"workbook_name"|"processed_at"|"total_rows"> & {
 client_id:number|null;client_resolution:string|null;requester_user_id:number|null;requester_slack_member_id:string|null;workbook_owner:string;
 assigned_coe_user_id:number|null;assignment_resolution:string|null;
};
type DirectoryRow={client_id:number;account_key:string;display_name:string|null;operational_active:number|null;
 sir_name:string|null;sir_email:string|null;atl_name:string|null;atl_email:string|null};
type DirectoryUser={user_id:number;display_name:string|null;slack_member_id:string;operational_active:number|null};
type CurrentAccount=Account & {client_id:number;account_key:string};
type DeliverySchedule={client_id:number;next_delivery_due_date:string|null;delivery_schedule_note:string|null;record_version:number};
const canonicalAccountsSql=`SELECT c.client_id,c.account_key,c.display_name,c.operational_active,
 coe.display_name AS sir_name,coe.employee_email AS sir_email,
 atl.display_name AS atl_name,atl.employee_email AS atl_email
 FROM client_registry c
 JOIN ops_workspace_clients scope ON scope.client_id=c.client_id
 LEFT JOIN client_team_assignments ac ON ac.client_id=c.client_id AND ac.responsibility='COE' AND ac.effective_to_utc IS NULL
 LEFT JOIN user_registry coe ON coe.user_id=ac.user_id AND coe.operational_active=1
 LEFT JOIN client_team_assignments at ON at.client_id=c.client_id AND at.responsibility='ATL' AND at.effective_to_utc IS NULL
 LEFT JOIN user_registry atl ON atl.user_id=at.user_id AND atl.operational_active=1
 WHERE c.operational_active=1 ORDER BY c.account_key`;
const cleanedColumnsWithIdentity="w.workbook_id,w.workbook_name,w.workbook_owner,w.processed_at,w.total_rows,l.client_id,l.client_resolution,l.requester_user_id,l.requester_slack_member_id,s.assigned_coe_user_id,s.assignment_resolution";
type VerificationFile={workbook_id:string;client_name:string;assigned_member_id:string;uploaded_by:string;original_filename:string;stored_filename:string;size_bytes:number;uploaded_at_utc:string;expires_at_utc:string;notification_channel:string|null;notification_ts:string|null;sent_at_utc:string|null;followup_at_utc:string|null};
const textFields=["campaign_focus","priority_notes","manager_notes","delivery_schedule_note"];
const dateFields=["sdr_shared_date","client_shared_date","client_response_date","client_followup_due_date","next_delivery_due_date"];
const sheetFields=["sdr_sharing_status","sdr_shared_date","client_verification_status","client_shared_date","client_response_date","client_followup_due_date","campaign_focus","priority_notes","manager_notes"];
function check(body:unknown,fields:string[]):{expectedVersion:number;[k:string]:unknown}|null{
if(!body||typeof body!=="object"||Array.isArray(body))return null;const v=body as Record<string,unknown>;
if(!Number.isInteger(v.expectedVersion)||Number(v.expectedVersion)<0)return null;
const keys=Object.keys(v).filter(k=>k!=="expectedVersion");if(!keys.length||keys.some(k=>!fields.includes(k)))return null;
for(const k of keys){const x=v[k];if(k==="sdr_sharing_status"&&x!==null&&!["SHARED","NOT_SHARED"].includes(x as string))return null;
if(k==="client_verification_status"&&x!==null&&!["NOT_SENT","AWAITING_REPLY","APPROVED","CHANGES_REQUESTED"].includes(x as string))return null;
if(dateFields.includes(k)&&x!==null&&!dateOK(x))return null;
if(textFields.includes(k)&&x!==null&&(typeof x!=="string"||x.length>2000))return null;}
return v as {expectedVersion:number;[k:string]:unknown};
}
async function json(req:Request):Promise<unknown>{if(req.headers.get("Content-Type")?.split(";")[0]!=="application/json")throw Error("content type");const t=await req.text();if(t.length>12000)throw Error("size");return JSON.parse(t) as unknown;}
export default {async fetch(req:Request,env:Env):Promise<Response>{try{
const pilot=env.OPS_PILOT_MODE==='true';
const a=pilot?(await pilotTokenOk(req,env.OPS_PILOT_SHARED_SECRET)?{email:'operations-pilot@internal.invalid',sub:'operations-pilot'}:null):await actor(req,env);
if(!a)return error("Authentication required",401);if(!env.DB)return error("D1 binding unavailable",503);
const manager=pilot||!!env.OPS_MANAGER_EMAILS?.split(",").some(v=>v.trim().toLowerCase()===a.email);
// Single source of truth for client and people identities: CHUCK injcoedb.
// Source-specific delivery dates use a separate client_id-keyed table.
// Legacy ops_account_mapping is retained only for rollback and audit.
if(!env.DIRECTORY_DB)return error("Canonical directory unavailable",503);
const [directory,deliveryAccounts,users]=await Promise.all([
 env.DIRECTORY_DB.prepare(canonicalAccountsSql).all<DirectoryRow>(),
 env.DB.prepare("SELECT * FROM ops_account_delivery_schedule").all<DeliverySchedule>(),
 env.DIRECTORY_DB.prepare("SELECT user_id,slack_member_id,display_name,operational_active FROM user_registry").all<DirectoryUser>()
]);
const deliveries=new Map(deliveryAccounts.results.map(c=>[c.client_id,c]));
const userById=new Map(users.results.map(p=>[p.user_id,p]));
const userBySlack=new Map(users.results.map(p=>[p.slack_member_id,p]));
const accounts:CurrentAccount[]=directory.results.map(row=>{
 const saved=deliveries.get(row.client_id);
 return {client_id:row.client_id,account_key:row.account_key,account_id:'client_'+row.client_id,
 client_name:row.display_name||row.account_key,aliases_json:'[]',sir_name:row.sir_name||'Unassigned',
 atl_name:row.atl_name||'Unassigned',sir_email:row.sir_email,atl_email:row.atl_email,
 next_delivery_due_date:saved?.next_delivery_due_date??null,delivery_schedule_note:saved?.delivery_schedule_note??null,
 record_version:saved?.record_version??0,is_active:row.operational_active===1?1:0};
});
const accountById=new Map(accounts.map(c=>[c.client_id,c]));
// Display-only hints preserve the previous table layout for old Cleaner files.
// This map NEVER authorizes access or creates a verified client association.
const accountHintByKey=new Map<string,CurrentAccount|null>();
for(const c of accounts){
 const key=norm(c.account_key);
 if(!key)continue;
 const previous=accountHintByKey.get(key);
 if(previous&&previous.client_id!==c.client_id)accountHintByKey.set(key,null);
 else if(!accountHintByKey.has(key))accountHintByKey.set(key,c);
}
const owned=(c:CurrentAccount)=>manager||c.sir_email?.toLowerCase()===a.email||c.atl_email?.toLowerCase()===a.email;
const visible=accounts.filter(c=>c.is_active===1&&owned(c));if(!manager&&!visible.length)return error("No account access assigned",403);
const u=new URL(req.url),path=u.pathname;
if(req.method==="GET"&&path==="/api/operations/accounts")return ok({ok:true,accounts:visible.map(c=>({account_id:c.account_id,client_name:c.client_name,sir_name:c.sir_name,atl_name:c.atl_name,next_delivery_due_date:c.next_delivery_due_date,delivery_schedule_note:c.delivery_schedule_note,record_version:c.record_version}))});
// Verification files do not yet carry verified client IDs. Their client_name
// remains display-only; non-managers must not gain access via guessed names.
// Client verification records are written by CHUCK independently of Cleaner workbooks.
// Read the existing table directly: no join to ops_sheet_tracking or coe_workbooks.
if(req.method==="GET"&&path==="/api/operations/verifications"){
 const limit=Number(u.searchParams.get("limit")??100),offset=Number(u.searchParams.get("offset")??0);
 if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)return error("Bad pagination",400);
 const query="SELECT workbook_id,client_name,assigned_member_id,uploaded_by,original_filename,stored_filename,size_bytes,uploaded_at_utc,expires_at_utc,notification_channel,notification_ts,sent_at_utc,followup_at_utc FROM ops_client_verification_files ORDER BY uploaded_at_utc DESC,workbook_id DESC LIMIT 2000";
 const all=(await env.DB.prepare(query).all<VerificationFile>()).results;
 // Verification uploads were authorized by CHUCK when created. For non-manager
 // visibility, demand an exact current canonical account key and current owner.
 // In particular, never follow legacy aliases (Swiss is a known conflict).
 const byExactKey=new Map(directory.results.map(c=>[c.account_key,c.client_id]));
 const visibleFiles=manager?all:all.filter(file=>{
  const id=byExactKey.get(file.client_name);
  const c=id==null?undefined:accountById.get(id);
  return !!c&&owned(c);
 });
 return ok({ok:true,verifications:visibleFiles.slice(offset,offset+limit),total:visibleFiles.length,scan_truncated:all.length===2000});
}
if(req.method==="GET"&&(path==="/api/operations/sheets"||path==="/api/operations/summary")){
const rows=(await env.DB.prepare("SELECT "+cleanedColumnsWithIdentity+" FROM coe_workbooks w LEFT JOIN coe_workbook_identity_links l ON l.workbook_id=w.workbook_id LEFT JOIN coe_workbook_assignment_snapshots s ON s.workbook_id=w.workbook_id WHERE w.stage=? AND w.status=? ORDER BY w.processed_at DESC,w.workbook_id DESC LIMIT 2000").bind("COMPLETED","COMPLETED").all<CleanedRow>()).results;
const sheets=rows.flatMap(w=>{
 const p=parse(w.workbook_name);
 const {account:c,created_by_name,assigned_at_creation_name,mapping_status}=presentWorkbookIdentity(w,accountById,userById,userBySlack);
 const hint=!c&&manager&&p?accountHintByKey.get(p.key):null;
 // A filename is not ownership evidence. Unverified workbooks remain visible
 // to managers for reconciliation but never authorize access for a non-manager.
 if(!manager&&(!c||!owned(c)))return [];
 return [{...w,total_leads:w.total_rows,account_id:c?.account_id??null,
 client_name:c?.client_name??hint?.client_name??p?.client??null,sir_name:c?.sir_name??hint?.sir_name??null,atl_name:c?.atl_name??hint?.atl_name??null,
 created_by_name,assigned_at_creation_name,ownership_display_status:!c&&hint?'NAME_ONLY_HINT':c?'VERIFIED':'UNKNOWN',
 campaign:p?.campaign??null,year:p?.year??null,month:p?.month??null,week:p?.week??null,
 mapping_status,
 sdr_sharing_status:null,sdr_shared_date:null,shared_to_atl_name:null,
 client_verification_status:null,client_shared_date:null,client_response_date:null,
 client_followup_due_date:null,campaign_focus:null,priority_notes:null,manager_notes:null,record_version:0}];
});
if(path.endsWith("/summary")){const today=dayIST(new Date().toISOString()),recent=sheets.filter(s=>s.processed_at&&dayIST(s.processed_at)===today);return ok({ok:true,today,cleaned_today:recent.length,total_leads_today:recent.reduce((n,s)=>n+s.total_leads,0),shared:0,not_shared:0,unrecorded:0,awaiting_reply:0,scan_truncated:rows.length===2000});}
const limit=Number(u.searchParams.get("limit")??100),offset=Number(u.searchParams.get("offset")??0);if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)return error("Bad pagination",400);
return ok({ok:true,sheets:sheets.slice(offset,offset+limit),total:sheets.length,scan_truncated:rows.length===2000});}
const sm=/^\/api\/operations\/sheets\/([a-z0-9-]+)$/i.exec(path);
if(sm&&req.method==="PATCH"){
const w=await env.DB.prepare("SELECT "+columns+",l.client_id,l.client_resolution FROM coe_workbooks w LEFT JOIN ops_sheet_tracking t ON t.workbook_id=w.workbook_id LEFT JOIN coe_workbook_identity_links l ON l.workbook_id=w.workbook_id WHERE w.workbook_id=? AND w.stage='COMPLETED' AND w.status='COMPLETED'").bind(sm[1]).first<Sheet & {client_id:number|null;client_resolution:string|null}>();
if(!w)return error("Completed workbook not found",404);
const c=w.client_resolution==='MATCHED_ACCOUNT_KEY'&&w.client_id!=null?accountById.get(w.client_id):null;
if(!c||!owned(c))return error("Verified account assignment required",403);
const sir=manager||c.sir_email?.toLowerCase()===a.email;
let body:unknown;try{body=await json(req)}catch{return error("Invalid JSON",400)}
const patch=check(body,sir?sheetFields:["sdr_sharing_status","sdr_shared_date"]);if(!patch)return error("Invalid fields",400);
const expected=patch.expectedVersion;if(expected!==(w.record_version??0))return error("Record changed: refresh",409);
const final:Record<string,string|null>={};for(const k of sheetFields)final[k]=Object.hasOwn(patch,k)?patch[k] as string|null:(w as unknown as Record<string,string|null>)[k];
const shared=Object.hasOwn(patch,"sdr_sharing_status")?final.sdr_sharing_status==="SHARED":w.sdr_sharing_status==="SHARED";
if(!shared)final.sdr_shared_date=null;
const recipient=shared?(w.shared_to_atl_name||c.atl_name):null;const keys=[...sheetFields.slice(0,2),"shared_to_atl_name",...sheetFields.slice(2)];
const data=keys.map(k=>k==="shared_to_atl_name"?recipient:final[k]);
const stamp=new Date().toISOString();
const insertCols=["workbook_id",...keys,"record_version","updated_by","created_at","updated_at"];
const sql="INSERT INTO ops_sheet_tracking ("+insertCols.join(",")+") VALUES ("+insertCols.map(()=>"?").join(",")+") ON CONFLICT(workbook_id) DO UPDATE SET "+[...keys,"record_version","updated_by","updated_at"].map(k=>k+"=excluded."+k).join(",")+" WHERE ops_sheet_tracking.record_version=?";
const result=await env.DB.prepare(sql).bind(w.workbook_id,...data,expected+1,a.email,stamp,stamp,expected).run();
if(result.meta?.changes!==1)return error("Record changed: refresh",409);return ok({ok:true,record_version:expected+1});
}
const am=/^\/api\/operations\/accounts\/([a-z0-9_-]+)$/i.exec(path);
if(am&&req.method==="PATCH"){
const c=accounts.find(v=>v.account_id===am[1]&&v.is_active===1);if(!c)return error("Account not found",404);
if(!manager&&c.sir_email?.toLowerCase()!==a.email)return error("Only SIR or manager can update deadlines",403);
let body:unknown;try{body=await json(req)}catch{return error("Invalid JSON",400)}
const patch=check(body,["next_delivery_due_date","delivery_schedule_note"]);if(!patch)return error("Invalid fields",400);
const due=Object.hasOwn(patch,"next_delivery_due_date")?patch.next_delivery_due_date as string|null:c.next_delivery_due_date;
const note=Object.hasOwn(patch,"delivery_schedule_note")?patch.delivery_schedule_note as string|null:c.delivery_schedule_note;
const current=deliveries.get(c.client_id);
let result;
if(current){result=await env.DB.prepare("UPDATE ops_account_delivery_schedule SET next_delivery_due_date=?,delivery_schedule_note=?,record_version=record_version+1,updated_by=?,updated_at=? WHERE client_id=? AND record_version=?").bind(due,note,a.email,new Date().toISOString(),c.client_id,patch.expectedVersion).run();}
else if(patch.expectedVersion===0){result=await env.DB.prepare("INSERT INTO ops_account_delivery_schedule(client_id,next_delivery_due_date,delivery_schedule_note,record_version,updated_by) VALUES (?,?,?,1,?) ON CONFLICT(client_id) DO NOTHING").bind(c.client_id,due,note,a.email).run();}
else return error("Record changed: refresh",409);
if(result.meta?.changes!==1)return error("Record changed: refresh",409);return ok({ok:true,record_version:patch.expectedVersion+1});}
return error("Not found",404);
}catch{return error("Operations API unavailable",503);}}};
