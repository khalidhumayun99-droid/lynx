/** Production Insights gateway. Only the existing verified LYNX identity
 * session can authorize private reads. Password cookies and browser-supplied
 * identity/scope are never accepted, including legacy clients. */
import {currentLynxInsightsSession,type OtpEnv} from '../lynx-otp/gateway.ts'
export type IdentityInsightsEnv=OtpEnv&{CHUCK_INSIGHTS_ENABLED?:string}
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Cookie'}
const response=(value:unknown,status=200)=>Response.json(value,{status,headers})
const date=(s:unknown):s is string=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false
 const d=new Date(s+'T00:00:00Z')
 return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s
}
function originAllowed(r:Request){
 const u=new URL(r.url)
 return u.protocol==='https:'&&r.headers.get('Origin')===u.origin&&!r.headers.get('Sec-Fetch-Site')?.match(/^(cross-site|same-site|none)$/)
}
function validInput(x:unknown,mode:'snapshot'|'record'):x is Record<string,string>{
 if(!x||typeof x!=='object'||Array.isArray(x))return false
 const o=x as Record<string,unknown>
 if(mode==='record')return Object.keys(o).length===1&&typeof o.id==='string'&&o.id.length>0&&o.id.length<=120
 return Object.keys(o).length===3&&['start','end','asOf'].every(k=>Object.hasOwn(o,k))&&date(o.start)&&date(o.end)&&date(o.asOf)&&
  o.start<=o.end&&o.end<=o.asOf&&(Date.parse(o.end)-Date.parse(o.start))/86400000<=731
}
export async function handleIdentityInsightsGateway(request:Request,env:IdentityInsightsEnv,{now=Date.now()}={}):Promise<Response>{
 const path=new URL(request.url).pathname
 if(env.CHUCK_INSIGHTS_ENABLED!=='true')return response({ok:false,error:'Insights unavailable'},404)
 if(['/api/chuck-insights/login','/api/chuck-insights/logout'].includes(path))
  return response({ok:false,error:'Workspace passwords are retired. Use your LYNX Slack OTP session.'},410)
 const mode=path==='/api/chuck-insights/session'?'access':path==='/api/chuck-insights/snapshot'?'snapshot':path==='/api/chuck-insights/record'?'record':null
 if(!mode)return response({ok:false,error:'Not found'},404)
 if(request.method!==(mode==='access'?'GET':'POST'))return response({ok:false,error:'Method not allowed'},405)
 if(mode!=='access'&&!originAllowed(request))return response({ok:false,error:'Forbidden'},403)
 const sessionHash=await currentLynxInsightsSession(request,env,now)
 if(!sessionHash)return response({ok:false,error:'Sign in to LYNX with Slack OTP'},401)
 if(!env.CHUCK_DATA_ENGINE?.fetch||typeof env.CHUCK_INSIGHTS_INTERNAL_TOKEN!=='string'||env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return response({ok:false,error:'CHUCK reader unavailable'},503)
 let input:Record<string,string>={}
 if(mode!=='access'){
  try{
   if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))throw Error('Expected JSON')
   const raw=await request.text()
   if(raw.length>512)throw Error('Too large')
   const value:unknown=JSON.parse(raw)
   if(!validInput(value,mode))throw Error('Invalid payload')
   input=value
  }catch{return response({ok:false,error:'Invalid request'},400)}
 }
 try{
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/private/qbo-insights',{
   method:'POST',headers:{'Content-Type':'application/json','x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
   body:JSON.stringify({mode,sessionHash,...input})}))
  if(upstream.status===403)return response({ok:false,error:'Your LYNX identity does not have private Insights access'},403)
  if(upstream.status===404&&mode==='record')return response({ok:false,error:'Record not available in your scope'},404)
  if(upstream.status!==200)return response({ok:false,error:'CHUCK reader unavailable'},503)
  const raw=await upstream.json() as Record<string,unknown>
  if(!raw||raw.ok!==true)return response({ok:false,error:'CHUCK response invalid'},503)
  if(mode==='access'){
   if(!['admin','atl','tl'].includes(String(raw.role))||!Array.isArray(raw.ownAtls))return response({ok:false,error:'CHUCK scope invalid'},503)
   return response({ok:true,role:raw.role,ownAtl:raw.ownAtl??null,ownAtls:raw.ownAtls})
  }
  if(mode==='snapshot'&&(raw.schema!=='CHUCK_QBO_INSIGHTS/v1'||!Array.isArray(raw.records)||raw.records.length>15000||!Array.isArray(raw.people)||!Array.isArray(raw.crossClusters)))
   return response({ok:false,error:'CHUCK response invalid'},503)
  if(mode==='record'&&(!raw.record||typeof raw.record!=='object'))return response({ok:false,error:'CHUCK response invalid'},503)
  return response(raw)
 }catch{return response({ok:false,error:'CHUCK Insights unavailable'},503)}
}
