/**
 * MI-03: server-only Cloudflare Access actor authorization for private LYNX reads.
 * Never accept browser-supplied identity, role, client authorization, or email.
 * Reuses the existing CQI RS256 JWKS verifier WITHOUT sharing CQI config/audience.
 * A valid Access JWT alone is NOT permission: an explicit versioned actor policy is required.
 */
import { verifyAccessActor } from '../cqi/access-verify.ts'

export type WorkspaceScope = {
  visibility: 'client_private'
  clientId: 'bremer'
}
export type WorkspaceOperation = 'read' | 'write'
export type AuthorizedWorkspaceActor = {
  userId: string
  roles: ('reader' | 'reviewer' | 'writer')[]
  clientIds: string[]
  policyVersion: 'mi-03/v1'
}
export type MarketIntelligenceEnv = {
  MI_PRIVATE_ENABLED?: string
  MI_WORKSPACE_WRITE_ENABLED?: string
  MI_ACCESS_TEAM_DOMAIN?: string
  MI_ACCESS_AUD?: string
  MI_ACCESS_POLICY_JSON?: string
  CHUCK_LYNX_READ_TOKEN?: string
  CHUCK_LYNX_WRITE_TOKEN?: string
  CHUCK_DATA_ENGINE?: Fetcher
}

const SUBJECT=/^U_[0-9a-f]{32}$/
const ALLOWED_ROLES=new Set(['reader','reviewer','writer'])
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const own=(x:Record<string,unknown>,k:string)=>Object.prototype.hasOwnProperty.call(x,k)

function actorPolicy(env:MarketIntelligenceEnv,userId:string):{
  roles:AuthorizedWorkspaceActor['roles'];clientIds:string[]
}|null{
  const text=env.MI_ACCESS_POLICY_JSON
  if(typeof text!=='string'||text.length<24||text.length>8192)return null
  try{
    const root:unknown=JSON.parse(text)
    if(!obj(root)||root.version!=='mi-03/v1'||!obj(root.actors)||
       Object.keys(root).some(k=>!['version','actors'].includes(k))||
       Object.keys(root.actors).length>50||!own(root.actors,userId))return null
    const actor=root.actors[userId]
    if(!obj(actor)||Object.keys(actor).some(k=>!['roles','clientIds'].includes(k))||
       !Array.isArray(actor.roles)||actor.roles.length<1||actor.roles.length>3||
       !Array.isArray(actor.clientIds)||actor.clientIds.length<1||actor.clientIds.length>8||
       actor.roles.some(x=>typeof x!=='string'||!ALLOWED_ROLES.has(x))||
       new Set(actor.roles).size!==actor.roles.length||
       actor.clientIds.some(x=>typeof x!=='string'||x!=='bremer')||
       new Set(actor.clientIds).size!==actor.clientIds.length)return null
    return {roles:actor.roles as AuthorizedWorkspaceActor['roles'],
      clientIds:actor.clientIds as string[]}
  }catch{return null}
}

export async function authorizeWorkspaceActor(
  request:Request,env:MarketIntelligenceEnv,operation:WorkspaceOperation,
  scope:WorkspaceScope
):Promise<AuthorizedWorkspaceActor|null>{
  if(env.MI_PRIVATE_ENABLED!=='true'||!scope||scope.visibility!=='client_private'||
     scope.clientId!=='bremer'||(operation!=='read'&&operation!=='write'))return null
  // Only a verified signed Access JWT is authoritative. CQI's principal
  // identifier deliberately excludes email and does not cross to CHUCK.
  const p=await verifyAccessActor(request,{
    CQI_ACCESS_TEAM_DOMAIN:env.MI_ACCESS_TEAM_DOMAIN,
    CQI_ACCESS_AUD:env.MI_ACCESS_AUD,
  })
  if(!p||!SUBJECT.test(p.userId))return null
  const policy=actorPolicy(env,p.userId)
  if(!policy||!policy.clientIds.includes(scope.clientId))return null
  const canRead=policy.roles.includes('reader')||policy.roles.includes('reviewer')
  const canWrite=policy.roles.includes('writer')
  if((operation==='read'&&!canRead)||(operation==='write'&&!canWrite))return null
  return {userId:p.userId,...policy,policyVersion:'mi-03/v1'}
}

/**
 * Reserved for Step 6. Authorization is necessary but never sufficient:
 * no public mutation route is registered in MI-03 and no write token is sent.
 * Independent write credential, same-origin and double-submit CSRF checks
 * are mandatory before any future mutator can be wired to this helper.
 */
export async function authorizeWorkspaceWriteRequest(
  request:Request,env:MarketIntelligenceEnv,
  scope:WorkspaceScope={visibility:'client_private',clientId:'bremer'}
):Promise<boolean>{
  if(env.MI_WORKSPACE_WRITE_ENABLED!=='true'||request.method!=='POST'||
     typeof env.CHUCK_LYNX_WRITE_TOKEN!=='string'||
     env.CHUCK_LYNX_WRITE_TOKEN.length<32||env.CHUCK_LYNX_WRITE_TOKEN.length>256||
     env.CHUCK_LYNX_WRITE_TOKEN===env.CHUCK_LYNX_READ_TOKEN)return false
  const origin=new URL(request.url).origin
  if(request.headers.get('Origin')!==origin)return false
  const site=request.headers.get('Sec-Fetch-Site')
  if(site&&site!=='same-origin')return false
  const provided=request.headers.get('x-mi-csrf-token')
  if(!provided||provided.length<32||provided.length>128||
     !/^[A-Za-z0-9_-]+$/.test(provided))return false
  const rawCookie=request.headers.get('Cookie')||''
  const cookies=rawCookie.split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mi-csrf='))
  if(cookies.length!==1||cookies[0].slice('__Host-mi-csrf='.length)!==provided)return false
  return Boolean(await authorizeWorkspaceActor(request,env,'write',scope))
}