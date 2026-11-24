import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {
 ArrowLeft,ArrowRight,BarChart3,CalendarDays,CheckCircle2,Clock3,
 Gauge,Headphones,LockKeyhole,RefreshCw,ShieldAlert,ShieldCheck,
 Target,TrendingUp,UsersRound
} from 'lucide-react'

type Point={day:string;verifiedQbos:number;cumulativeVerifiedQbos:number}
type Expected={day:string;expectedCumulativeQbos:number}
type Member={memberId:string;name:string;verifiedQbos:number;productionPoints:number;linkedSagiOutboundCalls:number|null}
type Constructor={memberId:string;name:string;verifiedQbos:number;productionPoints:number;rank?:number}
type Data={
 ok:true;readOnly:true;schema:'CHUCK_CHAMPIONSHIP_PERFORMANCE/v1'
 month:string;generatedAtUtc:string|null;timeZone:'America/Chicago'
 subject:{memberId:string;role:string;administrativeRole:string}
 visibility:string;selectedMemberId:string|null;selectedMemberName:string|null
 sourceIntegrity:{ledgerConsistent:true;official:boolean;seasonState:string}
 production:{
  source:string;verifiedQbos:number;productionPoints:number;productiveDays:number
  mix:{Meeting:number;NDA:number;RFQ:number};days:Point[]
  target:{verifiedQbos:number;targetQbos:number|null;remainingQbos:number|null;attainmentPercent:number|null;forecastStatus:string}|null
  expected:{status:string;byDay:Expected[]|null}
  paceAcceleration:{status:string;last7Qbos:number|null;previous7Qbos:number|null;changeQbos:number|null}
 }
 team:{personalSummary:{status:string;verifiedTeamQbos:number|null;productionPoints:number|null;rosterSize:null}|null;members:Member[];constructors:Constructor[];coverageStatus:string;efficiency:{status:string;callsPerWorkday:null;verifiedQbosPerWorkday:null;workloadImbalance:null;productionRisk:null;personnelDecisionsSupported:false}}
 intake:{source:'CHUCK_INTAKE_ONLY';total:number;approved:number;rejected:number;pending:number;unknown:number;approvalRatePercent:number|null;coverage:string}
 sagi:{
  status:string;source?:string;timeZone?:string;outboundCalls?:number
  knownDispositionCalls?:number;unknownDispositionCalls?:number
  outcomeCoveragePercent?:number|null
  buckets?:Record<string,number>
  sourceDays?:{day:string;outboundCalls:number}[]
  hourlyPattern?:{hour:number;outboundCalls:number}[]
  individualLogsExposed:false;verifiedCallToQboLinkage:false
  conversionRate:null;identityCoverage?:string
 }
 activityVsQbo:{method:'INDEPENDENT_PARALLEL_SERIES';conversionRate:null;canInferConversion:false}
 diagnostics:{code:string;severity:string}[]
}
type State='loading'|'ready'|'disabled'|'login'|'denied'|'unavailable'
const box='rounded-[22px] border border-[#e4e9f2] bg-white p-5 shadow-[0_10px_30px_rgba(15,30,60,.04)]'
const f=(v:number|null|undefined,suffix='')=>v===null||v===undefined?'Not certified':v.toLocaleString('en-US')+suffix
function chicagoMonth(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(new Date())
 const get=(k:string)=>parts.find(x=>x.type===k)?.value||''
 return (get('year')+'-'+get('month'))<'2026-11'?'2026-11':get('year')+'-'+get('month')
}
function months(){
 const [y,m]=chicagoMonth().split('-').map(Number),list:string[]=[]
 for(let i=0;i<14;i++){
  const v=new Date(Date.UTC(y,m-i-1,1)).toISOString().slice(0,7)
  if(v<'2026-11')break
  list.push(v)
 }
 return list
}
function monthLabel(m:string){
 return new Date(m+'-01T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',year:'numeric'})
}
function Metric({icon:Icon,label,amount,detail}:{
 icon:typeof Target;label:string;amount:string;detail:string
}){
 return <div className={box}>
  <div className="flex items-center justify-between text-xs text-slate-500"><span>{label}</span>
   <span className="rounded-xl bg-indigo-50 p-2 text-indigo-700"><Icon className="h-4 w-4"/></span>
  </div>
  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#1b2a49]">{amount}</p>
  <p className="mt-2 text-[11px] leading-5 text-slate-500">{detail}</p>
 </div>
}
function QboChart({d}:{d:Data}){
 const days=d.production.days
 const expected=d.production.expected.byDay
 const high=Math.max(1,...days.map(x=>x.cumulativeVerifiedQbos),
  ...(expected?.map(x=>x.expectedCumulativeQbos)||[]))
 const actualLine=days.map((r,i)=>{
  const x=28+i*(550/Math.max(1,days.length-1))
  const y=158-r.cumulativeVerifiedQbos/high*129
  return String(x)+','+String(y)
 }).join(' ')
 const goalLine=expected?.map((r,i)=>{
  const x=28+i*(550/Math.max(1,days.length-1))
  const y=158-r.expectedCumulativeQbos/high*129
  return String(x)+','+String(y)
 }).join(' ')
 return <section className={box}>
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 className="text-sm font-semibold text-[#1d2d4a]">Actual vs approved expected</h2>
    <p className="mt-1 text-xs text-slate-500">Signed verified QBOs by Chicago achievement date</p>
   </div><TrendingUp className="h-5 w-5 text-indigo-600"/>
  </div>
  <svg viewBox="0 0 610 191" role="img" aria-label="Cumulative verified QBO trend and approved goal line when available" className="mt-5 w-full">
   {[29,93,158].map(y=><line key={y} x1="28" x2="578" y1={y} y2={y} stroke="#edf1f7"/>)}
   {goalLine&&<polyline points={goalLine} fill="none" stroke="#06b6d4" strokeDasharray="8 5" strokeWidth="3"/>}
   <polyline points={actualLine} fill="none" stroke="#4f46e5" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
   <text x="28" y="182" fontSize="11" fill="#94a3b8">1st</text><text x="577" y="182" textAnchor="end" fontSize="11" fill="#94a3b8">Last day</text>
  </svg>
  <div className="mt-2 flex flex-wrap gap-5 text-[11px] text-slate-500">
   <span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-indigo-600"/>Verified actual</span>
   {expected&&<span><i className="mr-2 inline-block h-2.5 w-2.5 rounded bg-cyan-500"/>Reviewed target calendar</span>}
  </div>
  {!expected&&<p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
   Expected series unavailable: {d.production.expected.status.replaceAll('_',' ').toLowerCase()}.
   No workdays or targets have been guessed.</p>}
 </section>
}
function Mix({d}:{d:Data}){
 const values=[
  {label:'Approved Meeting',n:d.production.mix.Meeting},
  {label:'Verified NDA',n:d.production.mix.NDA},
  {label:'Verified RFQ',n:d.production.mix.RFQ}
 ]
 return <section className={box}>
  <h2 className="text-sm font-semibold text-[#23334e]">Verified production mix</h2>
  <p className="mt-1 text-xs text-slate-500">Only independently eligible events from the signed ledger</p>
  <div className="mt-7 space-y-5">{values.map(({label,n})=><div key={label}>
   <div className="mb-2 flex justify-between gap-4 text-xs"><span className="font-medium text-slate-600">{label}</span>
    <strong className="text-indigo-700">{n} QBOs</strong></div>
   <div className="h-3 overflow-hidden rounded-full bg-slate-100">
    <div className="h-full rounded-full bg-indigo-600" style={{width:(d.production.verifiedQbos?100*n/d.production.verifiedQbos:0)+'%'}}/>
   </div>
  </div>)}</div>
  <p className="mt-6 text-[11px] leading-5 text-slate-500">One qualifying source event earns 10 Driver production points. The matching Constructor award is an independent bucket, not an extra 10 Driver points.</p>
 </section>
}
function Quality({d}:{d:Data}){
 const a=d.intake,p=d.production.paceAcceleration
 return <section className={box}>
  <h2 className="text-sm font-semibold text-[#23334e]">Approval outcomes & observed pace</h2>
  <p className="mt-1 text-xs text-slate-500">Separate source decisions and recent verified output, not a staff rating</p>
  <div className="mt-5 grid grid-cols-2 gap-3">
   {[['Approved',a.approved],['Rejected',a.rejected],
     ['Pending',a.pending],['Unknown',a.unknown]].map(([label,n])=><div className="rounded-xl bg-[#f7f9fd] p-3" key={label}>
    <p className="text-[11px] text-slate-500">{label}</p><strong className="mt-1 block text-lg">{n}</strong></div>)}
  </div>
  <p className="mt-4 text-xs text-slate-600">Intake-only decided approval rate:
   <strong className="ml-1 text-indigo-700">{f(a.approvalRatePercent,'%')}</strong></p>
  <p className="mt-1 text-[11px] text-slate-500">QFR approval events are not included or joined by email. Pending outcomes have no approval-rate denominator.</p>
  <div className="mt-5 border-t border-slate-100 pt-4">
   <h3 className="text-xs font-semibold">Observed 7-day momentum</h3>
   {p.changeQbos===null?<p className="mt-2 text-xs text-slate-500">Insufficient 14-day in-month observation window. Not forecastable.</p>:
    <div className="mt-3 flex flex-wrap items-center gap-5 text-xs">
     <span>Previous 7: <strong>{p.previous7Qbos}</strong></span>
     <span>Latest 7: <strong>{p.last7Qbos}</strong></span>
     <span>Change: <strong className="text-indigo-700">{(p.changeQbos>0?'+':'')+p.changeQbos}</strong></span>
    </div>}
   <p className="mt-2 text-[11px] text-slate-500">Calendar-window QBO volume only. Without approved workdays, this is not a per-workday forecast.</p>
  </div>
 </section>
}
const bucketLabel:Record<string,string>={
 NO_RESPONSE:'No answer / busy',VOICEMAIL:'Voicemail',
 CONNECTED_OR_ENGAGED:'Connected / engagement disposition',
 NOT_INTERESTED:'Not interested',WRONG_CONTACT:'Wrong contact',
 INVALID_NUMBER:'Invalid number',CALLBACK_REQUEST:'Callback requested',
 UNKNOWN:'Unknown / unmarked / unsupported'
}
function SagiPanel({d}:{d:Data}){
 const s=d.sagi
 if(s.status==='RESTRICTED_TO_VERIFIED_MANAGERS')
  return <section className={box+' col-span-full'}>
   <h2 className="flex items-center gap-2 text-sm font-semibold"><LockKeyhole className="h-4 w-4 text-indigo-600"/>SAGI call intelligence is manager-only</h2>
   <p className="mt-3 max-w-2xl text-xs leading-6 text-slate-600">
    SDRs can view their own verified QBO production and approved team summaries, but individual SAGI call history, call outcomes, SDR dispositions and individual calling patterns remain accessible only to explicitly authorized ATL, TL and administrative scopes.</p>
  </section>
 const ready=s.status==='VERIFIED_MAPPED_CALLS'
 const n=s.outboundCalls||0
 return <>
  <section className={box}>
   <div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">SAGI calling evidence</h2>
    <p className="mt-1 text-xs text-slate-500">Exact verified source-name mappings only · source-reported local dates</p>
   </div><Headphones className="h-5 w-5 text-indigo-600"/></div>
   {!ready&&<p role="status" className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-900">No authorized calls have been linked through reviewed employee mappings for this selection. This does not mean the team made zero calls. Source identity reconciliation is required.</p>}
   <div className="mt-5 grid grid-cols-2 gap-3">
    <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Mapped outbound calls</p>
     <strong className="mt-2 block text-2xl">{ready?f(n):'Unverified'}</strong></div>
    <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Disposition coverage</p>
     <strong className="mt-2 block text-2xl">{ready?f(s.outcomeCoveragePercent,'%'):'Unverified'}</strong></div>
   </div>
   <div className="mt-5 space-y-3">{Object.entries(bucketLabel).map(([key,label])=><div key={key} className="flex items-center justify-between gap-4 text-xs">
    <span className={key==='UNKNOWN'?'font-semibold text-amber-800':'text-slate-600'}>{label}</span>
    <strong>{ready?f(s.buckets?.[key]):'—'}</strong>
   </div>)}</div>
   <p className="mt-5 border-t border-slate-100 pt-4 text-[11px] leading-5 text-slate-500">
    “Connected”, “Meeting” and “Presentation” SAGI dispositions are source labels, not proof of a QBO, prospect qualification or conversion. Unknown outcomes are counted rather than dropped.</p>
  </section>
  <section className={box}>
   <h2 className="text-sm font-semibold">Daily and hourly calling patterns</h2>
   <p className="mt-1 text-xs text-slate-500">Visible to verified management only · SAGI source-reported local clock</p>
   {ready&&s.hourlyPattern?<div className="mt-6">
    <div className="flex h-32 items-end justify-between gap-[3px] border-b border-slate-100">
     {s.hourlyPattern.map(x=><div key={x.hour} title={String(x.hour)+':00 · '+String(x.outboundCalls)+' mapped calls'}
      className="w-[3.4%] rounded-t-sm bg-indigo-600" style={{height:(Math.max(1,...s.hourlyPattern!.map(v=>v.outboundCalls))?
       x.outboundCalls/Math.max(1,...s.hourlyPattern!.map(v=>v.outboundCalls))*100:0)+'%'}}/>)}
    </div><div className="mt-2 flex justify-between text-[10px] text-slate-400"><span>00:00</span><span>12:00</span><span>23:00</span></div>
    <p className="mt-5 text-xs text-slate-600">Calls with unknown disposition: <strong className="text-amber-700">{f(s.unknownDispositionCalls)}</strong></p>
   </div>:<p className="mt-5 text-xs text-slate-500">No verified hourly pattern can be established until exact identity links are approved.</p>}
  </section>
 </>
}
function Parallel({d}:{d:Data}){
 const calls=d.sagi.sourceDays||[]
 const qbo=d.production.days
 const source=d.sagi.status==='VERIFIED_MAPPED_CALLS'
 return <section className={box}>
  <h2 className="text-sm font-semibold text-[#263550]">SAGI activity vs verified QBO production</h2>
  <p className="mt-1 text-xs leading-5 text-slate-500">
   Independent parallel trends; separate clock definitions and no verified call-to-opportunity links.
   The relative heights are not a conversion rate.</p>
  <div className="mt-6 grid gap-6 md:grid-cols-2">
   <div><p className="mb-3 text-[11px] font-semibold text-indigo-700">Verified QBOs · Chicago achievement date</p>
    <div className="flex h-28 items-end justify-between gap-[2px] border-b border-slate-100">{qbo.map(x=><span
     key={x.day} title={x.day+': '+x.verifiedQbos+' QBOs'}
     className="flex-1 rounded-t-sm bg-indigo-600"
     style={{height:(x.verifiedQbos/Math.max(1,...qbo.map(v=>v.verifiedQbos))*100)+'%'}}/>)}</div></div>
   <div><p className="mb-3 text-[11px] font-semibold text-cyan-700">SAGI mapped outbound calls · source-reported day</p>
    {source?<div className="flex h-28 items-end justify-between gap-[2px] border-b border-slate-100">{calls.map(x=><span
     key={x.day} title={x.day+': '+x.outboundCalls+' mapped calls'}
     className="flex-1 rounded-t-sm bg-cyan-500"
     style={{height:(x.outboundCalls/Math.max(1,...calls.map(v=>v.outboundCalls))*100)+'%'}}/>)}</div>:
    <div className="grid h-28 place-items-center rounded-xl bg-amber-50 p-3 text-center text-xs text-amber-900">
     Unverified employee mapping — calling trend withheld</div>}</div>
  </div>
  <p className="mt-5 text-[11px] text-slate-500">A call-to-QBO conversion metric will remain unavailable until distinct activity and opportunity records are explicitly linked and independently verified.</p>
 </section>
}
function Team({d,onSelect}:{d:Data;onSelect:(id:string)=>void}){
 const manager=d.subject.role!=='SDR'
 return <section className={box}>
  <div className="flex flex-wrap items-center justify-between gap-3">
   <h2 className="flex items-center gap-2 text-sm font-semibold"><UsersRound className="h-4 w-4 text-indigo-600"/>Verified team production</h2>
   <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">{d.team.members.length} scored Drivers</span>
  </div>
  <p className="mt-2 text-xs leading-5 text-slate-500">Historical signed production inside your authorized scope. Zero-event roster coverage is not yet certified; rankings must not imply complete staffing or workload utilization.</p>
  {d.subject.role==='SDR'&&d.team.personalSummary&&<div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
   <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">Authorized team summary</p>
   {d.team.personalSummary.status==='VERIFIED_HISTORICAL_CONSTRUCTOR_PRODUCTION_ONLY'?<>
    <p className="mt-2 text-xl font-semibold text-[#253454]">{f(d.team.personalSummary.verifiedTeamQbos)} verified ATL team QBOs</p>
    <p className="mt-1 text-xs text-slate-600">Aggregated historical Constructor production credited to your currently verified ATL. No colleagues' identities, individual call records or team headcount are exposed.</p>
   </>:<p className="mt-2 text-xs text-amber-800">Team membership evidence is not yet sufficient to calculate a trusted anonymous team summary.</p>}
  </div>}
  <div className="mt-5 overflow-x-auto">
   <table className="w-full min-w-[460px] text-left text-xs">
    <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400"><tr>
     <th className="py-3 pr-4">Driver</th><th className="px-3 py-3 text-right">Verified QBOs</th>
     <th className="px-3 py-3 text-right">Points</th>
     <th className="px-3 py-3 text-right">Mapped SAGI calls</th>
     {manager&&<th className="px-3 py-3 text-right">Inspect</th>}
    </tr></thead>
    <tbody className="divide-y divide-slate-100">{d.team.members.map(m=><tr key={m.memberId}>
     <td className="py-3.5 pr-4 font-semibold text-slate-700">{m.name}</td>
     <td className="px-3 py-3.5 text-right">{m.verifiedQbos}</td>
     <td className="px-3 py-3.5 text-right text-indigo-700">{m.productionPoints}</td>
     <td className="px-3 py-3.5 text-right">{m.linkedSagiOutboundCalls===null?'Restricted':f(m.linkedSagiOutboundCalls)}</td>
     {manager&&<td className="px-3 py-3.5 text-right"><button type="button" onClick={()=>onSelect(m.memberId)} className="rounded-lg border border-indigo-200 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-50">Profile</button></td>}
    </tr>)}</tbody>
   </table>
   {!d.team.members.length&&<p className="py-6 text-center text-xs text-slate-500">No verified production attributed to this scope in the selected season.</p>}
  </div>
  {d.subject.role==='TL'&&<div className="mt-5 rounded-xl border border-amber-100 bg-amber-50 p-4">
   <p className="text-xs font-semibold text-amber-900">Department efficiency and workload imbalance — not certified</p>
   <p className="mt-1 text-[11px] leading-5 text-amber-800">Complete verified staffing and approved workday denominators are required before per-person call rates, utilization, workload imbalance or production-risk conclusions can be published.</p>
  </div>}
  {d.subject.role==='TL'&&<div className="mt-6 border-t border-slate-100 pt-5">
   <h3 className="text-xs font-semibold text-slate-700">ATL Constructor comparison</h3>
   <div className="mt-4 space-y-3">{d.team.constructors.map(c=><div className="flex items-center justify-between gap-4 text-xs" key={c.memberId}><span>{c.name} · rank #{c.rank||'—'}</span><strong className="text-indigo-700">{c.productionPoints} pts</strong></div>)}</div>
   {!d.team.constructors.length&&<p className="mt-3 text-xs text-slate-500">No historically verified Constructor scores yet.</p>}
  </div>}
 </section>
}
const diagnoses:Record<string,string>={
 REVIEW_SAGI_OUTCOME_COVERAGE:'Review how dispositions are recorded; unknown outcomes affect confidence in calling trends.',
 VERIFY_SAGI_IDENTITY_LINKS:'Verify workspace-specific SAGI employee links before interpreting low mapped activity.',
 REVIEW_VERIFIED_TARGET_PACE:'Discuss approved-target pacing and capacity using evidence, not an employee judgement.'
}
export function ChampionshipPerformancePage(){
 const [month,setMonth]=useState(chicagoMonth)
 const [member,setMember]=useState<string|null>(null)
 const [revision,setRevision]=useState(0)
 const [status,setStatus]=useState<State>('loading')
 const [data,setData]=useState<Data|null>(null)
 const opts=useMemo(months,[])
 useEffect(()=>{
  const ctrl=new AbortController()
  setStatus('loading');setData(null)
  const p=new URLSearchParams({month})
  if(member)p.set('member',member)
  void fetch('/api/lynx-auth/championship/performance?'+p.toString(),{
   credentials:'same-origin',cache:'no-store',signal:ctrl.signal
  }).then(async r=>{
   if(ctrl.signal.aborted)return
   if(r.status===404){setStatus('disabled');return}
   if(r.status===401){setStatus('login');return}
   if(r.status===403){setStatus('denied');return}
   if(!r.ok){setStatus('unavailable');return}
   const raw:unknown=await r.json()
   const v=raw as Partial<Data>|null
   if(!v||v.ok!==true||v.schema!=='CHUCK_CHAMPIONSHIP_PERFORMANCE/v1'||
    v.readOnly!==true||v.month!==month||!v.production||!v.team||!v.intake||!v.sagi){
    setStatus('unavailable');return
   }
   setData(v as Data);setStatus('ready')
  }).catch(()=>{if(!ctrl.signal.aborted)setStatus('unavailable')})
  return ()=>ctrl.abort()
 },[month,member,revision])
 const msg=status==='disabled'?'Performance Intelligence has not been enabled for verified employees.':
  status==='login'?'Sign in with CHUCK Slack OTP to view performance intelligence.':
  status==='denied'?'The selected member or organization reporting scope is not verified.':
  'The verified performance source is unavailable. No sample data is displayed.'
 return <main className="min-h-dvh bg-[#f6f8fc] px-4 py-8 text-[#23324c] sm:px-8">
  <div className="mx-auto max-w-[1390px]">
   <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
    <Link to="/Championship" className="inline-flex items-center gap-2 text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4"/>Championship</Link>
    <Link to="/Insights" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-700">Existing QBO Insights <ArrowRight className="h-4 w-4"/></Link>
   </nav>
   <header className="relative overflow-hidden rounded-[28px] bg-[#172642] px-6 py-8 text-white sm:px-9">
    <div className="pointer-events-none absolute -right-14 -top-16 h-60 w-60 rounded-full border border-white/10"/>
    <div className="relative flex flex-wrap items-end justify-between gap-6">
     <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-300">CHUCK · OPERATIONAL INTELLIGENCE</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[38px]">Performance & SAGI</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[#c8d2e7]">Verified QBO production, reviewed targets, source-quality coverage and role-scoped calling diagnostics.</p>
      {data&&<p className="mt-4 text-xs text-indigo-200">Verified {data.subject.role} reporting scope · {data.visibility.replaceAll('_',' ').toLowerCase()}{data.selectedMemberName?' · '+data.selectedMemberName:''}</p>}
     </div>
     <div className="flex items-end gap-3"><label className="text-[11px] font-semibold text-[#c6d5f4]">Reporting month
      <select aria-label="Reporting month" className="mt-2 block min-w-[175px] rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-[#1f2c47]"
       value={month} onChange={e=>{if(opts.includes(e.target.value)){setMonth(e.target.value);setMember(null)}}}>
       {opts.map(x=><option key={x} value={x}>{monthLabel(x)}</option>)}
      </select></label>
      <button type="button" onClick={()=>setRevision(x=>x+1)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"><RefreshCw className="h-4 w-4"/>Refresh</button>
     </div>
    </div>
   </header>
   {status==='loading'&&<div role="status" className={box+' mt-6 flex items-center gap-3 text-sm'}><Clock3 className="h-5 w-5 animate-pulse text-indigo-600"/>Checking signed event evidence and scoped permissions…</div>}
   {status!=='loading'&&status!=='ready'&&<section role="alert" className={box+' mt-6'}>
    <div className="flex gap-3"><LockKeyhole className="h-6 w-6 shrink-0 text-amber-600"/>
     <div><h2 className="text-base font-semibold">Verified intelligence unavailable</h2><p className="mt-2 text-sm leading-6 text-slate-600">{msg}</p>
      {member&&<button type="button" onClick={()=>setMember(null)} className="mt-4 text-xs font-semibold text-indigo-700 hover:underline">Return to authorized team view</button>}</div></div>
   </section>}
   {status==='ready'&&data&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
     <p className="flex items-center gap-2">{data.sourceIntegrity.official?<CheckCircle2 className="h-4 w-4 text-emerald-600"/>:<ShieldAlert className="h-4 w-4 text-amber-600"/>}
      <strong className="text-slate-800">{data.sourceIntegrity.official?'Certified season':'Provisional production'}</strong> · Verified ledger only</p>
     <span><CalendarDays className="mr-1 inline h-4 w-4"/>QBO calendar: America/Chicago</span>
    </div>
    {member&&<button type="button" onClick={()=>setMember(null)} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">Clear individual filter <ArrowLeft className="h-3.5 w-3.5"/></button>}
    <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Verified performance metrics">
     <Metric icon={Target} label="Verified QBOs" amount={f(data.production.verifiedQbos)} detail="Immutable signed Driver production events"/>
     <Metric icon={BarChart3} label="Driver production points" amount={f(data.production.productionPoints)} detail="10 points per eligible QBO"/>
     <Metric icon={CalendarDays} label="Productive QBO days" amount={f(data.production.productiveDays)} detail="Distinct Chicago dates with at least one net qualifying QBO"/>
     <Metric icon={Gauge} label="Remaining approved target" amount={f(data.production.target?.remainingQbos)} detail="Not calculated without verified target, person and current roster"/>
    </section>
    <section className="mt-6 grid gap-5 xl:grid-cols-2"><QboChart d={data}/><Mix d={data}/></section>
    <section className="mt-6 grid gap-5 xl:grid-cols-2"><Quality d={data}/><Team d={data} onSelect={setMember}/></section>
    <section className="mt-6 grid gap-5 xl:grid-cols-2"><SagiPanel d={data}/></section>
    <div className="mt-6"><Parallel d={data}/></div>
    <section className={box+' mt-6'}>
     <h2 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-5 w-5 text-indigo-600"/>Data quality & coaching investigation prompts</h2>
     <p className="mt-2 text-xs text-slate-500">Diagnostics are evidence-backed investigation prompts, not automated employee performance judgements.</p>
     {data.diagnostics.length?<div className="mt-4 space-y-3">{data.diagnostics.map(d=><div key={d.code} className="rounded-xl bg-[#f8f9fd] p-4 text-xs">
      <strong className="text-indigo-700">{d.code.replaceAll('_',' ')}</strong>
      <p className="mt-1 leading-5 text-slate-600">{diagnoses[d.code]||'Review evidence coverage before making a decision.'}</p>
     </div>)}</div>:<p className="mt-5 text-xs text-slate-500">No evidence-qualified diagnostics for this scoped, current source view.</p>}
     <p className="mt-5 border-t border-slate-100 pt-4 text-[11px] leading-5 text-slate-500">Attendance show rate, call-to-QBO conversion and individual employee calling judgements are not published without independently verified denominators, linkages and authority. Historical rosters and incomplete employee mappings are never silently inferred.</p>
    </section>
    <footer className="mt-7 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
     <span>CHUCK Championship Step 07 · Role-scoped read-only intelligence</span>
     <span>As of: {data.generatedAtUtc?new Date(data.generatedAtUtc).toLocaleString('en-US'):'Unavailable'}</span>
    </footer>
   </>}
  </div>
 </main>
}
