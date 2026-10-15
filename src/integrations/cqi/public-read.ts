/**
 * CQI-07 no-login pilot: strictly read-only, PUBLIC-approved facts only.
 *
 * This is intentionally DIFFERENT from the existing Access-gated
 * /api/cqi/preview + /submit gateway (which remains OFF).
 *
 * No browser-supplied actor or visibility. No server-side session tracking,
 * no D1 writes, no ticket creation, no Slack, no Cloudflare Access.
 * Production activation requires separate approval and rate limiting.
 */

type PublicReadEnv = {
  CQI_ECHO?: Fetcher
  CQI_INGRESS_TOKEN?: string
  CQI_PUBLIC_READ_ENABLED?: string
  CQI_PUBLIC_CLIENTS_JSON?: string
  CQI_PUBLIC_RATE_LIMITER?: {
    limit(options:{key:string}):Promise<{success:boolean}>
  }
}

const VERSION='0.1.0'
const CLIENT_ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/
const READ_PATH='/api/cqi/public/answer'
const STATUS_PATH='/api/cqi/public/status'
const HEADERS={
  'Cache-Control':'no-store, private',
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
}
const PUBLIC_ACTOR=Object.freeze({
  team_id:'T_LYNX_PUBLIC',
  user_id:'U_PUBLIC_READ',
  channel_id:'C_PUBLIC_READ',
})
function respond(value:Record<string,unknown>,status=200):Response {
  return Response.json(value,{status,headers:HEADERS})
}
function inactive():Response {
  return respond({status:'DISABLED'},404)
}
function unavailable():Response {
  return respond({status:'UNAVAILABLE',message:'Public knowledge is temporarily unavailable.'},503)
}
function noAnswer():Response {
  // A private match, missing fact, unapproved answer and an ordinary unknown
  // must all look identical to an anonymous caller.
  return respond({
    status:'NO_APPROVED_ANSWER',
    message:'No publicly approved answer is available for this question.',
  })
}
export function allowedPublicClients(env:PublicReadEnv):string[] {
  if(env.CQI_PUBLIC_READ_ENABLED!=='true' ||
     !env.CQI_ECHO || !env.CQI_PUBLIC_RATE_LIMITER ||
     typeof env.CQI_INGRESS_TOKEN!=='string' ||
     env.CQI_INGRESS_TOKEN.length<32)return []
  try {
    const parsed=JSON.parse(env.CQI_PUBLIC_CLIENTS_JSON||'null') as unknown
    if(!Array.isArray(parsed)||parsed.length<1||parsed.length>10)return []
    if(parsed.some(x=>typeof x!=='string'||!CLIENT_ID.test(x)))return []
    if(new Set(parsed).size!==parsed.length)return []
    return parsed as string[]
  } catch {
    return []
  }
}

