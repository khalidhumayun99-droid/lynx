/**
 * Server-side QBO Records read + edit/archive previews for an already verified
 * LYNX OTP administrator with an independent qbo.records.read grant.
 * No mutation, no arbitrary SQL, no public record enumerator.
 */
import {
 QBO_ADMIN_COLUMNS,QBO_FIELD_SPECS,validateQboPatch,validateQboSchemaColumns,
 type QboRecord
} from '../admin-control/qbo-field-contract.ts'
import {validateQboReferencePatch} from './qbo-field-options.ts'

const SELECT_FIELDS=QBO_ADMIN_COLUMNS.join(',')
const MAX_LIMIT=25
const RESPONSE_ID=/^[A-Za-z0-9][A-Za-z0-9:_-]{0,79}$/
const fail=(error:string,status=400)=>({status,body:{ok:false,error}})
const ok=<T extends object>(data:T)=>({status:200,body:{ok:true,readOnly:true,...data}})
const readText=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length<=max?v.trim():null
const safeNumber=(value:unknown,defaultValue:number,max:number)=>{
 const n=typeof value==='number'?value:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN
 return Number.isSafeInteger(n)&&n>=0&&n<=max?n:defaultValue
}
function source(row:QboRecord){
 return row.refresh_run_id==='CHUCK_SLACK'?'CHUCK_SLACK':
  typeof row.refresh_run_id==='string'&&row.refresh_run_id?'QFR_OR_HISTORICAL':'UNKNOWN'
}
async function allRows(db:D1Database,sql:string,values:unknown[]){
 const out=await db.prepare(sql).bind(...values).all<Record<string,unknown>>()
 return out.results||[]
}
async function record(db:D1Database,id:string):Promise<QboRecord|null>{
 const row=await db.prepare('SELECT '+SELECT_FIELDS+' FROM qbo_records WHERE id=? LIMIT 1')
  .bind(id).first<QboRecord>()
 return row?({...row,id:String(row.id)} as QboRecord):null
}
export async function listQboForAdmin(db:D1Database,input:{query?:unknown;offset?:unknown;limit?:unknown}){
 const query=readText(input.query??'',40)
 if(query===null)return fail('Search must be at most 40 characters')
 const offset=safeNumber(input.offset??0,0,5000)
 const limit=safeNumber(input.limit??MAX_LIMIT,MAX_LIMIT,MAX_LIMIT)||MAX_LIMIT
 if(query&&query.length<2)return fail('Enter at least two characters to search')
 // ID/account/company/prospect search, bounded to one indexed-ish page.
 // SQL identifiers are constant, and wildcard characters are escaped.
 const term='%'+(query||'').replace(/[\\%_]/g,'\\$&')+'%'
 if(new TextEncoder().encode(term).length>50)return fail('Search exceeds D1 pattern limit')
 const where=query?(
  "WHERE id LIKE ? ESCAPE '\\' OR account LIKE ? ESCAPE '\\' "+
  "OR company_name LIKE ? ESCAPE '\\' OR prospect_name LIKE ? ESCAPE '\\' "
 ):''
 const values=query?[term,term,term,term,limit+1,offset]:[limit+1,offset]
 const sql='SELECT id,record_type,qbo,account,company_name,prospect_name,'+
  'achievement_date,booked_date,canonical_status,atl,refresh_run_id,updated_at '+
  'FROM qbo_records '+where+
  'ORDER BY COALESCE(achievement_date,booked_date,actual_date) DESC,id DESC LIMIT ? OFFSET ?'
 const rows=await allRows(db,sql,values)
 return ok({records:rows.slice(0,limit).map(x=>({
  id:String(x.id),recordType:x.record_type,qbo:x.qbo,account:x.account,
  company:x.company_name,prospect:x.prospect_name,
  achievementDate:x.achievement_date,bookedDate:x.booked_date,
  status:x.canonical_status,atl:x.atl,
  source:source(x),updatedAt:x.updated_at
 })),hasMore:rows.length>limit,offset,limit,query})
}
export async function getQboForAdmin(db:D1Database,idValue:unknown){
 if(typeof idValue!=='string'||!RESPONSE_ID.test(idValue))return fail('Invalid Response ID')
 const row=await record(db,idValue)
 if(!row)return fail('QBO record not found',404)
 return ok({record:row,source:source(row),fields:QBO_FIELD_SPECS})
}
export async function previewQboForAdmin(db:D1Database,input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))return fail('Invalid preview')
 const v=input as Record<string,unknown>,keys=Object.keys(v)
 if(keys.length!==4||!['id','expectedUpdatedAt','patch','reason'].every(k=>k in v))
  return fail('Expected id, expectedUpdatedAt, patch and reason')
 if(typeof v.id!=='string'||!RESPONSE_ID.test(v.id)||
  !(v.expectedUpdatedAt===null||typeof v.expectedUpdatedAt==='string')||
  (typeof v.expectedUpdatedAt==='string'&&v.expectedUpdatedAt.length>75)||
  typeof v.reason!=='string'||v.reason.trim()!==v.reason||
  v.reason.length<12||v.reason.length>500)return fail('Invalid id, version or audit reason')
 const row=await record(db,v.id)
 if(!row)return fail('QBO record not found',404)
 if(row.updated_at!==v.expectedUpdatedAt)
  return fail('The record changed. Reload and preview again.',409)
 const validated=validateQboPatch(v.patch,row)
 if(!validated.ok)return fail(validated.error,400)
 const references=await validateQboReferencePatch(db,validated.patch)
 if(!references.ok)return fail(references.error,400)
 return ok({id:v.id,source:source(row),expectedUpdatedAt:row.updated_at,
  before:validated.before,after:validated.after,advancedFields:validated.advancedFields,
  warnings:validated.warnings,requiresStepUp:true,
  applied:false,commitAvailable:false})
}
export async function previewArchiveQboForAdmin(db:D1Database,input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))return fail('Invalid request')
 const v=input as Record<string,unknown>,keys=Object.keys(v)
 if(keys.length!==3||!['id','expectedUpdatedAt','reason'].every(k=>k in v)||
  typeof v.id!=='string'||!RESPONSE_ID.test(v.id)||
  (v.expectedUpdatedAt!==null&&typeof v.expectedUpdatedAt!=='string')||
  typeof v.reason!=='string'||v.reason.trim().length<12||v.reason.length>500)
  return fail('A valid record, version and explanatory reason are required')
 const row=await record(db,v.id)
 if(!row)return fail('QBO record not found',404)
 if(row.updated_at!==v.expectedUpdatedAt)
  return fail('The record changed. Reload and preview again.',409)
 // Do not expose the linked approval or recording details in a preview.
 // A-series and YYMMDD-N records share the canonical master. Never query
 // legacy intake tables: strict-mode submissions deliberately skip them.
 const submissionEvidence=await db.prepare(
  "SELECT CASE WHEN workflow_submission_id IS NOT NULL "+
  "AND TRIM(workflow_submission_id)<>'' THEN 1 ELSE 0 END AS n "+
  "FROM qbo_records WHERE id=?"
 ).bind(v.id).first<{n:number}>()
 return ok({id:v.id,source:source(row),reason:v.reason.trim(),
  current:{recordType:row.record_type,qbo:row.qbo,account:row.account,
   achievementDate:row.achievement_date,refreshRunId:row.refresh_run_id},
  linkedIntakeSubmissions:Number(submissionEvidence?.n||0),
  linkedSubmissionEvidence:Number(submissionEvidence?.n||0),
  action:'archive',reversible:true,
  effect:'Record must be excluded from ALL QBO reporting, and remain suppressed on future source refreshes.',
  warnings:['No change has been made. Archiving requires a separately authorized, signed confirmation.',
   'CHUCK intake approvals, recording references and source history must remain auditable.'],
  applied:false,commitAvailable:false})
}
export async function verifiedQboSchema(db:D1Database){
 const info=await db.prepare("PRAGMA table_info('qbo_records')").all<{name:string}>()
 return validateQboSchemaColumns((info.results||[]).map(x=>x.name))
}
