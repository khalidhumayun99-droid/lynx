import {OgPageLead,OgMetricStrip,OgMetric,OgFocusLine} from '@/features/lynx-og/core-work'
import {useCallback,useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {AdminChangePreview} from './change-preview'
import {AdminQboRecords} from './qbo-records'
import {AdminFullEditor} from './full-editor'
import {ProgressiveFrame,SectionRailLink} from '@/features/prototype/story-progressive'
import {ArrowLeft,BookOpenCheck,Building2,History,LockKeyhole,RefreshCw,Search,ShieldCheck,UsersRound,UserRoundCheck,Link2,Clock3} from 'lucide-react'

type Account={
 account:string;coe_member_id:string|null;sdr_member_id:string|null;apm_member_id:string|null
 pm_member_id:string|null;atl_member_id:string|null;atl_name:string|null
 sagi_workspace_label:string|null;active:number;updated_at:string|null
}
type Person={
 member_id:string;name:string;email:string|null;team:string|null
 role:string;manager_member_id:string|null;active:number;updated_at:string|null
 accessRole?:'NONE'|'ADMIN'|'SUPER_ADMIN'|'UNAVAILABLE';accessVersion?:string|null;roles?:string[];otpReady?:boolean
}
type Sdr={
 sdr_member_id:string;sdr_name:string|null;sdr_email:string|null
 atl_member_id:string|null;atl_name:string|null;tl_member_id:string|null
 tl_name:string|null;active:number;updated_at:string|null
}
type Stats={
 totalAccounts:number;totalPeople:number;totalSdrMappings:number
 activeAccounts:number;unmappedAccounts:number;unmappedSdrs:number
 auditEvents:number|null;mappingHistoryEvents:number|null
 auditAvailable:boolean;mappingHistoryAvailable:boolean
 accountListTruncated:boolean;peopleListTruncated:boolean;sdrListTruncated:boolean
}
type Snapshot={
 ok:true;operatorId:string;role:'admin';readOnly:true;source:'injcoedb';viewerMode?:boolean
 accounts:Account[];people:Person[];sdrs:Sdr[]
 atls:{memberId:string;name:string}[]
 stats:Stats
}
type Event={
 eventId:string;operatorId:string;entity:string;key:string;action:string
 before:Record<string,unknown>|null;after:Record<string,unknown>|null
 reason:string|null;at:string;source:'admin_control_audit_log'|'mapping_audit_log'
}
type Audit={
 ok:true;readOnly:true;auditAvailable:boolean;mappingHistoryAvailable:boolean
 auditCount:number|null;mappingHistoryCount:number|null
 historyTruncated:boolean;events:Event[]
}
type Tab='accounts'|'sdrs'|'people'|'audit'|'qbo'
const panel='og-performance-card rounded-2xl border border-slate-200 bg-white shadow-sm'
const button='inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-50'
const tabs:[Tab,string][]=[['accounts','Clients & Accounts'],['sdrs','SDR Assignments'],['people','Organization'],['audit','Change History'],['qbo','QBO Records']]
const date=(raw:string|null|undefined)=>{
 if(!raw)return '—'
 const parsed=new Date(raw)
 return Number.isNaN(parsed.valueOf())?raw:parsed.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})
}
const value=(v:unknown)=>v===null||v===undefined||v===''?'—':String(v)
const isActive=(value:unknown)=>Number(value)===1
const normalized=(v:unknown)=>String(v??'').toLowerCase()
const formatChange=(event:Event)=>{
 const left=event.before||{},right=event.after||{}
 const keys=[...new Set([...Object.keys(left),...Object.keys(right)])]
 return keys.filter(k=>JSON.stringify(left[k])!==JSON.stringify(right[k]))
  .slice(0,4).map(k=>k.replaceAll('_',' ')+': '+value(left[k])+' → '+value(right[k]))
  .join(' · ')||'Recorded change'
}
async function authorizedGet<T>(path:string):Promise<T>{
 const res=await fetch('/api/lynx-auth/admin/control/'+path,{
  credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}
 })
 const data=await res.json().catch(()=>({})) as Record<string,unknown>
 if(res.status===401)throw Error('Your LYNX session expired. Sign in again with CHUCK.')
 if(res.status===403)throw Error('This account does not have the LYNX administrator permission.')
 if(!res.ok||data.ok!==true||data.readOnly!==true)
  throw Error(typeof data.error==='string'?data.error:'Admin Control data is temporarily unavailable.')
 return data as T
}
export function AdminControlPage(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null)
 const [audit,setAudit]=useState<Audit|null>(null)
 const [loading,setLoading]=useState(true)
 const [refreshing,setRefreshing]=useState(false)
 const [error,setError]=useState('')
 const [tab,setTab]=useState<Tab>('accounts')
 const [search,setSearch]=useState('')
 const refresh=useCallback(async()=>{
  const [s,a]=await Promise.all([
   authorizedGet<Snapshot>('snapshot'),authorizedGet<Audit>('audit')
  ])
  setSnapshot(s);setAudit(a);setError('')
 },[])
 useEffect(()=>{
  let mounted=true
  void (async()=>{
   try{
    const [s,a]=await Promise.all([
     authorizedGet<Snapshot>('snapshot'),authorizedGet<Audit>('audit')
    ])
    if(mounted){setSnapshot(s);setAudit(a);setError('')}
   }catch(e){if(mounted)setError(e instanceof Error?e.message:'Unable to load Admin Control')}
   finally{if(mounted)setLoading(false)}
  })()
  return()=>{mounted=false}
 },[])
 const doRefresh=async()=>{
  setRefreshing(true)
  try{await refresh()}
  catch(e){setError(e instanceof Error?e.message:'Unable to refresh')}
  finally{setRefreshing(false)}
 }
 const query=search.trim().toLowerCase()
 const accounts=useMemo(()=>snapshot?.accounts.filter(x=>
  normalized(x.account+' '+value(x.atl_name)+' '+value(x.sagi_workspace_label)+' '+value(x.coe_member_id)+' '+value(x.sdr_member_id)+' '+value(x.apm_member_id)+' '+value(x.pm_member_id)).includes(query))||[],[snapshot,query])
 const sdrs=useMemo(()=>snapshot?.sdrs.filter(x=>
  normalized(value(x.sdr_name)+' '+value(x.sdr_email)+' '+value(x.atl_name)+' '+value(x.tl_name)).includes(query))||[],[snapshot,query])
 const people=useMemo(()=>snapshot?.people.filter(x=>
  normalized(value(x.name)+' '+value(x.email)+' '+value(x.role)).includes(query))||[],[snapshot,query])
 const events=useMemo(()=>audit?.events.filter(x=>
  normalized(x.key+' '+x.entity+' '+x.action+' '+x.operatorId).includes(query))||[],[audit,query])
 const statCards=snapshot?[
  {label:'Managed accounts',count:snapshot.stats.totalAccounts,icon:Building2},
  {label:'Active accounts',count:snapshot.stats.activeAccounts,icon:ShieldCheck},
  {label:'SDR mappings',count:snapshot.stats.totalSdrMappings,icon:UsersRound},
  {label:'Unassigned accounts',count:snapshot.stats.unmappedAccounts,icon:Link2},
  {label:'Unassigned SDRs',count:snapshot.stats.unmappedSdrs,icon:UserRoundCheck},
  {label:'Logged mapping changes',count:(snapshot.stats.auditEvents||0)+(snapshot.stats.mappingHistoryEvents||0),icon:History}
 ]:[]
 return <main className="og-governance-main min-h-screen bg-[#f6f8fc] text-slate-900"><ProgressiveFrame enabled={!!snapshot} title="Administration" navigationLabel="Administration navigation" scope="admin" rail={<><SectionRailLink id="admin-overview">Overview</SectionRailLink>{snapshot&&!snapshot.viewerMode&&<SectionRailLink id="admin-changes">Audited changes</SectionRailLink>}<SectionRailLink id="admin-registers">Governance registers</SectionRailLink></>}>
  <div id="admin-overview" tabIndex={-1} className="og-control-top">
   <Link to="/MyWorkspace" className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700"><ArrowLeft className="size-4"/>Employee workspace</Link>
   <OgPageLead eyebrow="CHUCK / Governance" title="Admin Control" description="Manage verified employee identities, account ownership, QBO records and audited organizational changes."
    actions={<>{snapshot&&!snapshot.viewerMode&&<Link to="/COE/Dashboard" className={button}>COE Intelligence</Link>}<button type="button" onClick={()=>void doRefresh()} className={button} disabled={refreshing||loading||!snapshot}><RefreshCw className={'size-4 '+(refreshing?'animate-spin':'')}/>Refresh live data</button></>}>
    <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">{snapshot?.viewerMode?'Verified management viewer':snapshot?'Verified Slack OTP admin':'Administrator verification required'}</span><span className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">{snapshot?.viewerMode?'Read-only management access':'Edits require verified privileges and a signed audit'}</span></div>
   </OgPageLead>
  </div>
  <div className="og-admin-body mx-auto max-w-7xl px-5 py-8 sm:px-8">
   {loading&&<div className={panel+' p-12 text-center text-sm text-slate-500'} role="status">Verifying administrator session and loading CHUCK records…</div>}
   {error&&<div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800" role="alert">{error}
    <p className="mt-2"><Link className="font-semibold underline" to="/Insights/admin">Open your verified employee admin profile</Link></p>
   </div>}
   {!loading&&snapshot&&<>
    <OgFocusLine aside={'Source: '+snapshot.source}>Accounts, people & ownership</OgFocusLine>
    <p className="mb-4 text-xs og-core-muted">Live CHUCK D1 mapping data · Session: {snapshot.operatorId}</p>
    <OgMetricStrip label="Admin Control metrics">{statCards.map(item=><OgMetric key={item.label} label={item.label} value={item.count.toLocaleString('en-IN')} icon={<item.icon className="size-4"/>}/>)}</OgMetricStrip>
    <div className="mt-5 mb-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-600">
     <LockKeyhole className="mt-0.5 size-4 shrink-0 text-indigo-600"/>
     <p><strong className="text-slate-800">Two roles maximum: one operational plus one optional Admin or Super Admin.</strong> TL/ATL retain only their operational privileges. Operational role and business-record edits require verified Admin or Super Admin access, fresh OTP, signed preview, reason, CHUCK validation and immutable audit. Only Super Admin may manage administrator privileges. Unapproved deployments remain read-only.</p>
    </div>
    {!snapshot.viewerMode&&<><div id="admin-changes" tabIndex={-1}><OgFocusLine>Audited business changes</OgFocusLine><AdminFullEditor people={snapshot.people} accountRows={snapshot.accounts} onCommitted={refresh}/>
    <AdminChangePreview accounts={snapshot.accounts} sdrs={snapshot.sdrs} atls={snapshot.atls||[]}/></div></>}
    <OgFocusLine>Governance registers</OgFocusLine><section id="admin-registers" tabIndex={-1} className={panel+' overflow-hidden'}>
     <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
      <div className="og-control-tabs flex flex-wrap gap-2" role="tablist" aria-label="Admin Control sections">
       {tabs.map(([key,label])=><button key={key} type="button" role="tab" aria-selected={tab===key}
        onClick={()=>{setTab(key);setSearch('')}} className={'rounded-lg px-3.5 py-2 text-xs font-semibold transition '+(tab===key?'bg-indigo-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{label}</button>)}
      </div>
      {tab!=='qbo'&&<div className="relative">
       <Search className="absolute left-3 top-2.5 size-4 text-slate-400"/>
       <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records"
        aria-label="Search Admin Control records" className="max-w-xs rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500"/>
      </div>}
     </div>
     <div className="p-4 sm:p-5" role="tabpanel">
      {tab==='qbo'&&<AdminQboRecords viewerMode={snapshot.viewerMode===true}/>}
      {tab==='accounts'&&<>
       <div className="mb-4 flex flex-wrap justify-between gap-3 text-xs text-slate-500">
        <p>{accounts.length} shown · {snapshot.stats.totalAccounts} total accounts</p>
        <p>Historical QBO ownership is not rewritten when mappings change.</p>
       </div>
       <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs">
        <thead className="border-b border-slate-100 text-slate-500"><tr>
         {['Account','ATL owner','SAGI workspace','COE','SDR','APM','PM','Status','Last updated'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}
        </tr></thead><tbody>
         {accounts.map(row=><tr key={row.account} className="border-b border-slate-100 last:border-none">
          <td className="px-3 py-3 font-semibold">{row.account}</td>
          <td className="px-3 py-3">{row.atl_name||<span className="font-medium text-amber-700">Unassigned</span>}</td>
          <td className="px-3 py-3">{value(row.sagi_workspace_label)}</td>
          <td className="px-3 py-3 font-mono">{value(row.coe_member_id)}</td>
          <td className="px-3 py-3 font-mono">{value(row.sdr_member_id)}</td>
          <td className="px-3 py-3 font-mono">{value(row.apm_member_id)}</td>
          <td className="px-3 py-3 font-mono">{value(row.pm_member_id)}</td>
          <td className="px-3 py-3">{isActive(row.active)?'Active':'Inactive'}</td>
          <td className="px-3 py-3 text-slate-500">{date(row.updated_at)}</td>
         </tr>)}
        </tbody></table>{accounts.length===0&&<p className="py-8 text-center text-sm text-slate-500">No matching accounts.</p>}</div>
      </>}
      {tab==='sdrs'&&<>
       <p className="mb-4 text-xs text-slate-500">{sdrs.length} shown · {snapshot.stats.totalSdrMappings} SDR mappings · Slack member IDs are retained as immutable employee identifiers.</p>
       <div className="overflow-x-auto"><table className="w-full min-w-[740px] text-left text-xs">
        <thead className="border-b border-slate-100 text-slate-500"><tr>
         {['SDR','Slack member ID','ATL','TL','Status','Last updated'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}
        </tr></thead><tbody>
        {sdrs.map(row=><tr key={row.sdr_member_id} className="border-b border-slate-100 last:border-none">
         <td className="px-3 py-3 font-semibold">{value(row.sdr_name)}<p className="mt-1 font-normal text-slate-500">{value(row.sdr_email)}</p></td>
         <td className="px-3 py-3 font-mono">{row.sdr_member_id}</td>
         <td className="px-3 py-3">{row.atl_name||<span className="text-amber-700">Unassigned</span>}</td>
         <td className="px-3 py-3">{value(row.tl_name)}</td>
         <td className="px-3 py-3">{isActive(row.active)?'Active':'Inactive'}</td>
         <td className="px-3 py-3 text-slate-500">{date(row.updated_at)}</td>
        </tr>)}
        </tbody></table>{sdrs.length===0&&<p className="py-8 text-center text-sm text-slate-500">No matching SDRs.</p>}</div>
      </>}
      {tab==='people'&&<>
       <p className="mb-3 text-xs text-slate-500">{people.length} people shown. Role 1 is the organizational role; Role 2 is a separate, revocable Admin/Super Admin permission. An unavailable Role 2 means the grant schema has not been installed.</p>
       <div className="mb-4 flex flex-wrap gap-2 text-xs">
        {[...new Set(people.map(x=>x.role))].sort().map(role=><span key={role} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700">
         {role}: {people.filter(x=>x.role===role&&isActive(x.active)).length} active
        </span>)}
       </div>
       <div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left text-xs">
        <thead className="border-b border-slate-100 text-slate-500"><tr>
         {['Employee','Role 1 · Operational','Role 2 · Administrative','Slack member ID','Manager member ID','Status'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}
        </tr></thead><tbody>
        {people.map(row=><tr key={row.member_id} className="border-b border-slate-100 last:border-none">
         <td className="px-3 py-3 font-semibold">{row.name}<p className="mt-1 font-normal text-slate-500">{value(row.email)}</p></td>
         <td className="px-3 py-3 font-semibold">{row.role.replaceAll('_',' ')}</td>
         <td className="px-3 py-3"><span className="rounded-md border border-slate-200 px-2 py-1 font-semibold">{row.accessRole==='UNAVAILABLE'?'Not configured':row.accessRole||'None'}</span></td>
         <td className="px-3 py-3 font-mono">{row.member_id}</td>
         <td className="px-3 py-3 font-mono">{value(row.manager_member_id)}</td>
         <td className="px-3 py-3">{isActive(row.active)?'Active':'Inactive'}</td>
        </tr>)}
        </tbody></table>{people.length===0&&<p className="py-8 text-center text-sm text-slate-500">No matching employees.</p>}</div>
      </>}
      {tab==='audit'&&<>
       <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1"><BookOpenCheck className="size-4"/>Admin Control log: {audit?.auditCount===null?'Unavailable':audit?.auditCount}</span>
        <span className="inline-flex items-center gap-1"><History className="size-4"/>Existing mapping history: {audit?.mappingHistoryCount===null?'Unavailable':audit?.mappingHistoryCount}</span>
       </div>
       {audit?.historyTruncated&&<p className="mb-4 text-xs text-amber-700">Only the newest 120 events are shown.</p>}
       <div className="space-y-3">
        {events.map((event,index)=><article key={event.source+event.eventId+index} className="rounded-xl border border-slate-200 p-4">
         <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold">{event.action} · {event.key}</p>
          <span className="inline-flex items-center gap-2 text-[11px] text-slate-500"><Clock3 className="size-3"/>{date(event.at)}</span>
         </div>
         <p className="mt-2 text-xs text-slate-600">{formatChange(event)}</p>
         <p className="mt-2 text-[11px] text-slate-500">Source: {event.source==='mapping_audit_log'?'Historical mapping audit':'Admin Control audit'} · Actor: {value(event.operatorId)}</p>
         {event.reason&&<p className="mt-1 text-[11px] text-slate-500">Reason: {event.reason}</p>}
        </article>)}
        {events.length===0&&<p className="py-8 text-center text-sm text-slate-500">No change events available in these sources.</p>}
       </div>
      </>}
     </div>
    </section>
    {(snapshot.stats.accountListTruncated||snapshot.stats.peopleListTruncated||snapshot.stats.sdrListTruncated)&&
     <p className="mt-4 text-xs text-amber-700">Some result lists are limited to 500–600 records. Totals reflect the database, not just the displayed rows.</p>}
    <p className="mt-6 text-xs text-slate-500">Server-enforced administrator entitlement · Verified CHUCK OTP · Signed preview and audited writes only · No browser-stored privileged token.</p>
   </>}
  </div>
 </ProgressiveFrame></main>
}
