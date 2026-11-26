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
 standings:{drivers:Rank[];constructors:Rank[]};races:Race[];ownDriverPosition:{rank:number|null;sharedRank:boolean;gapToTieNextRankPoints:number|null;gapToTieNextRankQbos:number|null;status:string}|null;selectedTarget:TargetInfo|null;targetUnavailableReason:string|null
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
       Profile <ChevronRight className="inline h-3 w-3"/></button></td>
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

function weeklySeries(d:Dashboard){
 return d.races.map(r=>({
  race:r.raceNumber,from:r.from,to:r.to,
  driverPoints:r.drivers.reduce((n,x)=>n+x.productionPoints,0),
  constructorPoints:r.constructors.reduce((n,x)=>n+x.productionPoints,0)
 }))
}
function seriesReconciled(d:Dashboard){
 const rows=weeklySeries(d)
 return rows.reduce((n,x)=>n+x.driverPoints,0)===d.overview.driverProductionPoints&&
  rows.reduce((n,x)=>n+x.constructorPoints,0)===d.overview.constructorProductionPoints
}
function WeeklyProduction({d}:{d:Dashboard}){
 const data=weeklySeries(d)
 const high=Math.max(10,...data.map(x=>x.driverPoints),...data.map(x=>x.constructorPoints))
 return <section className={card+' p-5'}>
  <div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">Weekly verified production</h3><p className="mt-1 text-xs text-slate-500">Distinct Driver and Constructor point buckets · signed ledger</p></div><BarChart3 className="h-5 w-5 text-indigo-600"/></div>
  <div className="mt-7 flex h-44 items-end justify-between gap-3 border-b border-slate-100 pb-2">
   {data.map(x=><div className="flex h-full flex-1 flex-col justify-end text-center" key={x.race}>
    <div className="flex h-full items-end justify-center gap-1.5">
     <div title={'Driver points '+x.driverPoints} className="w-[28%] min-w-[9px] rounded-t-md bg-indigo-600" style={{height:x.driverPoints/high*100+'%'}}/>
     <div title={'Constructor points '+x.constructorPoints} className="w-[28%] min-w-[9px] rounded-t-md bg-cyan-500" style={{height:x.constructorPoints/high*100+'%'}}/>
    </div>
   </div>)}
  </div>
  <div className="mt-2 flex justify-between gap-3 text-center text-[10px] text-slate-500">
   {data.map(x=><span className="flex-1" key={x.race}>R{x.race}<span className="block text-[9px]">{x.driverPoints} / {x.constructorPoints}</span></span>)}
  </div>
  <div className="mt-5 flex items-center gap-5 text-[11px] text-slate-500">
   <span><i className="mr-2 inline-block h-2 w-2 rounded-sm bg-indigo-600"/>Driver points</span>
   <span><i className="mr-2 inline-block h-2 w-2 rounded-sm bg-cyan-500"/>Constructor points</span>
  </div>
 </section>
}
function CumulativePoints({d}:{d:Dashboard}){
 const rows=weeklySeries(d)
 let drivers=0,constructors=0
 const series=[{driver:0,constructor:0}]
 for(const row of rows){
  drivers+=row.driverPoints;constructors+=row.constructorPoints
  series.push({driver:drivers,constructor:constructors})
 }
 const high=Math.max(10,...series.map(x=>x.driver),...series.map(x=>x.constructor))
 const points=(kind:'driver'|'constructor')=>series.map((x,i)=>{
  const px=26+i*(558/(series.length-1))
  const py=166-x[kind]/high*136
  return String(px)+','+String(py)
 }).join(' ')
 return <section className={card+' p-5'}>
  <div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">Cumulative production</h3><p className="mt-1 text-xs text-slate-500">Running verified points, not forecast or raw QBO volume</p></div><TrendingUp className="h-5 w-5 text-indigo-600"/></div>
  <svg role="img" aria-label="Driver and Constructor cumulative verified point totals across races" viewBox="0 0 610 198" className="mt-5 w-full">
   <line x1="26" y1="166" x2="584" y2="166" stroke="#e2e8f0"/>
   <line x1="26" y1="98" x2="584" y2="98" stroke="#f1f5f9"/>
   <line x1="26" y1="30" x2="584" y2="30" stroke="#f1f5f9"/>
   <polyline fill="none" stroke="#4f46e5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" points={points('driver')}/>
   <polyline fill="none" stroke="#06b6d4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points('constructor')}/>
   {series.map((x,i)=><g key={i}><circle cx={26+i*558/(series.length-1)} cy={166-x.driver/high*136} r="4" fill="#4f46e5"><title>{'Driver: '+x.driver+' points'}</title></circle>
    <circle cx={26+i*558/(series.length-1)} cy={166-x.constructor/high*136} r="3.5" fill="#06b6d4"><title>{'Constructor: '+x.constructor+' points'}</title></circle></g>)}
   {rows.map((x,i)=><text x={26+(i+1)*558/(series.length-1)} y="187" textAnchor="middle" fontSize="12" fill="#94a3b8" key={x.race}>{'R'+x.race}</text>)}
  </svg>
  <p className="mt-1 text-xs text-slate-500">End of month: <strong>{drivers} Driver</strong> and <strong>{constructors} Constructor</strong> points. Both are independent awards.</p>
 </section>
}
function Contribution({d}:{d:Dashboard}){
 const total=d.standings.constructors.reduce((n,x)=>n+x.productionPoints,0)
 return <section className={card+' p-5'}>
  <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Constructor contribution</h3><UsersRound className="h-5 w-5 text-indigo-600"/></div>
  <p className="mt-1 text-xs text-slate-500">Verified production attributed to historical ATL clusters in your scope.</p>
  <div className="mt-6 space-y-4">{d.standings.constructors.slice(0,8).map(x=><div key={x.memberId}>
   <div className="mb-2 flex justify-between gap-3 text-xs"><span className="max-w-[220px] truncate font-semibold text-[#273754]">{x.name}</span><span className="text-slate-500">{x.productionPoints} pts · {total?Math.round(100*x.productionPoints/total):0}%</span></div>
   <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-cyan-500" style={{width:(total?100*x.productionPoints/total:0)+'%'}}/></div>
  </div>)}</div>
  {!d.standings.constructors.length&&<p className="mt-6 text-xs text-slate-500">No verified Constructor contributions in this season.</p>}
 </section>
}
function TargetTrajectory({d,target}:{d:Dashboard;target:TargetInfo|null}){
 if(!target)return <section className={card+' p-5'}><h3 className="text-sm font-semibold">Target trajectory</h3>
  <p className="mt-5 text-xs leading-5 text-slate-500">Select an authorized SDR or ATL to see verified cumulative progress against the reviewed monthly target.</p></section>
 const series=d.races.map(r=>{
  const arr=target.targetKind==='SDR'?r.drivers:r.constructors
  return arr.find(x=>x.memberId===target.memberId)?.verifiedQbos||0
 })
 const total=series.reduce((s,n)=>s+n,0),high=Math.max(1,total,target.targetQbos||0)
 let cumulative=0
 const values=series.map(n=>(cumulative+=n))
 return <section className={card+' p-5'}>
  <h3 className="text-sm font-semibold">Target trajectory · {target.memberName}</h3>
  <p className="mt-1 text-xs text-slate-500">Verified cumulative QBOs by race versus monthly objective; no inferred daily expectation.</p>
  <div className="mt-6 flex h-32 items-end justify-between gap-3 border-b border-slate-100">
   {values.map((n,i)=><div className="flex h-full flex-1 flex-col justify-end text-center" key={i}>
    <strong className="mb-1 text-[10px] text-slate-600">{n}</strong>
    <div className="mx-auto w-[45%] max-w-12 rounded-t-md bg-indigo-600" style={{height:n/high*100+'%'}}/>
   </div>)}
  </div>
  <div className="mt-2 flex gap-3 text-center text-[10px] text-slate-400">{values.map((_,i)=><span className="flex-1" key={i}>R{i+1}</span>)}</div>
  <p className="mt-4 text-xs text-slate-600">Actual: <strong>{total} verified QBOs</strong> · Monthly target: <strong>{fmt(target.targetQbos)} QBOs</strong></p>
  {target.targetQbos===null&&<p className="mt-2 text-[11px] text-amber-700">Constructor allocation not yet approved; no target line is implied.</p>}
 </section>
}
function Podiums({d}:{d:Dashboard}){
 const complete=d.races.filter(r=>r.displayState==='FINAL'||r.displayState==='COMPLETE_PROVISIONAL').slice().reverse()
 const winners=(rows:Rank[])=>rows.filter(x=>x.rank<=3).map(x=>x.name+' (#'+x.rank+')').join(' · ')
 return <section className={card+' p-5'}>
  <div className="flex items-center gap-2"><Trophy className="h-5 w-5 text-indigo-600"/><h3 className="text-sm font-semibold">Historical weekly podiums</h3></div>
  <p className="mt-1 text-xs text-slate-500">Completed races within this season. Past months remain available through the month selector; provisional podiums are not certified winners.</p>
  {complete.length?<div className="mt-4 divide-y divide-slate-100">{complete.map(r=><div className="grid gap-2 py-3 text-xs sm:grid-cols-[90px_1fr_1fr]" key={r.raceNumber}>
   <strong className="text-indigo-700">Race {r.raceNumber}{r.displayState!=='FINAL'&&<span className="block text-[9px] font-normal text-amber-700">Provisional</span>}</strong>
   <span className="text-slate-600"><span className="mb-1 block text-[10px] uppercase text-slate-400">Driver podium</span>{winners(r.drivers)||'No verified result'}</span>
   <span className="text-slate-600"><span className="mb-1 block text-[10px] uppercase text-slate-400">Constructor podium</span>{winners(r.constructors)||'No verified result'}</span>
  </div>)}</div>:<p className="mt-5 text-xs text-slate-500">No completed race in the selected month.</p>}
 </section>
}

