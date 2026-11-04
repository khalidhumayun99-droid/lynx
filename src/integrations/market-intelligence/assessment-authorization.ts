/** MI08 grants are independent of all prior role and policy versions. */
import {verifyAccessActor} from '../cqi/access-verify.ts'
import {isObject,sharedScopeKey} from './shared-authorization.ts'
import type {MarketIntelligenceEnv} from './authorization.ts'
export type AssessmentPermission='read'|'context.write'|'context.review'|'capability.write'|'capability.review'|'assessment.run'|'assessment.review'
export const ASSESSMENT_PERMISSIONS:readonly AssessmentPermission[]=['read','context.write','context.review','capability.write','capability.review','assessment.run','assessment.review']
export type AssessmentGrant={scopeKey:string;permissions:AssessmentPermission[]}
export type AssessmentActor={userId:string;assessmentGrants:AssessmentGrant[]}
export type AssessmentEnv=MarketIntelligenceEnv&{
 MI_ASSESSMENT_ENABLED?:string;MI_ASSESSMENT_WRITE_ENABLED?:string;MI_ASSESSMENT_POLICY_JSON?:string
}
export async function authorizeAssessmentActor(request:Request,env:AssessmentEnv,scope:unknown,permission:AssessmentPermission):Promise<AssessmentActor|null>{
 const key=sharedScopeKey(scope)
 if(env.MI_ASSESSMENT_ENABLED!=='true'||!key||!ASSESSMENT_PERMISSIONS.includes(permission))return null
 const verified=await verifyAccessActor(request,{CQI_ACCESS_TEAM_DOMAIN:env.MI_ACCESS_TEAM_DOMAIN,CQI_ACCESS_AUD:env.MI_ACCESS_AUD})
 if(!verified)return null
 try{
  if(typeof env.MI_ASSESSMENT_POLICY_JSON!=='string'||env.MI_ASSESSMENT_POLICY_JSON.length>16384)return null
  const p:unknown=JSON.parse(env.MI_ASSESSMENT_POLICY_JSON)
  if(!isObject(p)||p.version!=='mi-08/v1'||Object.keys(p).some(x=>!['version','actors'].includes(x))||!isObject(p.actors)||Object.keys(p.actors).length>50||!Object.hasOwn(p.actors,verified.userId))return null
  const entry=p.actors[verified.userId]
  if(!isObject(entry)||Object.keys(entry).join(',')!=='grants'||!Array.isArray(entry.grants)||entry.grants.length<1||entry.grants.length>2)return null
  const grants:AssessmentGrant[]=[]
  for(const g of entry.grants){
   if(!isObject(g)||Object.keys(g).sort().join(',')!=='permissions,scopeKey'||!['company_internal','client_private:bremer'].includes(String(g.scopeKey))||!Array.isArray(g.permissions)||g.permissions.length<1||g.permissions.length>7||new Set(g.permissions).size!==g.permissions.length||g.permissions.some(x=>!ASSESSMENT_PERMISSIONS.includes(x))||grants.some(x=>x.scopeKey===g.scopeKey))return null
   grants.push({scopeKey:g.scopeKey as string,permissions:g.permissions as AssessmentPermission[]})
  }
  if(!grants.some(g=>g.scopeKey===key&&g.permissions.includes('read')&&g.permissions.includes(permission)))return null
  return {userId:verified.userId,assessmentGrants:grants}
 }catch{return null}
}
