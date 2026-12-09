import type {Brief} from './campaign-content.ts';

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
