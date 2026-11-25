import {LockKeyhole,ShieldCheck} from 'lucide-react'
import {Link} from 'react-router-dom'
/** Identity sign-in only. The legacy shared workspace password is retired. */
export function InsightsLogin({onSuccess}:{onSuccess:()=>void}){
 return <main className="flex min-h-[60vh] items-center justify-center px-4">
  <section className="w-full max-w-[490px] rounded-2xl border border-slate-200 bg-white p-8 shadow-lg sm:p-10">
   <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><LockKeyhole className="h-6 w-6"/></div>
   <h2 className="mt-5 text-2xl font-bold text-[#1c2742]">Verify your LYNX session</h2>
   <p className="mt-3 text-sm leading-6 text-slate-500">Sign in to LYNX with your own Slack OTP. The same employee identity opens Insights according to your assigned permissions. Shared workspace passwords are no longer accepted.</p>
   <div className="mt-6 flex flex-wrap gap-3"><Link to="/Login" className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white">Sign in with Slack OTP</Link><button type="button" onClick={onSuccess} className="rounded-xl border px-4 py-3 text-sm font-semibold">Retry verified session</button></div>
   <p className="mt-6 flex gap-2 text-xs text-slate-600"><ShieldCheck className="h-4 w-4 shrink-0"/>Your identity and data scope are checked again on every private request.</p>
  </section>
 </main>
}
