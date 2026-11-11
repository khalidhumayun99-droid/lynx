import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,BookOpenCheck,Building2,CheckCircle2,History,KeyRound,Loader2,LockKeyhole,LogOut,Plus,RefreshCw,Search,ShieldCheck,UsersRound} from 'lucide-react'
type Atl={memberId:string;name:string}
type Account={account:string;atl_member_id:string|null;atl_name:string|null;active:number;updated_at:string|null;sagi_workspace_label:string|null;coe_member_id:string|null;apm_member_id:string|null}
type Person={member_id:string;name:string;email:string|null;role:string;active:number;manager_member_id:string|null}
type Sdr={sdr_member_id:string;sdr_name:string|null;sdr_email:string|null;atl_member_id:string|null;atl_name:string|null;active:number;updated_at:string|null}
type Snapshot={ok:true;operatorId:string;role:'admin'|'atl_editor';ownAtl:string|null;accounts:Account[];people:Person[];sdrs:Sdr[];atls:Atl[]}
type AuditEvent={eventId:string;operatorId:string;entity:string;key:string;action:string;before:Record<string,unknown>|null;after:Record<string,unknown>|null;reason:string;at:string}
type Tab='accounts'|'sdrs'|'assignments'|'audit'
type FormMode='account.create'|'account.assign'|'sdr.create'|'sdr.assign'
const inputClass='w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'
const buttonClass='inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'
const panelClass='rounded-2xl border border-slate-200 bg-white shadow-sm'
async function api(path:string,body:Record<string,unknown>={}):Promise<{status:number;data:Record<string,unknown>}>{
 const response=await fetch('/api/admin-control/'+path,{method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await response.json() as Record<string,unknown>
 return {status:response.status,data}
}
const prettyTime=(v:string)=>{try{return new Date(v).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}catch{return v}}
function showChange(event:AuditEvent){
 const prev=event.before||{},next=event.after||{}
 const names=['atl_name','atl_member_id','manager_member_id','active','name','email','account']
 return names.filter(x=>x in next&&JSON.stringify(prev[x])!==JSON.stringify(next[x]))
  .map(k=>k.replaceAll('_',' ') + ': '+String(prev[k]??'—')+' → '+String(next[k]??'—')).slice(0,3).join('; ')||'Record created or updated'
}
export function AdminControlPage(){
 const [locked,setLocked]=useState(true)
 const [password,setPassword]=useState('')
 const [operatorId,setOperatorId]=useState('')
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null)
 const [events,setEvents]=useState<AuditEvent[]>([])
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [success,setSuccess]=useState('')
 const [tab,setTab]=useState<Tab>('accounts')
 const [search,setSearch]=useState('')
 const [form,setForm]=useState<FormMode|null>(null)
 const [target,setTarget]=useState('')
 const [expected,setExpected]=useState<string|null>(null)
 const [name,setName]=useState('')
 const [memberId,setMemberId]=useState('')
 const [email,setEmail]=useState('')
 const [atl,setAtl]=useState('')
 const [reason,setReason]=useState('')
 const refresh=useCallback(async()=>{
  const [s,a]=await Promise.all([api('snapshot'),api('audit')])
  if(s.status===401||a.status===401){setLocked(true);setSnapshot(null);return}
  if(s.status!==200||!s.data.ok||a.status!==200||!a.data.ok)throw new Error(String(s.data.error||a.data.error||'Admin data unavailable'))
  const data=s.data as unknown as Snapshot
  setSnapshot(data);setOperatorId(data.operatorId);setEvents((a.data.events||[]) as AuditEvent[])
 },[])
 useEffect(()=>{
  let alive=true
  void (async()=>{
   try{
    const res=await fetch('/api/admin-control/session',{cache:'no-store',credentials:'same-origin'})
    if(!alive)return
    if(res.status===401){setLocked(true);return}
    if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))
     throw new Error('Admin Control is not activated on this Worker.')
    const session=await res.json() as {ok?:boolean;operatorId?:string}
    if(session.ok!==true||typeof session.operatorId!=='string')
     throw new Error('Admin Control is not activated on this Worker.')
    await refresh()
    setLocked(false)
   }catch(e){if(alive){setLocked(true);setError(e instanceof Error?e.message:'Unable to connect')}}
   finally{if(alive)setLoading(false)}
  })()
  return()=>{alive=false}
 },[refresh])
 async function enter(e:FormEvent){
  e.preventDefault();setBusy(true);setError('')
  try{
   const res=await api('login',{password})
   if(res.status!==200)throw new Error(res.status===429?'Too many attempts. Try again later.':String(res.data.error||'Incorrect password'))
   setPassword('');setLocked(false);setOperatorId(String(res.data.operatorId||''))
   await refresh()
  }catch(e){setError(e instanceof Error?e.message:'Unable to unlock')}
  finally{setBusy(false)}
 }
 async function leave(){
  try{await api('logout')}finally{setLocked(true);setSnapshot(null);setEvents([]);setOperatorId('');setForm(null)}
 }
 function showForm(mode:FormMode,row?:Account|Sdr){
  setForm(mode);setError('');setSuccess('');setReason('');setName('');setMemberId('');setEmail('')
  if(row&&'account' in row){setTarget(row.account);setAtl(row.atl_member_id||'');setExpected(row.updated_at)}
  else if(row&&'sdr_member_id' in row){setTarget(row.sdr_member_id);setAtl(row.atl_member_id||'');setExpected(row.updated_at)}
  else{setTarget('');setExpected(null);setAtl(snapshot?.ownAtl||snapshot?.atls[0]?.memberId||'')}
 }
 async function submit(e:FormEvent){
  e.preventDefault()
  if(!form)return
  setBusy(true);setError('');setSuccess('')
  let payload:Record<string,unknown>
  if(form==='account.create')payload={action:form,patch:{account:name.trim(),atlMemberId:atl},reason}
  else if(form==='account.assign')payload={action:form,key:target,patch:{atlMemberId:atl||null},expectedUpdatedAt:expected,reason}
  else if(form==='sdr.create')payload={action:form,patch:{memberId:memberId.trim().toUpperCase(),name:name.trim(),email:email.trim(),atlMemberId:atl},reason}
  else payload={action:form,key:target,patch:{atlMemberId:atl},expectedUpdatedAt:expected,reason}
  try{
   const result=await api('mutate',payload)
   if(result.status!==200||!result.data.ok)throw new Error(result.status===409?'This mapping changed in another session. Refresh and review before editing.':String(result.data.error||'Change rejected'))
   setForm(null);setSuccess('Change saved and recorded in the immutable audit ledger.')
   await refresh()
  }catch(e){setError(e instanceof Error?e.message:'Change not applied')}
  finally{setBusy(false)}
 }
 const accounts=useMemo(()=>snapshot?.accounts.filter(x=>(x.account+' '+(x.atl_name||'')).toLowerCase().includes(search.toLowerCase()))||[],[snapshot,search])
 const sdrs=useMemo(()=>snapshot?.sdrs.filter(x=>(x.sdr_name+' '+x.sdr_email+' '+x.atl_name).toLowerCase().includes(search.toLowerCase()))||[],[snapshot,search])
 const atls=snapshot?.atls||[]
 return <main className="min-h-screen bg-[#f6f8fc] text-slate-900">
  <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
   <div className="flex items-center gap-4"><Link to="/" className={buttonClass} aria-label="Back to LYNX"><ArrowLeft className="size-4"/>LYNX</Link>
    <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-600">CHUCK · GOVERNANCE</p>
     <h1 className="text-2xl font-bold tracking-tight">Admin Control</h1></div></div>
   {snapshot&&<div className="flex items-center gap-3"><div className="text-right"><p className="text-xs font-bold">{operatorId}</p><p className="text-[11px] text-slate-500">{snapshot.role==='admin'?'Organization administrator':'ATL mapping editor'}</p></div>
    <button className={buttonClass} onClick={()=>void leave()}><LogOut className="size-4"/>Lock</button></div>}
  </div></header>
  <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
   {loading?<div className="flex min-h-80 items-center justify-center gap-3 text-slate-500"><Loader2 className="size-5 animate-spin"/>Checking authorized workspace…</div>
    :locked?<div className={'mx-auto max-w-lg '+panelClass+' p-8'}>
      <div className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700"><LockKeyhole className="size-6"/></div>
      <h2 className="text-xl font-bold">Enter your Admin Control password</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">Each operator has a separate credential. Your access is identified automatically and every saved change is attributed to that credential.</p>
      <form onSubmit={e=>void enter(e)} className="mt-7 space-y-4">
       <label className="block text-xs font-semibold" htmlFor="admin-secret">Private operator password</label>
       <input id="admin-secret" type="password" autoComplete="current-password" className={inputClass} value={password} onChange={e=>setPassword(e.target.value)} required/>
       {error&&<p role="alert" className="text-xs text-rose-700">{error}</p>}
       <button disabled={busy||!password} type="submit" className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy?'Verifying…':'Unlock Admin Control'}</button>
      </form>
      <p className="mt-6 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="size-4"/>Passwords are verified on the server and are never stored in audit records.</p>
    </div>:snapshot&&<>
     <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-bold">Account and people management</h2>
       <p className="mt-1 text-sm text-slate-500">Verified source records. Every change requires a reason and creates a permanent audit event.</p></div>
      <button onClick={()=>void refresh().catch(e=>setError(String(e)))} className={buttonClass}><RefreshCw className="size-4"/>Refresh</button>
     </div>
     <div className="mb-6 grid gap-3 sm:grid-cols-3">
      {[{title:'Managed accounts',value:snapshot.accounts.length,icon:Building2},{title:'SDR mappings',value:snapshot.sdrs.length,icon:UsersRound},{title:'Recorded changes',value:events.length,icon:History}].map(x=>
       <div key={x.title} className={panelClass+' p-5'}><div className="flex items-center justify-between text-slate-500"><p className="text-xs font-semibold">{x.title}</p><x.icon className="size-4"/></div>
        <p className="mt-3 text-3xl font-bold tabular-nums">{x.value}</p></div>)}
     </div>
     <div className={panelClass+' overflow-hidden'}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:px-5">
       <div className="flex flex-wrap gap-2">{([['accounts','Accounts'],['sdrs','SDRs'],['assignments','Assignments'],['audit','Change History']] as [Tab,string][]).map(([key,label])=>
        <button type="button" key={key} onClick={()=>{setTab(key);setSearch('');setForm(null)}} className={'rounded-lg px-3.5 py-2 text-xs font-semibold transition '+(tab===key?'bg-indigo-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{label}</button>)}</div>
       {tab!=='audit'&&<div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-slate-400"/><input aria-label="Search registers" className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs" placeholder="Search accounts or SDRs" value={search} onChange={e=>setSearch(e.target.value)}/></div>}
      </div>
      <div className="p-4 sm:p-5">
       {tab==='accounts'&&<>
        <div className="mb-4 flex items-center justify-between"><p className="text-xs text-slate-500">Active ownership is distinct from historical QBO attribution.</p><button className={buttonClass} onClick={()=>showForm('account.create')}><Plus className="size-4"/>Add Account</button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="border-b border-slate-100 text-slate-500"><tr>{['Account','ATL owner','SAGI workspace','Status',''].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody>
         {accounts.map(row=><tr key={row.account} className="border-b border-slate-100 last:border-none"><td className="px-3 py-3 font-semibold">{row.account}</td>
          <td className="px-3 py-3">{row.atl_name||<span className="text-amber-600">Unassigned</span>}</td><td className="px-3 py-3 text-slate-500">{row.sagi_workspace_label||'—'}</td>
          <td className="px-3 py-3">{row.active?'Active':'Inactive'}</td>
          <td className="px-3 py-3 text-right"><button className="font-semibold text-indigo-700 hover:underline" onClick={()=>showForm('account.assign',row)}>Change owner</button></td>
         </tr>)}</tbody></table></div>
       </>}
       {(tab==='sdrs'||tab==='assignments')&&<>
        <div className="mb-4 flex items-center justify-between"><p className="text-xs text-slate-500">Assignments use verified Slack member IDs.</p><button className={buttonClass} onClick={()=>showForm('sdr.create')}><Plus className="size-4"/>Add SDR</button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="border-b border-slate-100 text-slate-500"><tr>{['SDR','Slack member ID','Assigned ATL','Status',''].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody>
         {sdrs.map(row=><tr key={row.sdr_member_id} className="border-b border-slate-100 last:border-none"><td className="px-3 py-3 font-semibold">{row.sdr_name||'Unnamed'}<p className="mt-1 font-normal text-slate-400">{row.sdr_email}</p></td>
          <td className="px-3 py-3 font-mono">{row.sdr_member_id}</td><td className="px-3 py-3">{row.atl_name||'Unassigned'}</td><td className="px-3 py-3">{row.active?'Active':'Inactive'}</td>
          <td className="px-3 py-3 text-right"><button className="font-semibold text-indigo-700 hover:underline" onClick={()=>showForm('sdr.assign',row)}>Map to ATL</button></td>
         </tr>)}</tbody></table></div>
       </>}
       {tab==='audit'&&<div>
        <div className="mb-4 flex items-center gap-2 text-xs text-slate-500"><BookOpenCheck className="size-4"/>Last {events.length} recorded changes, ordered newest first.</div>
        <div className="space-y-3">{events.length===0?<p className="py-10 text-center text-slate-500">No audit events in your authorized scope.</p>:events.map(x=>
         <div key={x.eventId} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold">{x.action} · {x.key}</p><span className="text-[11px] text-slate-500">{prettyTime(x.at)}</span></div>
          <p className="mt-2 text-xs text-slate-600">{showChange(x)}</p><p className="mt-2 text-[11px] text-slate-500">By <strong>{x.operatorId}</strong> · Reason: {x.reason}</p>
         </div>)}</div></div>}
      </div>
     </div>
     {form&&<div role="dialog" aria-modal="true" aria-label="Edit admin mapping" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form onSubmit={e=>void submit(e)} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
       <div className="mb-5 flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{form==='account.create'?'Add account':form==='account.assign'?'Assign account ATL':form==='sdr.create'?'Add SDR':'Assign SDR to ATL'}</h3><p className="mt-1 text-xs text-slate-500">This action will be included in the change history.</p></div>
        <button type="button" className={buttonClass} onClick={()=>setForm(null)}>Cancel</button></div>
       <div className="space-y-4">
        {(form==='account.create'||form==='sdr.create')&&<label className="block text-xs font-semibold"> {form==='account.create'?'Account name':'SDR full name'}
         <input required className={inputClass+' mt-2'} value={name} onChange={e=>setName(e.target.value)} maxLength={120}/></label>}
        {form==='sdr.create'&&<>
         <label className="block text-xs font-semibold">Slack member ID<input required className={inputClass+' mt-2'} value={memberId} onChange={e=>setMemberId(e.target.value)} placeholder="U0..." maxLength={20}/></label>
         <label className="block text-xs font-semibold">Work email<input required type="email" className={inputClass+' mt-2'} value={email} onChange={e=>setEmail(e.target.value)} maxLength={200}/></label>
        </>}
        {(form==='account.assign'||form==='sdr.assign')&&<p className="rounded-lg bg-slate-50 px-4 py-3 text-sm font-semibold">{target}</p>}
        <label className="block text-xs font-semibold">ATL owner<select required className={inputClass+' mt-2'} value={atl} onChange={e=>setAtl(e.target.value)}>
         <option value="">Select an ATL</option>{atls.filter(x=>snapshot.role==='admin'||x.memberId===snapshot.ownAtl).map(x=><option key={x.memberId} value={x.memberId}>{x.name}</option>)}</select></label>
        <label className="block text-xs font-semibold">Reason for change<textarea required minLength={8} maxLength={500} className={inputClass+' mt-2 min-h-24'} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain why this mapping is being created or changed."/></label>
        {error&&<p role="alert" className="text-xs text-rose-700">{error}</p>}
        <button type="submit" disabled={busy||!reason.trim()||!atl} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
         {busy?<Loader2 className="size-4 animate-spin"/>:<CheckCircle2 className="size-4"/>}Save and audit change</button>
       </div>
      </form></div>}
     {success&&<p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 className="size-4"/>{success}</p>}
     {!form&&error&&<p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
     <p className="mt-8 flex items-center gap-2 text-xs text-slate-500"><KeyRound className="size-4"/>Password identification is not proof of the person who entered it. Do not share individual credentials.</p>
    </>}
  </div>
 </main>
}