function validApprovedAnswer(
  data:Record<string,unknown>,currentTime=Date.now()
):data is Record<string,unknown> & {
  answer_payload:{text:string};approval_version:number;verified_at:string;sensitivity:'PUBLIC'
}{
  const payload=data.answer_payload
  if(!payload||typeof payload!=='object'||Array.isArray(payload))return false
  const text=(payload as {text?:unknown}).text
  if(typeof text!=='string'||!text.trim()||text.length>3000)return false
  if(data.sensitivity!=='PUBLIC'||!Number.isSafeInteger(data.approval_version)||
     (data.approval_version as number)<1)return false
  if(typeof data.verified_at!=='string')return false
  const verified=Date.parse(data.verified_at)
  if(!Number.isFinite(verified)||verified>currentTime+5*60*1000)return false
  if(data.expires_at!==undefined && data.expires_at!==null){
    if(typeof data.expires_at!=='string')return false
    const expires=Date.parse(data.expires_at)
    if(!Number.isFinite(expires)||expires<=currentTime)return false
  }
  return Array.isArray(data.matched_fact_ids)&&data.matched_fact_ids.length>0
}
export async function handlePublicCqiRequest(
  request:Request,
  env:PublicReadEnv,
):Promise<Response>{
  const path=new URL(request.url).pathname
  if(path!==READ_PATH && path!==STATUS_PATH)return inactive()
  const clients=allowedPublicClients(env)
  if(!clients.length)return inactive()

  if(path===STATUS_PATH){
    if(request.method!=='GET')return respond({status:'METHOD_NOT_ALLOWED'},405)
    return respond({status:'ACTIVE',clients})
  }
  if(request.method!=='POST')return respond({status:'METHOD_NOT_ALLOWED'},405)
  if(request.headers.get('Origin') &&
     request.headers.get('Origin')!==new URL(request.url).origin)
    return respond({status:'UNAVAILABLE'},403)
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')
    return respond({status:'UNAVAILABLE'},403)
  if(!(request.headers.get('content-type')||'').toLowerCase().startsWith('application/json'))
    return respond({status:'INVALID_REQUEST'},415)
  const declared=Number(request.headers.get('content-length')||0)
  if(!Number.isSafeInteger(declared)||declared>2048)
    return respond({status:'INVALID_REQUEST'},413)
  let body:Record<string,unknown>
  try{
    const raw=await request.text()
    if(raw.length>2048)return respond({status:'INVALID_REQUEST'},413)
    const value=JSON.parse(raw) as unknown
    if(!value||typeof value!=='object'||Array.isArray(value))
      return respond({status:'INVALID_REQUEST'},400)
    body=value as Record<string,unknown>
  }catch{
    return respond({status:'INVALID_REQUEST'},400)
  }
  // Reject even ignored privilege hints; anonymous callers cannot choose
  // an actor, visibility, source, approval policy or confirmation route.
  if(Object.keys(body).length!==2||
     !Object.prototype.hasOwnProperty.call(body,'client_id')||
     !Object.prototype.hasOwnProperty.call(body,'question'))
    return respond({status:'INVALID_REQUEST'},400)
  if(typeof body.client_id!=='string'||!clients.includes(body.client_id) ||
     typeof body.question!=='string'||!body.question.trim()||
     body.question.length>600)return respond({status:'INVALID_REQUEST'},400)

  // Anonymous callers have no trustworthy browser session ID. Use one
  // per-client quota shared by the pilot at each Cloudflare location;
  // a missing/failed binding must never fall through to ECHO/VAULT.
  try {
    const decision=await env.CQI_PUBLIC_RATE_LIMITER!.limit({
      key:'cqi-public-answers:'+body.client_id
    })
    if(decision?.success!==true){
      return respond({
        status:'RATE_LIMITED',
        message:'The public question limit was reached. Please try again shortly.'
      },429)
    }
  }catch {
    return unavailable()
  }

  const requestId='public-'+crypto.randomUUID()
  const downstream={
    contract_version:VERSION,request_id:requestId,
    actor:{...PUBLIC_ACTOR,thread_ts:'read-'+crypto.randomUUID()},
    client_context:{client_id:body.client_id},
    message:{text:body.question}
  }
  try{
    // ECHO /preview only -> VAULT /preview only -> NO write of any kind.
    // /submit and legacy /ask are NEVER called by this anonymous route.
    const upstream=await env.CQI_ECHO!.fetch(new Request(
      'https://echo.internal/v1/conversation/preview',{
        method:'POST',
        headers:{
          'content-type':'application/json',
          'X-CQI-Ingress-Token':env.CQI_INGRESS_TOKEN!
        },
        body:JSON.stringify(downstream)
      }))
    if(!upstream.ok)return unavailable()
    const raw=await upstream.text()
    if(raw.length>12000)return unavailable()
    const data=JSON.parse(raw) as Record<string,unknown>
    if(!data||Array.isArray(data)||typeof data!=='object' ||
       data.contract_version!==VERSION||data.request_id!==requestId||
       data.client_id!==body.client_id||typeof data.status!=='string')
      return unavailable()

    if(data.status==='ANSWERED'){
      if(!validApprovedAnswer(data))return unavailable()
      // Do NOT forward private provenance refs, internal IDs or submission
      // tokens into an anonymous browser. Verified source metadata remains
      // stored in VAULT under the approver's visibility policy.
      return respond({
        status:'ANSWERED',client_id:body.client_id,
        client_name:typeof data.client_name==='string'&&data.client_name.length<=120
          ?data.client_name:body.client_id,
        answer_payload:{text:data.answer_payload.text},
        approval_version:data.approval_version,
        verified_at:data.verified_at,
        sensitivity:'PUBLIC',
        provenance_refs:[]
      })
    }
    if(['ACCESS_DENIED','PREVIEW_REQUIRED','ALREADY_PENDING','APPROVAL_REQUIRED',
      'CLARIFICATION_REQUIRED','CONFIRMATION_REQUIRED'].includes(data.status))
      return noAnswer()
    return unavailable()
  }catch{
    return unavailable()
  }
}
