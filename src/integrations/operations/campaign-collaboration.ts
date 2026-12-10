import type {Brief} from './campaign-content.ts';
import {isPortfolioManager} from './campaign-core.ts';

export const CONTENT_CHECKPOINTS=['PLAN-01','PLAN-02','CONTENT-01','CONTENT-02'] as const;
export type ContentCheckpoint=typeof CONTENT_CHECKPOINTS[number];
export type BriefScope='objective'|'targeting'|'all';
export const TARGETING_KEYS=['products','industries','subIndustries','geographies','companyTypes','companySize','applications','buyerFunctions','designations','qualification','exclusions','clientInstructions','references'] as const satisfies readonly (keyof Brief)[];
const TARGETING=new Set<keyof Brief>(TARGETING_KEYS);
export type ContentRights={brief:boolean;objective:boolean;targeting:boolean;call:boolean;email:boolean};
export function ownsResponsibility(input:{actorId:number;role:string;ownerId:number|null;responsibility:unknown}){
 if(input.ownerId!==input.actorId||input.ownerId===null||input.role==='super_admin')return false;
 if(input.responsibility==='ATL')return input.role==='atl';
 if(input.responsibility==='COE')return ['coe','coe_atl','coe_tl'].includes(input.role);
 // OWNER is the historical creator/assigned PM record. No portfolio-wide override.
 return input.responsibility==='OWNER'&&['pm','apm','atl','tl','coe_atl','coe_tl'].includes(input.role);
}
export function contentRights(codes:ReadonlySet<string>,admin=false):ContentRights{
 const objective=admin||codes.has('PLAN-01'),targeting=admin||codes.has('PLAN-02');
 return {brief:objective||targeting,objective,targeting,call:admin||codes.has('CONTENT-02'),email:admin||codes.has('CONTENT-01')};
}
export function resolveBriefScope(rights:ContentRights,requested:unknown):BriefScope|null{
 const inferred:BriefScope=rights.objective&&rights.targeting?'all':rights.objective?'objective':'targeting';
 const scope=requested===undefined?inferred:requested;
 if(scope==='all'&&rights.objective&&rights.targeting||scope==='objective'&&rights.objective||scope==='targeting'&&rights.targeting)return scope;
 return null;
}
export function respectsBriefScope(previous:Brief,next:Brief,scope:BriefScope){
 if(scope==='all')return true;
 return (Object.keys(next) as (keyof Brief)[]).every(k=>(scope==='targeting')===TARGETING.has(k)||JSON.stringify(previous[k])===JSON.stringify(next[k]));
}
export function checkpointCodes(kind:'BRIEF'|'CALL_PLAYBOOK'|'EMAIL_SEQUENCE',scope:BriefScope|null,publish:boolean):ContentCheckpoint[]{
 if(kind==='BRIEF')return scope==='all'?['PLAN-01','PLAN-02']:scope==='objective'?['PLAN-01']:scope==='targeting'?['PLAN-02']:[];
 return publish?[kind==='CALL_PLAYBOOK'?'CONTENT-02':'CONTENT-01']:[];
}

/** AM is represented by the verified PM role in the directory. PLAN-02 is
 * the sole shared checkpoint. A current canonical client PM assignment takes
 * precedence; if none exists, only the unique recorded strategy owner may
 * act as AM. Never derive write authority from portfolio visibility or creator. */
export function sharedTargetingPmGuard(input:{actorId:number;role:string;taskId:string;campaignId:string;clientId:number;taskVersion:number;taskCode:string;responsibility:unknown}){
 if(input.role!=='pm'||input.taskCode!=='PLAN-02'||input.responsibility!=='ATL')return null;
 const {actorId,taskId,campaignId,clientId,taskVersion}=input;
 const scope="a.client_id=? AND a.responsibility='PM' AND a.effective_to_utc IS NULL";
 const taskScope="t.campaign_id=? AND t.client_id=? AND t.record_type='TASK' AND json_extract(t.payload_json,'$.taskCode')=";
 const sql="EXISTS(SELECT 1 FROM user_registry WHERE user_id=? AND operational_active=1 AND primary_role_code='PM')"+
  " AND EXISTS(SELECT 1 FROM campaign_records t WHERE "+taskScope+"'PLAN-02' AND t.record_id=? AND t.record_version=? AND json_extract(t.payload_json,'$.responsibility')='ATL')"+
  " AND (SELECT COUNT(*) FROM campaign_records t WHERE "+taskScope+"'PLAN-02')=1"+
  " AND ((SELECT CASE WHEN COUNT(DISTINCT a.user_id)=1 AND MIN(a.user_id)=? AND SUM(CASE WHEN a.evidence_status IS NULL OR a.evidence_status='CONFLICT_REVIEW' OR coalesce(u.operational_active,0)<>1 OR coalesce(u.primary_role_code,'')<>'PM' THEN 1 ELSE 0 END)=0 THEN 1 ELSE 0 END FROM v_client_team_assignment_rows a LEFT JOIN user_registry u ON u.user_id=a.user_id WHERE "+scope+")=1"+
  " OR (NOT EXISTS(SELECT 1 FROM v_client_team_assignment_rows a WHERE "+scope+")"+
  " AND (SELECT COUNT(*) FROM campaign_records t WHERE "+taskScope+"'PLAN-01')=1"+
  " AND EXISTS(SELECT 1 FROM campaign_records t WHERE "+taskScope+"'PLAN-01' AND t.owner_user_id=? AND json_extract(t.payload_json,'$.responsibility')='OWNER')))";
 return {sql,args:[actorId,campaignId,clientId,taskId,taskVersion,campaignId,clientId,actorId,clientId,clientId,campaignId,clientId,campaignId,clientId,actorId]};
}

