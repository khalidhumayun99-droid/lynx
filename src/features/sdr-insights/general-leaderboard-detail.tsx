import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,Building2,LockKeyhole,Search,TrendingUp} from 'lucide-react'
import {useInsightsSnapshot} from './data'
import {card,fmt} from './shell'
import {buildGeneralClientReport,clientDailyTrend} from './general-leaderboard-model'

/** Private client performance inside the general page. The server-issued
 * CHUCK Insights session decides the scope before any account data is returned.
 */
export function PrivateClientLeaderboard(){
 const {snapshot,error,loading}=useInsightsSnapshot()
 const [term,setTerm]=useState('')
 const [sort,setSort]=useState<'production'|'improvement'>('production')
 const [selected,setSelected]=useState('')
 const report=useMemo(()=>snapshot?buildGeneralClientReport(snapshot):null,[snapshot])
 const rows=useMemo(()=>{
  if(!report)return []
  const visible=report.rows.filter(r=>r.client.toLowerCase().includes(term.trim().toLowerCase()))
  if(sort==='production')return visible
  return [...visible].sort((a,b)=>
   (b.changePercent??-Infinity)-(a.changePercent??-Infinity)||
   b.total-a.total||a.client.localeCompare(b.client))
 },[report,term,sort])
 const focus=report?.rows.find(r=>r.client===selected)||report?.rows[0]
 const daily=useMemo(()=>snapshot&&focus?clientDailyTrend(snapshot,focus.client):[],
  [snapshot,focus?.client])
 const max=Math.max(1,...(report?.rows.slice(0,8).map(r=>r.total)||[]))
 const dayMax=Math.max(1,...daily.map(r=>r.qbos))
 if(loading)return <section className={card+' mt-6 p-6 text-sm text-slate-500'}>Checking private client Insights authorization…</section>
 if(!snapshot||!report)return <section className={card+' mt-6 p-6'}>
  <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
   <LockKeyhole className="h-4 w-4 text-indigo-600"/>Client rankings require an authorized CHUCK Insights session
  </div>
  <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500">Client names and account performance are intentionally excluded from the public scoreboard. Sign in to Management Insights to see only the clients permitted by your assigned scope. An SDR team-scoped sign-in remains a separate access-control prerequisite.</p>
  {error&&error!=='LOGIN_REQUIRED'&&error!=='PILOT_LOGIN'&&<p className="mt-2 text-xs text-amber-700">Private source unavailable: {error}</p>}
  <Link to="/Insights/management" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white">Open authorized client rankings <ArrowRight className="h-4 w-4"/></Link>
 </section>
 return <section className={card+' og-private-leaderboard mt-6 overflow-hidden'} aria-label="Authorized client leaderboard">
  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
   <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600"><Building2 className="h-4 w-4"/>Client leaderboard · private</p>
    <h3 className="mt-2 text-xl font-bold text-slate-900">Which client is at what rank?</h3>
    <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-500">Approved Meetings + NDA + RFQ, grouped by recorded account. Pace is QBOs per elapsed weekday; not adjusted for leave or allocation duration. Scope: {report.scope}.</p>
   </div>
   <div className="flex flex-wrap gap-2">
    <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-500"><Search className="h-4 w-4"/>
     <span className="sr-only">Find client</span><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Find client…" className="max-w-[150px] bg-transparent outline-none"/></label>
    <select aria-label="Sort client leaderboard" value={sort} onChange={e=>setSort(e.target.value as 'production'|'improvement')} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
     <option value="production">Most QBOs</option><option value="improvement">Largest % improvement</option>
    </select>
   </div>
  </div>
  <div className="og-performance-grid grid gap-4 p-5 xl:grid-cols-2 sm:p-6">
   <div><h4 className="text-xs font-bold text-slate-700">Top clients · QBO contribution</h4>
    <div className="mt-5 space-y-3">
     {report.rows.slice(0,8).map(r=><button type="button" key={r.client} onClick={()=>setSelected(r.client)} aria-label={'Inspect '+r.client} aria-pressed={focus?.client===r.client} className="og-client-rank-option block w-full text-left">
      <div className="flex items-center justify-between gap-3 text-[11px]"><span className="truncate font-semibold text-slate-700">#{r.rank} {r.client}</span><span className="shrink-0 font-bold text-indigo-700">{r.total} QBOs</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{width:(100*r.total/max)+'%'}}/></div>
     </button>)}
     {!report.rows.length&&<p className="text-xs text-slate-500">No eligible client QBOs in this period.</p>}
    </div>
   </div>
   <div><div className="flex flex-wrap items-center justify-between gap-2">
     <h4 className="text-xs font-bold text-slate-700">{focus?focus.client:'Select a client'} · last 14 days</h4>
     {focus&&<Link to={'/Insights/client/'+encodeURIComponent(focus.client)} className="text-xs font-semibold text-indigo-700 hover:underline">Client 360</Link>}
    </div>
    <div className="mt-5 flex h-44 items-end gap-1 overflow-x-auto" role="img" aria-label="Authorized client QBO daily trend">
     {daily.map(r=><div key={r.key} className="flex h-full min-w-[13px] flex-1 flex-col items-center justify-end gap-2" title={r.key+': '+r.qbos+' QBOs'}>
      <span className="text-[9px] text-slate-500">{r.qbos}</span>
      <div className="w-full rounded-t bg-sky-500" style={{height:Math.max(3,112*r.qbos/dayMax)}}/>
      <span className="text-[9px] text-slate-400">{r.key.slice(-2)}</span>
     </div>)}
    </div>
    {focus&&<p className="mt-3 text-xs text-slate-500">Rank #{focus.rank} · {focus.total} QBOs · {focus.pacePerDay===null?'N/A':focus.pacePerDay.toFixed(2)} per weekday · {focus.sharePercent.toFixed(1)}% of scoped production</p>}
   </div>
  </div>
  <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-xs">
   <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>
    <th className="px-5 py-3">Production rank</th><th className="px-3 py-3">Client</th>
    <th className="px-3 py-3 text-right">QBO</th><th className="px-3 py-3 text-right">Meetings</th>
    <th className="px-3 py-3 text-right">NDA</th><th className="px-3 py-3 text-right">RFQ</th>
    <th className="px-3 py-3 text-right">Pace / day</th><th className="px-3 py-3 text-right">Previous</th>
    <th className="px-3 py-3 text-right">Change</th><th className="px-3 py-3 text-right">Projection</th>
    <th className="px-5 py-3 text-right">Share</th>
   </tr></thead>
   <tbody className="divide-y divide-slate-100">
    {rows.map(r=><tr key={r.client} className="hover:bg-indigo-50/40">
     <td className="px-5 py-3.5 font-bold text-slate-600">#{r.rank}</td>
     <td className="px-3 py-3.5"><button type="button" onClick={()=>setSelected(r.client)} className="max-w-[200px] text-left font-semibold text-indigo-700 hover:underline">{r.client}</button></td>
     <td className="px-3 py-3.5 text-right font-bold">{fmt(r.total)}</td>
     <td className="px-3 py-3.5 text-right">{r.meetings}</td><td className="px-3 py-3.5 text-right">{r.ndas}</td>
     <td className="px-3 py-3.5 text-right">{r.rfqs}</td>
     <td className="px-3 py-3.5 text-right font-semibold">{r.pacePerDay===null?'—':r.pacePerDay.toFixed(2)}</td>
     <td className="px-3 py-3.5 text-right">{r.priorQbos}</td>
     <td className="px-3 py-3.5 text-right">{r.changePercent===null?(r.total?'New':'—'):(r.changePercent>0?'+':'')+r.changePercent+'%'}</td>
     <td className="px-3 py-3.5 text-right">{r.projectedMonthEnd===null?'—':r.projectedMonthEnd}</td>
     <td className="px-5 py-3.5 text-right">{r.sharePercent.toFixed(1)}%</td>
    </tr>)}
   </tbody>
  </table>
  {!rows.length&&<div className="p-6 text-xs text-slate-500">No clients match the current period and search.</div>}
  </div>
  <div className="flex items-start gap-2 border-t border-slate-100 p-5 text-[11px] leading-5 text-slate-500"><TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500"/>
   Figures reflect only clients inside your authorized CHUCK session. Prior comparison uses an equal-length preceding calendar window. Projections are unavailable when QFR freshness is unverified. Account aliases are not automatically merged.</div>
 </section>
}
