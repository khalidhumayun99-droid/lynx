import {OgPageLead,OgMetricStrip,OgMetric,OgFocusLine,OgSectionTitle} from '@/features/lynx-og/core-work'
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
 return <main className="og-governance-main min-h-screen bg-slate-50 px-4 py-8 text-slate-800 md:px-10">
  <div className="mx-auto max-w-6xl">
   <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
   <Link to="/SDR" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline">
    <ArrowLeft className="h-4 w-4"/>Back to SDR workspace
   </Link>
   <Link to="/AdminControl" className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100">Open Admin Control</Link>
  </div>
   <OgPageLead eyebrow="LYNX / Identity governance" title="Employee administration" description="Authorized employee directory. Administrator access is verified independently from SDR, ATL and TL reporting roles." actions={<span className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs og-core-muted"><ShieldCheck className="h-4 w-4"/>Read-only overview</span>}/>
   {status==='loading'&&<p role="status" className="rounded-xl bg-white p-6 text-sm">Verifying administrator permission…</p>}
   {status==='denied'&&<p role="alert" className="rounded-xl border border-slate-200 bg-white p-6 text-sm">Administrator permission is required. Sign in with your authorized CHUCK account.</p>}
   {status==='error'&&<p role="alert" className="rounded-xl border border-slate-200 bg-white p-6 text-sm">Administration data is temporarily unavailable.</p>}
   {status==='ready'&&data&&<>
    <OgFocusLine>Verified identities</OgFocusLine><OgMetricStrip label="Employee directory metrics">
     <OgMetric label="Active identities" value={data.activeEmployees} icon={<Users className="h-4 w-4"/>}/>
     <OgMetric label="SDRs" value={data.roles.sdr}/>
     <OgMetric label="ATLs" value={data.roles.atl}/>
     <OgMetric label="TLs" value={data.roles.tl}/>
    </OgMetricStrip>
    <section className="mt-7 rounded-2xl border border-slate-200 bg-white">
     <OgSectionTitle title="Verified employee directory" description="Original reporting roles remain unchanged. Editing identity permissions requires a separately audited authorization workflow."/>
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
