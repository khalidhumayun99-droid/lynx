import {currentLynxInsightsSession,currentLynxPreviewOwner,type OtpEnv} from '../lynx-otp/gateway.ts'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Cookie'}
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers})
const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v
// Fail closed if an older or broader analytics response is ever returned.
export function isAccountDashboardResponse(d:unknown):d is Record<string,unknown>{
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
 function allowed(v:unknown,path:string[]=[]):boolean{
  if(!v||typeof v!=='object')return true
  for(const [k,value] of Object.entries(v)){
   if(/qbo|trace|overlap|attribution|meeting|nda|rfq/i.test(k)){
    const root=path[0]
    const permitted=(k==='qboScope'&&path.length===0)||(k==='qbos'&&root==='definitions'&&path.length===1)||(k==='accountQbos'&&((root==='totals'&&path.length===1)||((root==='members'||root==='clients')&&path.length===2&&/^\d+$/.test(path[1]))))
    if(!permitted)return false
    if(k==='accountQbos'&&(typeof value!=='number'||!Number.isSafeInteger(value)||value<0))return false
   }
   if(!allowed(value,[...path,k]))return false
  }
  return true
 }
 return allowed(x)
}
export async function handleCoeDashboard(r:Request,env:OtpEnv):Promise<Response>{
 if(r.method!=='POST')return reply({ok:false,error:'Method not allowed'},405)
 const u=new URL(r.url)
 if(u.protocol!=='https:'||r.headers.get('Origin')!==u.origin||/^(cross-site|same-site|none)$/.test(r.headers.get('Sec-Fetch-Site')||''))return reply({ok:false,error:'Forbidden'},403)
 if(!await currentLynxPreviewOwner(r,env))return reply({ok:false,error:'Verified owner access required'},403)
 const sessionHash=await currentLynxInsightsSession(r,env)
 if(!sessionHash)return reply({ok:false,error:'Sign in with Slack OTP'},401)
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)return reply({ok:false,error:'Analytics unavailable'},503)
 let input:Record<string,unknown>
 try{
  const raw=await r.text();if(raw.length>320)throw Error()
  input=JSON.parse(raw)
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['start','end','ownerId','clientId'].includes(k))||!validDate(input.start)||!validDate(input.end)||input.start>input.end||(Date.parse(input.end)-Date.parse(input.start))/86400000>=93||[input.ownerId,input.clientId].some(v=>v!=null&&(typeof v!=='number'||!Number.isSafeInteger(v)||v<1)))throw Error()
 }catch{return reply({ok:false,error:'Invalid date range or filter'},400)}
 try{
  const res=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/private/coe/dashboard',{method:'POST',headers:{'Content-Type':'application/json','x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},body:JSON.stringify({...input,sessionHash})}))
  if(res.status===400)return reply({ok:false,error:'Invalid reporting period'},400)
  if(res.status===403)return reply({ok:false,error:'Verified owner access required'},403)
  if(!res.ok)return reply({ok:false,error:'Analytics unavailable'},503)
  const d=await res.json() as Record<string,unknown>
  if(!isAccountDashboardResponse(d)||d.start!==input.start||d.end!==input.end)return reply({ok:false,error:'Invalid analytics response'},503)
  return reply(d)
 }catch{return reply({ok:false,error:'Analytics unavailable'},503)}
}
