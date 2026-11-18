/** LYNX public SAGI reporting gateway. No API keys, DB queries, or raw call records. */
export type SagiEnv={
 CHUCK_DATA_ENGINE?:{fetch(request:Request):Promise<Response>}
 CHUCK_PUBLIC_QBO_RATE_LIMITER?:{limit(input:{key:string}):Promise<{success:boolean}>}
}
const fail=(status:number)=>Response.json({ok:false,error:status===429?'Too many requests':'SAGI reporting unavailable'},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const integer=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0
const date=(s:unknown)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
 !Number.isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s
const name=(v:unknown,max=150)=>typeof v==='string'&&v.length<=max&&!/[@<>\x00-\x1f\x7f]/.test(v)
function projectProbe(raw:any){
 if(raw?.ok!==true||raw.schema!=='SAGI_PROBE/v1'||raw.workspace!=='SAGI_Bremer'||!integer(raw.providerTotal))throw Error('Invalid probe')
 const fields=['page','requestedPageSize','callsOnPage','outboundOnPage','inboundOnPage','unmarkedOnPage','invalidOnPage','distinctWorkspaceIdsOnPage']
 for(const key of fields)if(!integer(raw[key]))throw Error('Invalid metric')
 if(raw.timeZone!=='unverified')throw Error('Invalid time zone')
 return {ok:true,schema:'SAGI_PROBE/v1',workspace:'REDACTED',providerTotal:raw.providerTotal,
  ...Object.fromEntries(fields.map(k=>[k,raw[k]])),timeZone:'unverified'}
}
function projectAggregate(raw:any,from:string,to:string){
 if(raw?.ok!==true||raw.schema!=='SAGI_CALLING_AGGREGATES/v1'||
  raw.from!==from||raw.to!==to||raw.source!=='injcoedb.sagi_call_logs'||
  !integer(raw.total)||typeof raw.truncated!=='boolean'||raw.timeZone!=='source-reported'||
  !Array.isArray(raw.rows)||raw.rows.length>10000)throw Error('Invalid SAGI aggregates')
 // The older public route used to forward named SDR + client/workspace
 // bucket identifiers. This is not suitable for anonymous reporting.
 // Only fixed, anonymized disposition categories are now released here;
 // individual employee/office/contact metrics are served by the OTP-gated
 // Step 07 reader after verified evidence mapping and manager authorization.
 const category=(p:string)=>{
  const v=p.trim().toLowerCase().replace(/\s+/g,' ')
  if(['no answer','busy'].includes(v))return 'NO_RESPONSE'
  if(['voicemail','voice mail'].includes(v))return 'VOICEMAIL'
  if(['connected','interested','presentation','presentations','meeting'].includes(v))
   return 'CONNECTED_OR_ENGAGED'
  if(['not interested','not intrested'].includes(v))return 'NOT_INTERESTED'
  if(['not the right person','not the correct person','not the right peron',
      'not right person'].includes(v))return 'WRONG_CONTACT'
  if(['wrong number','not in service','not in servioce',
      'no longer in service','no longer in services','number not in use'].includes(v))
   return 'INVALID_NUMBER'
  if(['call back later','call back','callback requested'].includes(v))
   return 'CALLBACK_REQUEST'
  return 'UNKNOWN'
 }
 const totals=new Map<string,{d:string;h:number;w:string;s:string;p:string;cl:string;n:number}>()
 let sum=0
 for(const r of raw.rows){
  if(!r||!date(r.d)||r.d<from||r.d>to||!integer(r.h)||r.h>23||
   !name(r.w)||!r.w||!name(r.s)||!r.s||!name(r.p)||!r.p||
   !name(r.cl)||!integer(r.n)||r.n===0)throw Error('Invalid bucket')
  sum+=r.n
  if(!Number.isSafeInteger(sum))throw Error('Aggregate overflow')
  const p=category(r.p),key=r.d+'|'+r.h+'|'+p
  const prev=totals.get(key)
  if(prev)prev.n+=r.n
  else totals.set(key,{d:r.d,h:r.h,w:'All Workspaces',s:'All SDRs',
   p,cl:'',n:r.n})
 }
 if(sum!==raw.total)throw Error('Incorrect totals')
 const rows=[...totals.values()].sort((a,b)=>
  a.d.localeCompare(b.d)||a.h-b.h||a.p.localeCompare(b.p))
 return {ok:true,schema:'SAGI_CALLING_AGGREGATES/v1',source:raw.source,from,to,
  timeZone:'source-reported',truncated:raw.truncated,
  deidentified:true,clientIdentifiersExcluded:true,
  employeeIdentifiersExcluded:true,total:raw.total,rows}
}
export async function handleSagiGateway(request:Request,env:SagiEnv):Promise<Response>{
 const url=new URL(request.url)
 const diagnostic=url.pathname==='/api/sagi/diagnostics'
 const aggregate=url.pathname==='/api/sagi/aggregates'
 if(!diagnostic&&!aggregate)return fail(404)
 if(request.method!=='GET')return fail(405)
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_PUBLIC_QBO_RATE_LIMITER?.limit)return fail(503)
 let from='',to=''
 if(diagnostic){if(url.search)return fail(400)}
 else{
  if(url.searchParams.size!==2||url.searchParams.getAll('from').length!==1||
     url.searchParams.getAll('to').length!==1)return fail(400)
  from=url.searchParams.get('from')||'';to=url.searchParams.get('to')||''
  if(!date(from)||!date(to)||from>to||Date.parse(to)-Date.parse(from)>31*86400000)return fail(400)
 }
 try{
  const limited=await env.CHUCK_PUBLIC_QBO_RATE_LIMITER.limit({key:'sagi-public:'+(request.headers.get('CF-Connecting-IP')||'unknown')})
  if(!limited?.success)return fail(429)
  const path=diagnostic?'/v1/sagi/diagnostics':'/v1/sagi/aggregates?from='+from+'&to='+to
  const response=await env.CHUCK_DATA_ENGINE.fetch(new Request('https://chuck-data-engine.internal'+path,{method:'GET'}))
  if(response.status!==200){
   if(diagnostic && response.status===503){
    let detail:any=null
    try{detail=await response.json()}catch{}
    const allowed=new Set([
     'SAGI_CREDENTIAL_UNAVAILABLE','SAGI_NETWORK_ERROR','SAGI_BAD_JSON',
     'SAGI_BAD_RESPONSE','SAGI_RESPONSE_TOO_LARGE','SAGI_MIXED_WORKSPACE_IDS',
     'SAGI_PROVIDER_UNAVAILABLE','SAGI_HTTP_401','SAGI_HTTP_403',
     'SAGI_HTTP_404','SAGI_HTTP_429','SAGI_HTTP_500','SAGI_HTTP_502',
     'SAGI_HTTP_503','SAGI_HTTP_504'
    ])
    const reason=allowed.has(detail?.reason)?detail.reason:'SAGI_PROVIDER_UNAVAILABLE'
    return Response.json({ok:false,schema:'SAGI_PROBE_ERROR/v1',reason},{status:503,
     headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
   }
   return fail(503)
  }
  const raw=await response.json()
  const safe=diagnostic?projectProbe(raw):projectAggregate(raw,from,to)
  return Response.json(safe,{status:200,headers:{'Cache-Control':diagnostic?'public, max-age=120':'public, max-age=60',
   'X-Content-Type-Options':'nosniff'}})
 }catch{return fail(503)}
}
