import {useCallback,useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {LockKeyhole,ShieldCheck} from 'lucide-react'

type Person={id:string;name:string}
type Self={id:string;name:string;role:'sdr'|'atl'|'tl'|'coe'|'coe_atl'|'coe_tl'|'apm'|'pm'|'management';admin:boolean;readOnly:boolean}
type Mode='idle'|'loading'|'error'|'ready'
const button='w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50'
const control='w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
async function json(res:Response):Promise<Record<string,unknown>>{
 try{
  const data:unknown=await res.json()
  return data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:{}
 }catch{return {}}
}

/** Real session gate; employee selection is never treated as authorization. */
export function SlackOtpGate({children,allowedRoles}:{children:ReactNode;allowedRoles?:readonly Self['role'][]}){
 const navigate=useNavigate(),location=useLocation()
 const [self,setSelf]=useState<Self|null>(null)
 const [mode,setMode]=useState<Mode>('loading')
 const [people,setPeople]=useState<Person[]>([])
 const [selected,setSelected]=useState('')
 const [search,setSearch]=useState('')
 const [challenge,setChallenge]=useState<string|null>(null)
 const [code,setCode]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const lastActivity=useRef(0)
 const check=useCallback(async()=>{
  const r=await fetch('/api/lynx-auth/session',{credentials:'same-origin',cache:'no-store'})
  if(!r.ok)return null
  const data=await json(r),u=data.user
  if(!u||typeof u!=='object'||Array.isArray(u))return null
  const user=u as Record<string,unknown>
  if(typeof user.id!=='string'||typeof user.name!=='string'||
    !['sdr','atl','tl','coe','coe_atl','coe_tl','apm','pm','management'].includes(String(user.role)))return null
  return {id:user.id,name:user.name,role:user.role,admin:user.admin===true,readOnly:user.readOnly===true} as Self
 },[])
 useEffect(()=>{
  let active=true
  void (async()=>{
   try{
    const who=await check()
    if(!active)return
    if(who){setSelf(who);setMode('ready');return}
    const r=await fetch('/api/lynx-auth/directory',{cache:'no-store'})
    const data=await json(r)
    if(!r.ok||!Array.isArray(data.people))throw Error('Directory unavailable')
    const names=data.people.filter((p):p is Person=>
     !!p&&typeof p==='object'&&typeof p.id==='string'&&typeof p.name==='string')
    if(active){setPeople(names);setSelected('');setMode('ready')}
   }catch{if(active){setMode('error');setError('Secure login is temporarily unavailable.')}}
  })()
  return ()=>{active=false}
 },[check])
 useEffect(()=>{
  if(mode!=='ready'||self||people.length)return
  let active=true
  void fetch('/api/lynx-auth/directory',{cache:'no-store'})
   .then(async r=>{
    const data=await json(r)
    if(active&&r.ok&&Array.isArray(data.people)){
     const names=data.people.filter((p):p is Person=>!!p&&
      typeof p==='object'&&typeof p.id==='string'&&typeof p.name==='string')
     setPeople(names);setSelected(names[0]?.id||'')
    }
   }).catch(()=>{})
  return ()=>{active=false}
 },[mode,self,people.length])
 useEffect(()=>{
  if(!self)return
  // A session is extended only by meaningful user interactions, never by
  // a background timer that keeps an unattended computer signed in.
  const event=()=>{
   const now=Date.now()
   if(now-lastActivity.current<5*60*1000)return
   lastActivity.current=now
   void fetch('/api/lynx-auth/activity',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:'{}',credentials:'same-origin',cache:'no-store'
   }).then(r=>{if(r.status===401)setSelf(null)}).catch(()=>{})
  }
  const visible=()=>{
   if(document.visibilityState==='visible')
    void check().then(u=>{if(!u)setSelf(null)}).catch(()=>setSelf(null))
  }
  document.addEventListener('pointerdown',event)
  document.addEventListener('keydown',event)
  document.addEventListener('visibilitychange',visible)
  return ()=>{
   document.removeEventListener('pointerdown',event)
   document.removeEventListener('keydown',event)
   document.removeEventListener('visibilitychange',visible)
  }
 },[self,check])
 useEffect(()=>{
  if(self&&location.pathname.toLowerCase()==='/login')
   navigate('/MyWorkspace',{replace:true})
  // Existing deep links preserve their permission-scoped destinations.
  if(self&&location.pathname==='/' )
   navigate('/MyWorkspace',{replace:true})
 },[self,location.pathname,navigate])
 async function start(e:FormEvent){
  e.preventDefault()
  if(busy||!selected)return
  setBusy(true);setError('')
  try{
   const r=await fetch('/api/lynx-auth/start',{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({employeeId:selected})
   })
   const data=await json(r)
   if(r.status===429){setError('Too many requests. Please try again later.');return}
   if(!r.ok||typeof data.challengeId!=='string')throw Error('Delivery unavailable')
   setChallenge(data.challengeId);setCode('')
  }catch{setError('Unable to request a code at this time.')}
  finally{setBusy(false)}
 }
 async function verify(e:FormEvent){
  e.preventDefault()
  if(busy||!challenge||!/^[0-9]{8}$/.test(code))return
  setBusy(true);setError('')
  try{
   const r=await fetch('/api/lynx-auth/verify',{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({challengeId:challenge,code})
   })
   if(!r.ok){setError(r.status===429?'Too many attempts. Please try again later.':
    'Invalid or expired code. Please check your CHUCK DM.');return}
   const who=await check()
   if(!who){setError('The browser could not retain your secure session.');return}
   setSelf(who);setChallenge(null);setCode('')
  }catch{setError('Unable to verify the code.')}
  finally{setBusy(false)}
 }
 async function logout(){
  try{
   await fetch('/api/lynx-auth/logout',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:'{}',credentials:'same-origin'
   })
  }finally{
   setSelf(null);setChallenge(null);setCode('')
   navigate('/',{replace:true})
  }
 }
 if(mode==='loading')return <main className="grid min-h-dvh place-items-center bg-slate-50 text-sm text-slate-600">Checking your LYNX session…</main>
 if(mode==='error')return <main className="grid min-h-dvh place-items-center bg-slate-50 px-6 text-sm text-rose-700">{error}</main>
 if(self && allowedRoles && !allowedRoles.includes(self.role))return <main className="grid min-h-dvh place-items-center bg-slate-50 px-5 text-center text-sm text-slate-700"><section><h1 className="text-lg font-semibold">Operations Hub access restricted</h1><p className="mt-2">Only COE ATL, COE TL, SDR ATL and SDR TL can view this workspace.</p><button type="button" className="mt-4 text-indigo-700 underline" onClick={()=>navigate('/MyWorkspace')}>Back to my workspace</button></section></main>
 if(self)return <>
  <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-2 text-xs text-slate-700">
   <span>Signed in as <strong>{self.name}</strong> · {self.readOnly?'MANAGEMENT VIEWER':self.role.toUpperCase()}{self.admin?' · LYNX ADMINISTRATOR':''}</span>
   <div className="flex items-center gap-2">
    {(self.admin||self.readOnly)&&<>
     <button type="button" onClick={()=>navigate('/AdminControl')} className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100">{self.readOnly?'Management View':'Admin Control'}</button>
     <button type="button" disabled={self.readOnly} onClick={()=>navigate('/Insights/admin')} className="rounded-md border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100">Employee directory</button>
    </>}
    <button type="button" onClick={()=>void logout()} className="rounded-md border border-slate-200 px-3 py-1.5 font-semibold hover:bg-slate-100">Log out</button>
   </div>
  </div>
  {children}
 </>
 return <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-12">
  <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
   <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
    <LockKeyhole className="h-6 w-6" aria-hidden="true"/>
   </div>
   <h1 className="mt-5 text-2xl font-bold text-slate-900">Sign in to LYNX</h1>
   <p className="mt-2 text-sm leading-6 text-slate-600">Select your name. CHUCK will send a one-time code to your private Slack DM.</p>
   {!challenge?<form onSubmit={e=>void start(e)} className="mt-6 space-y-4">
    <label htmlFor="lynx-otp-person" className="block text-xs font-semibold text-slate-700">Who are you?</label>
    <input type="search" className={control} value={search} autoComplete="off"
     onChange={e=>{setSearch(e.target.value);setSelected('')}}
     placeholder="Search your name" aria-label="Search employee directory"/>
    <select id="lynx-otp-person" className={control} value={selected} onChange={e=>setSelected(e.target.value)} required>
     <option value="">Select your verified name</option>
     {people.filter(p=>p.name.toLowerCase().includes(search.trim().toLowerCase()))
      .slice(0,100).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    <button type="submit" disabled={busy||!selected} className={button}>
     {busy?'Requesting…':'Send code to my CHUCK DM'}
    </button>
   </form>:<form onSubmit={e=>void verify(e)} className="mt-6 space-y-4">
    <p className="text-sm text-slate-600">If your employee account is enabled, check your CHUCK DM. The code expires in five minutes.</p>
    <label htmlFor="lynx-otp-code" className="block text-xs font-semibold text-slate-700">8-digit code</label>
    <input id="lynx-otp-code" inputMode="numeric" autoComplete="one-time-code"
     maxLength={8} pattern="[0-9]{8}" className={control} value={code}
     onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,8))} required/>
    <button type="submit" disabled={busy||code.length!==8} className={button}>
     {busy?'Checking…':'Verify and sign in'}
    </button>
    <button type="button" className="text-xs font-semibold text-indigo-700 hover:underline"
     onClick={()=>{setChallenge(null);setCode('');setError('')}}>Choose a different employee or request a new code</button>
   </form>}
   {error&&<p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700" role="alert">{error}</p>}
   <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500">
    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true"/>
    Your session expires after 12 hours without activity. Your permissions come from CHUCK's verified directory, not the name you select.
   </p>
  </section>
 </main>
}
