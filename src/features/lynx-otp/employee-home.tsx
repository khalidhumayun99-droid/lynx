import {useEffect,useState,type CSSProperties} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,BriefcaseBusiness,CheckCircle2,LockKeyhole,UsersRound} from 'lucide-react'
import {useOgAppearance} from '@/features/lynx-og/appearance'
import {referenceVariables} from '@/features/lynx-og/reference-palette'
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
 const {prefs}=useOgAppearance()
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
 return <div className="og-ref-mono" data-motion={prefs.motion} style={referenceVariables(prefs,'mono') as CSSProperties}><main className="shell">
  <div className="home-intro fade-up"><div className="home-label"><CheckCircle2 size={16}/> VERIFIED EMPLOYEE ACCESS</div><h1 className="home-title">Good to see you,<br/><em>{person.name.split(' ')[0]}.</em></h1><p className="home-lede">Your workspace brings your verified tools, intelligence and operations together. Choose where you want to work today.</p><div className="hero-actions"><button type="button" className="btn primary" onClick={()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}))}>Navigate LYNX <ArrowRight size={16}/></button></div></div>
  <div className="focus-line"><span className="kicker">YOUR WORKSPACE / VERIFIED ACCESS</span><span className="line"/></div>
  <section className="card metric-strip"><div className="metric"><div className="label">Available workspaces</div><div className="value">{links.length}</div><div className="foot">Based on current verified access</div></div><div className="metric"><div className="label">Organizational role</div><div style={{fontSize:19,fontWeight:760,margin:'13px 0 6px'}}>{label}</div><div className="foot">Verified employee directory</div></div><div className="metric"><div className="label">Access scope</div><div style={{fontSize:19,fontWeight:760,margin:'13px 0 6px'}}>{person.superAdmin?'Super Admin':person.admin?'Administrator':person.readOnly?'Management viewer':'Employee'}</div><div className="foot">Server-enforced permissions</div></div></section>
  <div className="section grid2"><section className="card padded"><div className="section-head"><div><h2>Your available workspaces</h2><p>Open a workspace and continue your work.</p></div></div><div className="rowlist">{links.length?links.map(link=><Link className="rowitem" key={link.href} to={link.href}><span className="rowicon"><ArrowRight size={17}/></span><span className="row-main"><strong>{link.title}</strong><small>{link.description}</small></span><span className="row-end"><span className="chip">{link.category}</span><ArrowRight size={16}/></span></Link>):<div className="empty"><UsersRound size={22}/><strong>Your workspace is being prepared</strong><p>Only approved workspaces appear here.</p></div>}</div></section><section className="card padded soft"><div className="section-head"><div><h2>Your identity</h2><p>Verified through CHUCK.</p></div></div><div className="rowitem"><span className="rowicon"><BriefcaseBusiness size={18}/></span><span className="row-main"><strong>{person.name}</strong><small>{label}</small></span></div><div className="rowitem"><span className="rowicon"><LockKeyhole size={18}/></span><span className="row-main"><strong>Secure employee session</strong><small>Access is verified on each workspace.</small></span></div></section></div>
 </main></div>
}