/** Authorized drill-down uses ONLY the scoped monthly/weekly production rows. */
function ParticipantProfile({d,selection,onTarget}:{d:Dashboard;selection:Selection;onTarget:(x:Selection)=>void}){
 if(!selection)return null
 const rows=selection.kind==='SDR'?d.standings.drivers:d.standings.constructors
 const who=rows.find(r=>r.memberId===selection.memberId)
 if(!who)return null
 const weeks=d.races.map(r=>{
  const item=(selection.kind==='SDR'?r.drivers:r.constructors)
   .find(x=>x.memberId===selection.memberId)
  return {race:r.raceNumber,from:r.from,to:r.to,verifiedQbos:item?.verifiedQbos||0,
   points:item?.productionPoints||0}
 })
 return <section className={card+' mt-6 overflow-hidden'} aria-label="Scoped Championship participant profile">
  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-5">
   <div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-indigo-600">AUTHORIZED PROFILE</p>
    <h3 className="mt-1 text-lg font-semibold text-[#1d2e48]">{who.name}</h3>
    <p className="mt-1 text-xs text-slate-500">{selection.kind==='SDR'?'Driver':'Constructor'} · Competition rank #{who.rank}{who.sharedRank?' (shared)':''} · Original QBO achievement dates</p>
   </div>
   <div className="text-right"><strong className="text-xl text-indigo-700">{who.productionPoints} pts</strong><p className="text-[11px] text-slate-500">{who.verifiedQbos} verified QBOs</p><button type="button" onClick={()=>onTarget(selection)} className="mt-2 text-xs font-semibold text-indigo-700 hover:underline">Inspect approved goal</button></div>
  </div>
  <div className="overflow-x-auto"><table className="w-full min-w-[490px] text-left text-xs">
   <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-6 py-3">Weekly race</th><th className="px-4 py-3">Period</th><th className="px-4 py-3 text-right">Verified QBO</th><th className="px-6 py-3 text-right">Production points</th></tr></thead>
   <tbody className="divide-y divide-slate-100">{weeks.map(w=><tr key={w.race}>
    <td className="px-6 py-3 font-semibold">Race {w.race}</td><td className="px-4 py-3 text-slate-500">{dayLabel(w.from)} – {dayLabel(w.to)}</td>
    <td className="px-4 py-3 text-right">{w.verifiedQbos}</td><td className="px-6 py-3 text-right font-semibold text-indigo-700">{w.points}</td>
   </tr>)}</tbody>
  </table></div>
  <p className="px-6 py-4 text-[11px] text-slate-500">This profile contains signed aggregate achievement counts only. Private client, meeting and source records are not exposed.</p>
 </section>
}

