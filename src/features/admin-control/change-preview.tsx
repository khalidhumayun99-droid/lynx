import {OgSectionTitle} from '@/features/lynx-og/core-work'
import {useState,type FormEvent} from 'react'
import {LockKeyhole,SearchCheck} from 'lucide-react'
type Atl={memberId:string;name:string}
type Account={account:string;atl_member_id:string|null;active:number;updated_at:string|null}
type SDR={sdr_member_id:string;sdr_name:string|null;atl_member_id:string|null;updated_at:string|null}
type Props={accounts:Account[];sdrs:SDR[];atls:Atl[]}
type Action='account.create'|'account.assign'|'sdr.assign'
type Preview={before:Record<string,unknown>|null;after:Record<string,unknown>;summary:string;key:string}
const ctl='w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm'
const pretty=(x:unknown)=>x===null||x===undefined||x===''?'Unassigned':String(x)
export function AdminChangePreview({accounts,sdrs,atls}:Props){
 const [action,setAction]=useState<Action>('account.assign')
 const [record,setRecord]=useState('')
 const [atl,setAtl]=useState('')
 const [reason,setReason]=useState('')
 const [active,setActive]=useState(true)
 const [preview,setPreview]=useState<Preview|null>(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const choose=(value:string)=>{
  setRecord(value);setPreview(null)
  if(action==='account.assign'){const row=accounts.find(x=>x.account===value);setAtl(row?.atl_member_id||'');setActive(row?.active===1)}
  if(action==='sdr.assign'){const row=sdrs.find(x=>x.sdr_member_id===value);setAtl(row?.atl_member_id||'')}
 }
 const change=(next:Action)=>{setAction(next);setRecord('');setAtl('');setReason('');setPreview(null);setError('')}
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');setPreview(null)
  const patch=action==='account.assign'?{atlMemberId:atl||null,active}:{atlMemberId:atl}
  const req:Record<string,unknown>={action,key:record.trim(),patch,reason:reason.trim()}
  if(action==='account.assign')req.expectedUpdatedAt=accounts.find(x=>x.account===record)?.updated_at??null
  if(action==='sdr.assign')req.expectedUpdatedAt=sdrs.find(x=>x.sdr_member_id===record)?.updated_at??null
  try{
   const response=await fetch('/api/lynx-auth/admin/control/preview',{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(req)
   })
   const data=await response.json() as {preview?:Preview;error?:string}
   if(!response.ok||!data.preview)throw Error(data.error||'Proposal could not be validated')
   setPreview(data.preview)
  }catch(e){setError(e instanceof Error?e.message:'Preview unavailable')}
  finally{setBusy(false)}
 }
 return <section className="og-control-editor og-performance-card mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
  <OgSectionTitle number="02" title="Propose a mapping change" description="Review account ownership and reporting changes before applying them." actions={<SearchCheck className="h-5 w-5 text-indigo-600"/>}/>
  <p className="mb-4 text-xs text-slate-600">Server-validated preview only. No client, SDR or account records are changed.</p>
  <form onSubmit={e=>void submit(e)} className="grid gap-4 sm:grid-cols-2">
   <label className="text-xs font-semibold">Action
    <select className={ctl+' mt-2'} value={action} onChange={e=>change(e.target.value as Action)}>
     <option value="account.assign">Reassign an account</option>
     <option value="account.create">Create account (preview)</option>
     <option value="sdr.assign">Transfer an existing SDR</option>
    </select>
   </label>
   <label className="text-xs font-semibold">{action==='account.create'?'New account name':action==='sdr.assign'?'SDR':'Account'}
    {action==='account.create'?<input className={ctl+' mt-2'} value={record} required minLength={2} maxLength={120}
      onChange={e=>choose(e.target.value)}/>:
     <select className={ctl+' mt-2'} required value={record} onChange={e=>choose(e.target.value)}>
      <option value="">Select a record</option>
      {(action==='sdr.assign'?sdrs.map(x=>({id:x.sdr_member_id,name:pretty(x.sdr_name)})):accounts.map(x=>({id:x.account,name:x.account})))
       .map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
     </select>}
   </label>
   <label className="text-xs font-semibold">Proposed ATL owner
    <select className={ctl+' mt-2'} value={atl} required={action!=='account.assign'}
     onChange={e=>{setAtl(e.target.value);setPreview(null)}}>
     <option value="">{action==='account.assign'?'Unassigned':'Select an active ATL'}</option>
     {atls.map(x=><option key={x.memberId} value={x.memberId}>{x.name}</option>)}
    </select>
   </label>
   {action==='account.assign'&&<label className="flex items-center gap-2 text-sm">
    <input type="checkbox" checked={active} onChange={e=>{setActive(e.target.checked);setPreview(null)}}/>Account active
   </label>}
   <label className="text-xs font-semibold sm:col-span-2">Reason (at least 12 characters)
    <textarea className={ctl+' mt-2'} minLength={12} maxLength={500} rows={2} required
     value={reason} onChange={e=>{setReason(e.target.value);setPreview(null)}}/>
   </label>
   <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"
    disabled={busy||!record||reason.trim().length<12||(action!=='account.assign'&&!atl)}>
    {busy?'Validating…':'Validate proposal — no changes'}</button>
  </form>
  {error&&<p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
  {preview&&<div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-xs">
   <p className="font-bold text-indigo-800">Validated proposal: {preview.key}</p>
   <p className="mt-2">{preview.summary}</p>
   <p className="mt-2">Current ATL: {pretty(preview.before?.atl_name)} → Proposed ATL: {pretty(preview.after.atl_name)}</p>
   <p className="mt-3 flex items-center gap-2 font-semibold text-indigo-900"><LockKeyhole className="h-4 w-4"/>
    Apply is locked until atomic writes and audit enforcement are proven.</p>
  </div>}
 </section>
}