/** Existing portfolio grants stay unchanged. SDR and APM collaboration is
 * limited to active canonical client assignments; an SDR may inherit the
 * verified current ATL's client scope, never another cluster's portfolio. */
export function isCampaignCollaborator(role:string){return ['pm','atl','tl','apm','sdr'].includes(role)}
export function collaboratorClientPredicate(actor:{user_id:number;role:string}):{sql:string;args:number[]}{
 if(isPortfolioManager(actor.role))return {sql:'1=1',args:[]};
 const current="a.client_id=c.client_id AND a.effective_to_utc IS NULL AND a.evidence_status<>'CONFLICT_REVIEW'";
 const unique=" AND NOT EXISTS(SELECT 1 FROM v_client_team_assignment_rows x WHERE x.client_id=a.client_id AND x.responsibility=a.responsibility AND x.effective_to_utc IS NULL AND (x.user_id<>a.user_id OR x.evidence_status IS NULL OR x.evidence_status='CONFLICT_REVIEW'))";
 if(actor.role==='apm')return {sql:"EXISTS(SELECT 1 FROM v_client_team_assignment_rows a WHERE "+current+" AND a.responsibility='APM' AND a.user_id=?"+unique+")",args:[actor.user_id]};
 if(actor.role!=='sdr')return {sql:'0=1',args:[]};
 const line="l.user_id=? AND l.relation_scope='SDR_ATL' AND l.effective_to_utc IS NULL AND l.evidence_status<>'CONFLICT_REVIEW' AND l.manager_user_id=a.user_id";
 return {sql:"EXISTS(SELECT 1 FROM v_client_team_assignment_rows a WHERE "+current+" AND ((a.responsibility='SDR' AND a.user_id=?) OR (a.responsibility='ATL' AND EXISTS(SELECT 1 FROM user_reporting_lines l JOIN user_registry m ON m.user_id=l.manager_user_id AND m.operational_active=1 AND m.primary_role_code='ATL' WHERE "+line+" AND NOT EXISTS(SELECT 1 FROM user_reporting_lines x WHERE x.user_id=l.user_id AND x.relation_scope='SDR_ATL' AND x.effective_to_utc IS NULL AND (x.manager_user_id<>l.manager_user_id OR x.evidence_status IS NULL OR x.evidence_status='CONFLICT_REVIEW')))))"+unique+")",args:[actor.user_id,actor.user_id]};
}
export function campaignCollaboratorGuard(actor:{user_id:number;role:string},clientId:number):{sql:string;args:(string|number)[]}{
 const scope=collaboratorClientPredicate(actor);
 return {sql:"EXISTS(SELECT 1 FROM user_registry u WHERE u.user_id=? AND u.operational_active=1 AND u.primary_role_code=?) AND EXISTS(SELECT 1 FROM client_registry c WHERE c.client_id=? AND c.operational_active=1 AND ("+scope.sql+"))",args:[actor.user_id,actor.role.toUpperCase(),clientId,...scope.args]};
}
export function sharedCampaignTaskGuard(actor:{user_id:number;role:string},input:{campaignId:string;clientId:number;taskId:string;taskVersion:number;taskCode:string;responsibility:'OWNER'|'ATL'}){
 if(!isCampaignCollaborator(actor.role)||!['OWNER','ATL'].includes(input.responsibility))return null;
 const scope=campaignCollaboratorGuard(actor,input.clientId);
 return {sql:scope.sql+" AND EXISTS(SELECT 1 FROM campaign_records c WHERE c.record_id=? AND c.record_type='CAMPAIGN' AND c.client_id=? AND c.status NOT IN ('CLOSED','ARCHIVED') AND coalesce(json_extract(c.payload_json,'$.simulation'),0)=0) AND EXISTS(SELECT 1 FROM campaign_records t WHERE t.record_id=? AND t.campaign_id=? AND t.client_id=? AND t.record_type='TASK' AND t.record_version=? AND json_extract(t.payload_json,'$.taskCode')=? AND json_extract(t.payload_json,'$.responsibility')=?) AND (SELECT COUNT(*) FROM campaign_records t WHERE t.campaign_id=? AND t.client_id=? AND t.record_type='TASK' AND json_extract(t.payload_json,'$.taskCode')=?)=1",args:[...scope.args,input.campaignId,input.clientId,input.taskId,input.campaignId,input.clientId,input.taskVersion,input.taskCode,input.responsibility,input.campaignId,input.clientId,input.taskCode]};
}
