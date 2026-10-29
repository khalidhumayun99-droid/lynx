/**
 * MI-03 — exact-route, read-only LYNX -> private CHUCK_DATA_ENGINE gateway.
 * No browser secrets, arbitrary forwarding, data generation, writes or Slack.
 * Public/static routes continue to be handled by the original LYNX Worker.
 */
import {authorizeWorkspaceActor,type MarketIntelligenceEnv} from './authorization.ts'
import {validWorkspaceReadInput,projectWorkspaceRead} from './workspace-read.ts'

const BASE='/api/mi-private/'
const ROUTES={
  cases:{upstream:'workspace/cases',fields:['cursor']},
  case:{upstream:'workspace/case',fields:['caseId']},
  'case-events':{upstream:'workspace/case-events',fields:['caseId','offset']},
  overview:{upstream:'workspace/overview',fields:['periodStart','periodEnd']},
  'workspace-job-status':{upstream:'workspace/job-status',fields:['jobId']},
  meetings:{upstream:'meetings',fields:['offset']},
  meeting:{upstream:'meeting',fields:['meetingId','page']},
  'evidence-page':{upstream:'evidence-page',fields:['meetingId','sourceHash','sourceVersion','unitId','cursor']},
  'intelligence-page':{upstream:'intelligence-page',fields:['meetingId','sourceHash','sourceVersion','kind','offset']},
  connected:{upstream:'connected',fields:[]},
  assessments:{upstream:'assessments',fields:['offset']},
  assessment:{upstream:'assessment',fields:['assessmentId']},
} as const
const READER=/^cb_[a-f0-9]{40}$/
const JOB=/^job_[a-f0-9]{40}$/
const ASSESSMENT=/^asm_[a-f0-9]{40}$/
const HASH=/^[a-f0-9]{64}$/
const UNIT_ID=/^\d{9,13}\.\d{1,9}$/
const KINDS=new Set(['observations','cases','actions','entities'])
const FIELDS={
  cases:[],case:[],'case-events':[],overview:[],
  'workspace-job-status':['ok','schema','status','jobId','workId','scopeKey','operation','sourceVersion','revision','revisionHash','state','progress','createdAt','updatedAt'],
  meetings:['ok','status','clientId','offset','hasMore','meetings'],
  meeting:['ok','status','clientId','meeting','page','pageSize','hasMore','totalMessages','messages','intelligence'],
  'evidence-page':['ok','status','meetingId','sourceHash','sourceVersion','unitId','unitVersion','contentHash','sourceUrl','chunk','startOffset','endOffset','totalChars','hasMore','nextCursor'],
  'intelligence-page':['ok','status','meetingId','sourceHash','sourceVersion','kind','items','offset','total','hasMore','nextOffset'],
  connected:['ok','status','graphHash','sourceCount','coverage','processingStatus'],
  assessments:['ok','status','graphHash','reportHash','rulebookVersion','assessmentCount','truncated','offset','pageSize','hasMore','nextOffset','items'],
  assessment:['ok','status','graphHash','reportHash','assessment','review'],
} as const
const STATUSES={
  cases:new Set(['current']),case:new Set(['current','stale','not_found']),'case-events':new Set(['current','stale','not_found']),
  overview:new Set(['current','partial']),
  'workspace-job-status':new Set(['current','not_found']),
  meetings:new Set(['archived']),
  meeting:new Set(['current','not_found']),
  'evidence-page':new Set(['current','not_found','stale']),
  'intelligence-page':new Set(['current','not_found','stale','not_processed']),
  connected:new Set(['current','missing','stale']),
  assessments:new Set(['current','missing','stale','pilot_disabled']),
  assessment:new Set(['current','missing','not_found','stale','pilot_disabled'])
} as const
const RESPONSE_HEADERS={
  'Cache-Control':'private, no-store',
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
}
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const own=(x:Record<string,unknown>,k:string)=>Object.prototype.hasOwnProperty.call(x,k)
const integer=(x:unknown,min:number,max:number):x is number=>Number.isSafeInteger(x)&&(x as number)>=min&&(x as number)<=max
const iso=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x
function json(result:Record<string,unknown>,status:number):Response{
  return Response.json(result,{status,headers:RESPONSE_HEADERS})
}
function missing(){return json({ok:false,error:'API endpoint not configured.'},404)}
function denied(){return json({ok:false,error:'Access denied.'},403)}
function unavailable(){return json({ok:false,status:'unavailable',error:'Private intelligence unavailable.'},503)}
function limit(body:Record<string,unknown>,route:keyof typeof ROUTES):boolean{
  if(route==='cases'||route==='case'||route==='case-events'||route==='overview')return validWorkspaceReadInput(route,body)
  const allowed=ROUTES[route].fields as readonly string[]
  if(Object.keys(body).some(k=>!allowed.includes(k)))return false
  if(own(body,'meetingId')&&(!READER.test(String(body.meetingId))||typeof body.meetingId!=='string'))return false
  if(own(body,'assessmentId')&&(!ASSESSMENT.test(String(body.assessmentId))||typeof body.assessmentId!=='string'))return false
  if(own(body,'jobId')&&(!JOB.test(String(body.jobId))||typeof body.jobId!=='string'))return false
  if(own(body,'offset')&&(!Number.isSafeInteger(body.offset)||
    (body.offset as number)<0||
    (body.offset as number)>(route==='intelligence-page'?15000:500)||
    (body.offset as number)%(route==='intelligence-page'?15:route==='assessments'?20:25)!==0))return false
  if(own(body,'page')&&(!Number.isSafeInteger(body.page)||
    (body.page as number)<0||(body.page as number)>99))return false
  if(route==='evidence-page'||route==='intelligence-page'){
    if(!READER.test(String(body.meetingId||''))||!HASH.test(String(body.sourceHash||''))||
       !Number.isSafeInteger(body.sourceVersion)||(body.sourceVersion as number)<1)return false
  }
  if(route==='evidence-page' && (!UNIT_ID.test(String(body.unitId||''))||
     (body.cursor!==undefined&&(!Number.isSafeInteger(body.cursor)||
      (body.cursor as number)<0||(body.cursor as number)>1_000_000||
      (body.cursor as number)%8000!==0))))return false
  if(route==='intelligence-page' && (!KINDS.has(String(body.kind||''))||
     (body.offset!==undefined&&(!Number.isSafeInteger(body.offset)||
      (body.offset as number)<0||(body.offset as number)>15000||
      (body.offset as number)%15!==0))))return false
  if(route==='meeting'&&!own(body,'meetingId'))return false
  if(route==='assessment'&&!own(body,'assessmentId'))return false
  if(route==='workspace-job-status'&&!own(body,'jobId'))return false
  return true
}
function pick(record:Record<string,unknown>,fields:readonly string[]):Record<string,unknown>{
  const result:Record<string,unknown>={}
  for(const field of fields)if(own(record,field))result[field]=record[field]
  return result
}
function safePayload(route:keyof typeof ROUTES,raw:unknown):Record<string,unknown>|null{
  if(route==='cases'||route==='case'||route==='case-events'||route==='overview')return projectWorkspaceRead(route,raw)
  if(!obj(raw)||raw.ok!==true||!STATUSES[route].has(raw.status as never))return null
  const shaped=pick(raw,FIELDS[route])
  // Trusted Data Engine is the authority for source/version validation. We
  // filter every public projection to avoid forwarding its arbitrary extras.
  if(route==='meetings'&&(!Array.isArray(raw.meetings)||raw.clientId!=='bremer'||
      !Number.isSafeInteger(raw.offset)||typeof raw.hasMore!=='boolean'))return null
  if(route==='meeting'&&raw.status==='current'&&(
     raw.clientId!=='bremer'||!obj(raw.meeting)||!Array.isArray(raw.messages)||
     !obj(raw.intelligence)||!Number.isSafeInteger(raw.page)||
     !Number.isSafeInteger(raw.totalMessages)||typeof raw.hasMore!=='boolean'))return null
  if(route==='evidence-page'&&raw.status==='current'&&(
     !READER.test(String(raw.meetingId||''))||!HASH.test(String(raw.sourceHash||''))||
     !Number.isSafeInteger(raw.sourceVersion)||!UNIT_ID.test(String(raw.unitId||''))||
     !HASH.test(String(raw.contentHash||''))||typeof raw.chunk!=='string'||
     raw.chunk.length>8000||!Number.isSafeInteger(raw.startOffset)||
     !Number.isSafeInteger(raw.endOffset)||!Number.isSafeInteger(raw.totalChars)||
     typeof raw.hasMore!=='boolean'))return null
  if(route==='intelligence-page'&&raw.status==='current'&&(
     !READER.test(String(raw.meetingId||''))||!HASH.test(String(raw.sourceHash||''))||
     !Number.isSafeInteger(raw.sourceVersion)||!KINDS.has(String(raw.kind||''))||
     !Number.isSafeInteger(raw.offset)||!Number.isSafeInteger(raw.total)||
     typeof raw.hasMore!=='boolean'||!Array.isArray(raw.items)||raw.items.length>15))return null
  if(route==='connected'&&raw.status==='current'&&
      (typeof raw.graphHash!=='string'||!Number.isSafeInteger(raw.sourceCount)))return null
  if(route==='assessments'&&(!Array.isArray(raw.items)||
      (raw.status==='current'&&(typeof raw.reportHash!=='string'||
       !Number.isSafeInteger(raw.assessmentCount)))))return null
  if(route==='assessment'&&raw.status==='current'&&(
     typeof raw.reportHash!=='string'||!obj(raw.assessment)))return null
  if(route==='workspace-job-status'){
    if(!JOB.test(String(raw.jobId||''))||raw.schema!=='CHUCK_MI09_JOB_STATUS/v1')return null
    if(raw.status==='not_found')return pick(raw,['ok','schema','status','jobId'])
    if(!HASH.test(String(raw.workId||''))||raw.scopeKey!=='client_private:bremer'||
       !new Set(['capture','extract','connect','case_assess','external_refresh','reconcile']).has(String(raw.operation||''))||
       !integer(raw.sourceVersion,1,1_000_000)||!integer(raw.revision,1,100)||!HASH.test(String(raw.revisionHash||''))||
       !new Set(['admitted','running','paused','succeeded','failed','cancelled']).has(String(raw.state||''))||!obj(raw.progress)||
       Object.keys(raw.progress).some(k=>!['changedMeetingRevisions','externalFetches','retryCount'].includes(k))||
       !integer(raw.progress.changedMeetingRevisions,0,25)||!integer(raw.progress.externalFetches,0,10)||!integer(raw.progress.retryCount,0,3)||
       !iso(raw.createdAt)||!iso(raw.updatedAt))return null
  }
  if(route==='meetings'){
    shaped.meetings=(raw.meetings as unknown[]).map(x=>obj(x)?pick(x,[
      'id','title','meetingType','date','collectedAt','messageCount','sourceHash','sourceVersion'
    ]):{})
  }
  if(route==='meeting'&&raw.status==='current'){
    shaped.meeting=pick(raw.meeting as Record<string,unknown>,[
      'id','title','meetingType','date','sourceVersion','sourceHash','sourceUrl','messageCount'
    ])
    shaped.messages=(raw.messages as unknown[]).map(x=>obj(x)?pick(x,[
      'unitId','version','contentHash','kind','text','truncated','sourceUrl'
    ]):{})
    const intel=raw.intelligence as Record<string,unknown>
    const projected=pick(intel,['status','coverage','totals','truncated'])
    for(const [name,fields] of Object.entries({
      observations:['id','predicate','kind','modality','verification','polarity','lifecycle','reviewStatus','value','evidence'],
      cases:['id','title','fit','evidence'],
      actions:['id','text','status','evidence'],
      entities:['id','name','kind'],
    })){
      const items=intel[name]
      if(Array.isArray(items))projected[name]=items.map(x=>obj(x)?pick(x,fields):{})
    }
    shaped.intelligence=projected
  }
  if(route==='intelligence-page'&&raw.status==='current'){
    const fields=raw.kind==='observations'
      ?['id','predicate','kind','modality','verification','polarity','lifecycle','reviewStatus','value','evidence']
      :raw.kind==='cases'?['id','title','fit','evidence']
      :raw.kind==='actions'?['id','text','status','evidence']
      :['id','name','kind'];
    shaped.items=(raw.items as unknown[]).map(x=>{
      if(!obj(x))return {};
      const p=pick(x,fields);
      if(obj(p.evidence))p.evidence=pick(p.evidence,
        ['text','unitId','lineNumber','messagePage','sourceUrl']);
      return p;
    });
  }
  if(route==='assessments'&&Array.isArray(raw.items)){
    shaped.items=(raw.items as unknown[]).map(x=>obj(x)?pick(x,[
      'id','kind','title','status','tier','priority','approval','caseCount','reviewCount'
    ]):{})
  }
  if(route==='assessment'&&raw.status==='current'){
    shaped.assessment=pick(raw.assessment as Record<string,unknown>,[
      'id','title','summary','kind','status','approval','priority','caseIds','reviewIds',
      'warnings','dependencies','nextAction','evidence','identity','ruleId','ruleVersion',
      'ruleResults','grouping'
    ])
    if(obj(raw.review))shaped.review=pick(raw.review,['status','eventCount','events'])
  }
  if(route==='workspace-job-status'&&raw.status==='current'){
    shaped.progress=pick(raw.progress as Record<string,unknown>,['changedMeetingRevisions','externalFetches','retryCount'])
  }
  return shaped
}

