import type {Account} from "./core";
type DB={prepare(sql:string):{all<T>():Promise<{results:T[]}>}};
type DirectoryRow={client_id:number;client_name:string;sir_name:string|null;sir_email:string|null;atl_name:string|null;atl_email:string|null};
type Schedule={client_id:number;next_delivery_due_date:string|null;delivery_schedule_note:string|null;record_version:number};
type Evidence={normalized_key:string;client_id:number};
const valid=(id:number)=>Number.isSafeInteger(id)&&id>0;
export async function loadCanonicalOpsDirectory(directory:DB,cleaner:DB){
 const [d,s,e]=await Promise.all([
 directory.prepare(`
 SELECT c.client_id,coalesce(nullif(trim(c.display_name),''),c.account_key) client_name,
        sir.display_name sir_name,sir.employee_email sir_email,atl.display_name atl_name,atl.employee_email atl_email
 FROM client_registry c
 JOIN v_client_team_assignment_rows ca ON ca.client_id=c.client_id AND ca.responsibility='COE' AND ca.effective_to_utc IS NULL
 JOIN user_registry sir ON sir.user_id=ca.user_id AND sir.operational_active=1
 LEFT JOIN (SELECT a.client_id,u.display_name,u.employee_email FROM v_client_team_assignment_rows a JOIN user_registry u ON u.user_id=a.user_id AND u.operational_active=1 WHERE a.responsibility='ATL' AND a.effective_to_utc IS NULL) atl ON atl.client_id=c.client_id
 WHERE c.operational_active=1 ORDER BY c.client_id
 `).all<DirectoryRow>(),
 cleaner.prepare("SELECT client_id,next_delivery_due_date,delivery_schedule_note,record_version FROM ops_account_delivery_schedule").all<Schedule>(),
 directory.prepare("SELECT normalized_key,client_id FROM v_identity_account_key_evidence WHERE client_id IS NOT NULL").all<Evidence>()
 ]);
 const byId=new Map<number,Account>(),schedules=new Map<number,Schedule>(),verifiedNames=new Map<string,number>();
 for(const row of s.results){if(!valid(row.client_id)||schedules.has(row.client_id))throw Error("Invalid canonical schedule");schedules.set(row.client_id,row);}
 for(const row of d.results){
  if(!valid(row.client_id)||byId.has(row.client_id)||!row.client_name?.trim())throw Error("Ambiguous canonical Ops assignment");
  const schedule=schedules.get(row.client_id);
  byId.set(row.client_id,{account_id:String(row.client_id),client_name:row.client_name,sir_name:row.sir_name??"",atl_name:row.atl_name??"",sir_email:row.sir_email,atl_email:row.atl_email,aliases_json:"[]",next_delivery_due_date:schedule?.next_delivery_due_date??null,delivery_schedule_note:schedule?.delivery_schedule_note??null,record_version:schedule?.record_version??0,is_active:1});
 }
 for(const row of e.results){if(!valid(row.client_id)||!row.normalized_key||verifiedNames.has(row.normalized_key))throw Error("Ambiguous canonical alias evidence");verifiedNames.set(row.normalized_key,row.client_id);}
 return {accounts:[...byId.values()],byId,verifiedNames};
}
