import {useEffect,useMemo,useRef,useState,type CSSProperties,type FormEvent} from 'react'
import {ArrowLeft,ArrowRight,Check,LockKeyhole,Search,ShieldCheck,X} from 'lucide-react'
import {OgAppearanceStudio,OgSurface} from './appearance'

type Person={id:string;name:string}
type Props={
 people:Person[];selected:string;search:string;challenge:string|null;code:string;busy:boolean;error:string;
 onSearch:(value:string)=>void;onSelect:(id:string)=>void;onCode:(value:string)=>void;
 onStart:(e:FormEvent)=>void;onVerify:(e:FormEvent)=>void;onBack:()=>void
}
const DECORATIVE=[
 'Aarav Mehta','Aanya Rao','Aadil Khan','Aditi Shah','Akhil Nair','Akash Verma','Aman Gill','Amrita Das',
 'Ananya Kapoor','Anil Sethi','Arjun Sinha','Ayesha Khan','Abhinav Roy','Abhijit Sen','Bhavya Iyer','Bina Thomas',
 'Chitra Menon','Clara Hayes','Deepak Rao','Diya Nair','Ethan Moore','Elena Wilson','Farhan Ali','Fatima Sheikh',
 'Harish Kumar','Hannah Collins','Isha Desai','Kavya Menon','Leena Joseph','Maya Sen','Nikhil Bose','Priya Nair',
 'Rhea Thomas','Rohan Batra','Samir Khan','Tanvi Sharma','Tara Menon','Varun Sharma','Yash Mehta','Zoya Khan'
]
const word=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim()
const random=(seed:number)=>{const n=Math.sin(seed*183.642+72.714)*43758.5453;return n-Math.floor(n)}
/** Decorative names are fictional, never selectable. Actual matches use the existing directory only. */
export function OgLoginView(p:Props){
 const input=useRef<HTMLInputElement>(null),otp=useRef<HTMLInputElement>(null)
 const [active,setActive]=useState(0)
 const [all,setAll]=useState(false)
 const q=word(p.search)
 const chosen=p.people.find(x=>x.id===p.selected)
 const matches=useMemo(()=>q?p.people.filter(x=>word(x.name).includes(q)).sort((a,b)=>Number(word(b.name).startsWith(q))-Number(word(a.name).startsWith(q))||a.name.localeCompare(b.name)).slice(0,100):[],[p.people,q])
 useEffect(()=>{setActive(0);setAll(false)},[q])
 useEffect(()=>{if(p.challenge)otp.current?.focus();else input.current?.focus()},[p.challenge])
 function choose(id:string){p.onSelect(id);setAll(false)}
 const showCloud=!p.challenge&&!chosen
 const slots=matches.slice(0,6)
 return <OgSurface className="og-login-scene">
  <header className="og-login-header"><div className="og-brand"><span className="og-brand-mark">L</span><span><strong>LYNX</strong><small>INSIDEJOB · WORKSPACE</small></span></div><div className="og-header-right"><span className="og-secure-tag"><i/> Secure employee access</span><OgAppearanceStudio/></div></header>
  <div className="og-identity-halo" aria-hidden="true"/>
  <div className="og-name-world" aria-hidden="true">
   {DECORATIVE.map((name,i)=>{
    const column=i%4,row=Math.floor(i/4),x=column<2?4+column*13:77+(column-2)*12
    const style={'--x':(x+random(i+17)*5)+'%','--y':(11+row*8.2+random(i+30)*5)+'%','--font':(14.2+random(i+91)*3.8)+'px','--rot':((random(i+54)-.5)*2.7)+'deg'} as CSSProperties
    return <span key={name} className={'og-decorative'+(!showCloud||q?' og-hidden':'')} style={style}>{name}</span>
   })}
  </div>
  <div className="og-magnetic-world">
   {showCloud&&q&&slots.map((person,i)=>{
    const side=i%2===0?'left':'right',distance=q.length===1?82:q.length===2?48:q.length===3?27:15
    const style={'--distance':distance+'px','--row':Math.floor(i/2)-Math.floor((Math.ceil(slots.length/2)-1)/2),'--alpha':Math.min(1,.55+q.length*.15)} as CSSProperties
    return <button type="button" className={'og-magnet og-magnet-'+side+(active===i?' og-key-active':'')} key={person.id} style={style} disabled={p.busy} onClick={()=>choose(person.id)} tabIndex={-1}>{person.name}</button>
   })}
  </div>
  <div className="og-login-wrap">
   <section className="og-login-card" aria-label="Secure LYNX sign in">
    <div className="og-steps" aria-hidden="true"><i data-active={!p.challenge}/><i data-active={!!p.challenge}/></div>
    <div className="og-card-icon"><LockKeyhole size={22}/></div>
    {!p.challenge?<form onSubmit={p.onStart} className="og-login-form og-enter">
     <div className="og-eyebrow">MAGNETIC IDENTITY</div><h1>Find your identity.</h1>
     <p className="og-lede">Sign in to LYNX with your verified employee name. CHUCK will send a one-time code to your private Slack DM.</p>
     <label className="og-field-label" htmlFor="og-identity-search">Who are you?<span>Type your name</span></label>
     <div className="og-search"><Search size={17}/><input ref={input} id="og-identity-search" type="search" autoComplete="off" value={p.search} placeholder="Start typing your name" disabled={p.busy} onChange={e=>p.onSearch(e.target.value)}
      aria-controls="og-matches" aria-describedby="og-match-status"
      onKeyDown={e=>{
       if(!matches.length||chosen)return
       if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setActive(i=>(i+(e.key==='ArrowDown'?1:matches.length-1))%matches.length);setAll(true)}
       if(e.key==='Enter'){e.preventDefault();choose(matches[Math.min(active,matches.length-1)].id)}
      }}/>{p.search&&<button type="button" aria-label="Clear name" disabled={p.busy} onClick={()=>{p.onSearch('');input.current?.focus()}}><X size={15}/></button>}</div>
     <div className="og-match-status" id="og-match-status" aria-live="polite"><i/>{chosen?'Identity selected.':!q?'Start typing to bring matching names into focus.':matches.length?matches.length+' matching '+(matches.length===1?'identity':'identities'):'No matching identity. Try another name.'}</div>
     {!chosen&&q&&matches.length>0&&<>
      <button type="button" className="og-list-toggle" onClick={()=>setAll(v=>!v)} aria-expanded={all} aria-controls="og-matches">{all?'Hide matching names':'Show matching names'}</button>
      <div id="og-matches" className={'og-matches'+(all?' og-list-open':'')} role="group" aria-label="Matching employee names">
       {matches.map((person,i)=><button type="button" key={person.id} disabled={p.busy} data-active={active===i} onClick={()=>choose(person.id)}>{person.name}</button>)}
      </div>
     </>}
     {chosen&&<div key={chosen.id} className="og-selected og-enter"><div><small>SELECTED IDENTITY</small><strong>{chosen.name}</strong></div><Check size={19}/></div>}
     <button className="og-primary" type="submit" disabled={p.busy||!chosen}>{p.busy?'Requesting…':'Send code to my CHUCK DM'}<ArrowRight size={16}/></button>
    </form>:<form onSubmit={p.onVerify} className="og-login-form og-enter">
     <div className="og-eyebrow">SECURE VERIFICATION</div><h1>Verify your identity.</h1>
     {chosen&&<p className="og-verified-name">{chosen.name}</p>}
     <p className="og-lede">If your employee account is enabled, check your CHUCK DM. The code expires in five minutes.</p>
     <label className="og-field-label" htmlFor="og-otp-code">8-digit code</label>
     <div className="og-otp-wrap">
      <div className="og-otp-digits" aria-hidden="true">{Array.from({length:8},(_,i)=><span key={i} data-filled={i<p.code.length} data-current={i===p.code.length}>{p.code[i]?'•':''}</span>)}</div>
      <input ref={otp} id="og-otp-code" className="og-otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} pattern="[0-9]{8}" value={p.code} disabled={p.busy} onChange={e=>p.onCode(e.target.value.replace(/[^0-9]/g,'').slice(0,8))} required/>
     </div>
     <button type="submit" className="og-primary" disabled={p.busy||p.code.length!==8}>{p.busy?'Checking…':'Verify and sign in'}<ArrowRight size={16}/></button>
     <button type="button" className="og-back" disabled={p.busy} onClick={p.onBack}><ArrowLeft size={14}/> Choose a different employee or request a new code</button>
    </form>}
    {p.error&&<p className="og-error" role="alert">{p.error}</p>}
    <div className="og-security"><ShieldCheck size={17}/><span>Your session expires after 12 hours without activity. Permissions come from CHUCK's verified directory, not the name you select.</span></div>
   </section>
   <p className="og-login-caption">Protected by CHUCK · InsideJobSales India</p>
  </div>
  <footer className="og-login-footer">Find your name · Verify through Slack · Enter LYNX</footer>
 </OgSurface>
}
export function OgLoginStatus({message,error=false}:{message:string;error?:boolean}){
 return <OgSurface className="og-login-scene"><header className="og-login-header"><div className="og-brand"><span className="og-brand-mark">L</span><span><strong>LYNX</strong><small>INSIDEJOB · WORKSPACE</small></span></div><OgAppearanceStudio/></header><div className="og-login-wrap"><section className="og-login-card" role={error?'alert':'status'}><div className="og-card-icon"><LockKeyhole size={22}/></div><h1>{error?'Secure access unavailable':'Preparing your workspace'}</h1><p className="og-lede">{message}</p>{error&&<button type="button" className="og-secondary" onClick={()=>window.location.reload()}>Try again</button>}</section></div></OgSurface>
}
