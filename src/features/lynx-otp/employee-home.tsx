import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,BriefcaseBusiness,CheckCircle2,LockKeyhole,UsersRound} from 'lucide-react'
import {employeeDestinations} from '@/features/lynx-og/navigation'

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
 if(state==='loading')return <main className="og-home og-home-lede">Loading your verified workspace…</main>
 if(state==='error'||!person)return <main className="og-home og-home-lede">Session could not be verified. <Link to="/Login" className="ml-2 font-semibold underline">Sign in again</Link></main>
 const label=roleLabels[person.role]||'Employee'
 const links=employeeDestinations(person,sdrtlAccess).filter(x=>x.href!=='/MyWorkspace')
 return <main className="og-home">
  <div className="og-eyebrow flex items-center gap-2"><CheckCircle2 size={15}/> VERIFIED EMPLOYEE ACCESS</div>
  <h1>Welcome, <em>{person.name}</em></h1>
  <p className="og-home-lede">Your InsideJob identity has been verified through Slack OTP. Your workspace reflects existing employee permissions, not newly assigned access.</p>
  <div className="og-home-grid">
   <article className="og-home-card"><span className="og-home-icon"><BriefcaseBusiness size={18}/></span><p>Organizational role</p><h2>{label}</h2></article>
   <article className="og-home-card"><span className="og-home-icon"><LockKeyhole size={18}/></span><p>Access scope</p><h2>{person.superAdmin?'Verified Super Admin':person.admin?'Administrator':person.readOnly?'Management viewer':'Employee'}</h2></article>
  </div>
  <h2 className="og-home-section">Your available workspaces</h2>
  <div className="og-home-grid">
   {links.length?links.map(link=><Link to={link.href} key={link.href} className="og-home-card og-home-link"><div className="og-home-card-top"><span className="og-home-icon"><ArrowRight size={18}/></span><span className="og-eyebrow">{link.category}</span></div><h2>{link.title}</h2><p>{link.description}</p></Link>):<article className="og-home-card"><span className="og-home-icon"><UsersRound size={18}/></span><h2>Your workspace is being prepared</h2><p>Department dashboards appear here when their access rules and release checks are approved.</p></article>}
  </div>
 </main>
}