export async function handleMarketIntelligenceRequest(
 request:Request,env:MarketIntelligenceEnv
):Promise<Response>{
  if(env.MI_PRIVATE_ENABLED!=='true')return missing()
  const path=new URL(request.url).pathname
  const key=path.startsWith(BASE)?path.slice(BASE.length):''
  if(!Object.prototype.hasOwnProperty.call(ROUTES,key))return missing()
  const route=key as keyof typeof ROUTES
  if(request.method!=='POST')return json({ok:false,error:'Method not allowed.'},405)
  const origin=request.headers.get('Origin')
  if(origin&&origin!==new URL(request.url).origin)return denied()
  const site=request.headers.get('Sec-Fetch-Site')
  if(site&&site!=='same-origin')return denied()
  if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')
    return json({ok:false,error:'JSON required.'},415)
  const token=env.CHUCK_LYNX_READ_TOKEN
  if(!env.CHUCK_DATA_ENGINE?.fetch||typeof token!=='string'||token.length<32||token.length>256||
     token===env.CHUCK_LYNX_WRITE_TOKEN)return unavailable()
  const actor=await authorizeWorkspaceActor(request,env,'read',
    {visibility:'client_private',clientId:'bremer'})
  if(!actor)return denied()
  let data:Record<string,unknown>
  try{
    const raw=await request.text()
    if(raw.length>2048)return json({ok:false,error:'Request too large.'},413)
    const result:unknown=JSON.parse(raw)
    if(!obj(result))return json({ok:false,error:'Invalid request.'},400)
    data=result
  }catch{return json({ok:false,error:'Invalid request.'},400)}
  if(!limit(data,route))return json({ok:false,error:'Invalid request.'},400)
  try{
    // Only this service binding is used. Never forward browser JWT/cookies,
    // browser headers, client IDs, arbitrary paths or writer/admin credentials.
    const workspace=route==='cases'||route==='case'||route==='case-events'||route==='overview'||route==='workspace-job-status'
    const response=await env.CHUCK_DATA_ENGINE.fetch(new Request(
      'https://chuck-data-engine.internal/v1/lynx/bremer/'+ROUTES[route].upstream,{
       method:'POST',headers:{'content-type':'application/json',
        'x-chuck-lynx-read-token':token,...(workspace?{'x-mi-actor-subject':actor.userId,
         'x-mi-actor-role':actor.roles.includes('reviewer')?'reviewer':'reader'}:{})},body:JSON.stringify(data),redirect:'error'
      }))
    if(!response.ok)return unavailable()
    const length=Number(response.headers.get('content-length'))
    if(Number.isFinite(length)&&length>512_000)return unavailable()
    const text=await response.text()
    if(text.length>512_000)return unavailable()
    const decoded:unknown=JSON.parse(text)
    const safe=safePayload(route,decoded)
    return safe?json(safe,200):unavailable()
  }catch{return unavailable()}
}
