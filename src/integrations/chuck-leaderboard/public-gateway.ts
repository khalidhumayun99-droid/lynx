/**
 * PUBLIC, aggregate-only gateway to the CHUCK Data Engine service binding.
 * This path has NO database binding use, session cookies or client records.
 */
export interface PublicLeaderboardEnv{
 CHUCK_DATA_ENGINE?:{fetch(request:Request):Promise<Response>}
 CHUCK_PUBLIC_QBO_RATE_LIMITER?:{limit(input:{key:string}):Promise<{success:boolean}>}
}
const headers={'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}
const fail=(status:number)=>Response.json({ok:false,error:status===429?'Too many requests':'Leaderboard unavailable'},{
 status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
function integer(x:unknown){return typeof x==='number'&&Number.isSafeInteger(x)&&x>=0}
function named(x:unknown):x is string{
 return typeof x==='string'&&x.length>0&&x.length<=100&&!x.includes('@')&&!/[\x00-\x1f]/.test(x)
}
function counts(x:any){
 if(!x||!integer(x.total)||!integer(x.meetings)||!integer(x.ndas)||!integer(x.rfqs))throw Error('Invalid totals')
 return {total:x.total,meetings:x.meetings,ndas:x.ndas,rfqs:x.rfqs}
}
function rows(x:any,type:'atl'|'sdr'){
 if(!Array.isArray(x)||x.length>500)throw Error('Invalid leaderboard rows')
 return x.map((r:any)=>{
  if(!r||!named(r.name)||!integer(r.rank)||r.rank<1||
   !integer(r.qbos)||!integer(r.meetings)||!integer(r.ndas)||!integer(r.rfqs))
   throw Error('Invalid rank')
  const values={rank:r.rank,name:r.name,qbos:r.qbos,meetings:r.meetings,ndas:r.ndas,rfqs:r.rfqs}
  if(type==='atl'){
   const active=r.activeSdrs===null?null:integer(r.activeSdrs)?r.activeSdrs:null
   const perActive=r.perActiveSdr===null?null:typeof r.perActiveSdr==='number'&&Number.isFinite(r.perActiveSdr)&&r.perActiveSdr>=0?r.perActiveSdr:null
   return {...values,activeSdrs:active,perActiveSdr:perActive}
  }
  return {...values,sourceAtl:named(r.sourceAtl)?r.sourceAtl:null}
 })
}
function projection(raw:any){
 if(!raw||raw.ok!==true||raw.schema!=='CHUCK_QBO_PUBLIC_LEADERBOARD/v1'||
   typeof raw.asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(raw.asOf)||
   typeof raw.month!=='string'||!/^\d{4}-\d{2}$/.test(raw.month))
  throw Error('Invalid public contract')
 const pace=raw.pace||{},refresh=raw.refresh||{},mapping=raw.mapping||{}
 if(!integer(mapping.unattributedAtlQbos)||!integer(mapping.unmappedSdrQbos)||
   !integer(pace.workingDaysElapsed)||!integer(pace.workingDaysInMonth)||
   (pace.perWorkingDay!==null&&!(typeof pace.perWorkingDay==='number'&&Number.isFinite(pace.perWorkingDay)&&pace.perWorkingDay>=0))||
   (pace.projectedMonthEnd!==null&&!integer(pace.projectedMonthEnd)))throw Error('Invalid public metrics')
 const dateVal=(x:unknown)=>typeof x==='string'&&x.length<=40?x:null
 const refreshReady=refresh.forecastReady===true,paceReady=pace.forecastReady===true
 return {
  ok:true,schema:'CHUCK_QBO_PUBLIC_LEADERBOARD/v1',asOf:raw.asOf,month:raw.month,
  mtd:counts(raw.mtd),
  previousMonth:{month:dateVal(raw.previousMonth?.month),...counts(raw.previousMonth)},
  last7:counts(raw.last7),preceding7:counts(raw.preceding7),
  mapping:{unattributedAtlQbos:mapping.unattributedAtlQbos,unmappedSdrQbos:mapping.unmappedSdrQbos},
  pace:{workingDaysElapsed:pace.workingDaysElapsed,workingDaysInMonth:pace.workingDaysInMonth,
   perWorkingDay:pace.perWorkingDay,forecastReady:paceReady&&refreshReady,
   projectedMonthEnd:paceReady&&refreshReady?pace.projectedMonthEnd:null},
  refresh:{forecastReady:refreshReady,
   lastSuccessfulRefreshAt:dateVal(refresh.lastSuccessfulRefreshAt),
   latestRefreshStatus:dateVal(refresh.latestRefreshStatus),
   reason:dateVal(refresh.reason)},
  atl:rows(raw.atl,'atl'),sdr:rows(raw.sdr,'sdr'),
  daily:Array.isArray(raw.daily)?raw.daily.filter((x:any)=>x&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&integer(x.qbos)).slice(0,31).map((x:any)=>({date:x.date,qbos:x.qbos})):[]
 }
}
export async function handlePublicLeaderboard(request:Request,env:PublicLeaderboardEnv):Promise<Response>{
 const url=new URL(request.url)
 if(url.pathname!=='/api/chuck-leaderboard'||url.search)return fail(404)
 if(request.method!=='GET')return fail(405)
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_PUBLIC_QBO_RATE_LIMITER?.limit)return fail(503)
 try{
  const limiter=await env.CHUCK_PUBLIC_QBO_RATE_LIMITER.limit({key:'chuck-public-qbo:'+ (request.headers.get('CF-Connecting-IP')||'unknown')})
  if(!limiter?.success)return fail(429)
  const upstream=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal/v1/public/qbo-leaderboard',{method:'GET'}))
  if(upstream.status!==200)return fail(503)
  const raw=await upstream.json()
  return Response.json(projection(raw),{status:200,headers})
 }catch{return fail(503)}
}
