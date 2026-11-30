import {currentLynxInsightsSession,type OtpEnv} from '../lynx-otp/gateway.ts'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Cookie'}
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers})
const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v
// Fail closed if an older or broader analytics response is ever returned.
export function isAccountDashboardResponse(d:unknown,allowComparison=true):d is Record<string,unknown>{
 if(!d||typeof d!=='object'||Array.isArray(d))return false
 const x=d as Record<string,unknown>
 if(x.ok!==true||x.schema!=='CHUCK_COE_DASHBOARD/v2'||x.qboScope!=='assigned-accounts-only'||x.readOnly!==true||!Array.isArray(x.days)||x.days.length>93||!Array.isArray(x.members)||!Array.isArray(x.clients)||!Array.isArray(x.campaigns)||!x.totals||!x.accuracy)return false
 if(x.accountResearch!==undefined){
  if(!Array.isArray(x.accountResearch))return false
  const ids=new Set<number>()
  for(const row of x.accountResearch){
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['id','name','sheets','contacts','newContacts','domains','newDomains'].includes(k)))return false
   if(typeof row.id!=='number'||!Number.isSafeInteger(row.id)||row.id<1||ids.has(row.id)||typeof row.name!=='string')return false
   if(['sheets','contacts','newContacts','domains','newDomains'].some(k=>typeof row[k]!=='number'||!Number.isSafeInteger(row[k])||row[k]<0))return false
   ids.add(row.id)
  }
 }
 if(x.comparison!==undefined){
  if(!allowComparison||!isAccountDashboardResponse(x.comparison,false))return false
 }
 if(x.trends!==undefined){
  if(!x.trends||typeof x.trends!=='object'||Array.isArray(x.trends))return false
  const trends=x.trends as Record<string,unknown>
  if(Object.keys(trends).length!==3||!validDate(x.start)||!validDate(x.end))return false
  for(const k of ['daily','weekly','monthly']){
   const a=trends[k]
   if(!Array.isArray(a)||a.length<1||a.length>93)return false
   let expected=x.start
   for(const row of a){
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['start','end','sheets','contacts','newContacts','domains','newDomains','accountQbos','accounts','linkedWorkbooks'].includes(k)))return false
    if(!validDate(row.start)||!validDate(row.end)||row.start!==expected||row.end<row.start||row.end>x.end)return false
    if(['sheets','contacts','newContacts','domains','newDomains','accountQbos','accounts','linkedWorkbooks'].some(k=>typeof row[k]!=='number'||!Number.isSafeInteger(row[k])||row[k]<0))return false
    expected=new Date(Date.parse(row.end+'T00:00:00Z')+86400000).toISOString().slice(0,10)
   }
   if(a[a.length-1].end!==x.end)return false
  }
 }
 function allowed(v:unknown,path:string[]=[]):boolean{
  if(!v||typeof v!=='object')return true
  for(const [k,value] of Object.entries(v)){
   if(k==='comparison'){if(path.length!==0||!allowComparison)return false;continue}
   if(/qbo|trace|overlap|attribution|meeting|nda|rfq/i.test(k)){
    const root=path[0]
    const permitted=(k==='qboScope'&&path.length===0)||(k==='qbos'&&root==='definitions'&&path.length===1)||(k==='accountQbos'&&((root==='totals'&&path.length===1)||((root==='members'||root==='clients')&&path.length===2&&/^\d+$/.test(path[1]))||(root==='trends'&&path.length===3&&['daily','weekly','monthly'].includes(path[1])&&/^\d+$/.test(path[2]))))
    if(!permitted)return false
    if(k==='accountQbos'&&(typeof value!=='number'||!Number.isSafeInteger(value)||value<0))return false
   }
   if(!allowed(value,[...path,k]))return false
  }
  return true
 }
 return allowed(x)
}
// Recheck current COE team membership or an explicit Admin grant against live verified staff and session state.
// CHUCK performs the same check independently before reading any analytics.
export async function hasCoeDashboardAccess(env:OtpEnv,hash:string,now=Date.now()):Promise<boolean>{
 if(!/^[a-f0-9]{64}$/.test(hash)||!env.injcoedb?.prepare)return false
 try{
  const row=await env.injcoedb.prepare("SELECT 1 AS ok FROM lynx_otp_sessions s JOIN lynx_otp_identities i ON i.public_id=s.public_id JOIN org_people p ON p.member_id=i.slack_member_id JOIN user_registry u ON u.slack_member_id=i.slack_member_id WHERE s.token_hash=? AND s.revoked_ms IS NULL AND s.created_ms<=? AND s.idle_expires_ms>? AND s.absolute_expires_ms>? AND i.active=1 AND i.verified_at_utc IS NOT NULL AND length(trim(i.verified_by))>0 AND p.active=1 AND u.operational_active=1 AND u.user_id>0 AND p.role=u.primary_role_code AND p.team=u.operational_team AND p.role IN ('SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM') AND ((p.team='COE' AND p.role IN ('COE','COE_ATL','COE_TL')) OR EXISTS (SELECT 1 FROM lynx_otp_access_grants a WHERE a.public_id=i.public_id AND a.permission='lynx.admin' AND a.revoked_at_utc IS NULL)) LIMIT 1").bind(hash,now,now,now).first<{ok:number}>()
  return row?.ok===1
 }catch{return false}
}
export async function handleCoeDashboard(r:Request,env:OtpEnv):Promise<Response>{
 if(r.method!=='POST')return reply({ok:false,error:'Method not allowed'},405)
 const u=new URL(r.url)
 if(u.protocol!=='https:'||r.headers.get('Origin')!==u.origin||/^(cross-site|same-site|none)$/.test(r.headers.get('Sec-Fetch-Site')||''))return reply({ok:false,error:'Forbidden'},403)
 const sessionHash=await currentLynxInsightsSession(r,env)
 if(!sessionHash||!await hasCoeDashboardAccess(env,sessionHash))return reply({ok:false,error:'Verified COE team or administrator access required'},403)
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)return reply({ok:false,error:'Analytics unavailable'},503)
 let input:Record<string,unknown>
 try{
  const raw=await r.text();if(raw.length>400)throw Error()
  input=JSON.parse(raw)
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['start','end','ownerId','clientId','compareStart','compareEnd'].includes(k))||!validDate(input.start)||!validDate(input.end)||input.start>input.end||(Date.parse(input.end)-Date.parse(input.start))/86400000>=93||((input.compareStart!=null||input.compareEnd!=null)&&(!validDate(input.compareStart)||!validDate(input.compareEnd)||input.compareStart>input.compareEnd||(Date.parse(input.compareEnd)-Date.parse(input.compareStart))/86400000>=93))||[input.ownerId,input.clientId].some(v=>v!=null&&(typeof v!=='number'||!Number.isSafeInteger(v)||v<1)))throw Error()
 }catch{return reply({ok:false,error:'Invalid date range or filter'},400)}
 try{
  const res=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/private/coe/dashboard',{method:'POST',headers:{'Content-Type':'application/json','x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},body:JSON.stringify({...input,sessionHash,executive:true})}))
  if(res.status===400)return reply({ok:false,error:'Invalid reporting period'},400)
  if(res.status===403)return reply({ok:false,error:'Verified COE team or administrator access required'},403)
  if(!res.ok)return reply({ok:false,error:'Analytics unavailable'},503)
  const d=await res.json() as Record<string,unknown>
  if(!isAccountDashboardResponse(d)||!d.trends||d.start!==input.start||d.end!==input.end)return reply({ok:false,error:'Invalid analytics response'},503)
  if(input.compareStart!=null){const c=d.comparison as Record<string,unknown>|undefined;if(!c||!c.trends||c.start!==input.compareStart||c.end!==input.compareEnd)return reply({ok:false,error:'Invalid comparison response'},503)}else if(d.comparison!==undefined)return reply({ok:false,error:'Unexpected comparison response'},503)
  const matches=(v:Record<string,unknown>)=>{const f=v.filters as Record<string,unknown>|undefined;return f&&f.ownerId===(input.ownerId??null)&&f.clientId===(input.clientId??null)}
  if(!matches(d)||(d.comparison&&!matches(d.comparison as Record<string,unknown>)))return reply({ok:false,error:'Invalid analytics scope'},503)
  return reply(d)
 }catch{return reply({ok:false,error:'Analytics unavailable'},503)}
}
