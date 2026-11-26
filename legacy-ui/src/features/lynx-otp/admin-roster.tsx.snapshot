import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ShieldCheck,Users,ArrowLeft} from 'lucide-react'

type Staff={name:string;role:string;active:boolean;verifiedAt:string}
type Roster={ok:true;permission:'lynx.admin';readOnly:true;activeEmployees:number;roles:Record<'sdr'|'atl'|'tl',number>;people:Staff[]}

/** Server-side OTP admin permission is required; UI never grants access. */
export function LynxAdminRosterPage(){
 const [data,setData]=useState<Roster|null>(null)
 const [status,setStatus]=useState<'loading'|'denied'|'error'|'ready'>('loading')
 useEffect(()=>{
  let active=true
  void fetch('/api/lynx-auth/admin/roster',{credentials:'same-origin',cache:'no-store'})
   .then(async r=>{
    if(!active)return
    if(r.status===401||r.status===403){setStatus('denied');return}
    if(!r.ok){setStatus('error');return}
    const payload:unknown=await r.json()
    if(!payload||typeof payload!=='object'||Array.isArray(payload)){
     setStatus('error');return
    }
    const j=payload as Partial<Roster>
    if(j.ok!==true||j.permission!=='lynx.admin'||j.readOnly!==true||
      !Array.isArray(j.people)||!j.roles||!Number.isSafeInteger(j.activeEmployees)){
     setStatus('error');return
    }
    setData(j as Roster);setStatus('ready')
   }).catch(()=>{if(active)setStatus('error')})
  return ()=>{active=false}
 },[])
 return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-800 md:px-10">
  <div className="mx-auto max-w-6xl">
   <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
   <Link to="/SDR" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline">
    <ArrowLeft className="h-4 w-4"/>Back to SDR workspace
   </Link>
   <Link to="/AdminControl" className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100">Open Admin Control</Link>
  </div>
   <header className="mb-7 flex items-start gap-4">
    <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-700"><ShieldCheck className="h-7 w-7"/></div>
    <div>
     <h1 className="text-2xl font-bold tracking-tight text-slate-900">LYNX administration</h1>
     <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Authorized employee-directory overview. Administrator access is verified on the server, independently from SDR, ATL and TL reporting roles.</p>
    </div>
   </header>
   {status==='loading'&&<p role="status" className="rounded-xl bg-white p-6 text-sm">Verifying administrator permission…</p>}
   {status==='denied'&&<p role="alert" className="rounded-xl border border-slate-200 bg-white p-6 text-sm">Administrator permission is required. Sign in with your authorized CHUCK account.</p>}
   {status==='error'&&<p role="alert" className="rounded-xl border border-slate-200 bg-white p-6 text-sm">Administration data is temporarily unavailable.</p>}
   {status==='ready'&&data&&<>
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
     {[
      ['Active identities',data.activeEmployees],
      ['SDRs',data.roles.sdr],
      ['ATLs',data.roles.atl],
      ['TLs',data.roles.tl]
     ].map(([title,value])=><div key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-500"><Users className="h-4 w-4"/>{title}</div>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
     </div>)}
    </section>
    <section className="mt-7 rounded-2xl border border-slate-200 bg-white">
     <div className="border-b border-slate-100 p-6">
      <h2 className="text-lg font-semibold">Verified employee directory</h2>
      <p className="mt-1 text-sm text-slate-500">Original reporting roles remain unchanged. Editing identity permissions requires a separately audited authorization workflow.</p>
     </div>
     <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
       <tr><th className="px-6 py-3">Employee</th><th className="px-6 py-3">Reporting role</th><th className="px-6 py-3">Account</th></tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
       {data.people.map((p,i)=><tr key={p.name+'-'+i}>
        <td className="px-6 py-3 font-semibold">{p.name}</td>
        <td className="px-6 py-3 uppercase">{p.role}</td>
        <td className="px-6 py-3">{p.active?'Active':'Disabled'}</td>
       </tr>)}
      </tbody>
     </table></div>
    </section>
    <p className="mt-4 text-xs text-slate-500">Read-only administrator overview. Admin Control mapping changes and individual QBO permissions require separate access enforcement and audit.</p>
   </>}
  </div>
 </main>
}
