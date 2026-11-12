import {useState,type FormEvent} from 'react'
import {LockKeyhole,ShieldCheck} from 'lucide-react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {resolvePilotCode,storePilotScope} from './pilot-workspace'
import {loginFailureMessage,acceptedButSessionMissingMessage} from './login-feedback'

/** Passwords are sent only to LYNX's same-origin server. No passwords in JS bundles. */
export function InsightsLogin({onSuccess}:{onSuccess:()=>void}){
 const location=useLocation(),navigate=useNavigate()
 const demoQuery=new URLSearchParams(location.search)
 demoQuery.set('sample','1')
 const [password,setPassword]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function submit(e:FormEvent){
  e.preventDefault()
  if(busy)return
  setBusy(true);setError('')
  try{
   // Ignore whitespace accidentally copied around the known pilot codes;
   // preserve exact content for future private credentials.
   const submitted=resolvePilotCode(password.trim())?password.trim():password
   const res=await fetch('/api/chuck-insights/login',{
    method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({password:submitted})
   })
   if(res.ok){
    // A password is usable only if the browser actually retains its signed cookie.
    const session=await fetch('/api/chuck-insights/session',{credentials:'same-origin',cache:'no-store'})
    if(session.ok){setPassword('');onSuccess();return}
    setError(acceptedButSessionMissingMessage(session.status))
    return
   }
   // When Cloudflare bindings are not yet configured, pilot codes may open
   // ONLY the explicitly fictional sample. Never grant a real CHUCK session.
   if(res.status===404){
    const scope=resolvePilotCode(password.trim())
    if(scope){
     storePilotScope(scope)
     setPassword('')
     const destination=new URLSearchParams(location.search)
     destination.set('sample','1')
     navigate(location.pathname+'?'+destination.toString(),{replace:true})
     onSuccess()
     return
    }
   }
   setError(loginFailureMessage(res.status))
  }catch{setError('Unable to reach the secure workspace.')}
  finally{setBusy(false)}
 }
 return <main className="flex min-h-[70vh] items-center justify-center px-4">
  <section className="w-full max-w-[490px] rounded-2xl border border-slate-200 bg-white p-8 shadow-lg sm:p-10">
   <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
    <LockKeyhole className="h-6 w-6"/></div>
   <h2 className="mt-5 text-2xl font-bold text-[#1c2742]">CHUCK Management Intelligence</h2>
   <p className="mt-3 text-sm leading-6 text-slate-500">Enter your workspace code to open Management or your assigned ATL cluster. When the live CHUCK integration is enabled, your code opens authorized D1 records. Until activation, pilot codes open <strong>fictional sample data only</strong>. Cross-cluster comparisons remain aggregate-only in the ATL preview.</p>
   <form onSubmit={submit} className="mt-7 space-y-4">
    <label className="block text-xs font-semibold text-slate-600" htmlFor="chuck-insights-password">Workspace password</label>
    <input id="chuck-insights-password" type="password" value={password}
     onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required
     className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/>
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
    <button disabled={busy||!password} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" type="submit">
     {busy?'Verifying…':'Unlock Insights'}</button>
   </form>
   <Link to={location.pathname+'?'+demoQuery.toString()} className="mt-4 inline-flex text-xs font-semibold text-indigo-700 hover:underline">Explore fictional sample dashboards</Link>
   <div className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500">
    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500"/>
    <span>Live CHUCK credentials are checked on the server. The temporary frontend pilot remains sample-only. Live access requires a separately verified server session and role-based scope; the sample code itself is not a security boundary. The SDR Chat workspace remains password-free.</span>
   </div>
  </section>
 </main>
}
