/** GET /exports serves an authenticated selector or CSV attachment. All QBO reads are scoped. */
import {authorizeQboExportActor,type QboExportEnv} from './qbo-export-access.ts'
import {QBO_EXPORT_QUERY} from './qbo-export-query.ts'
import {renderQboExportSelector} from './qbo-export-selector.ts'
import {parseQboDownloadColumns,normalizeQboExportRow,type RawQboExportRow} from './qbo-export-model.ts'
import {buildSelectedQboCsv,type QboExportRow} from '../../features/exports/qbo-export-columns.ts'

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}
const fail=(message:string,status:number,extra:Record<string,string>={})=>new Response(message+'\n',{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8',...extra}})
const PAGE=250,MAX_ROWS=10000
export async function readScopedQboRows(db:D1Database,userId:number,today:string):Promise<QboExportRow[]>{
 if(!Number.isSafeInteger(userId)||userId<=0)throw Error('Invalid actor')
 const rows:QboExportRow[]=[]
 const seen=new Set<string>()
 let last:string|null=null
 for(let i=0;i<=Math.ceil(MAX_ROWS/PAGE);i++){
  const result:{success?:boolean;results?:RawQboExportRow[]}=await db.prepare(QBO_EXPORT_QUERY).bind(userId,last,last,PAGE).all<RawQboExportRow>()
  const batch:RawQboExportRow[]=result.results??[]
  if(result.success===false||batch.length>PAGE)throw Error('Invalid D1 result')
  for(const raw of batch){
   const row=normalizeQboExportRow(raw,today)
   if(seen.has(row.response_id))throw Error('Duplicate QBO Response ID')
   seen.add(row.response_id);rows.push(row)
   if(rows.length>MAX_ROWS)throw Error('Export exceeds supported size')
  }
  if(batch.length<PAGE)return rows.sort((a,b)=>String(a.achievement_date??'').localeCompare(String(b.achievement_date??''))||a.response_id.localeCompare(b.response_id))
  const next:unknown=batch[batch.length-1].response_id
  if(typeof next!=='string'||next===last)throw Error('Invalid pagination')
  last=next
 }
 throw Error('Export exceeds supported size')
}
function istToday(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value??'').join('-')
}
export async function handleQboExport(request:Request,env:QboExportEnv):Promise<Response>{
 if(env.LYNX_QBO_EXPORTS_ENABLED!=='true')return fail('QBO export is not enabled.',404)
 if(request.method!=='GET')return fail('Method not allowed.',405,{Allow:'GET'})
 const url=new URL(request.url)
 if(url.protocol!=='https:')return fail('Secure HTTPS is required.',403)
 const site=request.headers.get('Sec-Fetch-Site')
 if((site==='cross-site'||site==='same-site')&&(request.headers.get('Sec-Fetch-Mode')!=='navigate'||request.headers.get('Sec-Fetch-User')!=='?1'))
  return fail('Open the export URL directly.',403)
 const actor=await authorizeQboExportActor(request,env)
 if(!actor||!env.injcoedb)return fail('Sign in to LYNX at /Login as a verified SDR Team Lead, then open /exports.',403)
 if(!url.search)return renderQboExportSelector(headers)
 let columns
 try{columns=parseQboDownloadColumns(url)}catch{return fail('Invalid export columns or parameters.',400)}
 try{
  const today=istToday()
  const rows=await readScopedQboRows(env.injcoedb,actor.userId,today)
  const csv=buildSelectedQboCsv(rows,columns)
  // Never truncate or return a partially generated attachment.
  if(new TextEncoder().encode(csv).length>15*1024*1024)return fail('Export exceeds supported size.',413)
  const finalActor=await authorizeQboExportActor(request,env)
  if(!finalActor||finalActor.userId!==actor.userId)return fail('Session no longer authorized.',403)
  console.info('LYNX_QBO_EXPORT',{role:'SDR TL',rowCount:rows.length,columnCount:columns.length,status:'success'})
  return new Response(csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="LYNX_QBO_'+today+'.csv"'}})
 }catch{
  console.warn('LYNX_QBO_EXPORT',{role:'SDR TL',status:'failed'})
  return fail('QBO export is temporarily unavailable. No partial file was returned.',503)
 }
}
