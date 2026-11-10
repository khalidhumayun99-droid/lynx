/** Isolated Cloudflare preview. Synthetic fixtures only; no service or DB bindings. */
type PreviewEnv = { ASSETS: { fetch(request: Request): Promise<Response> } }
type ExampleAccount = {
  account_id: string; client_name: string; sir_name: string; atl_name: string;
  next_delivery_due_date: string | null; delivery_schedule_note: string | null;
  record_version: number;
}
const DAY_MS = 86_400_000
const accounts: ExampleAccount[] = [
  {account_id:'acct_example_foundry',client_name:'Example Foundry Co.',sir_name:'Example SIR 1',atl_name:'ATL Alpha (Example)',next_delivery_due_date:null,delivery_schedule_note:null,record_version:1},
  {account_id:'acct_example_precision',client_name:'Example Precision Parts',sir_name:'Example SIR 2',atl_name:'ATL Alpha (Example)',next_delivery_due_date:null,delivery_schedule_note:null,record_version:1},
  {account_id:'acct_example_distribution',client_name:'Example Industrial Distribution',sir_name:'Example SIR 3',atl_name:'ATL Beta (Example)',next_delivery_due_date:null,delivery_schedule_note:null,record_version:1},
  {account_id:'acct_example_machining',client_name:'Example CNC Machining',sir_name:'Example SIR 4',atl_name:'ATL Beta (Example)',next_delivery_due_date:null,delivery_schedule_note:null,record_version:1},
  {account_id:'acct_example_castings',client_name:'Example Castings Group',sir_name:'Example SIR 5',atl_name:'ATL Gamma (Example)',next_delivery_due_date:null,delivery_schedule_note:null,record_version:1},
]
const examples = [
  ['f1','acct_example_foundry',1,124,'SHARED','APPROVED'],
  ['f2','acct_example_precision',2,82,'SHARED','AWAITING_REPLY'],
  ['f3','acct_example_foundry',4,111,'NOT_SHARED','NOT_SENT'],
  ['f4','acct_example_precision',6,75,'SHARED','APPROVED'],
  ['d1','acct_example_distribution',0,178,'SHARED','APPROVED'],
  ['d2','acct_example_distribution',3,160,'SHARED','AWAITING_REPLY'],
  ['d3','acct_example_machining',6,134,'NOT_SHARED','NOT_SENT'],
  ['c1','acct_example_castings',1,205,'SHARED','APPROVED'],
  ['c2','acct_example_castings',4,199,'SHARED','APPROVED'],
  ['p1','acct_example_foundry',9,110,'SHARED','APPROVED'],
  ['p2','acct_example_machining',12,77,'SHARED','APPROVED'],
  ['p3','acct_example_castings',14,210,'SHARED','APPROVED'],
] as const
const ist = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'})
function istDate(value:Date):string {
 const parts=ist.formatToParts(value)
 const part=(name:string)=>parts.find(x=>x.type===name)?.value || ''
 return part('year')+'-'+part('month')+'-'+part('day')
}
function fixtureSheet(spec:typeof examples[number]){
 const [key,accountId,daysAgo,leads,sharing,verification]=spec
 const owner=accounts.find(x=>x.account_id===accountId)!
 return {
  workbook_id:'example_'+key,workbook_name:'Fictional dataset '+key.toUpperCase(),
  processed_at:new Date(Date.now()-daysAgo*DAY_MS).toISOString(),
  total_leads:leads,account_id:accountId,client_name:owner.client_name,
  sir_name:owner.sir_name,atl_name:owner.atl_name,campaign:'Example campaign',
  year:null,month:null,week:null,mapping_status:'MATCHED',
  sdr_sharing_status:sharing,sdr_shared_date:null,shared_to_atl_name:null,
  client_verification_status:verification,client_shared_date:null,
  client_response_date:null,client_followup_due_date:null,campaign_focus:null,
  priority_notes:null,manager_notes:null,record_version:1,
 }
}
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{
  'Cache-Control':'no-store',
  'X-Preview-Data':'synthetic',
  'X-Content-Type-Options':'nosniff',
}})
function sampleApi(url:URL):Response {
 const sheets=examples.map(fixtureSheet)
 if(url.pathname==='/api/operations/accounts') return json({ok:true,preview:true,accounts})
 if(url.pathname==='/api/operations/sheets') {
  const offsetParam=url.searchParams.get('offset')??'0'
  const limitParam=url.searchParams.get('limit')??'100'
  if(!/^\d{1,5}$/.test(offsetParam)||!/^\d{1,3}$/.test(limitParam))return json({ok:false,error:'Invalid pagination'},400)
  const offset=Number(offsetParam),limit=Math.min(100,Number(limitParam))
  if(limit<1||offset>2000)return json({ok:false,error:'Invalid pagination'},400)
  return json({ok:true,preview:true,sheets:sheets.slice(offset,offset+limit),total:sheets.length,scan_truncated:false})
 }
 if(url.pathname==='/api/operations/summary'){
  const today=istDate(new Date())
  const todayRows=sheets.filter(x=>istDate(new Date(x.processed_at))===today)
  return json({ok:true,preview:true,today,cleaned_today:todayRows.length,total_leads_today:todayRows.reduce((n,x)=>n+x.total_leads,0),shared:sheets.filter(x=>x.sdr_sharing_status==='SHARED').length,not_shared:sheets.filter(x=>x.sdr_sharing_status==='NOT_SHARED').length,unrecorded:0,awaiting_reply:sheets.filter(x=>x.client_verification_status==='AWAITING_REPLY').length,scan_truncated:false})
 }
 return json({ok:false,error:'Preview API route not found'},404)
}
const worker={
 async fetch(request:Request,env:PreviewEnv):Promise<Response>{
  const url=new URL(request.url)
  if(url.pathname.startsWith('/api/')){
   if(!url.pathname.startsWith('/api/operations/'))return json({ok:false,error:'Private CHUCK APIs are disabled in this synthetic preview'},404)
   if(request.method!=='GET')return json({ok:false,error:'Preview is read-only'},405)
   return sampleApi(url)
  }
  if(request.method!=='GET' && request.method!=='HEAD')return json({ok:false,error:'Preview is read-only'},405)
  if(url.pathname==='/')return Response.redirect(new URL('/ATLClusters',url),302)
  // Restrict the preview to the ATL route and its compiled public assets.
  // Legacy ATL preview route now redirects within the LYNX SPA to SDR Insights clusters.
  if(url.pathname!=='/ATLClusters' && url.pathname!=='/ATLClusters/' &&
     !/^\/Insights(?:\/(?:clusters|sdrs|meetings|sdr\/demo-[a-z0-9-]+))?\/?$/.test(url.pathname) &&
     !url.pathname.startsWith('/assets/') &&
     !/^\/(?:icon(?:-light-32x32|-dark-32x32)?\.(?:svg|png)|apple-icon\.png|favicon\.ico)$/.test(url.pathname))
   return json({ok:false,error:'Not part of the ATL preview'},404)
  return env.ASSETS.fetch(request)
 }
}
export default worker
