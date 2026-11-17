/**
 * CHUCK Championship Step 02 — authenticated LYNX self-context.
 * Only the LYNX server supplies publicId and Slack memberId after an active,
 * nonexpired OTP session. Never accept role/identity from browser parameters.
 */
export type ChampionshipContextEnv={
 LYNX_CHAMPIONSHIP_IDENTITY_ENABLED?:string
 CHUCK_DATA_ENGINE?:Fetcher
 CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
}
type Result={status:number;body:Record<string,unknown>}
const VALID_ROLE=new Set(['SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM'])
export async function readChampionshipContext(
 env:ChampionshipContextEnv,session:{publicId:string;slackMemberId:string}
):Promise<Result>{
 if(env.LYNX_CHAMPIONSHIP_IDENTITY_ENABLED!=='true')
  return {status:404,body:{ok:false,error:'Not found'}}
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||
    env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return {status:503,body:{ok:false,error:'Championship identity service unavailable'}}
 try{
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(
   new Request('https://chuck-data-engine.internal/v1/private/championship/identity',{
    method:'POST',headers:{
     'Content-Type':'application/json',
     'x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN
    },
    body:JSON.stringify({publicId:session.publicId,slackMemberId:session.slackMemberId})
   })
  )
  if(upstream.status===403)return {
   status:403,body:{ok:false,error:'Verified organization identity required'}
  }
  if(!upstream.ok)return {
   status:503,body:{ok:false,error:'Championship identity service unavailable'}
  }
  const raw:unknown=await upstream.json()
  if(!raw||typeof raw!=='object'||Array.isArray(raw))
   throw Error('Malformed identity response')
  const data=raw as Record<string,unknown>
  if(data.ok!==true||data.readOnly!==true||
    data.memberId!==session.slackMemberId||
    !VALID_ROLE.has(String(data.role))||
    !['NONE','ADMIN','SUPER_ADMIN'].includes(String(data.adminRole))||
    typeof data.team!=='string'||!['SDR','COE','APM'].includes(data.team))
    throw Error('Unauthorized identity response')
  return {status:200,body:{
   ok:true,readOnly:true,memberId:data.memberId,
   operationalRole:data.role,administrativeRole:data.adminRole,
   team:data.team
  }}
 }catch{
  return {status:503,body:{ok:false,error:'Championship identity service unavailable'}}
 }
}
