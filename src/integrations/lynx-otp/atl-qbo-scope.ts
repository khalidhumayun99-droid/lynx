/** ATL correction authority is independent of pooled Slack approval rights.
 * Meetings are shared across active SDR ATLs; NDA/RFQ corrections remain
 * cluster scoped. A browser never chooses the actor or write predicate.
 */
export const ATL_QBO_FIELDS=Object.freeze([
 'company_name','prospect_name','prospect_email','job_title','phone_number',
 'source','material','volume','commodity_offered','specific_part','urgency',
 'call_summary'
] as const)
const fields=new Set<string>(ATL_QBO_FIELDS)
export function validAtlQboPatch(patch:unknown):boolean{
 if(!patch||typeof patch!=='object'||Array.isArray(patch))return false
 const entries=Object.entries(patch)
 return entries.length>0&&entries.length<=fields.size&&entries.every(([key,value])=>
  fields.has(key)&&(value===null||typeof value==='string'&&value.length<=(key==='call_summary'?4000:500)))
}
export function atlQboScopeSql(){
 // Meeting operations are shared by every active SDR ATL. NDA/RFQ corrections
 // retain the existing verified cluster policy. No actor/ownership fields are editable.
 return "EXISTS(SELECT 1 FROM user_registry manager JOIN org_people mp ON mp.member_id=manager.slack_member_id "+
  "WHERE manager.slack_member_id=? AND manager.operational_active=1 AND manager.primary_role_code='ATL' AND manager.operational_team='SDR' "+
  "AND mp.active=1 AND mp.role='ATL' AND mp.team='SDR' "+
  "AND ((qbo_records.record_type='Meeting' AND qbo_records.qbo='Meeting') OR "+
  "(qbo_records.record_type='NonMeeting' AND qbo_records.qbo IN ('NDA','RFQ') AND EXISTS(SELECT 1 FROM user_reporting_lines r "+
  "JOIN user_registry owner ON owner.user_id=r.user_id JOIN org_people op ON op.member_id=owner.slack_member_id "+
  "JOIN v_canonical_qbo_evidence e ON e.response_id=qbo_records.id "+
  "WHERE r.manager_user_id=manager.user_id AND r.relation_scope='SDR_ATL' AND r.effective_to_utc IS NULL AND r.evidence_status<>'CONFLICT_REVIEW' "+
  "AND owner.operational_active=1 AND owner.primary_role_code='SDR' AND owner.operational_team='SDR' AND op.active=1 AND op.role='SDR' AND op.team='SDR' "+
  "AND NOT EXISTS(SELECT 1 FROM user_reporting_lines x WHERE x.user_id=owner.user_id AND x.relation_scope='SDR_ATL' AND x.effective_to_utc IS NULL AND (x.manager_user_id<>manager.user_id OR x.evidence_status='CONFLICT_REVIEW')) "+
  "AND e.sdr_evidence<>'DUPLICATE_INTAKE_REFERENCE' AND (e.historically_recorded_sdr_user_id IS NULL OR e.historically_recorded_sdr_user_id=owner.user_id) "+
  "AND (qbo_records.workflow_sdr_member_id=owner.slack_member_id OR (trim(coalesce(qbo_records.workflow_sdr_member_id,''))='' AND coalesce(qbo_records.refresh_run_id,'')<>'CHUCK_SLACK' AND (e.historically_recorded_sdr_user_id=owner.user_id OR (e.current_email_candidate_user_id=owner.user_id AND EXISTS(SELECT 1 FROM sdr_reporting_mapping m WHERE m.sdr_member_id=owner.slack_member_id AND m.atl_member_id=manager.slack_member_id AND m.active=1 AND trim(coalesce(m.sdr_email,''))<>'' AND lower(trim(m.sdr_email))=lower(trim(qbo_records.email))))))) "+
  "AND (trim(coalesce(qbo_records.workflow_atl_member_id,''))='' OR qbo_records.workflow_atl_member_id=manager.slack_member_id))))) "+
  "AND lower(trim(coalesce(qbo_records.account,'')))<>'test manufacturing' AND lower(trim(coalesce(qbo_records.company_name,'')))<>'test' "+
  "AND NOT (coalesce(qbo_records.refresh_run_id,'')='CHUCK_SLACK' AND (trim(coalesce(qbo_records.workflow_source_channel_id,''))='' OR qbo_records.workflow_source_channel_id=? OR ?=''))"
}
export async function atlOwnsQbo(db:D1Database,id:string,actor:string,testChannel:string){
 if(!/^[1-9]\d{0,15}$/.test(id)||!Number.isSafeInteger(Number(id))||!/^[UW][A-Z0-9]{8,16}$/.test(actor))return false
 const row=await db.prepare('SELECT 1 allowed FROM qbo_records WHERE id=? AND '+atlQboScopeSql()).bind(id,actor,testChannel,testChannel).first<{allowed:number}>()
 return row?.allowed===1
}
