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

import {parse,dateOK,dayIST,type Account} from "./core";
import {loadCanonicalOpsDirectory} from "./directory";
type Statement={bind(...args:(string|number|null)[]):Statement;first<T>():Promise<T|null>;all<T>():Promise<{results:T[]}>;run():Promise<{meta?:{changes?:number}}>}
type DB={prepare(sql:string):Statement};
type Env={DB:DB;DIRECTORY_DB?:DB;OPS_ACCESS_TEAM_DOMAIN?:string;OPS_ACCESS_AUD?:string;OPS_ALLOWED_EMAIL_DOMAIN?:string;OPS_MANAGER_EMAILS?:string;OPS_PILOT_MODE?:string;OPS_PILOT_SHARED_SECRET?:string};
type Sheet={workbook_id:string;client_id:number|null;canonical_workbook_id:number|null;workbook_name:string;processed_at:string|null;total_rows:number;sdr_sharing_status:string|null;sdr_shared_date:string|null;shared_to_atl_name:string|null;client_verification_status:string|null;client_shared_date:string|null;client_response_date:string|null;client_followup_due_date:string|null;campaign_focus:string|null;priority_notes:string|null;manager_notes:string|null;record_version:number|null};
const ok=(x:unknown,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const error=(msg:string,status:number)=>ok({ok:false,error:msg},status);
const columns="w.workbook_id,w.canonical_workbook_id,l.client_id,w.workbook_name,w.processed_at,w.total_rows,t.sdr_sharing_status,t.sdr_shared_date,t.shared_to_atl_name,t.client_verification_status,t.client_shared_date,t.client_response_date,t.client_followup_due_date,t.campaign_focus,t.priority_notes,t.manager_notes,t.record_version";
const workbookJoins=" FROM coe_workbooks w LEFT JOIN coe_workbook_identity_links l ON l.workbook_id=w.workbook_id AND l.client_resolution='MATCHED_ACCOUNT_KEY' LEFT JOIN ops_sheet_tracking t ON t.workbook_id=w.workbook_id ";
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
if(!a)return error("Authentication required",401);if(!env.DB||!env.DIRECTORY_DB)return error("D1 binding unavailable",503);
const manager=pilot||!!env.OPS_MANAGER_EMAILS?.split(",").some(v=>v.trim().toLowerCase()===a.email);
const {accounts,byId,verifiedNames}=await loadCanonicalOpsDirectory(env.DIRECTORY_DB,env.DB);
const owned=(c:Account)=>manager||c.sir_email?.toLowerCase()===a.email||c.atl_email?.toLowerCase()===a.email;
const visible=accounts.filter(c=>c.is_active===1&&owned(c));if(!manager&&!visible.length)return error("No account access assigned",403);
const u=new URL(req.url),path=u.pathname;
if(req.method==="GET"&&path==="/api/operations/accounts")return ok({ok:true,accounts:visible.map(c=>({account_id:c.account_id,client_name:c.client_name,sir_name:c.sir_name,atl_name:c.atl_name,next_delivery_due_date:c.next_delivery_due_date,delivery_schedule_note:c.delivery_schedule_note,record_version:c.record_version}))});
const accountForClient=(id:number|null)=>id===null?null:byId.get(id)??null;
// Client verification records are written by CHUCK independently of Cleaner workbooks.
// Read the existing table directly: no join to ops_sheet_tracking or coe_workbooks.
if(req.method==="GET"&&path==="/api/operations/verifications"){
 const limit=Number(u.searchParams.get("limit")??100),offset=Number(u.searchParams.get("offset")??0);
 if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)return error("Bad pagination",400);
 const query="SELECT workbook_id,client_name,assigned_member_id,uploaded_by,original_filename,stored_filename,size_bytes,uploaded_at_utc,expires_at_utc,notification_channel,notification_ts,sent_at_utc,followup_at_utc FROM ops_client_verification_files ORDER BY uploaded_at_utc DESC,workbook_id DESC LIMIT 2000";
 const all=(await env.DB.prepare(query).all<VerificationFile>()).results;
 const visibleFiles=manager?all:all.filter(file=>{const id=verifiedNames.get(file.client_name.trim().toLowerCase());const account=id===undefined?null:accountForClient(id);return !!account&&owned(account);});
 return ok({ok:true,verifications:visibleFiles.slice(offset,offset+limit),total:visibleFiles.length,scan_truncated:all.length===2000});
}
if(req.method==="GET"&&(path==="/api/operations/sheets"||path==="/api/operations/summary")){
const rows=(await env.DB.prepare("SELECT "+columns+workbookJoins+"WHERE w.stage=? AND w.status=? ORDER BY w.processed_at DESC,w.workbook_id DESC LIMIT 2000").bind("COMPLETED","COMPLETED").all<Sheet>()).results;
const sheets=rows.flatMap(w=>{const p=parse(w.workbook_name),c=accountForClient(w.client_id);if(!manager&&(!c||!owned(c)))return [];return [{...w,total_leads:w.total_rows,account_id:c?.account_id??null,client_name:c?.client_name??null,sir_name:c?.sir_name??null,atl_name:c?.atl_name??null,campaign:p?.campaign??null,year:p?.year??null,month:p?.month??null,week:p?.week??null,mapping_status:c?"MATCHED":!p?"INVALID_NAME":"UNMATCHED",record_version:w.record_version??0}];});
if(path.endsWith("/summary")){const today=dayIST(new Date().toISOString()),recent=sheets.filter(s=>s.processed_at&&dayIST(s.processed_at)===today);return ok({ok:true,today,cleaned_today:recent.length,total_leads_today:recent.reduce((n,s)=>n+s.total_leads,0),shared:sheets.filter(s=>s.sdr_sharing_status==="SHARED").length,not_shared:sheets.filter(s=>s.sdr_sharing_status==="NOT_SHARED").length,unrecorded:sheets.filter(s=>s.sdr_sharing_status===null).length,awaiting_reply:sheets.filter(s=>s.client_verification_status==="AWAITING_REPLY").length,scan_truncated:rows.length===2000});}
const limit=Number(u.searchParams.get("limit")??100),offset=Number(u.searchParams.get("offset")??0);if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0)return error("Bad pagination",400);
return ok({ok:true,sheets:sheets.slice(offset,offset+limit),total:sheets.length,scan_truncated:rows.length===2000});}
const sm=/^\/api\/operations\/sheets\/([a-z0-9-]+)$/i.exec(path);
if(sm&&req.method==="PATCH"){
const w=await env.DB.prepare("SELECT "+columns+workbookJoins+"WHERE w.workbook_id=? AND w.stage='COMPLETED' AND w.status='COMPLETED'").bind(sm[1]).first<Sheet>();
if(!w)return error("Completed workbook not found",404);const c=accountForClient(w.client_id);if(!c||!owned(c))return error("Account not assigned",403);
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
if(patch.expectedVersion!==c.record_version)return error("Record changed: refresh",409);
const result=await env.DB.prepare("INSERT INTO ops_account_delivery_schedule(client_id,next_delivery_due_date,delivery_schedule_note,record_version,updated_by,updated_at) SELECT ?,?,?,?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM ops_account_delivery_schedule WHERE client_id=? AND record_version=?) ON CONFLICT(client_id) DO UPDATE SET next_delivery_due_date=excluded.next_delivery_due_date,delivery_schedule_note=excluded.delivery_schedule_note,record_version=excluded.record_version,updated_by=excluded.updated_by,updated_at=excluded.updated_at WHERE ops_account_delivery_schedule.record_version=?").bind(Number(c.account_id),due,note,patch.expectedVersion+1,a.email,new Date().toISOString(),patch.expectedVersion,Number(c.account_id),patch.expectedVersion,patch.expectedVersion).run();
if(result.meta?.changes!==1)return error("Record changed: refresh",409);return ok({ok:true,record_version:patch.expectedVersion+1});}
return error("Not found",404);
}catch{return error("Operations API unavailable",503);}}};
