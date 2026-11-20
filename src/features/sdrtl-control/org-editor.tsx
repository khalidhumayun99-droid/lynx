import {useCallback,useEffect,useMemo,useState} from 'react'
import {Building2,CheckCircle2,LockKeyhole,RefreshCw,ShieldCheck,UsersRound} from 'lucide-react'

type Person={member_id:string;name:string;role:string;manager_member_id:string|null;updated_at:string|null}
type Account={account:string;sdr_member_id:string|null;updated_at:string|null}
type Kind='account.create'|'account.update'|'person.update'
type Capabilities={ok:true;previewAvailable:boolean;canApply:boolean;requiresFreshOtp:boolean;reason:string}
type Preview={ok:true;before:Record<string,unknown>|null;after:Record<string,unknown>;ticket:string;differences:Record<string,{before:unknown;after:unknown}>;reason:string}
type Lists={ok:true;people:Person[];accounts:Account[]}
const base='/api/lynx-auth/sdrtl/org/'
const control='w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-300'

async function call<T,>(path:string,body?:Record<string,unknown>):Promise<T>{
 const response=await fetch(base+path,{
  credentials:'same-origin',cache:'no-store',
  ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 })
 const value:unknown=await response.json().catch(()=>({}))
 const err=value&&typeof value==='object'&&!Array.isArray(value)?(value as {error?:unknown}).error:null
 if(!response.ok||!value||typeof value!=='object'||Array.isArray(value)||(value as {ok?:unknown}).ok!==true)
  throw Error(typeof err==='string'?err:'Verified department operation unavailable')
 return value as T
}
const str=(value:unknown)=>value===null||value===undefined?'Not assigned':String(value)
export function SdrtlOrganizationEditor({onCommitted}:{onCommitted:()=>Promise<void>}){
 const [options,setOptions]=useState<Lists|null>(null)
 const [caps,setCaps]=useState<Capabilities|null>(null)
 const [kind,setKind]=useState<Kind>('account.create')
 const [key,setKey]=useState('')
 const [targetRole,setTargetRole]=useState<'SDR'|'ATL'>('ATL')
 const [manager,setManager]=useState('')
 const [sdr,setSdr]=useState('')
 const [reason,setReason]=useState('')
 const [confirmation,setConfirmation]=useState('')
 const [preview,setPreview]=useState<Preview|null>(null)
 const [error,setError]=useState('')
 const [success,setSuccess]=useState('')
 const [busy,setBusy]=useState(false)

 const reload=useCallback(async()=>{
  try{
   const [listing,rights]=await Promise.all([call<Lists>('options'),call<Capabilities>('capabilities')])
   setOptions(listing);setCaps(rights)
  }catch(e){setError(e instanceof Error?e.message:'Department data unavailable')}
 },[])
 useEffect(()=>{void reload()},[reload])
 const employees=options?.people||[]
 const clients=options?.accounts||[]
 const existing=useMemo(()=>kind==='person.update'?employees.find(x=>x.member_id===key):
  kind==='account.update'?clients.find(x=>x.account===key):null,[kind,key,employees,clients])
 const managers=useMemo(()=>{
  if(kind!=='person.update')return []
  return employees.filter(p=>p.role===(targetRole==='ATL'?'TL':'ATL')&&p.member_id!==key)
 },[employees,key,kind,targetRole])
 const sdrs=employees.filter(p=>p.role==='SDR')
 function clear(nextKind?:Kind){
  if(nextKind)setKind(nextKind)
  setKey('');setManager('');setSdr('');setReason('')
  setConfirmation('');setPreview(null);setError('');setSuccess('')
  setTargetRole('ATL')
 }
 function selection(value:string){
  setKey(value);setPreview(null);setConfirmation('')
  if(kind==='person.update'){
   const person=employees.find(x=>x.member_id===value)
   setTargetRole(person?.role==='ATL'?'SDR':'ATL')
   setManager('')
  }else if(kind==='account.update'){
   setSdr(clients.find(x=>x.account===value)?.sdr_member_id||'')
  }
 }
 const effectivePatch=()=>{
  if(kind==='account.create')return {
   active:1,...(sdr?{sdr_member_id:sdr}:{})
  }
  if(kind==='account.update')return {sdr_member_id:sdr||null}
  return {role:targetRole,manager_member_id:manager||null}
 }
 async function check(){
  setBusy(true);setError('');setSuccess('');setPreview(null);setConfirmation('')
  try{
   const result=await call<Preview>('preview',{
    kind,key:key.trim(),patch:effectivePatch(),
    expectedUpdatedAt:kind==='account.create'?null:existing?.updated_at??null,
    reason:reason.trim()
   })
   setPreview(result)
  }catch(e){setError(e instanceof Error?e.message:'Validation rejected the request')}
  finally{setBusy(false)}
 }
 async function apply(){
  if(!preview||!caps?.canApply||confirmation!=='APPLY')return
  setBusy(true);setError('');setSuccess('')
  try{
   const result=await call<{ok:true;applied:boolean}>('apply',{
    ticket:preview.ticket,confirmation:'APPLY'
   })
   if(!result.applied)throw Error('Change was not committed')
   setSuccess('Organizational change committed with an immutable audit trail.')
   setPreview(null);setConfirmation('');setReason('')
   await reload();await onCommitted()
  }catch(e){setError(e instanceof Error?e.message:'The change could not be applied')}
  finally{setBusy(false)}
 }
 const canPreview=key.trim().length>=2&&reason.trim().length>=12&&
  (kind==='person.update'?Boolean(manager):true)
 return <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]" aria-label="SDR organizational administration">
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
   <div className="flex items-center justify-between gap-3"><div>
    <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">Verified departmental administration</p>
    <h2 className="mt-1 text-xl font-bold">People, clients and assignments</h2>
   </div><button type="button" onClick={()=>void reload()} className="rounded-xl border border-slate-200 p-2" aria-label="Refresh organization options"><RefreshCw className="size-4"/></button></div>
   <p className="mt-3 text-sm leading-6 text-slate-600">Create accounts, assign an SDR, or move employees between SDR and ATL roles within your authorized reporting hierarchy. Promotions to TL, employee deactivation and unrelated department changes remain restricted.</p>
   <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
    {([{kind:'account.create' as const,title:'Create account',Icon:Building2},
      {kind:'account.update' as const,title:'SDR ownership',Icon:ShieldCheck},
      {kind:'person.update' as const,title:'SDR / ATL roles',Icon:UsersRound}
     ]).map(item=><button key={item.kind} type="button" onClick={()=>clear(item.kind)} aria-pressed={kind===item.kind}
      className={'flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold '+(kind===item.kind?'border-indigo-600 bg-indigo-50 text-indigo-800':'border-slate-200 text-slate-600')}>
      <item.Icon className="size-4"/>{item.title}</button>)}
   </div>
   <div className="mt-5 grid gap-4">
    <label className="text-xs font-semibold text-slate-700">{kind==='account.create'?'Verified new account name':kind==='account.update'?'Existing account':'Current SDR / ATL'}
     {kind==='account.create'?<input className={control+' mt-1'} value={key} minLength={2} maxLength={120}
      onChange={e=>selection(e.target.value)} placeholder="Enter unique client account name"/>:
     <select className={control+' mt-1'} value={key} onChange={e=>selection(e.target.value)}>
      <option value="">Select a current {kind==='person.update'?'employee':'client'}</option>
      {(kind==='person.update'?employees.filter(x=>['SDR','ATL'].includes(x.role)).map(x=>({id:x.member_id,title:x.name+' ('+x.role+')'})):
       clients.map(x=>({id:x.account,title:x.account}))).map(x=><option value={x.id} key={x.id}>{x.title}</option>)}
     </select>}
    </label>
    {kind==='person.update'?<>
     <label className="text-xs font-semibold text-slate-700">New department role
      <select className={control+' mt-1'} value={targetRole} onChange={e=>{setTargetRole(e.target.value as 'SDR'|'ATL');setManager('');setPreview(null)}}>
       <option value="SDR">SDR</option><option value="ATL">ATL</option>
      </select>
     </label>
     <label className="text-xs font-semibold text-slate-700">New reporting manager
      <select className={control+' mt-1'} value={manager} onChange={e=>{setManager(e.target.value);setPreview(null)}}>
       <option value="">Select a verified {targetRole==='ATL'?'TL':'ATL'}</option>
       {managers.map(x=><option key={x.member_id} value={x.member_id}>{x.name}</option>)}
      </select>
     </label>
    </>:<label className="text-xs font-semibold text-slate-700">{kind==='account.create'?'Optional SDR owner':'New SDR owner'}
      <select className={control+' mt-1'} value={sdr} onChange={e=>{setSdr(e.target.value);setPreview(null)}}>
       <option value="">Leave unassigned</option>
       {sdrs.map(x=><option key={x.member_id} value={x.member_id}>{x.name}</option>)}
      </select>
     </label>}
    <label className="text-xs font-semibold text-slate-700">Required audit reason
     <textarea className={control+' mt-1'} rows={3} minLength={12} maxLength={500}
      value={reason} onChange={e=>{setReason(e.target.value);setPreview(null)}} placeholder="Explain why this organizational change is needed"/>
    </label>
    <button type="button" disabled={!canPreview||busy||!caps?.previewAvailable} onClick={()=>void check()}
     className="rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40">
     {busy?'Validating…':'Preview with CHUCK — no changes yet'}</button>
   </div>
  </div>
  <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
   <div className="flex items-center gap-2"><LockKeyhole className="size-4 text-indigo-700"/><h3 className="text-sm font-bold">Permission and audit controls</h3></div>
   <p className="mt-2 text-xs leading-5 text-slate-600">{caps?.reason||'Checking department writer…'}</p>
   {caps?.requiresFreshOtp&&<p className="mt-2 text-xs font-semibold text-amber-800">Sign out and sign in again for a new ten-minute edit window.</p>}
   {error&&<p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
   {success&&<p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{success}</p>}
   {preview?<div className="mt-5 space-y-3">
    <h4 className="text-sm font-semibold text-indigo-900">Verified change preview</h4>
    {Object.entries(preview.differences).map(([field,change])=><div key={field} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
     <strong>{field.replaceAll('_',' ')}</strong>
     <p className="mt-2">Before: {str(change.before)}</p><p className="mt-1">After: {str(change.after)}</p>
    </div>)}
    <p className="text-xs text-slate-500">The signed request expires after 180 seconds; changes are revalidated at commit.</p>
    <label className="block text-xs font-semibold text-slate-700">Type APPLY to confirm
     <input className={control+' mt-2'} autoComplete="off" maxLength={5}
      value={confirmation} onChange={e=>setConfirmation(e.target.value.toUpperCase())}/>
    </label>
    <button type="button" disabled={!caps?.canApply||busy||confirmation!=='APPLY'} onClick={()=>void apply()}
     className="w-full rounded-xl border border-indigo-300 bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40">Apply & record audit</button>
   </div>:<div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-600">
    <CheckCircle2 className="mb-3 size-5 text-indigo-600"/>Select a record, choose the proposed change and submit for a signed CHUCK validation. The panel will show original and new values before any action.
   </div>}
   <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
    Employee role changes and account creation reuse CHUCK's canonical mapping transaction. SDRTL has no privilege to grant Admin, Super Admin, COE, PM or other department roles.
   </div>
  </aside>
 </section>
}
