import {useCallback,useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {Activity,ArrowLeft,BarChart3,BriefcaseBusiness,CalendarDays,CheckCircle2,ClipboardList,FileSearch,History,LockKeyhole,RefreshCw,Search,ShieldCheck,UsersRound} from 'lucide-react'

type Staff={
 user_id:number;employee_name:string|null;role_code:string;active:number;
 manager_name:string|null;tl_name:string|null;account_capacity:number|null;
 monthly_qbo_target:number|null;monthly_call_target:number|null;
 attention_level:string|null;attention_reason:string|null;review_due_date:string|null;
 plan_version:number|null
}
type Client={
 client_id:number;client_name:string|null;account_key:string;active:number;
 canonical_sdr_name:string|null;canonical_atl_name:string|null;
 monthly_qbo_target:number|null;criticality:string|null;strategy:string|null;
 next_action:string|null;review_due_date:string|null;plan_version:number|null
}
type Summary={
 ok:true;month:string;staff:Staff[];clients:Client[];
 counts:{activeSdrs:number;activeAtls:number;activeTls:number;activeClients:number;
 qboTotal:number;employeePlans:number;clientPlans:number};
 qboKinds:{qbo:string;count:number}[];assignmentCoverageReady:boolean;notices:string[]
}
type Qbo={id:string;qbo:string;account:string|null;company:string|null;
 prospect:string|null;status:string|null;source:string;bookedDate:string|null}
type AuditEvent={event_id:string;actor_user_id:number;entity_key:string;action:string;reason:string;recorded_at_utc:string}
type Tab='overview'|'employees'|'clients'|'qbo'|'history'
type PlanDraft=Record<string,string>
type Selection={kind:'sdr'|'client';id:number;version:number;label:string}

const tabs:{key:Tab;label:string;Icon:typeof Activity}[]=[
 {key:'overview',label:'Department',Icon:BarChart3},
 {key:'employees',label:'People & targets',Icon:UsersRound},
 {key:'clients',label:'Clients & plans',Icon:BriefcaseBusiness},
 {key:'qbo',label:'QBO records',Icon:FileSearch},
 {key:'history',label:'Change history',Icon:History}
]
const input='w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-300'
const monthNow=()=>new Date().toISOString().slice(0,7)
const numberLabel=(n:number|null|undefined)=>n===null||n===undefined?'Not set':n.toLocaleString()
const txt=(v:string|null|undefined)=>v&&v.trim()?v:'Not set'
const sdrDraft=(x:Staff):PlanDraft=>({
 account_capacity:String(x.account_capacity??''),
 monthly_qbo_target:String(x.monthly_qbo_target??''),
 monthly_call_target:String(x.monthly_call_target??''),
 attention_level:x.attention_level||'',attention_reason:x.attention_reason||'',
 review_due_date:x.review_due_date||''
})
const clientDraft=(x:Client):PlanDraft=>({
 monthly_qbo_target:String(x.monthly_qbo_target??''),
 criticality:x.criticality||'',strategy:x.strategy||'',next_action:x.next_action||'',
 review_due_date:x.review_due_date||''
})
const sdrFields=[
 {name:'account_capacity',title:'Client capacity',type:'number'},
 {name:'monthly_qbo_target',title:'Monthly QBO target',type:'number'},
 {name:'monthly_call_target',title:'Monthly calling target',type:'number'},
 {name:'attention_level',title:'Management attention',type:'attention'},
 {name:'attention_reason',title:'Management assessment',type:'textarea'},
 {name:'review_due_date',title:'Review due',type:'date'}
]
const clientFields=[
 {name:'monthly_qbo_target',title:'Client monthly QBO target',type:'number'},
 {name:'criticality',title:'Priority',type:'criticality'},
 {name:'strategy',title:'Account strategy',type:'textarea'},
 {name:'next_action',title:'Next action',type:'textarea'},
 {name:'review_due_date',title:'Review due',type:'date'}
]
const api=async<T,>(path:string,options?:RequestInit):Promise<T>=>{
 const r=await fetch('/api/lynx-auth/sdrtl/'+path,{credentials:'same-origin',cache:'no-store',...options})
 const data:unknown=await r.json()
 if(!r.ok||!data||typeof data!=='object'||Array.isArray(data)||
    (data as {ok?:unknown}).ok!==true){
  const msg=data&&typeof data==='object'&&!Array.isArray(data)?
   (data as {error?:unknown}).error:null
  throw Error(typeof msg==='string'?msg:'Department service unavailable ('+r.status+')')
 }
 return data as T
}

export function SdrTlControlCenterPage(){
 const [allowed,setAllowed]=useState<'checking'|'yes'|'no'>('checking')
 const [error,setError]=useState('')
 const [tab,setTab]=useState<Tab>('overview')
 const [month,setMonth]=useState(monthNow())
 const [summary,setSummary]=useState<Summary|null>(null)
 const [loading,setLoading]=useState(false)
 const [selected,setSelected]=useState<Selection|null>(null)
 const [draft,setDraft]=useState<PlanDraft>({})
 const [reason,setReason]=useState('')
 const [confirm,setConfirm]=useState('')
 const [saving,setSaving]=useState(false)
 const [success,setSuccess]=useState('')
 const [query,setQuery]=useState('')
 const [qbo,setQbo]=useState<Qbo[]>([])
 const [qboMore,setQboMore]=useState(false)
 const [qboOffset,setQboOffset]=useState(0)
 const [qboRecord,setQboRecord]=useState<Record<string,unknown>|null>(null)
 const [events,setEvents]=useState<AuditEvent[]>([])
 const [filter,setFilter]=useState('')
 const load=useCallback(async()=>{
  setLoading(true);setError('')
  try{
   const overview=await api<Summary>('overview?month='+encodeURIComponent(month))
   setSummary(overview);setSelected(null);setDraft({})
  }catch(e){setError(e instanceof Error?e.message:'Unable to load department data')}
  finally{setLoading(false)}
 },[month])
 useEffect(()=>{
  let alive=true
  void api<{allowed:boolean}>('access').then(x=>{
   if(alive)setAllowed(x.allowed?'yes':'no')
  }).catch(()=>{if(alive)setAllowed('no')})
  return ()=>{alive=false}
 },[])
 useEffect(()=>{if(allowed==='yes')void load()},[allowed,load])
 useEffect(()=>{
  if(allowed!=='yes'||tab!=='history')return
  void api<{events:AuditEvent[]}>('history').then(x=>setEvents(x.events))
   .catch(e=>setError(e instanceof Error?e.message:'Audit unavailable'))
 },[allowed,tab])

 const people=useMemo(()=>summary?.staff.filter(x=>
  (x.employee_name||'').toLowerCase().includes(filter.toLowerCase())||
  x.role_code.toLowerCase().includes(filter.toLowerCase()))||[],[summary,filter])
 const accounts=useMemo(()=>summary?.clients.filter(x=>
  (x.client_name||x.account_key).toLowerCase().includes(filter.toLowerCase()))||[],[summary,filter])
 const selectStaff=(x:Staff)=>{
  setSelected({kind:'sdr',id:x.user_id,version:x.plan_version??0,label:txt(x.employee_name)})
  setDraft(sdrDraft(x));setReason('');setConfirm('');setSuccess('')
 }
 const selectClient=(x:Client)=>{
  setSelected({kind:'client',id:x.client_id,version:x.plan_version??0,label:txt(x.client_name||x.account_key)})
  setDraft(clientDraft(x));setReason('');setConfirm('');setSuccess('')
 }
 async function save(){
  if(!selected||reason.trim().length<12||confirm!=='APPLY')return
  setSaving(true);setError('');setSuccess('')
  try{
   const values:Record<string,unknown>={}
   const fields=selected.kind==='sdr'?sdrFields:clientFields
   for(const field of fields){
    const value=draft[field.name]??''
    if(field.type==='number'){
     if(value&&(!/^\d+$/.test(value)))throw Error('Targets and capacity must be whole numbers')
     values[field.name]=value===''?null:Number(value)
    }else values[field.name]=value.trim()||null
   }
   await api('plan',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({kind:selected.kind,subjectId:selected.id,periodMonth:month,
     expectedVersion:selected.version,reason:reason.trim(),values,confirmation:'APPLY'})})
   setSuccess('Changes saved and recorded in the immutable administrative audit.')
   await load()
  }catch(e){setError(e instanceof Error?e.message:'The change was rejected')}
  finally{setSaving(false);setConfirm('')}
 }
 const loadQbo=async(search:string,offset:number)=>{
  setError('')
  try{
   const result=await api<{records:Qbo[];hasMore:boolean}>(
    'qbo?query='+encodeURIComponent(search)+'&offset='+offset)
   setQbo(result.records);setQboMore(result.hasMore);setQboOffset(offset);setQboRecord(null)
  }catch(e){setError(e instanceof Error?e.message:'QBO search unavailable')}
 }
 useEffect(()=>{if(allowed==='yes'&&tab==='qbo')void loadQbo('',0)},[allowed,tab])
 const showRecord=async(id:string)=>{
  try{
   const result=await api<{record:Record<string,unknown>}>('record?id='+encodeURIComponent(id))
   setQboRecord(result.record)
  }catch(e){setError(e instanceof Error?e.message:'Record unavailable')}
 }
 if(allowed==='checking')return <main role="status" className="grid min-h-dvh place-items-center bg-slate-50 text-sm text-slate-600">Verifying private SDR leadership access…</main>
 if(allowed!=='yes')return <main className="grid min-h-dvh place-items-center bg-slate-50 px-5 text-center text-sm text-rose-800"><div><LockKeyhole className="mx-auto mb-3 size-8"/><strong>Private SDR TL workspace</strong><p className="mt-2 max-w-sm">This workspace requires a verified Slack OTP session and explicit departmental authorization. Access was not granted.</p><Link className="mt-4 inline-block underline" to="/Login">Employee login</Link></div></main>
 return <main className="min-h-dvh bg-[#f6f8fc] px-4 py-6 text-slate-900 sm:px-7">
  <div className="mx-auto max-w-7xl space-y-5">
   <header className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4">
     <div><Link to="/MyWorkspace" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700"><ArrowLeft className="size-4"/>Employee workspace</Link>
      <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">Private · SDR department</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">SDR TL Control Center</h1>
      <p className="mt-2 max-w-xl text-sm text-slate-500">Workforce targets, client priorities, QBO visibility and accountable departmental decisions. Identity and permissions are verified on every request.</p>
     </div>
     <div className="flex flex-wrap items-center gap-3">
      <label className="text-xs font-semibold text-slate-600">Planning month
       <input className={input+' mt-1'} type="month" value={month} onChange={e=>{setMonth(e.target.value);setSelected(null)}}/>
      </label>
      <button type="button" disabled={loading} onClick={()=>void load()} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-50"><RefreshCw className="size-4"/>Refresh</button>
     </div>
    </div>
   </header>
   {error&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
   {success&&<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{success}</div>}
   <nav aria-label="SDR TL control sections" className="flex flex-wrap gap-2">
    {tabs.map(x=><button type="button" key={x.key} onClick={()=>{setTab(x.key);setSelected(null);setError('');setFilter('')}} aria-pressed={tab===x.key}
     className={'inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold '+(tab===x.key?'border-indigo-600 bg-indigo-600 text-white':'border-slate-200 bg-white text-slate-700 hover:border-indigo-300')}>
     <x.Icon className="size-4"/>{x.label}</button>)}
   </nav>
   {loading&&!summary&&<p role="status" className="p-5 text-sm">Loading current department information…</p>}
   {summary&&<>
    {summary.notices.map(s=><p key={s} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">{s}</p>)}
    {tab==='overview'&&<>
     <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Department metrics">
      {[
       ['Active SDRs',summary.counts.activeSdrs],['Active ATLs',summary.counts.activeAtls],
       ['Team leads',summary.counts.activeTls],['Active clients',summary.counts.activeClients],
       ['QBOs in period',summary.counts.qboTotal],['Individual plans set',summary.counts.employeePlans]
      ].map(([label,n])=><article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
       <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
       <p className="mt-2 text-2xl font-bold text-slate-900">{n}</p>
      </article>)}
     </section>
     <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="flex items-center gap-2 text-sm font-bold"><Activity className="size-4"/>QBO production by type</h2>
       <p className="mt-1 text-xs text-slate-500">All tracked QBO records for the selected booking month. Individual attribution requires verified source mappings.</p>
       {summary.qboKinds.map(x=><div key={x.qbo} className="mt-4 flex justify-between border-b border-slate-100 pb-3 text-sm"><span>{x.qbo||'Unclassified'}</span><strong>{x.count}</strong></div>)}
       {!summary.qboKinds.length&&<p className="mt-4 text-sm text-slate-500">No recorded activity for this month.</p>}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="flex items-center gap-2 text-sm font-bold"><ClipboardList className="size-4"/>Management coverage</h2>
       <div className="mt-4 flex justify-between text-sm"><span>Employees with targets or capacity entered</span><strong>{summary.counts.employeePlans} / {summary.counts.activeSdrs+summary.counts.activeAtls+summary.counts.activeTls}</strong></div>
       <div className="mt-4 flex justify-between text-sm"><span>Clients with monthly plans</span><strong>{summary.counts.clientPlans} / {summary.clients.length}</strong></div>
       <div className="mt-4 flex justify-between text-sm"><span>Verified SDR-client mapping ready</span><strong>{summary.assignmentCoverageReady?'Partial — review required':'No'}</strong></div>
       <p className="mt-4 text-xs leading-5 text-slate-500">Missing targets and outcomes are shown as unknown, never as zero attainment or failed meetings.</p>
      </div>
     </section>
    </>}
    {(tab==='employees'||tab==='clients')&&<section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(310px,0.75fr)]">
     <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-4">
       <h2 className="text-sm font-bold">{tab==='employees'?'Employee management':'Client management'}</h2>
       <input aria-label="Filter department records" className={input+' mt-3'} placeholder="Search names, client or roles…" value={filter} onChange={e=>setFilter(e.target.value)}/>
      </div>
      <div className="max-h-[640px] overflow-auto">
       {tab==='employees'?<table className="w-full min-w-[520px] text-left text-xs">
        <thead className="sticky top-0 bg-slate-50 text-slate-500"><tr>{['Employee','Role','Manager','Capacity','Monthly QBO target','Action'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead>
        <tbody>{people.map(x=><tr key={x.user_id} className="border-t border-slate-100">
         <td className="px-3 py-3 font-semibold">{txt(x.employee_name)}</td><td className="px-3">{x.role_code}</td>
         <td className="px-3">{txt(x.manager_name)}</td>
         <td className="px-3">{numberLabel(x.account_capacity)}</td>
         <td className="px-3">{numberLabel(x.monthly_qbo_target)}</td>
         <td className="px-3"><button type="button" onClick={()=>selectStaff(x)} disabled={x.role_code==='TL'} className="font-semibold text-indigo-700 underline disabled:text-slate-400 disabled:no-underline">{x.role_code==='TL'?'Managed by owner':'Manage plan'}</button></td>
        </tr>)}</tbody></table>:
        <table className="w-full min-w-[520px] text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-500"><tr>{['Client','ATL','SDR owner','Priority','QBO target','Action'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead>
         <tbody>{accounts.map(x=><tr key={x.client_id} className="border-t border-slate-100"><td className="px-3 py-3 font-semibold">{txt(x.client_name||x.account_key)}</td>
          <td className="px-3">{txt(x.canonical_atl_name)}</td>
          <td className="px-3">{txt(x.canonical_sdr_name)}</td><td className="px-3">{txt(x.criticality)}</td>
          <td className="px-3">{numberLabel(x.monthly_qbo_target)}</td>
          <td className="px-3"><button type="button" className="font-semibold text-indigo-700 underline" onClick={()=>selectClient(x)}>Manage plan</button></td></tr>)}</tbody></table>}
      </div>
     </div>
     <div className="rounded-xl border border-slate-200 bg-white p-5">
      {!selected?<><div className="flex items-center gap-2 text-sm font-semibold"><LockKeyhole className="size-4 text-indigo-600"/>Verified department editor</div><p className="mt-3 text-sm leading-6 text-slate-600">Select a person or client to set capacity, targets, priorities, strategies and review dates. Each saved change requires a reason, a version check and an immutable audit entry.</p></>:
      <><p className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">Authenticated plan editor</p>
       <h3 className="mt-1 text-lg font-bold">{selected.label}</h3>
       <p className="mt-1 text-xs text-slate-500">Planning month {month} · Version {selected.version} {selected.version===0?'(new plan)':''}</p>
       <div className="mt-4 grid gap-3">
        {(selected.kind==='sdr'?sdrFields:clientFields).map(f=><label key={f.name} className="text-xs font-semibold text-slate-700">{f.title}
         {f.type==='attention'||f.type==='criticality'?<select className={input+' mt-1'} value={draft[f.name]||''} onChange={e=>setDraft(s=>({...s,[f.name]:e.target.value}))}>
          <option value="">Not set</option>{(f.type==='attention'?['LOW','MEDIUM','HIGH','NEEDS_REVIEW']:['LOW','NORMAL','HIGH','CRITICAL']).map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}
         </select>:f.type==='textarea'?<textarea className={input+' mt-1'} value={draft[f.name]||''} rows={3} onChange={e=>setDraft(s=>({...s,[f.name]:e.target.value}))}/>:
         <input className={input+' mt-1'} type={f.type} min={f.type==='number'?0:undefined} step={f.type==='number'?1:undefined}
          value={draft[f.name]||''} onChange={e=>setDraft(s=>({...s,[f.name]:e.target.value}))}/>}
        </label>)}
        <label className="text-xs font-semibold text-slate-700">Audit reason (minimum 12 characters)
         <textarea className={input+' mt-1'} rows={2} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <label className="text-xs font-semibold text-slate-700">Type APPLY to confirm
         <input className={input+' mt-1'} autoComplete="off" maxLength={5} value={confirm} onChange={e=>setConfirm(e.target.value.toUpperCase())}/></label>
        <button type="button" disabled={saving||reason.trim().length<12||confirm!=='APPLY'} onClick={()=>void save()}
         className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40">
         <ShieldCheck className="size-4"/>{saving?'Saving and auditing…':'Apply validated management plan'}</button>
        <p className="text-xs leading-5 text-slate-500">Only the management inputs above can be edited. Employee identities, role changes, client ownership and QBO history use separate controlled services.</p>
       </div></>}
     </div>
    </section>}
    {tab==='qbo'&&<section className="space-y-4">
     <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
      <div className="flex gap-2 font-semibold"><LockKeyhole className="size-4"/>QBO corrections, archive and restore are not yet delegated to SDR TL.</div>
      <p className="mt-2 leading-5">The existing QBO writer remains separately protected by Super Admin policy. This workspace currently provides authenticated record visibility. QBO mutation requires the dedicated audited, scoped writer release.</p>
     </div>
     <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void loadQbo(query,0)}}>
      <input className={input} placeholder="Search Response ID, client or prospect" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search department QBO records"/>
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Search</button>
     </form>
     <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="max-h-[500px] overflow-auto">
      <table className="w-full min-w-[660px] text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-500"><tr>{['Response ID','Client','Type','Status','Booked','Source'].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
       <tbody>{qbo.map(x=><tr key={x.id} className="border-t border-slate-100"><td className="px-4 py-3"><button className="font-semibold text-indigo-700 underline" onClick={()=>void showRecord(x.id)} type="button">{x.id}</button></td>
        <td className="px-4">{txt(x.account)}</td><td className="px-4">{txt(x.qbo)}</td><td className="px-4">{txt(x.status)}</td>
        <td className="px-4">{txt(x.bookedDate)}</td><td className="px-4">{x.source}</td></tr>)}</tbody></table>
     </div><div className="flex items-center justify-end gap-2 border-t border-slate-100 p-3 text-xs"><button type="button" disabled={qboOffset===0} className="rounded-lg border px-3 py-2 disabled:opacity-40" onClick={()=>void loadQbo(query,Math.max(0,qboOffset-25))}>Previous</button>
       <button type="button" disabled={!qboMore} className="rounded-lg border px-3 py-2 disabled:opacity-40" onClick={()=>void loadQbo(query,qboOffset+25)}>Next</button></div></div>
     {qboRecord&&<div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold">QBO detail — {String(qboRecord.id)}</h3>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(qboRecord).map(([k,v])=><div key={k} className="min-w-0 border-b border-slate-100 pb-2 text-xs">
       <dt className="font-semibold text-slate-500">{k.replaceAll('_',' ')}</dt><dd className="mt-1 break-words text-slate-800">{v===null||v===undefined?'Unknown':String(v)}</dd>
      </div>)}</dl></div>}
    </section>}
    {tab==='history'&&<section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="border-b p-4"><h2 className="text-sm font-bold">SDRTL administrative history</h2><p className="mt-1 text-xs text-slate-500">Append-only event records, with verified actor identities and reasons.</p></div>
     {events.length===0?<p className="p-5 text-sm text-slate-500">No SDRTL plan changes have been recorded yet.</p>:events.map(x=><article key={x.event_id} className="border-t border-slate-100 px-5 py-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2"><strong>{x.action} · {x.entity_key}</strong><span>{x.recorded_at_utc}</span></div><p className="mt-1 text-slate-600">{x.reason}</p><p className="mt-1 text-slate-400">Verified actor #{x.actor_user_id}</p>
     </article>)}
    </section>}
    <footer className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500"><CheckCircle2 className="size-4 shrink-0 text-indigo-600"/><p>The department view is private and server-authorized. Missing workforce targets are unknown, not zero. QBO identifiers are immutable. Organizational and QBO writes are not exposed through this release.</p></footer>
   </>}
  </div>
 </main>
}
