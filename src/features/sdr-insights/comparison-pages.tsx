import {OgMetricStrip,OgMetric,OgFocusLine} from '@/features/lynx-og/core-work'
import {useMemo,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {Activity,ArrowRight,CalendarDays,ChevronRight,Clock3,Compass,Layers3,
 TrendingDown,TrendingUp,UsersRound} from 'lucide-react'
import {clientContributors,dateRange,forecastMonth,groupPace,summarizeCrossClusterDaily,previousWindow,
 priorMonthMatchedWorkdays,rollingWindow,summarizeComparison,type DateRange,
 type Dimension,type QboLike,type CrossClusterDaily} from './compare-model'
import {DataGuard,InsightsShell,PanelHeading,RecordDrawer,
 card,fmt,pct,asDay} from './shell'
import type {InsightsSnapshot} from './demo'
import {isForecastSourceFresh} from './readiness-policy'
import type {QboInsightRecord} from './model'

type Preset='last7'|'last10'|'last30'|'mtd'|'custom'
const demoCutoff=(s:InsightsSnapshot)=>s.asOf.slice(0,10)
const display=(p:DateRange)=>asDay(p.start)+' – '+asDay(p.end)
function useWindow(asOf:string){
 const [preset,setPreset]=useState<Preset>('last10')
 const [start,setStart]=useState('2026-11-01')
 const [end,setEnd]=useState(asOf)
 const [compareMode,setCompareMode]=useState<'previous'|'matched'>('previous')
 const period=useMemo(()=>{
  try{
   const limit=end>asOf?asOf:end
   const current=preset==='custom'?dateRange(start,limit):
    preset==='mtd'?dateRange(asOf.slice(0,7)+'-01',asOf):
    rollingWindow(asOf,preset==='last7'?7:preset==='last30'?30:10)
   const prior=preset==='mtd'&&compareMode==='matched'?
    priorMonthMatchedWorkdays(current.end):previousWindow(current)
   return {current,prior,error:null as string|null}
  }catch(e){return {current:rollingWindow(asOf,10),prior:previousWindow(rollingWindow(asOf,10)),error:e instanceof Error?e.message:'Invalid window'}}
 },[asOf,preset,start,end,compareMode])
 return {...period,preset,setPreset,start,setStart,end,setEnd,compareMode,setCompareMode}
}
type WindowState=ReturnType<typeof useWindow>
function WindowToolbar({state,asOf}:{state:WindowState;asOf:string}){
 return <section className={card+' og-report-toolbar mt-6 p-5'}><div className="flex flex-wrap items-end gap-4">
  <label className="flex flex-col gap-2 text-[11px] font-semibold text-slate-500">Time window
   <select aria-label="Time window" value={state.preset} onChange={e=>state.setPreset(e.target.value as Preset)}
    className="min-w-[180px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700">
    <option value="last7">Last 7 calendar days</option><option value="last10">Last 10 calendar days</option>
    <option value="last30">Last 30 calendar days</option><option value="mtd">Current month to date</option>
    <option value="custom">Custom dates</option>
   </select></label>
  {state.preset==='custom'&&<><label className="flex flex-col gap-2 text-[11px] font-semibold text-slate-500">From
    <input type="date" aria-label="Custom start date" max={asOf} value={state.start} onChange={e=>state.setStart(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700"/></label>
   <label className="flex flex-col gap-2 text-[11px] font-semibold text-slate-500">Through
    <input type="date" aria-label="Custom end date" max={asOf} value={state.end} onChange={e=>state.setEnd(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700"/></label></>}
  {state.preset==='mtd'&&<label className="flex flex-col gap-2 text-[11px] font-semibold text-slate-500">Compare with
   <select aria-label="Comparison period strategy" value={state.compareMode} onChange={e=>state.setCompareMode(e.target.value as 'previous'|'matched')}
    className="min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700">
    <option value="previous">Previous equivalent calendar days</option>
    <option value="matched">Previous month's matched working days</option>
   </select></label>}
  <div className="ml-auto flex flex-col gap-1 rounded-xl bg-[#f0f1ff] px-4 py-2.5 text-[11px] text-indigo-700">
   <span className="font-bold">Selected: {display(state.current)}</span><span>Comparison: {display(state.prior)}</span>
  </div>
 </div>
 {state.error&&<p role="alert" className="mt-3 text-xs text-rose-600">{state.error}. Showing the default ten-day period.</p>}
 <p className="mt-3 text-[11px] leading-5 text-slate-500">Date boundaries are inclusive. Rolling windows count calendar days; pace uses eligible Monday–Friday working days. No holiday or staffing calendar is connected.</p>
 </section>
}
function outsideAtl(snapshot:InsightsSnapshot,kind:Dimension,name?:string){
 const p=snapshot.privacy
 return kind==='atl'&&!!name&&!!p&&['atl','tl'].includes(p.scope)&&
  !(p.ownAtls||[p.ownAtl||'']).some(atl=>atl.trim().toLowerCase()===name.trim().toLowerCase())
}

type Choice={value:string;label:string}
function choices(s:InsightsSnapshot,dimension:Dimension):Choice[]{
 if(dimension==='organization')return [{value:'',label:s.privacy&&['atl','tl'].includes(s.privacy.scope)?'Your authorized scope':'Entire organization'}]
 if(dimension==='sdr')return s.people.map(p=>({value:p.email,label:p.name+' · '+p.atl}))
 const fields=dimension==='atl'
  ?[...s.people.map(p=>p.atl),...s.records.map(r=>r.atl||''),...(s.crossClusterDaily||[]).map(r=>r.atl)]
  :dimension==='tl'
   ?[...s.people.map(p=>p.teamLead||''),...s.records.map(r=>r.team_lead||'')]
   :s.records.map(r=>r.account||'')
 return [...new Set(fields.map(f=>f.trim()).filter(Boolean))].sort().map(value=>({value,label:value}))
}
function ScopePicker({snapshot,kind,setKind,value,setValue,showType=true}:{snapshot:InsightsSnapshot;
 kind:Dimension;setKind:(x:Dimension)=>void;value:string;setValue:(x:string)=>void;showType?:boolean}){
 const available=choices(snapshot,kind)
 const selected=available.find(c=>c.value===value)?.value??available[0]?.value??''
 return <div className="flex flex-wrap gap-3">
  {showType&&<label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-500">Entity type
   <select aria-label="Entity type" value={kind} onChange={e=>{setKind(e.target.value as Dimension);setValue('')}}
    className="min-w-[150px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
    <option value="organization">Organization</option><option value="tl">TL team</option>
    <option value="atl">ATL cluster</option><option value="sdr">SDR</option><option value="client">Client</option>
   </select></label>}
  <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-500">Select entity
   <select aria-label="Select entity" value={selected} onChange={e=>setValue(e.target.value)}
    className="min-w-[200px] max-w-[300px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
    {available.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}
   </select></label>
 </div>
}
const changeText=(p:number|null)=>p===null?'New / no baseline':(p>=0?'+':'')+p+'%'
function CompareCard({name,stats}:{name:string;stats:ReturnType<typeof summarizeComparison>}){
 const gain=stats.change.absolute>=0
 return <section className={card+' p-6'}><div className="flex items-center justify-between gap-3">
  <div><p className="text-[10px] uppercase tracking-widest text-indigo-500">Selected entity</p><h3 className="mt-1 text-lg font-bold text-[#24304b]">{name}</h3></div>
  <span className={'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold '+(gain?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700')}>
   {gain?<TrendingUp className="h-3.5 w-3.5"/>:<TrendingDown className="h-3.5 w-3.5"/>}{changeText(stats.change.percent)}
  </span></div>
  <div className="mt-6 grid grid-cols-2 gap-4"><div><span className="text-[11px] text-slate-500">Selected QBOs</span><p className="mt-1 text-4xl font-bold text-[#253254]">{stats.current.total}</p></div>
   <div><span className="text-[11px] text-slate-500">Comparison QBOs</span><p className="mt-1 text-4xl font-semibold text-slate-400">{stats.prior.total}</p></div></div>
  <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 text-center">
   {[['Meetings',stats.current.meetings],['NDAs',stats.current.ndas],['RFQs',stats.current.rfqs]].map(([label,value])=><div key={label}><strong className="text-lg text-[#263454]">{value}</strong><p className="mt-1 text-[10px] text-slate-500">{label}</p></div>)}
  </div>
  <div className="mt-5 rounded-xl bg-indigo-50/70 p-4"><p className="text-[11px] text-indigo-600">Working-day QBO pace</p>
   <strong className="mt-1 block text-xl text-[#263454]">{stats.current.pacePerWorkingDay??'N/A'} / day</strong>
   <span className="text-[11px] text-slate-500">Previous: {stats.prior.pacePerWorkingDay??'N/A'} · {stats.current.eligibleWorkingDays} / {stats.prior.eligibleWorkingDays} workdays</span></div>
  <div className="mt-4 flex justify-between gap-3 text-[11px] text-slate-600"><span>Meeting approval rate <b>{pct(stats.current.approvalRate)}</b></span><span>Show rate <b>{pct(stats.current.showRate)}</b></span></div>
 </section>
}
function MiniBars({rows,range,scope,grain='day',otherClusters}:{rows:QboLike[];range:DateRange;scope:{entity:Dimension;value?:string};grain?:'day'|'week'|'month';otherClusters?:CrossClusterDaily[]}){
 const series=otherClusters?groupPace([],range,grain).map(item=>{
  const value=otherClusters.filter(x=>x.atl.toLowerCase()===String(scope.value||'').toLowerCase()&&x.date>=range.start&&x.date<=range.end)
   .filter(x=>grain==='day'?x.date===item.key:grain==='month'?x.date.slice(0,7)===item.key:
     (()=>{const d=new Date(x.date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)===item.key})())
   .reduce((n,x)=>n+x.eligibleQbos,0)
  return {...item,qbos:value}
 }):groupPace(rows,range,grain,scope)
 const maximum=Math.max(1,...series.map(x=>x.qbos))
 return <div className="overflow-x-auto"><div className="mt-6 flex h-48 min-w-[340px] items-end gap-2 border-b border-slate-100 pb-2">
  {series.map(item=><div key={item.key} className="group flex min-w-[18px] flex-1 flex-col items-center justify-end gap-1.5" title={item.key+': '+item.qbos+' QBOs'}>
   <span className="text-[10px] font-semibold text-slate-500">{item.qbos}</span><div className="w-full rounded-t-lg bg-indigo-400 group-hover:bg-indigo-600" style={{height:Math.max(3,item.qbos/maximum*135)+'px'}}/>
  </div>)}</div><div className="mt-2 flex min-w-[340px] gap-2">{series.map(item=><span key={item.key} className="min-w-[18px] flex-1 truncate text-center text-[9px] text-slate-400" title={item.key}>{grain==='day'?item.key.slice(8):item.key.slice(5)}</span>)}</div></div>
}
function sourceGap(snapshot:InsightsSnapshot,prior:DateRange):string|null{
 const first=snapshot.records.map(r=>r.achievement_date).filter((d):d is string=>!!d).sort()[0]
 return first&&prior.start<first?'The comparison starts before the earliest date in the '+(snapshot.demo?'demonstration':'authorized')+' dataset ('+first+'). A missing earlier period cannot be interpreted as zero production.':null
}

export function CompareInsightsPage(){return <DataGuard>{s=><CompareView snapshot={s}/>}</DataGuard>}
function CompareView({snapshot}:{snapshot:InsightsSnapshot}){
 const asOf=demoCutoff(snapshot),w=useWindow(asOf)
 const [kind,setKind]=useState<Dimension>('atl'),[left,setLeft]=useState(''),[right,setRight]=useState('')
 const opts=choices(snapshot,kind)
 const first=opts.find(x=>x.value===left)||opts[0]
 const second=opts.find(x=>x.value===right)||opts[1]||opts[0]
 const scoped=(name?:string)=>outsideAtl(snapshot,kind,name)
 const a=scoped(first?.value)?summarizeCrossClusterDaily(snapshot.crossClusterDaily||[],first?.value||'',w.current,w.prior):summarizeComparison(snapshot.records,{entity:kind,value:first?.value,current:w.current,prior:w.prior})
 const b=scoped(second?.value)?summarizeCrossClusterDaily(snapshot.crossClusterDaily||[],second?.value||'',w.current,w.prior):summarizeComparison(snapshot.records,{entity:kind,value:second?.value,current:w.current,prior:w.prior})
 const gap=sourceGap(snapshot,w.prior)
 return <InsightsShell title="Comparison Intelligence" eyebrow="PERFORMANCE / ANY PERIOD">
  <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">EVIDENCE-BASED COMPARISONS</p>
  <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#1d2945]">Compare your people, clients and clusters.</h2>
  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Measure current activity against the previous equivalent window. Choose TL, ATL, SDR or client, then inspect how counts, pace and outcomes changed.</p>
  <OgFocusLine>Reporting window</OgFocusLine><WindowToolbar state={w} asOf={asOf}/>
  {gap&&<p role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">{gap}</p>}
  <OgFocusLine>Comparison scope</OgFocusLine><div className={card+' og-report-toolbar mt-5 p-5'}><div className="flex flex-wrap items-end gap-4">
   <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-500">Compare
    <select aria-label="Comparison entity type" value={kind} onChange={e=>{setKind(e.target.value as Dimension);setLeft('');setRight('')}} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
     <option value="tl">TL teams</option><option value="atl">ATL clusters</option><option value="sdr">SDRs</option><option value="client">Clients</option><option value="organization">Entire organization</option>
    </select></label>
   <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-500">Entity A
    <select aria-label="Comparison entity A" value={first?.value||''} onChange={e=>setLeft(e.target.value)} className="max-w-[240px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
    {opts.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
   <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-500">Entity B
    <select aria-label="Comparison entity B" value={second?.value||''} onChange={e=>setRight(e.target.value)} className="max-w-[240px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
    {opts.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
  </div></div>
  <OgFocusLine>Side-by-side comparison</OgFocusLine><div className="og-performance-grid mt-5 grid gap-4 lg:grid-cols-2"><CompareCard name={first?.label||'Not mapped'} stats={a}/><CompareCard name={second?.label||'Not mapped'} stats={b}/></div>
  <OgFocusLine>Daily production by entity</OgFocusLine><div className="og-performance-grid mt-5 grid gap-4 lg:grid-cols-2">{[first,second].map((x,i)=><section key={i} className={card+' p-5'}>
   <PanelHeading title={(x?.label||'Unknown')+' · daily QBOs'} subtitle={display(w.current)}/>
   <MiniBars rows={snapshot.records} range={w.current} scope={{entity:kind,value:x?.value}} otherClusters={scoped(x?.value)?(snapshot.crossClusterDaily||[]):undefined}/>
  </section>)}</div>
  <p className="mt-5 text-xs leading-5 text-slate-500">Cross-cluster totals are not normalized for staffing. Historical ATL/TL ownership uses the QBO source field only. No manager ratings or employee scores are inferred.</p>
 </InsightsShell>
}
export function PaceInsightsPage(){return <DataGuard>{s=><PaceView snapshot={s}/>}</DataGuard>}
function PaceView({snapshot}:{snapshot:InsightsSnapshot}){
 const asOf=demoCutoff(snapshot),w=useWindow(asOf)
 const [kind,setKind]=useState<Dimension>('organization'),[value,setValue]=useState('')
 const [grain,setGrain]=useState<'day'|'week'|'month'>('day')
 const opt=choices(snapshot,kind),selected=opt.find(x=>x.value===value)||opt[0]
 const scope={entity:kind,value:selected?.value}
 const aggregate=outsideAtl(snapshot,kind,selected?.value)?snapshot.crossClusterDaily:undefined
 const cmp=aggregate?summarizeCrossClusterDaily(aggregate,selected?.value||'',w.current,w.prior):summarizeComparison(snapshot.records,{...scope,current:w.current,prior:w.prior})
 const mtd=dateRange(asOf.slice(0,7)+'-01',asOf)
 const base=aggregate?summarizeCrossClusterDaily(aggregate,selected?.value||'',mtd,previousWindow(mtd)):summarizeComparison(snapshot.records,{...scope,current:mtd,prior:previousWindow(mtd)})
 const prediction=forecastMonth({asOf,month:asOf.slice(0,7),monthToDateQbos:base.current.total,sourceFresh:isForecastSourceFresh(snapshot)})
 const meetingForecast=forecastMonth({asOf,month:asOf.slice(0,7),monthToDateQbos:base.current.meetings,sourceFresh:isForecastSourceFresh(snapshot)})
 const gap=sourceGap(snapshot,w.prior)
 return <InsightsShell title="Pace & Forecast" eyebrow="WORKING-DAY INTELLIGENCE">
  <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">ACTIVITY / MOMENTUM / FORECAST</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-[#1d2945]">Understand pace. Anticipate month-end.</h2>
  <p className="mt-2 text-sm text-slate-500">Working-day-adjusted QBO output, rolling windows and transparent linear estimates. An estimate is not a target or guarantee.</p>
  <OgFocusLine>Reporting window</OgFocusLine><WindowToolbar state={w} asOf={asOf}/>
  <OgFocusLine>Reporting scope</OgFocusLine><div className={card+' og-report-toolbar mt-5 p-5'}><ScopePicker snapshot={snapshot} kind={kind} setKind={setKind} value={value} setValue={setValue}/></div>
  {gap&&<p className="mt-3 text-xs text-amber-700">{gap}</p>}
  <OgFocusLine>Observed pace & forecast</OgFocusLine><OgMetricStrip label="Observed pace and forecast">
   <OgMetric label="Window QBOs" value={fmt(cmp.current.total)} detail={display(w.current)} icon={<Activity className="h-4 w-4"/>}/>
   <OgMetric label="QBOs / working day" value={cmp.current.pacePerWorkingDay?.toFixed(2)||'N/A'} detail={cmp.current.eligibleWorkingDays+' eligible working days'} icon={<Clock3 className="h-4 w-4"/>}/>
   <OgMetric label="Change vs previous window" value={changeText(cmp.change.percent)} detail={cmp.prior.total+' QBOs in comparison range'} icon={<TrendingUp className="h-4 w-4"/>}/>
   <OgMetric label="Month-end forecast" value={prediction.projectedTotal===null?'N/A':fmt(prediction.projectedTotal)} detail={prediction.reason||prediction.elapsedWorkingDays+' of '+prediction.totalWorkingDays+' working days elapsed'} icon={<Compass className="h-4 w-4"/>}/>
  </OgMetricStrip>
  <OgFocusLine>Production trend</OgFocusLine><section className={card+' mt-5 p-6'}><div className="flex flex-wrap items-center justify-between gap-3">
   <PanelHeading title="Production trend" subtitle={display(w.current)+' · '+grain+' groups'}/>
   <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Pace chart grouping">
    {(['day','week','month'] as const).map(g=><button key={g} type="button" aria-pressed={grain===g} onClick={()=>setGrain(g)} className={'rounded-lg px-3 py-2 text-xs font-semibold '+(grain===g?'bg-white text-indigo-600 shadow-sm':'text-slate-500')}>{g==='day'?'Daily':g==='week'?'Weekly':'Monthly'}</button>)}
   </div></div><MiniBars rows={snapshot.records} range={w.current} scope={scope} grain={grain} otherClusters={aggregate}/>
  </section>
  <OgFocusLine>Forecast evidence & assumptions</OgFocusLine><div className="og-performance-grid mt-5 grid gap-4 lg:grid-cols-2">
   <section className={card+' p-6'}><PanelHeading title="Forecast assumptions" subtitle="Linear extrapolation from month-to-date QBO credit"/>
    <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">{[
     ['MTD QBOs',base.current.total],['Daily MTD pace',prediction.dailyPace??'N/A'],
     ['Elapsed workdays',prediction.elapsedWorkingDays],['Remaining workdays',prediction.remainingWorkingDays],
     ['Projected QBOs',prediction.projectedTotal??'Unavailable'],['Projected meeting QBOs',meetingForecast.projectedTotal??'Unavailable']
    ].map(([label,n])=><div key={label}><dt className="text-[11px] text-slate-500">{label}</dt><dd className="mt-1 text-lg font-bold text-[#263454]">{n}</dd></div>)}</dl>
    <p className="mt-5 text-[11px] leading-5 text-slate-500">Preview assumes a Monday–Friday calendar without holidays, leaves or staffing changes. The live version will disable estimates if QFR refresh is stale or elapsed workdays are insufficient.</p>
   </section>
   <section className={card+' p-6'}><PanelHeading title="Why the comparison matters" subtitle="Avoid mismatched month-to-date baselines"/>
    <p className="mt-5 text-sm leading-7 text-slate-600">The selected window includes only its stated dates. Choose <b>Current month to date</b> and <b>Previous month's matched working days</b> to compare equal elapsed business-day exposure. For rolling dates, select the preceding period of the same number of calendar days.</p>
    <p className="mt-4 text-xs text-slate-500">Custom date windows and forecasts always use the same QBO Response IDs and achievement-date semantics.</p>
   </section>
  </div>
 </InsightsShell>
}
export function ClientInsightsPage(){return <DataGuard>{s=><ClientView snapshot={s}/>}</DataGuard>}
function ClientView({snapshot}:{snapshot:InsightsSnapshot}){
 const asOf=demoCutoff(snapshot),w=useWindow(asOf),[search,setSearch]=useState('')
 const data=clientContributors(snapshot.records,w.current,w.prior)
 const visible=data.items.filter(x=>x.client.toLowerCase().includes(search.trim().toLowerCase()))
 const gap=sourceGap(snapshot,w.prior)
 return <InsightsShell title="Client Intelligence" eyebrow="COMMERCIAL CONTRIBUTION / QBO PACE">
  <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">CLIENT-SOURCED PERFORMANCE</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-[#1d2945]">Which clients are driving production?</h2><p className="mt-2 text-sm text-slate-500">Compare individual client contribution, momentum and QBO type. Click an account to inspect contributing SDRs and individual source records.</p>
  <OgFocusLine>Reporting period</OgFocusLine><WindowToolbar state={w} asOf={asOf}/>
  {gap&&<p className="mt-3 text-xs text-amber-700">{gap}</p>}
  <OgFocusLine>Client contribution</OgFocusLine><OgMetricStrip label="Client production summary">
   <OgMetric label={snapshot.privacy&&['atl','tl'].includes(snapshot.privacy.scope)?'Authorized-cluster QBOs':'Organization QBOs'} value={fmt(data.allQbos)} detail={display(w.current)} icon={<Activity className="h-4 w-4"/>}/>
   <OgMetric label="Contributing clients" value={fmt(data.items.length)} detail="Clients with at least one QBO in window" icon={<Layers3 className="h-4 w-4"/>}/>
   <OgMetric label="Unattributed QBOs" value={fmt(data.unattributed)} detail="Not assigned to a named account" icon={<UsersRound className="h-4 w-4"/>}/>
  </OgMetricStrip>
  <OgFocusLine aside={visible.length+' matching accounts'}>Account directory</OgFocusLine><section className={card+' mt-5 overflow-hidden'}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
   <PanelHeading title="Client contributors" subtitle="Ranked by QBO production in the selected window, not revenue."/>
   <label className="text-xs text-slate-500">Find client <input aria-label="Find client" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Account name..." className="ml-2 rounded-lg border border-slate-200 px-3 py-2 outline-none"/></label></div>
   <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
    <th className="px-6 py-3">Client</th><th className="px-4 py-3 text-right">Current QBOs</th><th className="px-4 py-3 text-right">Previous QBOs</th><th className="px-4 py-3 text-right">Change</th><th className="px-4 py-3 text-right">Share</th><th className="px-4 py-3 text-right">View</th></tr></thead><tbody className="divide-y divide-slate-100">{visible.map(c=><tr key={c.client} className="hover:bg-indigo-50/40">
    <td className="px-6 py-4"><Link to={'/Insights/client/'+encodeURIComponent(c.client)} className="text-xs font-bold text-[#293958] hover:text-indigo-600">{c.client}</Link></td>
    <td className="px-4 py-4 text-right text-sm font-bold text-[#243452]">{c.total}</td><td className="px-4 py-4 text-right text-xs text-slate-500">{c.prior}</td>
    <td className={'px-4 py-4 text-right text-xs font-semibold '+(c.changePercent===null?'text-slate-400':c.changePercent<0?'text-rose-600':'text-emerald-700')}>{changeText(c.changePercent)}</td>
    <td className="px-4 py-4 text-right text-xs text-slate-600">{c.sharePercent}%</td>
    <td className="px-4 py-4 text-right"><Link to={'/Insights/client/'+encodeURIComponent(c.client)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-[11px] font-semibold text-indigo-600">Inspect <ArrowRight className="h-3.5 w-3.5"/></Link></td>
    </tr>)}</tbody></table>{visible.length===0&&<p className="p-8 text-center text-xs text-slate-500">No clients match this search.</p>}</div>
  </section><p className="mt-5 text-xs leading-5 text-slate-500">Client-level figures are QBO submissions, not sales, revenue, or proven commercial outcomes. Unknown accounts are reported separately.</p>
 </InsightsShell>
}
export function ClientProfileInsightsPage(){return <DataGuard>{s=><ClientDetail snapshot={s}/>}</DataGuard>}
function ClientDetail({snapshot}:{snapshot:InsightsSnapshot}){
 const {clientName}=useParams(),name=clientName||'',asOf=demoCutoff(snapshot),w=useWindow(asOf)
 const [opened,setOpened]=useState<QboInsightRecord|null>(null)
 const stats=summarizeComparison(snapshot.records,{entity:'client',value:name,current:w.current,prior:w.prior})
 const activity=snapshot.records.filter(r=>r.account===name&&!!r.achievement_date&&r.achievement_date>=w.current.start&&r.achievement_date<=w.current.end)
  .sort((a,b)=>(b.achievement_date||'').localeCompare(a.achievement_date||''))
 const sdrs=[...new Set(activity.map(r=>r.email).filter(Boolean))].map(email=>{
  const p=snapshot.people.find(x=>x.email.toLowerCase()===email?.toLowerCase())
  return {key:email||'',person:p,count:activity.filter(r=>r.email===email).length}
 }).sort((a,b)=>b.count-a.count)
 const atl=[...new Set(activity.map(r=>r.atl).filter(Boolean))].map(value=>({
  value:value||'',count:activity.filter(r=>r.atl===value).length
 })).sort((a,b)=>b.count-a.count)
 const [displayMonth]=useState(asOf.slice(0,7))
 const first=displayMonth+'-01'
 const forecastBase=summarizeComparison(snapshot.records,{entity:'client',value:name,current:dateRange(first,asOf),prior:previousWindow(dateRange(first,asOf))})
 const forecast=forecastMonth({asOf,month:displayMonth,monthToDateQbos:forecastBase.current.total,sourceFresh:isForecastSourceFresh(snapshot)})
 const validName=snapshot.records.some(r=>r.account===name)
 return <InsightsShell title={'Client / '+name} eyebrow="CLIENT 360 / READ-ONLY EVIDENCE">
  <Link to="/Insights/clients" className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline">← Back to clients</Link>
  {!validName?<p className={card+' mt-5 p-6 text-sm text-slate-600'}>No verified client matches this URL.</p>:<>
   <h2 className="mt-5 text-3xl font-bold text-[#1e2d4a]">{name}</h2>
   <p className="mt-2 text-sm text-slate-500">QBO contribution and operational trends, with source-level traceability and original SDR mapping.</p>
   <OgFocusLine>Reporting period</OgFocusLine><WindowToolbar state={w} asOf={asOf}/>
   <OgMetricStrip label="Client production summary">
   <OgMetric label="Current period QBOs" value={String(stats.current.total)} detail={display(w.current)} icon={<Activity className="h-4 w-4"/>}/>
    <OgMetric label="QBOs / working day" value={stats.current.pacePerWorkingDay?.toFixed(2)||'N/A'} detail={stats.current.eligibleWorkingDays+' eligible days'} icon={<Clock3 className="h-4 w-4"/>}/>
    <OgMetric label="Change vs prior" value={changeText(stats.change.percent)} detail={stats.prior.total+' QBOs prior period'} icon={<TrendingUp className="h-4 w-4"/>}/>
    <OgMetric label="Projected month-end" value={forecast.projectedTotal===null?'N/A':String(forecast.projectedTotal)} detail="Example linear projection, not a target" icon={<Compass className="h-4 w-4"/>}/>
   </OgMetricStrip>
   <OgFocusLine>Production and contributors</OgFocusLine><div className="mt-5 grid gap-4 lg:grid-cols-2">
    <section className={card+' p-6'}><PanelHeading title="Client QBO trend" subtitle={display(w.current)}/>
     <MiniBars rows={snapshot.records} range={w.current} scope={{entity:'client',value:name}}/>
    </section>
    <section className={card+' p-6'}><PanelHeading title="Who contributed?" subtitle="From the QBO historical record, not current team assignment"/>
     <h3 className="mt-5 text-[11px] font-bold uppercase tracking-wide text-slate-400">SDR contribution</h3>
     <div className="mt-2 divide-y divide-slate-100">{sdrs.map(r=><div key={r.key} className="flex items-center justify-between py-2.5 text-xs"><span className="text-slate-700">{r.person?.name||'Unmapped SDR'}</span><b>{r.count} QBOs</b></div>)}</div>
     <h3 className="mt-5 text-[11px] font-bold uppercase tracking-wide text-slate-400">ATL contribution</h3>
     <div className="mt-2 divide-y divide-slate-100">{atl.map(r=><div key={r.value} className="flex items-center justify-between py-2.5 text-xs"><span className="text-slate-700">{r.value}</span><b>{r.count} QBOs</b></div>)}</div>
    </section>
   </div>
   <OgFocusLine>Source evidence</OgFocusLine><section className={card+' mt-5 overflow-hidden'}><div className="p-6"><PanelHeading title="Original QBO records" subtitle="Click a record to read the stored call summary, meeting status and source fields."/></div>
    <div className="divide-y divide-slate-100">{activity.map(r=><button type="button" key={r.id} onClick={()=>setOpened(r)} className="flex w-full flex-wrap items-center gap-4 px-6 py-4 text-left hover:bg-indigo-50/40">
     <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><CalendarDays className="h-4 w-4"/></span>
     <div className="min-w-[160px] flex-1"><strong className="text-xs text-[#2b3a57]">{r.company_name||r.account}</strong><p className="mt-1 text-[11px] text-slate-500">{r.prospect_name||'Prospect not mapped'} · {asDay(r.achievement_date)}</p></div>
     <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{r.qbo}</span>
     <span className="text-xs text-indigo-600">{r.id}</span><ChevronRight className="h-4 w-4 text-slate-400"/>
    </button>)}{!activity.length&&<p className="p-8 text-xs text-slate-500">No QBO source records in this window.</p>}</div>
   </section>
   <RecordDrawer record={opened} onClose={()=>setOpened(null)} today={asOf}/>
  </>}
 </InsightsShell>
}
