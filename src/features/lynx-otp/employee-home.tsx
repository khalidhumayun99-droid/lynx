import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,BriefcaseBusiness,CheckCircle2,LockKeyhole,UsersRound} from 'lucide-react'

type Employee = {
 id:string
 name:string
 role:string
 admin:boolean
 readOnly:boolean
 superAdmin?:boolean
}

const roleLabels:Record<string,string>={
 sdr:'Sales Development Representative',atl:'SDR Assistant Team Lead',
 tl:'SDR Team Lead',coe:'Center of Excellence',
 coe_atl:'COE Assistant Team Lead',coe_tl:'COE Team Lead',
 apm:'Account Project Management',pm:'Project Manager',
 management:'Management Viewer'
}

/** Safe post-OTP landing. Authentication DOES NOT assign business permissions. */
export function EmployeeHomePage(){
 const [person,setPerson]=useState<Employee|null>(null)
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading')
 const [sdrtlAccess,setSdrtlAccess]=useState(false)
 useEffect(()=>{
  let alive=true
  void fetch('/api/lynx-auth/sdrtl/access',{credentials:'same-origin',cache:'no-store'})
   .then(r=>{if(alive)setSdrtlAccess(r.ok)})
   .catch(()=>{if(alive)setSdrtlAccess(false)})
  void fetch('/api/lynx-auth/session',{credentials:'same-origin',cache:'no-store'})
   .then(async r=>{
    if(!r.ok)throw Error('Session expired')
    const data:unknown=await r.json()
    const u=(data&&typeof data==='object'&&!Array.isArray(data))?
     (data as {user?:unknown}).user:null
    if(!u||typeof u!=='object'||Array.isArray(u))throw Error('Invalid session')
    const user=u as Record<string,unknown>
    if(typeof user.name!=='string'||typeof user.role!=='string'||
      typeof user.id!=='string')throw Error('Missing identity')
    if(alive){
     setPerson({id:user.id,name:user.name,role:user.role,
      admin:user.admin===true,readOnly:user.readOnly===true,
      superAdmin:user.superAdmin===true})
     setState('ready')
    }
   }).catch(()=>{if(alive)setState('error')})
  return ()=>{alive=false}
 },[])
 if(state==='loading')return <main className="grid min-h-[65vh] place-items-center bg-slate-50 text-sm text-slate-600">Loading your verified workspace…</main>
 if(state==='error'||!person)return <main className="grid min-h-[65vh] place-items-center bg-slate-50 px-5 text-center text-sm text-slate-700">Session could not be verified. <Link to="/Login" className="ml-2 font-semibold text-indigo-700 underline">Sign in again</Link></main>
 const label=roleLabels[person.role]||'Employee'
 const links:{href:string;title:string;description:string}[]=[]
 if(person.role==='sdr')links.push({href:'/SDR/Workspaces',title:'SDR workspace',description:'Open existing SDR tools and insights.'})
 if(person.role==='atl'||person.role==='tl')links.push({href:'/Insights',title:'Team insights',description:'Open the existing authenticated team dashboards.'})
 if(person.role==='pm'||person.role==='apm')links.push({href:'/PM',title:'PM Meeting Workspace',
  description:'Meeting-date schedule, SDR follow-ups, attendance outcomes, audited reschedules.'})
 if(['coe_atl','coe_tl','atl','tl'].includes(person.role))
  links.push({href:'/COEOps',title:'Operations Hub',
   description:'View COE workbook activity, handoffs and delivery schedules.'})
 if(sdrtlAccess)links.push({href:'/SDRTL',title:'SDR TL Control Center',
   description:'Private SDR management: targets, client plans, QBO inspection and change history.'})
 if(person.admin||person.readOnly)links.push({href:'/AdminControl',title:person.readOnly?'Management view':'Admin Control',
   description:person.readOnly?'Read-only operational oversight.':'Open permission-controlled administrative views.'})
 return <main className="min-h-[75vh] bg-slate-50 px-5 py-12 text-slate-900">
  <section className="mx-auto w-full max-w-3xl">
   <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
    <div className="flex items-center gap-3 text-indigo-700">
     <span className="rounded-xl bg-indigo-50 p-2.5"><CheckCircle2 className="size-5" aria-hidden="true"/></span>
     <span className="text-xs font-bold uppercase tracking-[0.13em]">Verified employee access</span>
    </div>
    <h1 className="mt-6 text-3xl font-semibold tracking-tight">Welcome, {person.name}</h1>
    <p className="mt-2 text-sm leading-6 text-slate-600">
     Your InsideJob identity has been verified through Slack OTP. Signing in does not grant new data or administrative permissions.
    </p>
    <div className="mt-7 grid gap-3 sm:grid-cols-2">
     <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500"><BriefcaseBusiness className="size-4"/> Organizational role</div>
      <div className="text-sm font-semibold">{label}</div>
     </div>
     <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500"><LockKeyhole className="size-4"/> Access scope</div>
      <div className="text-sm font-semibold">{person.superAdmin?'Verified Super Admin':person.admin?'Administrator':person.readOnly?'Management viewer':'Employee'}</div>
     </div>
    </div>
    {links.length>0?
     <div className="mt-8"><h2 className="text-sm font-semibold">Your available workspaces</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{links.map(link=>
       <Link key={link.href} to={link.href} className="group rounded-xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:bg-indigo-50">
        <span className="flex items-center justify-between text-sm font-semibold">{link.title}<ArrowRight className="size-4 text-indigo-600 group-hover:translate-x-0.5"/></span>
        <span className="mt-2 block text-xs leading-5 text-slate-500">{link.description}</span>
       </Link>)}</div>
     </div>:
     <div className="mt-8 rounded-xl border border-indigo-100 bg-indigo-50 p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900"><UsersRound className="size-4"/> Your workspace is being prepared</div>
      <p className="mt-2 text-sm leading-6 text-indigo-800">You can sign in now. Department dashboards will appear here when their access rules and release checks have been approved. No extra permission is required to maintain your login.</p>
     </div>}
   </div>
  </section>
 </main>
}
