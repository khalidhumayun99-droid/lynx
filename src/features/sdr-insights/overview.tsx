import {OgMetricStrip,OgMetric,OgFocusLine} from '@/features/lynx-og/core-work'
import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,BarChart3,CalendarDays,CheckCircle2,Search,ShieldAlert,TrendingUp} from 'lucide-react'
import {buildInsightsOverview,monthRecords,normalizeApproval,weeklyTrend,type QboInsightRecord} from './model'
import type {InsightsSnapshot} from './demo'
import {Avatar,DataGuard,InsightsShell,PanelHeading,RecordDrawer,StatusPill,card,fmt,pct,asDay,useInsightsPeriod} from './shell'
const todayFor=(month:string)=>month==='2026-11'?'2026-11-10':'2026-10-31'

function TrendPanel({records,month}:{records:QboInsightRecord[];month:string}){
 const data=weeklyTrend(records,month),max=Math.max(...data.map(x=>x.count),1),sum=data.reduce((n,x)=>n+x.count,0)
 return <section className={card+' p-6'}><PanelHeading title="QBO production trend" subtitle="QBO achievement date · weekly buckets" action={<div className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-600">{fmt(sum)} QBOs</div>}/>
 <div className="mt-8 flex h-48 items-end gap-4 border-b border-slate-100 pb-2 sm:gap-6">{data.map((item)=><div key={item.week} className="group flex h-full flex-1 flex-col justify-end gap-2 text-center"><span className="text-xs font-semibold text-slate-600">{item.count}</span><div title={item.label+' ('+month+'): '+item.count+' QBOs'} className="w-full rounded-t-lg bg-[#6a67dd] transition-all group-hover:bg-[#504cce]" style={{height:(item.count===0?2:Math.max(7,item.count/max*100))+'%'}}/></div>)}</div>
 <div className="mt-2 flex gap-4 sm:gap-6">{data.map(item=><div key={item.week} className="flex-1 text-center text-[10px] font-semibold text-slate-400">{item.label}</div>)}</div>
 <p className="mt-5 text-[11px] text-slate-500">Meetings, NDAs and RFQs are counted once per Response ID. The chart shows achievement dates—not when meetings take place.</p></section>
}
function DecisionPanel({view}:{view:ReturnType<typeof buildInsightsOverview>}){
 const total=Math.max(view.approved+view.rejected+view.unrecorded,1)
 return <section className={card+' p-6'}><PanelHeading title="Meeting approval decisions" subtitle="QFR meeting approval flag — distinct from meeting attendance"/>
 <div className="mt-8 flex items-center gap-5"><div className="relative flex h-[142px] w-[142px] shrink-0 items-center justify-center rounded-full" style={{background:'conic-gradient(#32aa89 '+(view.approved/total*100)+'%, #e27b77 0 '+((view.approved+view.rejected)/total*100)+'%, #edc571 0 100%)'}}><div className="flex h-[106px] w-[106px] flex-col items-center justify-center rounded-full bg-white"><strong className="text-3xl text-[#192440]">{pct(view.approvalRate)}</strong><span className="text-[10px] text-slate-400">decision rate</span></div></div>
 <div className="min-w-0 flex-1 space-y-3">{[
 ['Approved',view.approved,'bg-emerald-500'],['Rejected',view.rejected,'bg-rose-400'],['Unrecorded',view.unrecorded,'bg-amber-400'],
 ].map(([label,value,style])=><div key={String(label)} className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-2 text-slate-600"><span className={'h-2.5 w-2.5 rounded-full '+style}/>{label}</span><b className="text-[#1d2945]">{value}</b></div>)}</div></div>
 <p className="mt-6 text-[11px] leading-5 text-slate-500">Approval rate excludes unrecorded decisions. It does not represent meeting show rate, acceptance, or downstream conversion.</p></section>
}
export function TeamTable({view,link,compact=false}:{view:ReturnType<typeof buildInsightsOverview>;link:(path:string)=>string;compact?:boolean}){
 const [search,setSearch]=useState(''),[atl,setAtl]=useState('')
 const atls=[...new Set(view.sdrs.map(s=>s.sdr.atl))].sort()
 const visible=view.sdrs.filter(s=>(!atl||s.sdr.atl===atl) && (!search||[s.sdr.name,s.sdr.atl,s.sdr.email].some(x=>x.toLowerCase().includes(search.toLowerCase()))))
 return <section className={card+' overflow-hidden'}><div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6"><PanelHeading title={compact?'SDR performance leaderboard':'SDR directory & performance'} subtitle="Click any SDR to inspect the underlying QBO and meeting records."/>
 <div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500"><Search className="h-4 w-4"/><span className="sr-only">Find SDR</span><input value={search} onChange={e=>setSearch(e.target.value)} className="w-32 outline-none sm:w-40" placeholder="Find SDR..."/></label><select aria-label="Filter by ATL" value={atl} onChange={e=>setAtl(e.target.value)} className="max-w-[150px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><option value="">All ATL clusters</option>{atls.map(a=><option key={a} value={a}>{a}</option>)}</select></div></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b border-slate-100 bg-[#fafbfe] text-[10px] font-semibold uppercase tracking-wider text-slate-400"><th className="px-6 py-3">SDR / cluster</th><th className="px-4 py-3 text-right">QBOs</th><th className="px-4 py-3 text-right">Meetings</th><th className="px-4 py-3 text-right">NDA / RFQ</th><th className="px-4 py-3 text-right">Approvals</th><th className="px-4 py-3 text-right">Show rate</th><th className="px-4 py-3 text-right">Details</th></tr></thead>
 <tbody className="divide-y divide-slate-100">{visible.map((s,i)=><tr key={s.sdr.id} className="group transition hover:bg-indigo-50/50"><td className="px-6 py-3.5"><Link to={link('/Insights/sdr/'+encodeURIComponent(s.sdr.id))} className="flex items-center gap-3"><span className="w-5 text-xs text-slate-400">{i+1}</span><Avatar person={s.sdr} size="sm"/><span><strong className="block text-[13px] text-[#20304c] group-hover:text-indigo-700">{s.sdr.name}</strong><span className="mt-0.5 block text-[11px] text-slate-400">ATL: {s.sdr.atl}</span></span></Link></td><td className="px-4 py-3.5 text-right text-sm font-bold text-[#253353]">{s.total}</td><td className="px-4 py-3.5 text-right text-xs text-slate-600">{s.meetings}</td><td className="px-4 py-3.5 text-right text-xs text-slate-600">{s.ndas} / {s.rfqs}</td><td className="px-4 py-3.5 text-right"><span className="text-xs font-bold text-emerald-700">{pct(s.approvalRate)}</span><span className="block text-[10px] text-slate-400">{s.approved+s.rejected} decisions</span></td><td className="px-4 py-3.5 text-right"><span className="text-xs font-bold text-[#293758]">{pct(s.showRate)}</span><span className="block text-[10px] text-slate-400">{s.show+s.noShow} outcomes</span></td><td className="px-4 py-3.5 text-right"><Link to={link('/Insights/sdr/'+encodeURIComponent(s.sdr.id))} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100">Profile <ArrowRight className="h-3.5 w-3.5"/></Link></td></tr>)}</tbody></table></div>
 {visible.length===0&&<div className="p-8 text-center text-xs text-slate-500">No SDR matches these filters.</div>}
 {compact&&<div className="border-t border-slate-100 px-6 py-4 text-right"><Link to={link('/Insights/sdrs')} className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 hover:underline">Open SDR directory <ArrowRight className="h-4 w-4"/></Link></div>}
 </section>
}
function AttentionPanel({view,link}:{view:ReturnType<typeof buildInsightsOverview>;link:(p:string)=>string}){
 const sorted=[...view.sdrs].sort((a,b)=>(b.rejected+b.unrecorded)-(a.rejected+a.unrecorded)).slice(0,3)
 return <section className={card+' p-6'}><PanelHeading title="Follow-up priorities" subtitle="Deterministic counts, not AI judgments" action={<ShieldAlert className="h-5 w-5 text-amber-500"/>}/>
 <div className="mt-5 divide-y divide-slate-100">{sorted.map(s=><Link key={s.sdr.id} to={link('/Insights/sdr/'+s.sdr.id)} className="flex items-center gap-3 py-4 hover:text-indigo-700"><Avatar person={s.sdr} size="sm"/><div className="min-w-0 flex-1"><strong className="block text-xs">{s.sdr.name}</strong><span className="mt-1 block text-[11px] text-slate-500">{s.rejected} rejected · {s.unrecorded} unrecorded approvals</span></div><ArrowRight className="h-4 w-4 text-slate-400"/></Link>)}</div>
 <p className="mt-4 text-[11px] leading-5 text-slate-500">These counts indicate records to inspect, not reasons for rejection or assessments of individual performance.</p></section>
}
export function InsightsDashboardPage(){
 return <DataGuard>{snapshot=><Dashboard snapshot={snapshot}/>}</DataGuard>
}
function Dashboard({snapshot}:{snapshot:InsightsSnapshot}){
 const {month,label,link}=useInsightsPeriod(),today=todayFor(month)
 const view=useMemo(()=>buildInsightsOverview(snapshot.people,snapshot.records,month,today),[snapshot,month,today])
 const all=useMemo(()=>monthRecords(snapshot.records,month),[snapshot,month])
 const [active,setActive]=useState<QboInsightRecord|null>(null)
 const recent=all.filter(x=>x.qbo==='Meeting').sort((a,b)=>(b.achievement_date||'').localeCompare(a.achievement_date||'')).slice(0,5)
 return <InsightsShell title="Intelligence Overview"><div className="og-report-intro flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-indigo-500">THE PULSE OF YOUR TEAM</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1d2945] sm:text-[30px]">Performance, with the story behind it.</h2><p className="mt-2 max-w-[740px] text-sm leading-6 text-slate-500">See how QBOs move across SDRs and ATL clusters. Open a person or Response ID to inspect verified approval decisions and meeting outcomes. Private call notes remain disabled until stronger authentication is available.</p></div><p className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-500">{label} · Through {asDay(today)}</p></div>
 <OgFocusLine aside={label}>Production & verified outcomes</OgFocusLine><OgMetricStrip label="Team production and meeting outcomes">
  <OgMetric label="Total QBOs" value={fmt(view.totalQbo)} detail={view.unattributed+' unattributed · '+view.ndas+' NDAs · '+view.rfqs+' RFQs'} icon={<BarChart3 className="h-4 w-4"/>}/>
  <OgMetric label="Meeting QBOs" value={fmt(view.meetings)} detail="Counted by achievement date" icon={<CalendarDays className="h-4 w-4"/>}/>
  <OgMetric label="Meeting approval rate" value={pct(view.approvalRate)} detail={view.approved+' approved / '+view.rejected+' rejected · '+view.unrecorded+' unrecorded'} icon={<CheckCircle2 className="h-4 w-4"/>}/>
  <OgMetric label="Completed-meeting show rate" value={pct(view.showRate)} detail="Show / (Show + No Show); others excluded" icon={<TrendingUp className="h-4 w-4"/>}/>
 </OgMetricStrip>
 <OgFocusLine>Trend & approval decisions</OgFocusLine><div className="og-performance-grid grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)]"><TrendPanel records={all} month={month}/><DecisionPanel view={view}/></div>
 <OgFocusLine>Team performance</OgFocusLine><div className="mt-6"><TeamTable view={view} link={link} compact/></div>
 <OgFocusLine>Evidence & follow-up</OgFocusLine><div className="og-performance-grid grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)]">
  <section className={card+' overflow-hidden'}><div className="p-6"><PanelHeading title="Recent meeting records" subtitle="Click a row to inspect the authorized QBO record." action={<Link to={link('/Insights/meetings')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">All meetings <ArrowRight className="h-4 w-4"/></Link>}/></div>
   <div className="divide-y divide-slate-100">{recent.map(r=><button key={r.id} onClick={()=>setActive(r)} className="flex w-full flex-wrap items-center gap-3 px-6 py-3.5 text-left transition hover:bg-indigo-50/40"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-500"><CalendarDays className="h-4 w-4"/></span><div className="min-w-0 flex-1"><strong className="block truncate text-xs text-slate-800">{r.company_name}</strong><span className="mt-1 block truncate text-[11px] text-slate-400">{r.account} · {asDay(r.actual_date)} · {r.id}</span></div><StatusPill kind={normalizeApproval(r.approved)}/><ArrowRight className="h-4 w-4 text-slate-300"/></button>)}</div>
  </section>
  <AttentionPanel view={view} link={link}/>
 </div>
 {view.unattributed>0&&<p className="mt-5 flex items-center gap-2 text-xs text-amber-700"><ShieldAlert className="h-4 w-4"/>{view.unattributed} QBO record(s) have no verified SDR in the current reporting directory; they are retained as unattributed SDR production.</p>}
 <RecordDrawer record={active} onClose={()=>setActive(null)} today={today}/>
 </InsightsShell>
}
export function SdrDirectoryPage(){
 return <DataGuard>{snapshot=><SdrDirectory snapshot={snapshot}/>}</DataGuard>
}
function SdrDirectory({snapshot}:{snapshot:InsightsSnapshot}){
 const {month,link}=useInsightsPeriod(),view=buildInsightsOverview(snapshot.people,snapshot.records,month,todayFor(month))
 return <InsightsShell title="SDR Performance"><div className="og-report-intro mb-6"><p className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">PEOPLE & PERFORMANCE</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-[#1d2945]">SDR directory</h2><p className="mt-2 text-sm text-slate-500">Open a person to inspect their work at record level. Rankings show QBO volume, not a hidden composite score.</p></div><TeamTable view={view} link={link}/><div className="mt-5 rounded-2xl border border-[#e6e9f2] bg-white p-5 text-xs leading-6 text-slate-500">Approval rates exclude unrecorded decisions. Show rates use only recorded Show and No Show outcomes, excluding cancellations, reschedules and unresolved future meetings. Historical ATL ownership uses only the ATL recorded on each QBO. Older unmapped records remain unattributed, even when an SDR has a current reporting line.</div></InsightsShell>
}
