/**
 * MI-05 — validate and narrow already-authorized server projections before
 * rendering them. These checks are presentation integrity, NOT authorization.
 * CHUCK's D1/R2 source/version checks and LYNX Cloudflare Access are mandatory.
 */
export const MEETING_ID=/^cb_[a-f0-9]{40}$/
export const ASSESSMENT_ID=/^asm_[a-f0-9]{40}$/
export const SOURCE_HASH=/^[a-f0-9]{64}$/
const UNIT_ID=/^\d{9,13}\.\d{1,9}$/
const MAX_TEXT=16000
const isObject=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const text=(x:unknown,max=MAX_TEXT):x is string=>typeof x==='string'&&x.length<=max
const number=(x:unknown,min=0,max=1_000_000)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max
const hash=(x:unknown)=>typeof x==='string'&&SOURCE_HASH.test(x)
export type SourcePin={meetingId:string;sourceHash:string;sourceVersion:number}
export type Meeting={id:string;title:string;meetingType:string;date:string;sourceVersion:number;sourceHash:string;messageCount:number;sourceUrl?:string}
export type MeetingsResponse={meetings:Meeting[];offset:number;hasMore:boolean}
export type SourceMessage={unitId:string;version:number;contentHash:string;kind:'meeting_header'|'circleback_note';text:string;truncated:boolean;sourceUrl:string}
export type MeetingDetail={meeting:Meeting;page:number;hasMore:boolean;totalMessages:number;messages:SourceMessage[];intelligence:{status:'current'|'not_processed'|'stale';coverage:Record<string,unknown>|null;totals:Record<string,number>|null;truncated:Record<string,boolean>|null}}
export type EvidenceRef={text:string;unitId:string;lineNumber:number;messagePage:number;sourceUrl:string}
export type IntelligenceFact={id:string;kind?:string;predicate?:string;modality?:string;polarity?:string;verification?:string;reviewStatus?:string;lifecycle?:string;value?:unknown;title?:string;text?:string;fit?:unknown;name?:string;status?:string;evidence?:EvidenceRef|null}
export type IntelligenceKind='observations'|'cases'|'actions'|'entities'
export type IntelligencePage={kind:IntelligenceKind;items:IntelligenceFact[];total:number;offset:number;hasMore:boolean;nextOffset:number|null}
export type EvidencePage={chunk:string;startOffset:number;endOffset:number;totalChars:number;hasMore:boolean;nextCursor:number|null;unitId:string;sourceUrl:string;contentHash:string}
export type AssessmentSummary={id:string;kind:string;title:string;status:string;tier:string;priority:number;approval:string;caseCount:number;reviewCount:number}
export type AssessmentList={items:AssessmentSummary[];assessmentCount:number;offset:number;hasMore:boolean;nextOffset:number|null;graphHash:string;reportHash:string;rulebookVersion:string}
export type EvidenceLocator={record_id:string;source_hash:string;source_version:number;unit_id:string;start_offset:number;end_offset:number;line_number:number}
export type AssessmentDetail={assessment:{id:string;title:string;summary:string;kind:string;status:string;approval:string;ruleId:string;ruleVersion:string;nextAction:string;priority:{tier:string;points:number};warnings:string[];dependencies:unknown[];evidence:{source_record_ids:string[];reference_ids:string[];locators:EvidenceLocator[]}};review:{status:string;eventCount:number}|null;graphHash:string;reportHash:string}
export type ConnectedSummary={graphHash:string;sourceCount:number;coverage:Record<string,number>;processingStatus:string}

