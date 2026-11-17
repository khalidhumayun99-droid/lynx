import {useEffect,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {ArrowRight,BarChart3,CalendarDays,RefreshCw,TrendingUp,Users,ShieldCheck,Trophy,type LucideIcon} from 'lucide-react'
import {InsightsShell,card,fmt} from './shell'
import {InsightsDashboardPage} from './overview'
import {PrivateClientLeaderboard} from './general-leaderboard-detail'
import {measuredPace} from './general-leaderboard-model'

type Counts={total:number;meetings:number;ndas:number;rfqs:number}
type AtlRank={rank:number;name:string;qbos:number;meetings:number;ndas:number;rfqs:number;activeSdrs:number|null;perActiveSdr:number|null}
type SdrRank={rank:number;name:string;qbos:number;meetings:number;ndas:number;rfqs:number;sourceAtl:string|null}
type Leaderboard={
 ok:true;schema:string;asOf:string;month:string;mtd:Counts;
 previousMonth:Counts&{month:string|null};last7:Counts;preceding7:Counts;
 mapping:{unattributedAtlQbos:number;unmappedSdrQbos:number};
 pace:{workingDaysElapsed:number;workingDaysInMonth:number;perWorkingDay:number|null;
 forecastReady:boolean;projectedMonthEnd:number|null};
 refresh:{lastSuccessfulRefreshAt:string|null;latestRefreshStatus:string|null;reason:string|null;forecastReady:boolean};
 atl:AtlRank[];sdr:SdrRank[];daily:{date:string;qbos:number}[]
}
function metric(label:string,value:string,subtitle:string,Icon:LucideIcon){
 return <article className={card+' min-w-0 p-5'}>
  <div className="flex items-start justify-between gap-3"><span className="text-xs font-medium text-slate-500">{label}</span>
   <Icon className="h-5 w-5 text-indigo-500"/></div>
  <p className="mt-2 text-[30px] font-bold tracking-tight text-slate-900">{value}</p>
  <p className="mt-1 text-[11px] leading-5 text-slate-500">{subtitle}</p>
 </article>
}
function formatDate(s:string){const d=new Date(s+'T00:00:00Z');return d.toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})}
const change=(recent:number,previous:number)=>{
 if(!previous)return recent?'New / no baseline':'No change'
 const pct=Math.round((recent-previous)/previous*100)
 return (pct>0?'+':'')+pct+'%'
}
function LeaderboardTable({rows,kind,pace}:{rows:(AtlRank|SdrRank)[];kind:'atl'|'sdr';pace:Leaderboard['pace']}){
 const [mode,setMode]=useState<'total'|'average'|'pace'>('total')
 const atls=kind==='atl'
 const ranked=[...rows].sort((a,b)=>{
  if(mode==='pace'){
   const left=measuredPace(a.qbos,pace.workingDaysElapsed,pace.workingDaysInMonth,pace.forecastReady).pacePerDay??-1
   const right=measuredPace(b.qbos,pace.workingDaysElapsed,pace.workingDaysInMonth,pace.forecastReady).pacePerDay??-1
   return right-left||b.qbos-a.qbos||a.name.localeCompare(b.name)
  }
  if(atls&&mode==='average'){
   const left=('perActiveSdr' in a?a.perActiveSdr:null)??-1
   const right=('perActiveSdr' in b?b.perActiveSdr:null)??-1
   return right-left||b.qbos-a.qbos||a.name.localeCompare(b.name)
  }
  return b.qbos-a.qbos||a.name.localeCompare(b.name)
 })
 return <section className={card+' overflow-hidden'}>
  <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
   <div><h3 className="text-base font-bold text-slate-800">{atls?'ATL cluster leaderboard':'SDR leaderboard'}</h3>
    <p className="mt-1 text-xs leading-5 text-slate-500">{atls?'Rank by production or normalize for different cluster sizes.':'Only verified SDR identities; no private record details.'}</p>
   </div>
   <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
    <button type="button" className={'rounded-lg px-3 py-2 '+(mode==='total'?'bg-white text-indigo-700 shadow-sm':'text-slate-500')} onClick={()=>setMode('total')}>Total QBO</button>
    {atls&&<button type="button" className={'rounded-lg px-3 py-2 '+(mode==='average'?'bg-white text-indigo-700 shadow-sm':'text-slate-500')} onClick={()=>setMode('average')}>Per active SDR</button>}
    <button type="button" className={'rounded-lg px-3 py-2 '+(mode==='pace'?'bg-white text-indigo-700 shadow-sm':'text-slate-500')} onClick={()=>setMode('pace')}>Daily pace</button>
   </div>
  </div>
  <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs">
   <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>
    <th className="px-5 py-3">Rank</th><th className="px-3 py-3">{atls?'ATL cluster':'SDR'}</th>
    <th className="px-3 py-3 text-right">QBO</th><th className="px-3 py-3 text-right">Meetings</th>
    <th className="px-3 py-3 text-right">NDA</th><th className="px-3 py-3 text-right">RFQ</th>
    <th className="px-3 py-3 text-right">QBO / workday</th><th className="px-3 py-3 text-right">Projected month-end</th>
    {atls&&<th className="px-5 py-3 text-right">QBO / SDR</th>}
   </tr></thead>
   <tbody className="divide-y divide-slate-100">
    {ranked.map((row,i)=><tr key={row.rank+"-"+row.name} className="hover:bg-indigo-50/40">
     <td className="px-5 py-3.5 font-bold text-slate-600">{i+1}</td>
     <td className="px-3 py-3.5"><span className="block font-semibold text-[#1d2945]">{row.name}</span>
      {!atls&&'sourceAtl' in row&&row.sourceAtl&&<span className="mt-1 block text-[10px] text-slate-400">{row.sourceAtl}</span>}
     </td>
     <td className="px-3 py-3.5 text-right text-sm font-bold text-indigo-700">{fmt(row.qbos)}</td>
     <td className="px-3 py-3.5 text-right">{row.meetings}</td>
     <td className="px-3 py-3.5 text-right">{row.ndas}</td>
     <td className="px-3 py-3.5 text-right">{row.rfqs}</td>
     <td className="px-3 py-3.5 text-right font-semibold">{measuredPace(row.qbos,pace.workingDaysElapsed,pace.workingDaysInMonth,pace.forecastReady).pacePerDay?.toFixed(2)??'—'}</td>
     <td className="px-3 py-3.5 text-right">{measuredPace(row.qbos,pace.workingDaysElapsed,pace.workingDaysInMonth,pace.forecastReady).projectedMonthEnd??'—'}</td>
     {atls&&<td className="px-5 py-3.5 text-right">{'perActiveSdr' in row&&row.perActiveSdr!==null?row.perActiveSdr.toFixed(2):'—'}</td>}
    </tr>)}
   </tbody>
  </table></div>
  {!ranked.length&&<p className="px-6 py-7 text-sm text-slate-500">No verified QBO achievements in this reporting month.</p>}
 </section>
}
function PublicLeaderboard(){
 const [data,setData]=useState<Leaderboard|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState<string|null>(null)
 const [updated,setUpdated]=useState(0)
 useEffect(()=>{
  let active=true
  async function load(){
   try{
    const r=await fetch('/api/chuck-leaderboard',{cache:'no-store'})
    if(!r.ok)throw Error('The live CHUCK scoreboard is temporarily unavailable.')
    const p=await r.json() as Leaderboard
    if(p.ok!==true||p.schema!=='CHUCK_QBO_PUBLIC_LEADERBOARD/v1')
     throw Error('The live scoreboard returned an invalid response.')
    if(active){setData(p);setError(null)}
   }catch(e){if(active){setError(e instanceof Error?e.message:'Leaderboard unavailable');setData(null)}}
   finally{if(active)setLoading(false)}
  }
  void load()
  const timer=setInterval(()=>void load(),120000)
  return ()=>{active=false;clearInterval(timer)}
 },[updated])
 const cards=data?[{
  label:'QBOs this month',val:fmt(data.mtd.total),sub:'Approved meetings + NDA + RFQ',icon:Trophy
 },{
  label:'Approved meetings',val:fmt(data.mtd.meetings),sub:'Pending and rejected are excluded',icon:CalendarDays
 },{
  label:'NDA + RFQ',val:fmt(data.mtd.ndas+data.mtd.rfqs),sub:data.mtd.ndas+' NDAs · '+data.mtd.rfqs+' RFQs',icon:BarChart3
 },{
  label:'Current workday pace',val:data.pace.perWorkingDay===null?'—':data.pace.perWorkingDay.toFixed(2),sub:data.pace.workingDaysElapsed+' elapsed weekdays; no holiday calendar',icon:TrendingUp
 },{
  label:'Month-end projection',val:data.pace.projectedMonthEnd===null?'—':fmt(data.pace.projectedMonthEnd),sub:data.pace.forecastReady?'Indicative weekday extrapolation':'Suppressed: QFR publication not verified as fresh',icon:TrendingUp
 },{
  label:'Unmapped ATL QBOs',val:fmt(data.mapping.unattributedAtlQbos),sub:'Shown in total, never assigned to an ATL',icon:Users
 }]:[]
 return <InsightsShell title="General Insights & Leaderboard" eyebrow="LIVE QBO PERFORMANCE">
  <div className="flex flex-wrap items-start justify-between gap-4">
   <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-600">OPEN TO THE TEAM · READ ONLY</p>
    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Our QBO scoreboard</h2>
    <p className="mt-2 max-w-[760px] text-sm leading-6 text-slate-600">Live production, fair comparisons and momentum. Public counts remain client-free; signed-in users can view private scoped client rankings below.</p>
   </div>
   <div className="flex gap-2"><button type="button" onClick={()=>{setLoading(true);setUpdated(x=>x+1)}} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700"><RefreshCw className="h-4 w-4"/>Refresh</button>
    <Link to="/Insights/management" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white">Management Insights <ArrowRight className="h-4 w-4"/></Link>
   </div>
  </div>
  {loading&&!data&&<div className={card+' mt-6 p-10 text-center text-sm text-slate-500'}>Reading verified CHUCK QBO totals…</div>}
  {error&&<div role="alert" className={card+' mt-6 p-6'}><p className="font-semibold text-rose-700">{error}</p><p className="mt-2 text-xs text-slate-500">No sample numbers are substituted for live performance. You can still <Link to="/Insights?sample=1" className="text-indigo-700 underline">open the fictional design preview</Link>.</p></div>}
  {data&&<><div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-600">
   <span className="rounded-xl border border-slate-200 bg-white px-3 py-2">Month: <strong>{data.month}</strong></span>
   <span className="rounded-xl border border-slate-200 bg-white px-3 py-2">Through <strong>{formatDate(data.asOf)}</strong></span>
   <span className="rounded-xl border border-slate-200 bg-white px-3 py-2">Last successful QFR: <strong>{data.refresh.lastSuccessfulRefreshAt||'Unverified'}</strong></span>
  </div>
  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(m=><div key={m.label}>{metric(m.label,m.val,m.sub,m.icon)}</div>)}</div>
  <div className="mt-5 grid gap-4 md:grid-cols-3">
   <div className={card+' p-5'}><p className="text-xs text-slate-500">Last 7 days</p><p className="mt-2 text-2xl font-bold text-slate-900">{fmt(data.last7.total)}</p><p className="mt-1 text-xs text-slate-500">{change(data.last7.total,data.preceding7.total)} vs prior 7 days</p></div>
   <div className={card+' p-5'}><p className="text-xs text-slate-500">Previous month</p><p className="mt-2 text-2xl font-bold text-slate-900">{fmt(data.previousMonth.total)}</p><p className="mt-1 text-xs text-slate-500">{data.previousMonth.month} · full month; current is MTD</p></div>
   <div className={card+' p-5'}><p className="text-xs text-slate-500">Unmapped SDR credit</p><p className="mt-2 text-2xl font-bold text-slate-900">{fmt(data.mapping.unmappedSdrQbos)}</p><p className="mt-1 text-xs text-slate-500">Included in total; no invented SDR identity</p></div>
  </div>
  <div className="mt-6 grid gap-5 2xl:grid-cols-2">
   <LeaderboardTable rows={data.sdr} kind="sdr" pace={data.pace}/>
   <LeaderboardTable rows={data.atl} kind="atl" pace={data.pace}/>
  </div>
  <div className="mt-6 grid gap-5 xl:grid-cols-2">
   <section className={card+' p-5 sm:p-6'}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold text-slate-800">Top SDRs · production</h3><span className="text-xs text-slate-500">Month to date · approved QBOs</span></div>
    <div className="mt-5 space-y-3">{data.sdr.slice(0,10).map(r=>{
     const max=Math.max(1,...data.sdr.map(x=>x.qbos))
     return <div key={r.rank+'-'+r.name}>
      <div className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-slate-700">#{r.rank} {r.name}</span><span className="font-bold text-indigo-700">{r.qbos}</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{width:(r.qbos/max*100)+'%'}}/></div>
     </div>
    })}</div>
   </section>
   <section className={card+' p-5 sm:p-6'}>
    <h3 className="font-bold text-slate-800">ATL cluster production</h3>
    <p className="mt-1 text-xs text-slate-500">Recorded historical ATL credit only; normalized staffing figures remain indicative.</p>
    <div className="mt-5 space-y-4">{data.atl.slice(0,10).map(r=>{
     const max=Math.max(1,...data.atl.map(x=>x.qbos))
     return <div key={r.rank+'-'+r.name}>
      <div className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-slate-700">#{r.rank} {r.name}</span><span className="font-bold text-indigo-700">{r.qbos}</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{width:(r.qbos/max*100)+'%'}}/></div>
     </div>
    })}</div>
   </section>
  </div>
  {data.daily.length>0&&<section className={card+' mt-6 p-5 sm:p-6'}>
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-slate-800">Daily QBO momentum</h3><span className="text-xs text-slate-500">Achievement date · eligible QBOs only</span></div>
   <div className="mt-5 flex h-40 items-end gap-2 overflow-x-auto">{data.daily.map(d=>{
    const max=Math.max(1,...data.daily.map(r=>r.qbos))
    return <div key={d.date} className="flex h-full min-w-[30px] flex-1 flex-col items-center justify-end gap-2">
     <span className="text-[10px] font-semibold text-slate-500">{d.qbos}</span>
     <div className="w-full max-w-12 rounded-t-md bg-indigo-400/80" style={{height:Math.max(5,d.qbos/max*105)}} title={d.date+': '+d.qbos+' QBOs'}/>
     <span className="text-[10px] text-slate-500">{d.date.slice(-2)}</span>
    </div>
   })}</div>
  </section>}
  <PrivateClientLeaderboard/>
  <p className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] leading-5 text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500"/>Older unassigned records stay unmapped. ATL rankings use the ATL saved on each QBO—not the SDR’s current manager. QBOs count approved Meetings, NDAs and RFQs only. ATL normalization uses today’s active SDR roster, not historical staffing. Forecasts are disabled when QFR data is stale; weekday pace excludes holidays and leave.</p>
  </>}
 </InsightsShell>
}
export function GeneralLeaderboardPage(){
 const [params]=useSearchParams()
 // Preserve the existing explicitly fictional, password-free design preview.
 if(params.get('sample')==='1'||import.meta.env.VITE_ATL_SYNTHETIC_PREVIEW==='true')
  return <InsightsDashboardPage/>
 return <PublicLeaderboard/>
}
