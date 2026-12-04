/** GET /exports serves an authenticated selector or CSV attachment. All QBO reads are scoped. */
import {authorizeQboExportActor,type QboExportEnv} from './qbo-export-access.ts'
import {QBO_EXPORT_QUERY,QBO_EXPORT_FIRST_PAGE_QUERY,QBO_EXPORT_ADMIN_QUERY,QBO_EXPORT_ADMIN_FIRST_PAGE_QUERY,QBO_EXPORT_ATL_QUERY,QBO_EXPORT_ATL_FIRST_PAGE_QUERY} from './qbo-export-query.ts'
import {renderQboExportSelector} from './qbo-export-selector.ts'
import {parseQboDownloadColumns,parseQboExportDateRange,selectQboRowsByDate,normalizeQboExportRow,type RawQboExportRow} from './qbo-export-model.ts'
import {buildSelectedQboCsv,type QboExportRow} from '../../features/exports/qbo-export-columns.ts'

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}
const fail=(message:string,status:number,extra:Record<string,string>={})=>new Response(message+'\n',{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8',...extra}})
const PAGE=250,MAX_ROWS=10000
export async function readScopedQboRows(db:D1Database,userId:number,today:string,role:'tl'|'atl'='tl'):Promise<QboExportRow[]>{
 if(!Number.isSafeInteger(userId)||userId<=0)throw Error('Invalid actor')
 return readExportRows(db,userId,today,role)
}
/** null is an internal-only admin scope marker, never parsed from the URL. */
async function readExportRows(db:D1Database,userId:number|null,today:string,role:'tl'|'atl'='tl'):Promise<QboExportRow[]>{
 const rows:QboExportRow[]=[]
 const seen=new Set<string>()
 let last:string|number|null=null
 for(let i=0;i<=Math.ceil(MAX_ROWS/PAGE);i++){
  const statement:D1PreparedStatement=userId===null
   ?last===null?db.prepare(QBO_EXPORT_ADMIN_FIRST_PAGE_QUERY).bind(PAGE):db.prepare(QBO_EXPORT_ADMIN_QUERY).bind(last,last,PAGE)
   :role==='atl'
    ?last===null?db.prepare(QBO_EXPORT_ATL_FIRST_PAGE_QUERY).bind(userId,PAGE):db.prepare(QBO_EXPORT_ATL_QUERY).bind(userId,last,last,PAGE)
    :last===null?db.prepare(QBO_EXPORT_FIRST_PAGE_QUERY).bind(userId,PAGE):db.prepare(QBO_EXPORT_QUERY).bind(userId,last,last,PAGE)
  const result:{success?:boolean;results?:RawQboExportRow[]}=await statement.all<RawQboExportRow>()
  const batch:RawQboExportRow[]|undefined=result.results
  if(result.success===false||!Array.isArray(batch)||batch.length>PAGE)throw Error('Invalid D1 result')
  for(const raw of batch){
   const row=normalizeQboExportRow(raw,today)
   if(seen.has(row.response_id))throw Error('Duplicate QBO Response ID')
   seen.add(row.response_id);rows.push(row)
   if(rows.length>MAX_ROWS)throw Error('Export exceeds supported size')
  }
  if(batch.length<PAGE)return rows
  const next:unknown=batch[batch.length-1].response_id
  if(!((typeof next==='string'&&next.trim())||(typeof next==='number'&&Number.isSafeInteger(next)&&next>0))||String(next)===String(last))throw Error('Invalid pagination')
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
 if(!actor||!env.injcoedb)return fail('Sign in to LYNX at /Login as a verified SDR ATL, SDR Team Lead, Admin or Super Admin, then open /exports.',403)
 // ChatGPT may append this exact benign attribution parameter to the link.
 // Do not accept arbitrary tracking or any identity/scope parameters.
 if(url.searchParams.getAll('utm_source').length===1&&url.searchParams.get('utm_source')==='chatgpt.com')url.searchParams.delete('utm_source')
 if(!url.search)return renderQboExportSelector(headers)
 let columns,range
 try{
  columns=parseQboDownloadColumns(url)
  range=parseQboExportDateRange(url)
 }catch{return fail('Invalid export columns, dates or parameters. Open /exports and check the selection.',400)}
 try{
  const today=istToday()
  const scopedRows=actor.role==='admin'
   ?await readExportRows(env.injcoedb,null,today)
   :await readScopedQboRows(env.injcoedb,actor.userId,today,actor.role)
  const rows=selectQboRowsByDate(scopedRows,range)
  const finalActor=await authorizeQboExportActor(request,env)
  if(!finalActor||(actor.role==='admin'
   ?finalActor.role!=='admin'||finalActor.publicId!==actor.publicId
   :finalActor.role!==actor.role||finalActor.userId!==actor.userId))return fail('Session no longer authorized.',403)
  if(!scopedRows.length){
   console.warn('LYNX_QBO_EXPORT',{role:actor.role==='admin'?'Admin export':actor.role==='atl'?'SDR ATL':'SDR TL',status:'empty_scope',rowCount:0})
   return fail('No QBO records are available within your authorized export scope. Contact the LYNX administrator to verify reporting-line and record attribution. No empty CSV was downloaded.',409)
  }
  if(!rows.length){
   console.info('LYNX_QBO_EXPORT',{role:actor.role==='admin'?'Admin export':actor.role==='atl'?'SDR ATL':'SDR TL',status:'no_date_matches',scopedCount:scopedRows.length,rowCount:0,dateBasis:range.basis})
   return fail('No QBO records match the selected dates. Open /exports and choose a wider range or a different date basis. No empty CSV was downloaded.',422)
  }
  const csv=buildSelectedQboCsv(rows,columns)
  // Never truncate or return a partially generated attachment.
  if(new TextEncoder().encode(csv).length>15*1024*1024)return fail('Export exceeds supported size.',413)
  console.info('LYNX_QBO_EXPORT',{role:actor.role==='admin'?'Admin export':actor.role==='atl'?'SDR ATL':'SDR TL',rowCount:rows.length,columnCount:columns.length,status:'success'})
  return new Response(csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="LYNX_QBO_'+today+'.csv"'}})
 }catch{
  console.warn('LYNX_QBO_EXPORT',{role:actor.role==='admin'?'Admin export':actor.role==='atl'?'SDR ATL':'SDR TL',status:'failed'})
  return fail('QBO export is temporarily unavailable. No partial file was returned.',503)
 }
}
