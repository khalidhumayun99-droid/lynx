/**
 * Standalone SDR Insights design review Worker.
 * No D1/service/R2/KV bindings; no public business API; fictional frontend fixtures.
 * The production lynx Worker is NEVER touched by this preview.
 */
type Env={ASSETS:{fetch(request:Request):Promise<Response>}}
const response=(status:number,message:string)=>Response.json(
 {ok:false,error:message},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}
)
function allowed(path:string){
 if(path==='/' || path==='/SDR' || path==='/SDRChat' || path==='/ATLClusters')return true
 if(/^\/Insights(?:\/(?:sdrs|sdr\/demo-[a-z0-9-]+|clusters|meetings|compare|pace|clients|client\/[A-Za-z0-9%_.-]+))?\/?$/.test(path))return true
 if(/^\/assets\/[a-zA-Z0-9_./-]+$/.test(path)&&!path.includes('..'))return true
 if(/^\/(?:favicon\.ico|icon(?:-light-32x32|-dark-32x32)?\.(?:svg|png)|apple-icon\.png)$/.test(path))return true
 return false
}
const worker={
 async fetch(request:Request,env:Env):Promise<Response>{
  const path=new URL(request.url).pathname
  if(request.method!=='GET'&&request.method!=='HEAD')return response(405,'SDR Insights design preview is read-only.')
  if(!allowed(path))return response(404,'This demo includes SDR Insights only; no client or private API access.')
  const result=await env.ASSETS.fetch(request)
  if(path==='/'||path==='/SDR'||path.startsWith('/Insights')||path==='/SDRChat'||path==='/ATLClusters'){
   const headers=new Headers(result.headers)
   headers.set('Cache-Control','no-store')
   headers.set('X-Preview-Data','fictional-only')
   return new Response(result.body,{status:result.status,statusText:result.statusText,headers})
  }
  return result
 }
}
export default worker
