export const norm=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
export const parse=(name:string)=>{const m=/^(.+?)_(20\d{2})_(January|February|March|April|May|June|July|August|September|October|November|December)_(\d{1,2})_(.+?)(?:\.(csv|xlsx|xls))?$/i.exec(name);if(!m)return null;return {key:norm(m[1]),client:m[1].replace(/_/g," "),year:+m[2],month:m[3],week:+m[4],campaign:m[5]};};
export const dateOK=(s:unknown)=>{if(typeof s!=="string"||!/^\d{4}-\d\d-\d\d$/.test(s))return false;const [y,m,d]=s.split("-").map(Number);const t=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2100&&t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d;};
export const dayIST=(s:string)=>{const t=new Date(s);return Number.isNaN(t.getTime())?null:new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(t);};
export type Account={account_id:string;client_name:string;aliases_json:string;sir_name:string;atl_name:string;sir_email:string|null;atl_email:string|null;next_delivery_due_date:string|null;delivery_schedule_note:string|null;record_version:number;is_active:number};
export const indexAccounts=(accounts:Account[])=>{const map=new Map<string,Account|null>();for(const a of accounts.filter(x=>x.is_active===1)){const aliases=JSON.parse(a.aliases_json) as unknown;if(!Array.isArray(aliases)||aliases.some(x=>typeof x!=="string"))throw Error("Invalid aliases");for(const name of [a.client_name,...aliases] as string[]){const key=norm(name);if(!key)throw Error("Empty key");const prev=map.get(key);if(prev&&prev.account_id!==a.account_id)map.set(key,null);else if(!map.has(key))map.set(key,a);}}return map;};

// A verified immutable workbook client link is the only way to attach account ownership.
// Creator and initial assignee are historical identities; they never follow current mapping changes.
export function presentWorkbookIdentity(
  source:{client_id:number|null;client_resolution:string|null;requester_user_id:number|null;
    assigned_coe_user_id:number|null;assignment_resolution:string|null;
    requester_slack_member_id?:string|null;workbook_owner?:string|null},
  accounts:Map<number,{client_name:string;sir_name:string;atl_name:string;account_id:string}>,
  users:Map<number,{display_name:string|null}>,
  usersBySlack?:Map<string,{display_name:string|null}>,
){
  const verified=source.client_resolution==='MATCHED_ACCOUNT_KEY'&&Number.isSafeInteger(source.client_id);
  const account=verified?accounts.get(source.client_id!):undefined;
  const creator=users.get(source.requester_user_id??-1) ??
    usersBySlack?.get(source.requester_slack_member_id||source.workbook_owner||'');
  const originalOwner=source.assignment_resolution==='VERIFIED_AT_CREATION'
    ?users.get(source.assigned_coe_user_id??-1):undefined;
  return {account,verified,
    created_by_name:creator?.display_name??null,
    assigned_at_creation_name:originalOwner?.display_name??null,
    mapping_status:!verified?'UNVERIFIED':!account?'UNMATCHED':'MATCHED'};
}
