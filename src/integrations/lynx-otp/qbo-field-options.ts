/**
 * Authenticated QBO dropdown choices. Only active canonical client/employee
 * identities are authoritative for NEW account/owner assignments.
 * Existing historical text remains visible but is never silently normalized.
 * This SELECT-only endpoint does not change permissions or QBO records.
 */
type Row={value:string;label?:string;n?:number}
export type QboOption={value:string;label:string}
export type QboOptionGroups=Record<string,QboOption[]>
const CATEGORICAL=['source','time_zone','approved','client_invited','invite_accepted',
 'verdict','event','qt_msop','canonical_status'] as const
const SUGGESTIONS=['urgency','volume','material','commodity_offered','slot_ct'] as const
const BINARY=['is_approved','is_show','is_no_show','is_cancelled','is_rescheduled','is_confirmed'] as const
const OPTION_LIMIT=35
export const QBO_BOOLEAN_FIELDS:readonly string[]=BINARY
export const QBO_SUGGESTION_FIELDS:readonly string[]=SUGGESTIONS
const fieldChoice=(value:string,label=value):QboOption=>({value,label})
export function fixedQboChoices():QboOptionGroups{
 const flags=Object.fromEntries(BINARY.map(field=>[field,[
  fieldChoice('1','Yes'),fieldChoice('0','No')]]))
 return {
  record_type:[fieldChoice('Meeting'),fieldChoice('NonMeeting')],
  qbo:[fieldChoice('Meeting'),fieldChoice('NDA'),fieldChoice('RFQ')],
  ...flags
 }
}
export async function loadQboEditOptions(db:D1Database){
 const options=fixedQboChoices()
 // Client key is the exact QBO account value, not an inferred/display-only ID.
 const clients=await db.prepare(
  "SELECT account_key AS value, COALESCE(NULLIF(TRIM(display_name),''),account_key) AS label "+
  "FROM client_registry WHERE operational_active=1 AND LENGTH(account_key)<=200 "+
  "ORDER BY account_key LIMIT 250"
 ).all<Row>()
 options.account=(clients.results||[]).map(c=>fieldChoice(c.value,c.label||c.value))
 // QBO rows store employee NAMES for historical ATL/TL attribution, not Slack
 // IDs. Offer only unique, active, verified role-specific names.
 for(const [field,role] of [['atl','ATL'],['team_lead','TL']] as const){
  const rows=await db.prepare(
   "SELECT name AS value, name AS label FROM org_people "+
   "WHERE role=? AND active=1 GROUP BY name HAVING COUNT(*)=1 "+
   "ORDER BY name LIMIT 100"
  ).bind(role).all<Row>()
  options[field]=(rows.results||[]).map(c=>fieldChoice(c.value,c.label||c.value))
 }
 // The table is historical and can contain nonstandard values. Use DISTINCT
 // suggestions as UI vocabulary only, never as a new authoritative identity.
 for(const field of [...CATEGORICAL,...SUGGESTIONS]){
  const rows=await db.prepare(
   "SELECT "+field+" AS value, COUNT(*) AS n FROM qbo_records "+
   "WHERE "+field+" IS NOT NULL AND TRIM("+field+")<>'' AND LENGTH("+field+")<=140 "+
   "GROUP BY "+field+" ORDER BY n DESC, "+field+" COLLATE NOCASE LIMIT ?"
  ).bind(OPTION_LIMIT).all<Row>()
  options[field]=(rows.results||[]).filter(x=>typeof x.value==='string')
   .map(x=>fieldChoice(x.value))
 }
 return {ok:true,readOnly:true,options,
  authority:{account:'active client_registry',atl:'active unique ATL names',
   team_lead:'active unique TL names',other:'observed QBO values / fixed domain types'}}
}
/** Fails closed for NEW reassignment, but leaves older legacy values intact. */
export async function validateQboReferencePatch(db:D1Database,patch:unknown):Promise<{ok:true}|{ok:false;error:string}>{
 if(!patch||typeof patch!=='object'||Array.isArray(patch))return {ok:false,error:'Invalid reference patch'}
 const input=patch as Record<string,unknown>
 if(Object.prototype.hasOwnProperty.call(input,'account')){
  if(typeof input.account!=='string'||input.account.length===0)
   return {ok:false,error:'Select an active, registered client for reassignment'}
  const client=await db.prepare(
   'SELECT client_id FROM client_registry WHERE account_key=? AND operational_active=1 LIMIT 1'
  ).bind(input.account).first<{client_id:number}>()
  if(!client)return {ok:false,error:'Client must be selected from the active registry'}
 }
 for(const [field,role] of [['atl','ATL'],['team_lead','TL']] as const){
  if(!Object.prototype.hasOwnProperty.call(input,field))continue
  if(input[field]===null)continue
  if(typeof input[field]!=='string'||!input[field])
   return {ok:false,error:'Select a verified active '+role+' employee'}
  const match=await db.prepare(
   'SELECT COUNT(*) AS n FROM org_people WHERE name=? AND role=? AND active=1'
  ).bind(input[field],role).first<{n:number}>()
  if(Number(match?.n)!==1)return {ok:false,error:'Select a unique active '+role+' employee'}
 }
 return {ok:true}
}
