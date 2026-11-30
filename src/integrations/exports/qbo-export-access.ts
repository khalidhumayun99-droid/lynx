/** Server-only export access. No owner/admin override and no role from the request.
 * This is the actor gate, not the row-scope predicate. The eventual data query
 * must also prove each record belongs to this TL's authorized SDR teams.
 */
import {currentLynxInsightsSession,type OtpEnv} from '../lynx-otp/gateway.ts'

export type QboExportEnv = OtpEnv & {LYNX_QBO_EXPORTS_ENABLED?:string}
export type QboExportActor = Readonly<{userId:number;role:'tl'}>

export async function authorizeQboExportActor(request:Request,env:QboExportEnv):Promise<QboExportActor|null>{
 if(env.LYNX_QBO_EXPORTS_ENABLED!=='true'||!env.injcoedb)return null
 try{
  // Existing verifier checks the real, revocable OTP session and its expiry.
  // The returned credential stays server-only.
  const hash=await currentLynxInsightsSession(request,env)
  if(!hash)return null
  const now=Date.now()
  const result=await env.injcoedb.prepare(
   "SELECT DISTINCT u.user_id AS user_id "+
   "FROM lynx_otp_sessions s "+
   "JOIN lynx_otp_identities i ON i.public_id=s.public_id "+
   "JOIN user_registry u ON u.slack_member_id=i.slack_member_id "+
   "JOIN org_people p ON p.member_id=i.slack_member_id "+
   "WHERE s.token_hash=? AND s.revoked_ms IS NULL "+
   "AND s.idle_expires_ms>? AND s.absolute_expires_ms>? "+
   "AND i.active=1 AND i.verified_at_utc IS NOT NULL "+
   "AND length(trim(i.verified_by))>0 "+
   "AND p.active=1 AND p.role='TL' AND p.team='SDR' "+
   "AND u.operational_active=1 AND u.primary_role_code='TL' "+
   "AND u.operational_team='SDR' LIMIT 2"
  ).bind(hash,now,now).all<{user_id:number}>()
  const rows=result.results??[]
  if(rows.length!==1||!Number.isSafeInteger(rows[0].user_id)||rows[0].user_id<=0)return null
  return {userId:rows[0].user_id,role:'tl'}
 }catch{return null}
}
