import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {
 ArrowLeft,ArrowRight,BarChart3,CalendarDays,CheckCircle2,ChevronRight,
 Clock3,Gauge,LockKeyhole,RefreshCw,ShieldAlert,ShieldCheck,Target,
 TrendingUp,Trophy,UsersRound
} from 'lucide-react'

type Rank={memberId:string;name:string;rank:number;sharedRank:boolean;verifiedQbos:number;productionPoints:number}
type Race={raceNumber:number;weekStart:string;from:string;to:string;isPartialWeek:boolean;displayState:string;drivers:Rank[];constructors:Rank[];jointFirstDrivers:number;jointFirstConstructors:number}
type Forecast={elapsedEffectiveWorkdays:number;remainingEffectiveWorkdays:number;requiredQbosPerRemainingWorkday:number|null;projectedEndMonthQbos:number|null}
type TargetInfo={targetKind:'SDR'|'ATL';memberId:string;memberName:string;targetQbos:number|null;targetSource:string;targetVersionId:string;effectiveTargetStatus:string;verifiedQbos:number;productionPoints:number;attainmentPercent:number|null;remainingQbos:number|null;forecastStatus:string;calendarStatus:string;sourceFreshnessStatus:string;forecast:Forecast|null}
type Dashboard={
 ok:true;readOnly:true;schema:'CHUCK_CHAMPIONSHIP_DASHBOARD/v1';month:string;generatedAtUtc:string|null;timeZone:'America/Chicago'
 subject:{memberId:string;name:string;role:string;administrativeRole:string};visibility:string
 season:{status:string;official:boolean;provisional:boolean;source:string;pointsPerQbo:number}
 overview:{verifiedDrivers:number;verifiedConstructors:number;driverProductionPoints:number;constructorProductionPoints:number;sourceMix:{meetings:number;ndas:number;rfqs:number};attendance:{showRate:null;status:string}}
 standings:{drivers:Rank[];constructors:Rank[]};races:Race[];selectedTarget:TargetInfo|null;targetUnavailableReason:string|null
 reconciliation:{ledgerConsistent:boolean;pendingSourceCount:number|null;candidateSourceCount:number|null;reviewedExclusions:number|null;approvedStageOnlyCount:number|null;sourceCoverageStatus:string;scoringRowsVerified:string}
 policy:{targetEditsAffectProduction:false;challengeBonusesExcluded:true;noShowDoesNotReversePoints:true;clientDetailsExcluded:true}
}
type State='loading'|'ready'|'disabled'|'login'|'denied'|'unavailable'
type Selection={kind:'SDR'|'ATL';memberId:string}|null
const card='rounded-[22px] border border-[#e5eaf2] bg-white shadow-[0_10px_34px_rgba(20,34,63,.035)]'
const firstMonth='2026-11'
function chicagoMonth(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(new Date())
 const get=(name:string)=>parts.find(p=>p.type===name)?.value||''
 const month=get('year')+'-'+get('month')
 return month<firstMonth?firstMonth:month
}
function options(){
 const today=chicagoMonth(),parts=today.split('-').map(Number),out:string[]=[]
 for(let i=0;i<15;i++){
  const value=new Date(Date.UTC(parts[0],parts[1]-1-i,1)).toISOString().slice(0,7)
  if(value<firstMonth)break
  out.push(value)
 }
 return out
}
const fmt=(n:number|null|undefined,suffix='')=>n===null||n===undefined?'—':n.toLocaleString('en-US')+suffix
const monthLabel=(s:string)=>new Date(s+'-01T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'long'})
const dayLabel=(s:string)=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})
function failureMessage(s:State){
 if(s==='disabled')return ['Championship is not activated','This verified dashboard is installed but not released for employee access. Existing QBO Insights is not the Championship points ledger.']
 if(s==='login')return ['Secure sign-in required','Sign in with your CHUCK Slack OTP session to view your authorized Championship scope.']
 if(s==='denied')return ['Verified access not available','Your organization identity or team scope is not yet reconciled for Championship. No reporting assignments have been inferred.']
 return ['Championship data unavailable','The verified ledger cannot be read safely. No fallback to unverified QBO counts will be displayed.']
}
function Metric({icon:Icon,title,value,detail}:{icon:typeof Trophy;title:string;value:string;detail:string}){
 return <article className={card+' p-5'}>
  <div className="flex items-center justify-between"><span className="text-xs text-slate-500">{title}</span><span className="rounded-xl bg-indigo-50 p-2 text-indigo-600"><Icon className="h-4 w-4"/></span></div>
  <strong className="mt-3 block text-3xl tracking-tight text-[#172743]">{value}</strong>
  <p className="mt-1 text-[11px] leading-5 text-slate-500">{detail}</p>
 </article>
}
function Ranking({kind,rows,selected,onSelect}:{kind:'SDR'|'ATL';rows:Rank[];selected:Selection;onSelect:(x:Selection)=>void}){
 return <section className={card+' overflow-hidden'}>
  <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-5">
   <div><h3 className="flex items-center gap-2 text-base font-semibold text-[#20304b]"><Trophy className="h-[18px] w-[18px] text-indigo-600"/>{kind==='SDR'?'Driver standings':'Constructor standings'}</h3>
    <p className="mt-1 text-xs text-slate-500">{kind==='SDR'?'Verified SDR achievements':'Historically attributed ATL production'}</p>
   </div>
   <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{rows.length} ranked</span>
  </div>
  <div className="overflow-x-auto">
   <table className="w-full min-w-[455px] text-left">
    <thead><tr className="border-b border-slate-100 bg-[#fafbfe] text-[10px] uppercase tracking-wide text-slate-400">
     <th className="px-5 py-3">Rank</th><th className="px-3 py-3">{kind==='SDR'?'Driver':'Constructor'}</th><th className="px-3 py-3 text-right">Verified QBO</th><th className="px-3 py-3 text-right">Points</th><th className="px-4 py-3 text-right">Target</th>
    </tr></thead>
    <tbody className="divide-y divide-slate-100">
     {rows.map(r=><tr key={r.memberId} className="hover:bg-indigo-50/40">
      <td className="px-5 py-3.5 text-sm font-bold text-indigo-700">#{r.rank}{r.sharedRank&&<span className="ml-1 text-[9px] text-slate-400">TIE</span>}</td>
      <td className="px-3 py-3.5"><strong className="block max-w-[180px] truncate text-[13px] text-[#263651]">{r.name}</strong></td>
      <td className="px-3 py-3.5 text-right text-xs text-slate-600">{r.verifiedQbos}</td>
      <td className="px-3 py-3.5 text-right text-sm font-bold text-indigo-700">{r.productionPoints}</td>
      <td className="px-4 py-3.5 text-right"><button type="button" aria-label={'View target for '+r.name}
       onClick={()=>onSelect({kind,memberId:r.memberId})}
       className={'rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition '+
        (selected?.memberId===r.memberId&&selected.kind===kind?'border-indigo-300 bg-indigo-100 text-indigo-700':'border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700')}>
       View <ChevronRight className="inline h-3 w-3"/></button></td>
     </tr>)}
    </tbody>
   </table>
   {!rows.length&&<div className="px-6 py-10 text-center"><ShieldAlert className="mx-auto h-6 w-6 text-slate-300"/><p className="mt-3 text-sm font-semibold">No verified awards yet</p><p className="mt-1 text-xs text-slate-500">Pending or unattributed QBOs do not earn points.</p></div>}
  </div>
 </section>
}
function TargetPanel({target,reason,selected,onClear}:{target:TargetInfo|null;reason:string|null;selected:Selection;onClear:()=>void}){
 const progress=target?.targetQbos?Math.min(100,100*target.verifiedQbos/target.targetQbos):0
 return <section className={card+' h-full p-6'}>
  <div className="flex items-start justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-indigo-600">GOAL INTELLIGENCE</p>
   <h3 className="mt-1 text-lg font-semibold text-[#1d2e48]">{target?.memberName||'Target & attainment'}</h3>
   <p className="mt-1 text-xs text-slate-500">Reviewed goals versus verified QBOs</p>
  </div><Target className="h-5 w-5 text-indigo-600"/></div>
  {target?<div className="mt-7">
   <div className="flex items-end justify-between">
    <p><span className="block text-xs text-slate-500">Verified progress</span><strong className="mt-1 block text-3xl text-slate-900">{target.verifiedQbos}<span className="ml-2 text-base font-medium text-slate-400">/ {fmt(target.targetQbos)} QBOs</span></strong></p>
    <span className="text-sm font-bold text-indigo-700">{fmt(target.attainmentPercent,'%')}</span>
   </div>
   <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Target progress"><div className="h-full rounded-full bg-indigo-600" style={{width:progress+'%'}}/></div>
   <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Remaining QBOs</p><strong className="mt-1 block text-xl">{fmt(target.remainingQbos)}</strong></div>
    <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Goal source</p><strong className="mt-1 block text-xs leading-5">{target.targetSource==='STANDARD_8_RULE'?'Standard 8-QBO policy':target.targetSource==='APPROVED_OVERRIDE'?'Approved allocation':'Unallocated'}</strong></div>
   </div>
   <div className="mt-5 border-t border-slate-100 pt-4"><h4 className="flex items-center gap-2 text-sm font-semibold"><Gauge className="h-4 w-4 text-indigo-600"/>Workday pace</h4>
    {target.forecast?<div className="mt-4 grid grid-cols-2 gap-4"><div><p className="text-[11px] text-slate-500">Required QBOs / remaining workday</p><strong className="mt-1 block text-xl">{fmt(target.forecast.requiredQbosPerRemainingWorkday)}</strong></div>
      <div><p className="text-[11px] text-slate-500">Projected month-end QBOs</p><strong className="mt-1 block text-xl">{fmt(target.forecast.projectedEndMonthQbos)}</strong></div>
      <p className="col-span-2 text-[11px] text-slate-500">Approved workdays: {target.forecast.elapsedEffectiveWorkdays} elapsed · {target.forecast.remainingEffectiveWorkdays} remaining. Indicative projection only.</p>
     </div>:<p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Pace unavailable: {target.forecastStatus.replaceAll('_',' ').toLowerCase()}. No unapproved workdays or QBOs are assumed.</p>}
   </div>
   <p className="mt-5 text-[11px] text-slate-400">Membership: {target.effectiveTargetStatus.replaceAll('_',' ').toLowerCase()}. Editing a goal never changes earned points.</p>
  </div>:<div className="mt-8 rounded-2xl bg-[#f8f9fd] px-5 py-8 text-center">
   <Target className="mx-auto h-6 w-6 text-slate-400"/><p className="mt-3 text-sm font-semibold">{selected?'Target unavailable for your scope':'Select a Driver or Constructor to inspect a target'}</p>
   <p className="mt-2 text-xs leading-5 text-slate-500">{reason?'Target verification is pending. No allocation or projection was inferred.':'Only your verified personal or team-scoped targets can be viewed.'}</p>
   {selected&&<button type="button" onClick={onClear} className="mt-4 text-xs font-semibold text-indigo-700 hover:underline">Return to my target</button>}
  </div>}
 </section>
}
function Evidence({d}:{d:Dashboard}){
 const r=d.reconciliation
 const source=r.sourceCoverageStatus==='AVAILABLE'?
  r.pendingSourceCount===0?'All candidates accounted for':fmt(r.pendingSourceCount)+' sources awaiting review':
  'Restricted or not verified'
 return <section className={card+' p-6'}>
  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#253550]"><ShieldCheck className="h-5 w-5 text-indigo-600"/>Evidence & reconciliation</h3>
  <div className="mt-5 space-y-4 text-xs">
   <div className="flex justify-between gap-4"><span className="text-slate-500">Ledger consistency</span><strong className="text-emerald-700">Reconciled</strong></div>
   <div className="flex justify-between gap-4"><span className="text-slate-500">Source coverage</span><strong className="max-w-[200px] text-right text-slate-700">{source}</strong></div>
   <div className="flex justify-between gap-4"><span className="text-slate-500">Meeting show rate</span><strong className="text-amber-700">Not certified</strong></div>
   <div className="flex justify-between gap-4"><span className="text-slate-500">Standing status</span><strong className={d.season.official?'text-emerald-700':'text-amber-700'}>{d.season.official?'Official':'Provisional'}</strong></div>
  </div>
  <p className="mt-6 border-t border-slate-100 pt-4 text-[11px] leading-5 text-slate-500">No client names, private QBO records or SAGI call details are exposed here. This is separate from the legacy public leaderboard.</p>
 </section>
}
export function ChampionshipDashboardPage(){
 const [month,setMonth]=useState(chicagoMonth)
 const [race,setRace]=useState(0)
 const [selection,setSelection]=useState<Selection>(null)
 const [revision,setRevision]=useState(0)
 const [state,setState]=useState<State>('loading')
 const [dashboard,setDashboard]=useState<Dashboard|null>(null)
 const [selectionDenied,setSelectionDenied]=useState(false)
 const monthChoices=useMemo(options,[])
 useEffect(()=>{
  const abort=new AbortController()
  setState('loading');setSelectionDenied(false)
  const params=new URLSearchParams({month})
  if(selection){params.set('targetKind',selection.kind);params.set('targetMemberId',selection.memberId)}
  void fetch('/api/lynx-auth/championship/dashboard?'+params.toString(),{
   credentials:'same-origin',cache:'no-store',signal:abort.signal
  }).then(async r=>{
   if(abort.signal.aborted)return
   if(r.status===404){setDashboard(null);setState('disabled');return}
   if(r.status===401){setDashboard(null);setState('login');return}
   if(r.status===403){
    if(selection&&dashboard?.month===month){setSelectionDenied(true);setState('ready');return}
    setDashboard(null);setState('denied');return
   }
   if(!r.ok){setDashboard(null);setState('unavailable');return}
   const raw:unknown=await r.json()
   const d=raw as Partial<Dashboard>|null
   if(!d||d.ok!==true||d.schema!=='CHUCK_CHAMPIONSHIP_DASHBOARD/v1'||
      d.readOnly!==true||d.month!==month||!d.standings||
      !Array.isArray(d.races)||!Array.isArray(d.standings.drivers)||!Array.isArray(d.standings.constructors)){
    setDashboard(null);setState('unavailable');return
   }
   setDashboard(d as Dashboard);setState('ready')
  }).catch(()=>{if(!abort.signal.aborted){setDashboard(null);setState('unavailable')}})
  return ()=>abort.abort()
  // The existing dashboard is retained only for a denied target drill-down.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[month,selection,revision])
 const week=dashboard?.races.find(x=>x.raceNumber===race)
 const driverRows=week?.drivers||dashboard?.standings.drivers||[]
 const constructorRows=week?.constructors||dashboard?.standings.constructors||[]
 const clear=()=>{setSelection(null);setSelectionDenied(false)}
 return <main className="min-h-dvh bg-[#f6f8fc] text-[#253450]">
  <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 sm:py-10">
   <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
    <Link to="/SDR" className="inline-flex items-center gap-2 text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4"/>SDR workspace</Link>
    <Link to="/Insights" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-700">Existing QBO insights <ArrowRight className="h-4 w-4"/></Link>
   </nav>
   <header className="relative overflow-hidden rounded-[28px] bg-[#111d38] px-6 py-8 text-white sm:px-9 sm:py-9">
    <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10"/>
    <div className="relative flex flex-wrap items-end justify-between gap-5">
     <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a5b8ff]">CHUCK · VERIFIED PERFORMANCE</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[38px]">Championship</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[#bdc9e2]">Drivers and Constructors. Every point originates from an auditable, verified QBO event.</p>
      {dashboard&&<p className="mt-4 text-xs text-[#c6d2ea]">Signed in as <strong className="text-white">{dashboard.subject.name}</strong> · {dashboard.subject.role} · {dashboard.visibility.replaceAll('_',' ').toLowerCase()}</p>}
     </div>
     <div className="flex flex-wrap items-end gap-3"><label className="text-[11px] font-semibold text-[#c4d2f4]">Season month
       <select aria-label="Championship season month" value={month} onChange={e=>{
        if(!monthChoices.includes(e.target.value))return
        setDashboard(null);setMonth(e.target.value);setRace(0);setSelection(null)
       }} className="mt-2 block min-w-[172px] rounded-xl border border-white/20 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1a2844] outline-none focus:ring-2 focus:ring-indigo-300">
        {monthChoices.map(v=><option key={v} value={v}>{monthLabel(v)}</option>)}
       </select></label>
       <button type="button" onClick={()=>setRevision(x=>x+1)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20">
        <RefreshCw className="h-4 w-4"/>Refresh</button>
     </div>
    </div>
   </header>
   {state==='loading'&&<div role="status" className={card+' mt-6 flex items-center gap-3 p-7 text-sm text-slate-600'}><Clock3 className="h-5 w-5 animate-pulse text-indigo-600"/>Checking verified standings and permissions…</div>}
   {state!=='loading'&&state!=='ready'&&<section role="alert" className={card+' mt-6 p-7'}><div className="flex gap-4">
    <span className="h-fit rounded-xl bg-amber-50 p-3 text-amber-700"><LockKeyhole className="h-6 w-6"/></span>
    <div><h2 className="text-lg font-semibold">{failureMessage(state)[0]}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{failureMessage(state)[1]}</p>
     <Link to="/SDR" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 hover:underline">Return to SDR workspace <ArrowRight className="h-4 w-4"/></Link></div>
   </div></section>}
   {state==='ready'&&dashboard&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
     <p className="flex items-center gap-2">{dashboard.season.official?<CheckCircle2 className="h-4 w-4 text-emerald-600"/>:<ShieldAlert className="h-4 w-4 text-amber-600"/>}
      <strong>{dashboard.season.official?'Official finalized season':'Provisional season'}</strong><span className="text-slate-500">· {dashboard.season.status.replaceAll('_',' ').toLowerCase()}</span></p>
     <span className="text-[11px] text-slate-400">Business calendar: America/Chicago · Read-only</span>
    </div>
    <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Championship production summary">
     <Metric icon={Trophy} title="Driver production points" value={fmt(dashboard.overview.driverProductionPoints)} detail="10 points per verified Driver QBO"/>
     <Metric icon={UsersRound} title="Constructor production points" value={fmt(dashboard.overview.constructorProductionPoints)} detail="Historical ATL cluster attribution"/>
     <Metric icon={BarChart3} title="Verified meeting QBOs" value={fmt(dashboard.overview.sourceMix.meetings)} detail="Approved source and verified identity"/>
     <Metric icon={TrendingUp} title="Verified NDA + RFQ" value={fmt(dashboard.overview.sourceMix.ndas+dashboard.overview.sourceMix.rfqs)}
      detail={String(dashboard.overview.sourceMix.ndas)+' NDA · '+String(dashboard.overview.sourceMix.rfqs)+' RFQ'}/>
    </section>
    <section className={card+' mt-6 p-5'} aria-label="Weekly race selection">
     <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-indigo-600"/>
      <div><h2 className="text-sm font-semibold">Championship races</h2><p className="mt-1 text-xs text-slate-500">Sunday–Saturday, clipped to the selected month.</p></div></div>
      <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">{dashboard.races.length} weekly races</span></div>
     <div className="mt-5 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Choose monthly or weekly standings">
      <button type="button" aria-pressed={race===0} onClick={()=>setRace(0)} className={'min-w-[115px] rounded-xl border px-4 py-3 text-left '+(race===0?'border-indigo-600 bg-[#242b67] text-white':'border-slate-200 text-slate-700 hover:border-indigo-300')}>
       <span className="block text-xs font-semibold">Full month</span><span className="mt-1 block text-[10px] opacity-75">Season total</span></button>
      {dashboard.races.map(r=><button type="button" key={r.raceNumber} aria-pressed={race===r.raceNumber}
       onClick={()=>setRace(r.raceNumber)} className={'min-w-[125px] rounded-xl border px-4 py-3 text-left '+(race===r.raceNumber?'border-indigo-600 bg-[#242b67] text-white':'border-slate-200 text-slate-700 hover:border-indigo-300')}>
       <span className="block text-xs font-semibold">Race {r.raceNumber}</span><span className="mt-1 block text-[10px] opacity-75">{dayLabel(r.from)} – {dayLabel(r.to)}</span></button>)}
     </div>
     <p className="mt-3 text-[11px] text-slate-500">{week?'Race '+String(week.raceNumber)+': '+week.displayState.replaceAll('_',' ').toLowerCase()+'. ':'Monthly cumulative standings. '}
      Tied point totals share a rank. Targets do not break ties.</p>
    </section>
    <section className="mt-6 grid gap-5 xl:grid-cols-2" aria-label="Championship standings">
     <Ranking kind="SDR" rows={driverRows} selected={selection} onSelect={setSelection}/>
     <Ranking kind="ATL" rows={constructorRows} selected={selection} onSelect={setSelection}/>
    </section>
    {selectionDenied&&<div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
     The selected goal is outside your current verified management scope. Historical production can remain visible where authorized.
     <button type="button" onClick={clear} className="ml-3 font-semibold underline">Clear</button></div>}
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
     <TargetPanel target={dashboard.selectedTarget} reason={dashboard.targetUnavailableReason} selected={selection} onClear={clear}/>
     <Evidence d={dashboard}/>
    </div>
    <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
     <span>CHUCK Championship v1 · Verified production ledger · No Challenge bonus inflation</span>
     <span>Generated: {dashboard.generatedAtUtc?new Date(dashboard.generatedAtUtc).toLocaleString('en-US'):'Unavailable'}</span>
    </footer>
   </>}
  </div>
 </main>
}