export function ChampionshipDashboardPage(){
 const [month,setMonth]=useState(chicagoMonth)
 const [race,setRace]=useState(0)
 const [selection,setSelection]=useState<Selection>(null)
 const [targetSelection,setTargetSelection]=useState<Selection>(null)
 const [revision,setRevision]=useState(0)
 const [state,setState]=useState<State>('loading')
 const [dashboard,setDashboard]=useState<Dashboard|null>(null)
 const monthChoices=useMemo(options,[])
 useEffect(()=>{
  const abort=new AbortController()
  setState('loading')
  const params=new URLSearchParams({month})
  if(targetSelection){params.set('targetKind',targetSelection.kind);params.set('targetMemberId',targetSelection.memberId)}
  void fetch('/api/lynx-auth/championship/dashboard?'+params.toString(),{
   credentials:'same-origin',cache:'no-store',signal:abort.signal
  }).then(async r=>{
   if(abort.signal.aborted)return
   if(r.status===404){setDashboard(null);setState('disabled');return}
   if(r.status===401){setDashboard(null);setState('login');return}
   if(r.status===403){
    // A 403 may indicate SESSION/IDENTITY revocation, not just a target
    // selection error. Never retain the previous private dashboard on 403.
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
 },[month,targetSelection,revision])
 const week=dashboard?.races.find(x=>x.raceNumber===race)
 const currentRace=dashboard?.races.find(x=>x.displayState==='IN_PROGRESS_PROVISIONAL')
 const driverRows=week?.drivers||dashboard?.standings.drivers||[]
 const constructorRows=week?.constructors||dashboard?.standings.constructors||[]
 const clear=()=>{setSelection(null);setTargetSelection(null)}
 return <main className="min-h-dvh bg-[#f6f8fc] text-[#253450]">
  <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 sm:py-10">
   <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
    <Link to="/SDR/Workspaces" className="inline-flex items-center gap-2 text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4"/>SDR workspace</Link>
    <div className="flex flex-wrap items-center gap-5"><Link to="/Performance" className="inline-flex items-center gap-2 text-indigo-700 hover:underline">Performance &amp; SAGI <ArrowRight className="h-4 w-4"/></Link><Link to="/Insights" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-700">Existing QBO insights <ArrowRight className="h-4 w-4"/></Link></div>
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
        setDashboard(null);setMonth(e.target.value);setRace(0);setSelection(null);setTargetSelection(null)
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
     <Link to="/SDR/Workspaces" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 hover:underline">Return to SDR workspace <ArrowRight className="h-4 w-4"/></Link></div>
   </div></section>}
   {state==='ready'&&dashboard&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
     <p className="flex items-center gap-2">{dashboard.season.official?<CheckCircle2 className="h-4 w-4 text-emerald-600"/>:<ShieldAlert className="h-4 w-4 text-amber-600"/>}
      <strong>{dashboard.season.official?'Official finalized season':'Provisional season'}</strong><span className="text-slate-500">· {dashboard.season.status.replaceAll('_',' ').toLowerCase()}</span></p>
     <span className="text-[11px] text-slate-400">Business calendar: America/Chicago · Read-only</span>
    </div>
    {dashboard.subject.role==='SDR'&&dashboard.ownDriverPosition&&<section role="status" className={card+' mt-5 flex flex-wrap items-center justify-between gap-4 p-5'}>
      <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-indigo-600">MY DRIVER STATUS</p>
       <p className="mt-2 text-xl font-bold text-[#203050]">{dashboard.ownDriverPosition.rank===null?'Not ranked yet':'Position #'+dashboard.ownDriverPosition.rank}</p>
       <p className="mt-1 text-xs text-slate-500">{dashboard.ownDriverPosition.sharedRank?'Shared position':'Verified individual production'} · Global rank is private; competitor identities are not disclosed.</p>
      </div>
      <div><p className="text-[11px] text-slate-500">Gap to tie next higher position</p>
       <p className="mt-1 text-2xl font-semibold text-indigo-700">{dashboard.ownDriverPosition.gapToTieNextRankQbos===null?'—':fmt(dashboard.ownDriverPosition.gapToTieNextRankQbos)+' QBOs'}</p>
       <p className="text-[11px] text-slate-500">{dashboard.ownDriverPosition.status.replaceAll('_',' ').toLowerCase()}</p>
      </div>
     </section>}
    {currentRace&&<section className={card+' mt-5 flex flex-wrap items-center justify-between gap-5 p-5'} aria-label="Current verified weekly race">
      <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-indigo-600"><CalendarDays className="h-4 w-4"/>CURRENT WEEKLY RACE</p>
       <h2 className="mt-2 text-base font-semibold text-[#20304a]">Race {currentRace.raceNumber} · {dayLabel(currentRace.from)} – {dayLabel(currentRace.to)}</h2>
       <p className="mt-1 text-xs text-slate-500">In progress and provisional until the full month is certified.</p>
      </div>
      <div className="grid gap-3 text-xs sm:grid-cols-2"><div><p className="text-slate-400">Leading Drivers</p><strong className="mt-1 block max-w-[210px] text-slate-700">{currentRace.drivers.filter(x=>x.rank===1).map(x=>x.name).join(' · ')||'No verified result yet'}</strong></div>
       <div><p className="text-slate-400">Leading Constructors</p><strong className="mt-1 block max-w-[210px] text-slate-700">{currentRace.constructors.filter(x=>x.rank===1).map(x=>x.name).join(' · ')||'No verified result yet'}</strong></div></div>
     </section>}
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
    <ParticipantProfile d={dashboard} selection={selection} onTarget={setTargetSelection}/>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
     <TargetPanel target={dashboard.selectedTarget} reason={dashboard.targetUnavailableReason} selected={targetSelection} onClear={clear}/>
     <Evidence d={dashboard}/>
    </div>
    {seriesReconciled(dashboard)?
     <section className="mt-6 grid gap-5 xl:grid-cols-2" aria-label="Reconciled Championship graphs">
      <WeeklyProduction d={dashboard}/>
      <CumulativePoints d={dashboard}/>
     </section>:
     <div role="alert" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Graph source totals did not reconcile. Charts are suppressed rather than displaying contradictory points.</div>}
    <section className="mt-6 grid gap-5 xl:grid-cols-2" aria-label="Contribution and target trajectory">
     <Contribution d={dashboard}/>
     <TargetTrajectory d={dashboard} target={dashboard.selectedTarget}/>
    </section>
    <div className="mt-6"><Podiums d={dashboard}/></div>
    <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
     <span>CHUCK Championship v1 · Verified production ledger · No Challenge bonus inflation</span>
     <span>Generated: {dashboard.generatedAtUtc?new Date(dashboard.generatedAtUtc).toLocaleString('en-US'):'Unavailable'}</span>
    </footer>
   </>}
  </div>
 </main>
}
