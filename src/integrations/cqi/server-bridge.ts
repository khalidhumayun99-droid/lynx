/**
 * CQI-07: same-origin, server-only bridge from authenticated Lynx SDR to ECHO.
 * No persistent chat history, tokens in browser, direct D1 access or Slack.
 * Defaults OFF until separately authorized protected config/release.
 */
import {
  verifyAccessActor,
  type AccessConfiguration,
} from './access-verify.ts'

export type CqiSdrBridgeEnv = AccessConfiguration & {
  CQI_ECHO?: Fetcher
  CQI_SDR_ENABLED?: string
  CQI_INGRESS_TOKEN?: string
}

const RESPONSE_HEADERS = {
  'Cache-Control':'no-store, private',
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
}

const CLIENT_PATTERN=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/
const EVENT_PATTERN=/^[A-Za-z0-9._:-]{1,180}$/
const DISPLAY_FIELDS=['client_name','message'] as const
const PREVIEW_FIELDS=[
  'question','question_id','review_status','review_reason',
  'occurrence_count','confirmation_token','confirmation_expires_at'
] as const
const HANDOFF_FIELDS=['question_id','review_reason','review_status',
  'occurrence_count','handoff_status'] as const
const ANSWER_FIELDS=[
  'matched_fact_ids','provenance_refs','approval_version',
  'verified_at','expires_at','sensitivity'
] as const
const VALID_STATUSES=new Set([
  'ANSWERED','PREVIEW_REQUIRED','ALREADY_PENDING','HANDOFF',
  'APPROVAL_REQUIRED','ACCESS_DENIED','CLARIFICATION_REQUIRED',
  'CONFIRMATION_REQUIRED','UNAVAILABLE'
])

function json(data:Record<string,unknown>,status=200):Response {
  return Response.json(data,{status,headers:RESPONSE_HEADERS})
}
function unavailable():Response {
  return json({status:'UNAVAILABLE',message:'Client knowledge service is unavailable.'},503)
}
function forbidden():Response {
  return json({status:'ACCESS_DENIED',message:'Verified SDR access is required.'},403)
}
function notEnabled():Response {
  return json({ok:false,error:'API endpoint not configured.'},404)
}

function safeUpstream(result:Record<string,unknown>):Record<string,unknown>{
  const status=result.status
  const body:Record<string,unknown>={
    contract_version:'0.1.0',
    request_id:result.request_id,
    client_id:result.client_id,
    status,
  }
  // A denied/error response must NEVER contain a candidate or approved
  // answer body even if upstream accidentally returns extra fields.
  let visibleFields:readonly string[]=DISPLAY_FIELDS
  if(status==='PREVIEW_REQUIRED'||status==='ALREADY_PENDING')
    visibleFields=[...DISPLAY_FIELDS,...PREVIEW_FIELDS]
  else if(status==='HANDOFF'||status==='APPROVAL_REQUIRED')
    visibleFields=[...DISPLAY_FIELDS,...HANDOFF_FIELDS]
  else if(status==='ANSWERED')
    visibleFields=[...DISPLAY_FIELDS,...ANSWER_FIELDS]
  for(const key of visibleFields){
    if(result[key]!==undefined)body[key]=result[key]
  }
  if(status==='ANSWERED'){
    const answer=result.answer_payload as {text:string}
    body.answer_payload={text:answer.text}
  }
  return body
}

export async function handleSdrCqiRequest(
  request:Request,
  env:CqiSdrBridgeEnv,
):Promise<Response>{
  // A deploy which includes this code is NOT sufficient to turn on CQI.
  if(env.CQI_SDR_ENABLED!=='true')return notEnabled()
  const path=new URL(request.url).pathname
  if(!['/api/cqi/preview','/api/cqi/submit'].includes(path))return notEnabled()
  if(request.method!=='POST')return json({status:'ERROR',error_code:'METHOD_NOT_ALLOWED'},405)

  const origin=request.headers.get('Origin')
  if(origin&&origin!==new URL(request.url).origin)return forbidden()
  if(!(request.headers.get('content-type')||'').toLowerCase().includes('application/json'))
    return json({status:'ERROR',error_code:'INVALID_CONTENT_TYPE'},415)
  if(!env.CQI_ECHO || !env.CQI_INGRESS_TOKEN ||
      env.CQI_INGRESS_TOKEN.length<32 ||
      !env.CQI_ACCESS_TEAM_DOMAIN || !env.CQI_ACCESS_AUD)
    return unavailable()

  // Claim checking uses a pinned Access team JWKS, never caller-supplied email.
  const actor=await verifyAccessActor(request,env)
  if(!actor)return forbidden()

  let payload:Record<string,unknown>
  try{
    const raw=await request.text()
    if(raw.length>4096)return json({status:'ERROR',error_code:'REQUEST_TOO_LARGE'},413)
    const parsed=JSON.parse(raw) as unknown
    if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')
      return json({status:'ERROR',error_code:'INVALID_REQUEST'},400)
    payload=parsed as Record<string,unknown>
  }catch{
    return json({status:'ERROR',error_code:'INVALID_JSON'},400)
  }

  const clientId=payload.client_id
  const question=payload.question
  if(typeof clientId!=='string'||!CLIENT_PATTERN.test(clientId) ||
      typeof question!=='string'||!question.trim()||question.length>600)
    return json({status:'ERROR',error_code:'INVALID_REQUEST'},400)

  const isSubmit=path==='/api/cqi/submit'
  if(isSubmit && (
    typeof payload.confirmation_token!=='string' ||
    payload.confirmation_token.length===0 ||payload.confirmation_token.length>200 ||
    typeof payload.event_key!=='string'|| !EVENT_PATTERN.test(payload.event_key)
  ))return json({status:'ERROR',error_code:'INVALID_CONFIRMATION'},400)

  const requestId='lynx-'+crypto.randomUUID()
  const downstream:Record<string,unknown>={
    contract_version:'0.1.0',
    request_id:requestId,
    actor:{
      team_id:actor.teamId,user_id:actor.userId,
      channel_id:actor.channelId,thread_ts:actor.threadId
    },
    client_context:{client_id:clientId},
    message:{text:question},
  }
  if(isSubmit){
    downstream.event_key=payload.event_key
    downstream.confirmation_token=payload.confirmation_token
  }
  try{
    const upstream=await env.CQI_ECHO.fetch(new Request(
      'https://echo.internal/v1/conversation/'+(isSubmit?'submit':'preview'),{
        method:'POST',
        headers:{
          'content-type':'application/json',
          'X-CQI-Ingress-Token':env.CQI_INGRESS_TOKEN
        },
        body:JSON.stringify(downstream)
      }
    ))
    const result=await upstream.json() as Record<string,unknown>
    if(!result||typeof result!=='object'||Array.isArray(result) ||
        result.contract_version!=='0.1.0' ||
        result.request_id!==requestId ||
        result.client_id!==clientId ||
        typeof result.status!=='string' ||
        !VALID_STATUSES.has(result.status))
      return unavailable()
    if(result.status==='ANSWERED' && (!upstream.ok || (
      !result.answer_payload || typeof result.answer_payload!=='object' ||
      typeof (result.answer_payload as {text?:unknown}).text!=='string' ||
      !['PUBLIC','INTERNAL'].includes(String(result.sensitivity)) ||
      typeof result.approval_version!=='number'||!result.verified_at
    )))return unavailable()
    // Never forward downstream response headers, credentials or unrecognized
    // private fields. ECHO alone performs per-client/visibility authorization.
    return json(safeUpstream(result),upstream.status)
  }catch{
    return unavailable()
  }
}
