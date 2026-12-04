/** Server-only export access. No identity or scope from the request.
 * The admin overlay is export-only: both Admin and Super Admin use
 * their existing live lynx.admin grant. The export query still proves each
 * row is visible to at least one active SDR TL. The explicitly authorized SDR
 * ATL role may export all nonarchived QBO rows. No mutation privileges.
 */
import {currentLynxInsightsSession,type OtpEnv} from '../lynx-otp/gateway.ts'

export type QboExportEnv = OtpEnv & {LYNX_QBO_EXPORTS_ENABLED?:string}
export type QboExportActor = Readonly<{userId:number;role:'tl'|'atl'}|{publicId:string;role:'admin'}>

export async function authorizeQboExportActor(request:Request,env:QboExportEnv):Promise<QboExportActor|null>{
 if(env.LYNX_QBO_EXPORTS_ENABLED!=='true'||!env.injcoedb)return null
 try{
  // Existing verifier checks the real, revocable OTP session and its expiry.
  // The returned credential stays server-only.
  const hash=await currentLynxInsightsSession(request,env)
  if(!hash)return null
  const now=Date.now()
  // An actual verified SDR ATL has organization-wide export authority, even
  // when the same identity also holds a separate Admin grant.
  let managerActor:QboExportActor|null=null
  try{
  const result=await env.injcoedb.prepare(
   "SELECT DISTINCT u.user_id AS user_id,u.primary_role_code AS role "+
   "FROM lynx_otp_sessions s "+
   "JOIN lynx_otp_identities i ON i.public_id=s.public_id "+
   "JOIN user_registry u ON u.slack_member_id=i.slack_member_id "+
   "JOIN org_people p ON p.member_id=i.slack_member_id "+
   "WHERE s.token_hash=? AND s.revoked_ms IS NULL "+
   "AND s.idle_expires_ms>? AND s.absolute_expires_ms>? "+
   "AND i.active=1 AND i.verified_at_utc IS NOT NULL "+
   "AND length(trim(i.verified_by))>0 "+
   "AND p.active=1 AND p.role IN ('TL','ATL') AND p.team='SDR' "+
   "AND u.operational_active=1 AND u.primary_role_code=p.role "+
   "AND u.operational_team='SDR' LIMIT 2"
  ).bind(hash,now,now).all<{user_id:number;role:string}>()
  const rows=result.results??[]
  if(result.success!==false&&rows.length===1&&Number.isSafeInteger(rows[0].user_id)&&rows[0].user_id>0){
   const role=rows[0].role
   if(role==='ATL')return {userId:rows[0].user_id,role:'atl'}
   if(role==='TL')managerActor={userId:rows[0].user_id,role:'tl'}
  }
  }catch{/* A missing manager lookup cannot grant ATL access. */}
  // Super Admin already requires an active lynx.admin grant. Neither a
  // management read-only overlay nor a browser-selected role grants export.
  try{
   const admin=await env.injcoedb.prepare(
    "SELECT DISTINCT i.public_id AS public_id "+
    "FROM lynx_otp_sessions s "+
    "JOIN lynx_otp_identities i ON i.public_id=s.public_id "+
    "JOIN lynx_otp_access_grants a ON a.public_id=i.public_id "+
    "JOIN org_people p ON p.member_id=i.slack_member_id "+
    "WHERE s.token_hash=? AND s.revoked_ms IS NULL "+
    "AND s.idle_expires_ms>? AND s.absolute_expires_ms>? "+
    "AND i.active=1 AND i.verified_at_utc IS NOT NULL "+
    "AND length(trim(i.verified_by))>0 AND p.active=1 "+
    "AND a.permission='lynx.admin' AND a.revoked_at_utc IS NULL "+
    "AND (i.role<>'management' OR p.role IN ('COE','COE_ATL','COE_TL','APM','PM')) LIMIT 2"
   ).bind(hash,now,now).all<{public_id:string}>()
   if(admin.success&&Array.isArray(admin.results)){
    if(admin.results.length>1)return null
    if(admin.results.length===1&&typeof admin.results[0].public_id==='string'&&admin.results[0].public_id.trim())
     return {publicId:admin.results[0].public_id,role:'admin'}
   }
  }catch{/* No grant lookup means no admin access; ordinary SDR manager gate is independent. */}
  return managerActor
 }catch{return null}
}