export function safeSourceLink(value:unknown):string|null{
 if(!text(value,2048))return null
 try{
  const u=new URL(value)
  if(u.protocol!=='https:'||u.username||u.password||u.port||
     !['slack.com','circleback.ai'].includes(u.hostname))return null
  return u.href
 }catch{return null}
}
function meetingInfo(o:unknown):Meeting|null{
 if(!isObject(o)||!MEETING_ID.test(String(o.id||''))||
    !text(o.title,500)||!text(o.meetingType,100)||
    !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date||''))||
    !hash(o.sourceHash)||!number(o.sourceVersion,1)||!number(o.messageCount))return null
 const link=safeSourceLink(o.sourceUrl)
 return {id:o.id as string,title:o.title as string,meetingType:o.meetingType as string,
  date:o.date as string,sourceHash:o.sourceHash as string,
  sourceVersion:o.sourceVersion as number,messageCount:o.messageCount as number,
  ...(link?{sourceUrl:link}:{})}
}
export function asMeetingList(x:unknown):MeetingsResponse|null{
 if(!isObject(x)||x.ok!==true||x.status!=='archived'||x.clientId!=='bremer'||
    !number(x.offset,0,500)||Number(x.offset)%25!==0||typeof x.hasMore!=='boolean'||
    !Array.isArray(x.meetings)||x.meetings.length>25)return null
 const meetings=x.meetings.map(meetingInfo)
 return meetings.some(m=>m===null)?null:{meetings:meetings as Meeting[],offset:x.offset as number,hasMore:x.hasMore}
}
function messageInfo(x:unknown):SourceMessage|null{
 if(!isObject(x)||!UNIT_ID.test(String(x.unitId||''))||!number(x.version,1)||
  !hash(x.contentHash)||!['circleback_note','meeting_header'].includes(String(x.kind||''))||
  !text(x.text)||typeof x.truncated!=='boolean'||!safeSourceLink(x.sourceUrl))return null
 return {unitId:x.unitId as string,version:x.version as number,contentHash:x.contentHash as string,
  kind:x.kind as SourceMessage['kind'],text:x.text as string,truncated:x.truncated,
  sourceUrl:safeSourceLink(x.sourceUrl)!}
}
export function asMeetingDetail(x:unknown,expectedId:string):MeetingDetail|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||x.clientId!=='bremer'||
   !number(x.page,0,99)||!number(x.totalMessages)||typeof x.hasMore!=='boolean'||
   !Array.isArray(x.messages)||x.messages.length>10||!isObject(x.intelligence))return null
 const meeting=meetingInfo(x.meeting)
 if(!meeting||meeting.id!==expectedId||
    !['current','not_processed','stale'].includes(String(x.intelligence.status||'')))return null
 const notes=x.messages.map(messageInfo)
 if(notes.some(x=>x===null))return null
 if(x.messages.length>0&&x.totalMessages===0)return null
 if(x.hasMore && (x.page as number)*10+x.messages.length>=Number(x.totalMessages))return null
 const coverage=x.intelligence.coverage
 const totals=x.intelligence.totals
 const truncated=x.intelligence.truncated
 return {meeting,page:x.page as number,hasMore:x.hasMore,totalMessages:x.totalMessages as number,
  messages:notes as SourceMessage[],intelligence:{
   status:x.intelligence.status as MeetingDetail['intelligence']['status'],
   coverage:isObject(coverage)?coverage:null,
   totals:isObject(totals)?Object.fromEntries(Object.entries(totals).filter(([,v])=>number(v)) as [string,number][]):null,
   truncated:isObject(truncated)?Object.fromEntries(Object.entries(truncated).filter(([,v])=>typeof v==='boolean')) as Record<string,boolean>:null
  }}
}
function sourceMatches(x:Record<string,unknown>,pin:SourcePin):boolean{
 return x.meetingId===pin.meetingId&&x.sourceHash===pin.sourceHash&&x.sourceVersion===pin.sourceVersion
}
export function asEvidencePage(x:unknown,pin:SourcePin,unitId:string,cursor:number):EvidencePage|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||!sourceMatches(x,pin)||
   x.unitId!==unitId||!UNIT_ID.test(unitId)||!hash(x.contentHash)||
   !text(x.chunk,8000)||!number(x.startOffset)||!number(x.endOffset)||
   !number(x.totalChars)||x.startOffset!==cursor||x.endOffset!==cursor+(x.chunk as string).length||
   (x.endOffset as number)>(x.totalChars as number)||typeof x.hasMore!=='boolean'||
   !safeSourceLink(x.sourceUrl))return null
 const more=x.hasMore as boolean, next=x.nextCursor
 if(more && (next!==x.endOffset ||(x.chunk as string).length!==8000))return null
 if(!more && (next!==null||x.endOffset!==x.totalChars))return null
 return {chunk:x.chunk as string,startOffset:x.startOffset as number,endOffset:x.endOffset as number,
  totalChars:x.totalChars as number,hasMore:more,nextCursor:more?next as number:null,
  unitId,contentHash:x.contentHash as string,sourceUrl:safeSourceLink(x.sourceUrl)!}
}
function evidenceRef(x:unknown):EvidenceRef|null{
 if(!isObject(x)||!text(x.text,480)||!UNIT_ID.test(String(x.unitId||''))||
    !number(x.lineNumber,0)||!number(x.messagePage,0,99)||!safeSourceLink(x.sourceUrl))return null
 return {text:x.text as string,unitId:x.unitId as string,lineNumber:x.lineNumber as number,
  messagePage:x.messagePage as number,sourceUrl:safeSourceLink(x.sourceUrl)!}
}
function fact(x:unknown):IntelligenceFact|null{
 if(!isObject(x)||!text(x.id,128)||!(x.id as string).length)return null
 const f:IntelligenceFact={id:x.id as string}
 for(const key of ['kind','predicate','modality','polarity','verification','reviewStatus','lifecycle','title','text','name','status'] as const){
  if(x[key]!==undefined){if(!text(x[key],2048))return null;f[key]=x[key] as string}
 }
 if(x.value!==undefined)f.value=x.value
 if(x.fit!==undefined)f.fit=x.fit
 if(x.evidence!==undefined){const e=x.evidence===null?null:evidenceRef(x.evidence);if(x.evidence!==null&&!e)return null;f.evidence=e}
 return f
}
export function asIntelligencePage(x:unknown,pin:SourcePin,kind:IntelligenceKind,offset:number):IntelligencePage|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||!sourceMatches(x,pin)||x.kind!==kind||
    !number(x.offset,0,15000)||x.offset!==offset||!number(x.total)||
    typeof x.hasMore!=='boolean'||!Array.isArray(x.items)||x.items.length>15)return null
 const items=x.items.map(fact)
 if(items.some(x=>!x)||offset+items.length>(x.total as number))return null
 const more=x.hasMore
 if(more && (x.nextOffset!==offset+15||offset+15>=(x.total as number)))return null
 if(!more&&x.nextOffset!==null)return null
 return {kind,items:items as IntelligenceFact[],total:x.total as number,
  offset,hasMore:more,nextOffset:more?x.nextOffset as number:null}
}
export function caseScreeningLabel(x:{status:string;total?:number}):string{
 if(x.status==='not_processed')return 'Not processed — no fit conclusion is available.'
 if(x.status==='stale')return 'Source version changed; refresh before interpreting findings.'
 if(x.status==='current'&&x.total===0)return 'No business cases extracted; this does not establish a qualified opportunity.'
 return 'Source-linked business cases are candidates for human review, not confirmed deals.'
}
export function reviewPriorityLabel(tier:string,points:number):string{
 const title=tier==='review_first'?'Review first':tier==='review'?'Review': 'Low information'
 return title+' · '+(number(points,0,100)?points:'—')+' rule points · human review only'
}
function summary(x:unknown):AssessmentSummary|null{
 if(!isObject(x)||!ASSESSMENT_ID.test(String(x.id||''))||!text(x.title,500)||
  !text(x.kind,100)||!text(x.status,100)||!text(x.tier,100)||!text(x.approval,100)||
  !number(x.priority,0,100)||!number(x.caseCount)||!number(x.reviewCount))return null
 return {id:x.id as string,kind:x.kind as string,title:x.title as string,status:x.status as string,
  tier:x.tier as string,priority:x.priority as number,approval:x.approval as string,
  caseCount:x.caseCount as number,reviewCount:x.reviewCount as number}
}
export function asAssessmentList(x:unknown):AssessmentList|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||!hash(x.graphHash)||!hash(x.reportHash)||
    !text(x.rulebookVersion,100)||!number(x.assessmentCount)||!number(x.offset,0,500)||
    Number(x.offset)%20!==0||x.pageSize!==20||typeof x.hasMore!=='boolean'||
    !Array.isArray(x.items)||x.items.length>20)return null
 const items=x.items.map(summary),count=x.assessmentCount as number,off=x.offset as number
 if(items.some(x=>!x)||off+items.length>count)return null
 if(x.hasMore&&(x.nextOffset!==off+20||off+20>=count))return null
 if(!x.hasMore&&x.nextOffset!==null)return null
 return {items:items as AssessmentSummary[],assessmentCount:count,offset:off,
  hasMore:x.hasMore,nextOffset:x.hasMore?x.nextOffset as number:null,
  graphHash:x.graphHash as string,reportHash:x.reportHash as string,rulebookVersion:x.rulebookVersion as string}
}
function loc(x:unknown):EvidenceLocator|null{
 if(!isObject(x)||!MEETING_ID.test(String(x.record_id||''))||!hash(x.source_hash)||
   !number(x.source_version,1)||!UNIT_ID.test(String(x.unit_id||''))||
   !number(x.start_offset)||!number(x.end_offset)||Number(x.start_offset)>=Number(x.end_offset)||
   !number(x.line_number))return null
 return {record_id:x.record_id as string,source_hash:x.source_hash as string,
  source_version:x.source_version as number,unit_id:x.unit_id as string,
  start_offset:x.start_offset as number,end_offset:x.end_offset as number,
  line_number:x.line_number as number}
}
export function asAssessmentDetail(x:unknown,expectedId:string):AssessmentDetail|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||!hash(x.graphHash)||!hash(x.reportHash)||
   !isObject(x.assessment))return null
 const a=x.assessment,e=a.evidence,p=a.priority
 if(a.id!==expectedId||!ASSESSMENT_ID.test(expectedId)||!text(a.title,500)||
  !text(a.summary,4000)||!text(a.kind,100)||!text(a.status,100)||
  !text(a.approval,100)||!text(a.ruleId,150)||!text(a.ruleVersion,100)||
  !text(a.nextAction,4000)||!isObject(p)||!text(p.tier,100)||!number(p.points,0,100)||
  !Array.isArray(a.warnings)||a.warnings.some(x=>!text(x,150))||
  !Array.isArray(a.dependencies)||a.dependencies.length>100||!isObject(e)||
  !Array.isArray(e.source_record_ids)||!Array.isArray(e.reference_ids)||!Array.isArray(e.locators)||
  e.source_record_ids.some(x=>!MEETING_ID.test(String(x)))||
  e.reference_ids.some(x=>!text(x,160))||e.locators.length>200)return null
 const locators=e.locators.map(loc)
 if(locators.some(x=>!x)||locators.some(x=>!(e.source_record_ids as unknown[]).includes(x?.record_id)))return null
 const r=isObject(x.review)?x.review:null
 const review=r&&text(r.status,100)&&number(r.eventCount)?{status:r.status as string,eventCount:r.eventCount as number}:null
 return {assessment:{id:expectedId,title:a.title as string,summary:a.summary as string,
  kind:a.kind as string,status:a.status as string,approval:a.approval as string,
  ruleId:a.ruleId as string,ruleVersion:a.ruleVersion as string,nextAction:a.nextAction as string,
  priority:{tier:p.tier as string,points:p.points as number},
  warnings:a.warnings as string[],dependencies:a.dependencies,
  evidence:{source_record_ids:e.source_record_ids as string[],reference_ids:e.reference_ids as string[],
   locators:locators as EvidenceLocator[]}},review,graphHash:x.graphHash as string,reportHash:x.reportHash as string}
}
export function asConnectedSummary(x:unknown):ConnectedSummary|null{
 if(!isObject(x)||x.ok!==true||x.status!=='current'||!hash(x.graphHash)||
  !number(x.sourceCount)||!text(x.processingStatus,100))return null
 const coverage:Record<string,number>={}
 if(isObject(x.coverage))for(const [k,v] of Object.entries(x.coverage))if(number(v)&&k.length<=100)coverage[k]=v as number
 return {graphHash:x.graphHash as string,sourceCount:x.sourceCount as number,
  coverage,processingStatus:x.processingStatus as string}
}
/** Print a documented scalar, never fabricate a conversion or imply confidence. */
export function observationValue(value:unknown):string{
 if(typeof value==='string')return value.slice(0,1600)
 if(typeof value==='number'&&Number.isFinite(value))return String(value)
 if(typeof value==='boolean')return String(value)
 if(isObject(value))for(const name of ['text','raw','normalized','label','name']){
  if(typeof value[name]==='string')return String(value[name]).slice(0,1600)
 }
 return 'Structured source value; inspect original evidence before interpretation.'
}