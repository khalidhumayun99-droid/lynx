/** MI07 permissions are explicit per scope; legacy MI03 roles grant nothing here. */
import {verifyAccessActor} from '../cqi/access-verify.ts'
import type {MarketIntelligenceEnv} from './authorization.ts'
export type SharedScope={visibility:'company_internal'}|{visibility:'client_private';clientId:'bremer'}
export type SharedPermission='read'|'case.write'|'case.review'|'source.submit'|'source.review'|'source.revoke'
export type SharedActor={userId:string;grants:{scopeKey:string;permissions:SharedPermission[]}[]}
export type SharedEnv=MarketIntelligenceEnv&{
 MI_SHARED_ENABLED?:string;MI_SHARED_WRITE_ENABLED?:string;MI_SHARED_POLICY_JSON?:string
}
export const isObject=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
export const PERMISSIONS:readonly SharedPermission[]=['read','case.write','case.review','source.submit','source.review','source.revoke']
export function sharedScopeKey(scope:unknown):string|null{
 if(!isObject(scope))return null
 const keys=Object.keys(scope).sort().join(',')
 if(keys==='visibility'&&scope.visibility==='company_internal')return 'company_internal'
 if(keys==='clientId,visibility'&&scope.visibility==='client_private'&&scope.clientId==='bremer')return 'client_private:bremer'
 return null
}
export async function authorizeSharedActor(request:Request,env:SharedEnv,scope:unknown,permission:SharedPermission):Promise<SharedActor|null>{
 const key=sharedScopeKey(scope)
 if(env.MI_SHARED_ENABLED!=='true'||!key||!PERMISSIONS.includes(permission))return null
 const verified=await verifyAccessActor(request,{CQI_ACCESS_TEAM_DOMAIN:env.MI_ACCESS_TEAM_DOMAIN,CQI_ACCESS_AUD:env.MI_ACCESS_AUD})
 if(!verified)return null
 try{
  if(typeof env.MI_SHARED_POLICY_JSON!=='string'||env.MI_SHARED_POLICY_JSON.length>16384)return null
  const root:unknown=JSON.parse(env.MI_SHARED_POLICY_JSON)
  if(!isObject(root)||root.version!=='mi-07/v1'||Object.keys(root).some(x=>!['version','actors'].includes(x))||!isObject(root.actors)||Object.keys(root.actors).length>50||!Object.hasOwn(root.actors,verified.userId))return null
  const entry=root.actors[verified.userId]
  if(!isObject(entry)||Object.keys(entry).join(',')!=='grants'||!Array.isArray(entry.grants)||entry.grants.length<1||entry.grants.length>2)return null
  const grants:SharedActor['grants']=[]
  for(const g of entry.grants){
   if(!isObject(g)||Object.keys(g).some(x=>!['scopeKey','permissions'].includes(x))||!['company_internal','client_private:bremer'].includes(String(g.scopeKey))||!Array.isArray(g.permissions)||g.permissions.length<1||g.permissions.length>6||new Set(g.permissions).size!==g.permissions.length||g.permissions.some(x=>!PERMISSIONS.includes(x))||grants.some(x=>x.scopeKey===g.scopeKey))return null
   grants.push({scopeKey:g.scopeKey as string,permissions:g.permissions as SharedPermission[]})
  }
  if(!grants.some(g=>g.scopeKey===key&&g.permissions.includes(permission)))return null
  return {userId:verified.userId,grants}
 }catch{return null}
}
