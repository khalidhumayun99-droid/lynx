import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,BarChart3,CalendarDays,CheckCircle2,ChevronRight,
 Clock3,FileCheck2,Link2,LockKeyhole,RefreshCw,Search,
 ShieldAlert,ShieldCheck,Target,TrendingUp,UsersRound} from 'lucide-react'

type Mix={Meeting:number;NDA:number;RFQ:number}
type Account={account:string;verifiedQbos:number;mix:Mix;rawSourceRows:number;lastVerifiedDate:string|null;ownerLine:string}
type Day={day:string;verifiedQbos:number;cumulativeVerifiedQbos:number}
type Contributor={memberId:string;name:string;verifiedQbos:number}
type Meeting={achievementDate:string;kind:'Meeting';company:string;prospect:string;source:string;status:string}
type Repeat={kind:string;label:string;recordCount:number;classification:string}
type Opportunity={status:string;verifiedLinkedOpportunities:number|null;meetingToNda:number|null;ndaToRfq:number|null;completeMeetingNdaRfq:number|null;conversionRate:null;examples:{label:string;verifiedStageCount:number;stages:string[];earliestEvidenceDate:string|null}[]}
type Inactivity={status:string;thresholdDays:number|null;daysSinceVerifiedQbo:number|null;lastVerifiedDate:string|null;alert:boolean}
type View={ok:true;readOnly:true;schema:'CHUCK_CLIENT360/v1';month:string;generatedAtUtc:string|null;visibility:string
 subject:{memberId:string;role:string;administrativeRole:string}
 selectedAccount:string|null;accounts:Account[]
 summary:{verifiedQbos:number;mix:Mix;status:string;authorizedAccountCount:number;signedLedgerReconciled:true}
 daily:Day[];momentum:{status:string;last7:number|null;previous7:number|null;delta:number|null}
 contributors:Contributor[];meetings:Meeting[];repeats:{status:string;candidates:Repeat[];automaticallyDuplicate:false}
 opportunity:Opportunity;inactivity:Inactivity
 sourceCoverage:{freshness:string;lastSuccessfulQfrRefresh:string|null;rawUnmatchedAliases:number|null;missingSignedSourceLinks:number|null}
 issues:{code:string}[]
}
type Status='loading'|'ready'|'disabled'|'login'|'denied'|'unavailable'
const card='rounded-[22px] border border-[#e4e9f2] bg-white p-5 shadow-[0_10px_32px_rgba(23,38,74,.04)]'
const fmt=(n:number|null|undefined)=>n===null||n===undefined?'Unverified':n.toLocaleString('en-US')
function chicagoMonth(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(new Date())
 const part=(name:string)=>parts.find(x=>x.type===name)?.value||''
 const out=part('year')+'-'+part('month')
 return out<'2026-11'?'2026-11':out
}
function monthList(){
 const current=chicagoMonth(),[y,m]=current.split('-').map(Number)
 const out:string[]=[]
 for(let i=0;i<14;i++){
  const value=new Date(Date.UTC(y,m-1-i,1)).toISOString().slice(0,7)
  if(value<'2026-11')break
  out.push(value)
 }
 return out
}
const dayLabel=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})
const monthLabel=(m:string)=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',year:'numeric'})
function Stat({title,value,detail}:{title:string;value:string;detail:string}){
 return <article className={card}>
  <p className="text-xs text-slate-500">{title}</p>
  <strong className="mt-3 block text-3xl tracking-tight text-[#1b2a49]">{value}</strong>
  <p className="mt-2 text-[11px] leading-5 text-slate-500">{detail}</p>
 </article>
}
function AccountTable({data,onSelect}:{data:View;onSelect:(x:string)=>void}){
 return <section className={card}>
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="flex items-center gap-2 text-base font-semibold"><UsersRound className="h-4 w-4 text-indigo-700"/>Authorized client accounts</h2>
    <p className="mt-1 text-xs text-slate-500">Current verified assignment determines access. Historical ownership is not inferred.</p></div>
   <span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">{data.accounts.length} accessible</span>
  </div>
  <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[510px] text-left text-xs">
   <thead className="border-b border-slate-100 bg-slate-50/50 text-[10px] uppercase tracking-wide text-slate-500">
    <tr><th className="px-3 py-3">Client</th><th className="px-3 py-3 text-right">Verified QBO</th><th className="px-3 py-3 text-right">Raw source rows</th><th className="px-3 py-3 text-right">Review</th></tr></thead>
   <tbody className="divide-y divide-slate-100">{data.accounts.map(a=><tr key={a.account}>
    <td className="max-w-[230px] truncate px-3 py-3.5 font-semibold text-[#263551]">{a.account}</td>
    <td className="px-3 py-3.5 text-right font-semibold text-indigo-700">{fmt(a.verifiedQbos)}</td>
    <td className="px-3 py-3.5 text-right text-slate-600">{fmt(a.rawSourceRows)}</td>
    <td className="px-3 py-3.5 text-right"><button type="button" onClick={()=>onSelect(a.account)}
     className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-50">
      Client 360 <ChevronRight className="h-3.5 w-3.5"/></button></td></tr>)}</tbody>
  </table></div>
  {!data.accounts.length&&<p className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-900">No active account assignment is verified for your current organizational identity. A COE/APM/PM title does not grant organization-wide client access.</p>}
  <p className="mt-4 text-[11px] text-slate-500">Raw QBO source rows are not automatically scored, approved or attributable to an opportunity. Zero verified QBOs may reflect an unopened season or unresolved scoring evidence.</p>
 </section>
}
function DailyChart({data}:{data:View}){
 const daily=data.daily,max=Math.max(1,...daily.map(d=>d.verifiedQbos))
 return <section className={card}>
  <h2 className="flex items-center gap-2 text-sm font-semibold"><BarChart3 className="h-4 w-4 text-indigo-700"/>Verified production by day</h2>
  <p className="mt-1 text-xs text-slate-500">Chicago Championship achievement dates; source-qualified unique events</p>
  <div className="mt-7 flex h-36 items-end justify-between gap-[3px] border-b border-slate-100">
   {daily.map(d=><span key={d.day} title={d.day+': '+d.verifiedQbos+' verified QBOs'}
    className="flex-1 rounded-t-sm bg-indigo-600"
    style={{height:(d.verifiedQbos/max*100)+'%'}}/>)}
  </div>
  <div className="mt-2 flex justify-between text-[10px] text-slate-400"><span>{dayLabel(daily[0].day)}</span><span>{dayLabel(daily[daily.length-1].day)}</span></div>
  <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
   <strong>Observed momentum</strong>
   {data.momentum.status==='OBSERVED_CALENDAR_DAYS'?<p className="mt-2">Previous seven days: <b>{data.momentum.previous7}</b> · Latest seven days: <b>{data.momentum.last7}</b> · Change: <b>{data.momentum.delta}</b></p>:
   <p className="mt-2">Two complete seven-day observation windows are not available. No working-day forecast is inferred.</p>}
  </div>
 </section>
}
function OpportunityPanel({v}:{v:View}){
 const x=v.opportunity
 return <section className={card}>
  <div className="flex items-center gap-2"><Link2 className="h-4 w-4 text-indigo-700"/><h2 className="text-sm font-semibold">Verified opportunity progression</h2></div>
  <p className="mt-2 text-xs leading-5 text-slate-500">Only independently reviewed links between scored source events. Same client, company or prospect does not establish opportunity progression.</p>
  <div className="mt-5 grid grid-cols-2 gap-3">
   {[['Reviewed opportunities',x.verifiedLinkedOpportunities],
     ['Meeting → NDA',x.meetingToNda],['NDA → RFQ',x.ndaToRfq],
     ['Meeting → NDA → RFQ',x.completeMeetingNdaRfq]].map(([label,n])=><div key={label} className="rounded-xl bg-slate-50 p-3">
    <p className="text-[11px] text-slate-500">{label}</p><strong className="mt-2 block text-xl">{fmt(n as number|null)}</strong></div>)}
  </div>
  <p className="mt-4 text-[11px] leading-5 text-amber-800">Conversion rate: **not certified**. These are evidence-linked milestones, not a percentage of meetings converted to RFQs.</p>
  {x.examples.length>0&&<div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
   {x.examples.map(e=><div className="flex flex-wrap justify-between gap-2 text-xs" key={e.label}><span className="font-semibold">{e.label}</span><span className="text-slate-500">{e.stages.join(' · ')} · {e.earliestEvidenceDate?dayLabel(e.earliestEvidenceDate):'Date unverified'}</span></div>)}
  </div>}
  {x.status==='NO_VERIFIED_LINKAGE'&&<p className="mt-4 text-xs text-slate-500">No reviewed relationships have been entered yet. This does not mean opportunities did not progress.</p>}
 </section>
}
function RecurrencePanel({v}:{v:View}){
 const c=v.repeats.candidates
 return <section className={card}>
  <h2 className="flex items-center gap-2 text-sm font-semibold"><Search className="h-4 w-4 text-indigo-700"/>Recurring record review</h2>
  <p className="mt-2 text-xs leading-5 text-slate-500">Exact company labels or exact prospect-email keys occurring in two or more independently scored records. Each item needs review before being described as a repeat pitch or duplicate.</p>
  {c.length?<div className="mt-5 divide-y divide-slate-100">{c.map((r,i)=><div className="flex items-start justify-between gap-4 py-3 text-xs" key={r.kind+':'+i}>
   <div><strong className="text-[#273551]">{r.label}</strong><p className="mt-1 text-slate-500">{r.kind==='COMPANY_EXACT'?'Same normalized company label':'Same exact prospect email, masked in UI'}</p></div>
   <span className="rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">{r.recordCount} records · review</span>
  </div>)}</div>:<p className="mt-5 text-xs text-slate-500">No exact recurring-record signals within the verified selection. This is not evidence that all outreach was unique.</p>}
 </section>
}
function MeetingList({v}:{v:View}){
 return <section className={card}>
  <h2 className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-indigo-700"/>Verified meeting achievements</h2>
  <p className="mt-1 text-xs text-slate-500">Authorized client only · approved QBO is not attendance confirmation</p>
  {v.meetings.length?<div className="mt-5 overflow-x-auto"><table className="w-full min-w-[440px] text-left text-xs">
   <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-500"><tr><th className="py-2">Date</th><th className="px-3 py-2">Prospect</th><th className="px-3 py-2">Company</th><th className="px-3 py-2">Evidence</th></tr></thead>
   <tbody className="divide-y divide-slate-100">{v.meetings.map((m,i)=><tr key={m.achievementDate+':'+i}>
    <td className="py-3">{dayLabel(m.achievementDate)}</td><td className="px-3 py-3">{m.prospect||'Not recorded'}</td>
    <td className="px-3 py-3">{m.company||'Not recorded'}</td><td className="px-3 py-3 text-indigo-700">Verified QBO</td></tr>)}</tbody>
  </table></div>:<p className="mt-5 text-xs text-slate-500">No independently verified Meeting QBOs for the selected account and month.</p>}
 </section>
}
function InactivityPanel({v}:{v:View}){
 const x=v.inactivity
 return <section className={card}>
  <h2 className="flex items-center gap-2 text-sm font-semibold"><Clock3 className="h-4 w-4 text-indigo-700"/>Account inactivity & evidence controls</h2>
  <p className="mt-2 text-xs text-slate-500">Calendar-day inactivity is evaluated only after an explicitly approved threshold and a verified historical activity baseline.</p>
  <div className="mt-5 grid grid-cols-2 gap-3">
   <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Approved threshold</p><strong className="mt-2 block text-lg">{x.thresholdDays===null?'Not configured':x.thresholdDays+' days'}</strong></div>
   <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Verified inactivity age</p><strong className="mt-2 block text-lg">{x.daysSinceVerifiedQbo===null?'Unknown':x.daysSinceVerifiedQbo+' days'}</strong></div>
  </div>
  <p className={'mt-4 rounded-xl p-3 text-xs leading-5 '+(x.alert?'bg-amber-50 text-amber-900':'bg-indigo-50/60 text-slate-600')}>
   {x.alert?'Reviewed threshold reached. Investigate the account and plan follow-up; this is not an employee performance verdict.':
    x.status==='THRESHOLD_NOT_APPROVED'?'No approved inactivity rule exists. Alerts are intentionally withheld.':
    x.status==='NO_VERIFIED_ACTIVITY_BASELINE'?'A verified history is required before determining inactivity.':
    'No approved inactivity exception has been detected.'}
  </p>
 </section>
}
export function Client360Page(){
 const [month,setMonth]=useState(chicagoMonth)
 const [account,setAccount]=useState<string|null>(null)
 const [revision,setRevision]=useState(0)
 const [state,setState]=useState<Status>('loading')
 const [data,setData]=useState<View|null>(null)
 const months=useMemo(monthList,[])
 useEffect(()=>{
  const ctrl=new AbortController()
  setState('loading');setData(null)
  const q=new URLSearchParams({month})
  if(account)q.set('account',account)
  void fetch('/api/lynx-auth/championship/client360?'+q.toString(),{
   credentials:'same-origin',cache:'no-store',signal:ctrl.signal
  }).then(async r=>{
   if(ctrl.signal.aborted)return
   if(r.status===404){setState('disabled');return}
   if(r.status===401){setState('login');return}
   if(r.status===403){setState('denied');return}
   if(!r.ok){setState('unavailable');return}
   const raw:unknown=await r.json()
   const v=raw as Partial<View>|null
   if(!v||v.ok!==true||v.readOnly!==true||v.schema!=='CHUCK_CLIENT360/v1'||
      v.month!==month||v.selectedAccount!==account||!v.accounts||
      !Array.isArray(v.daily)||!v.summary||!v.opportunity){
    setState('unavailable');return
   }
   setData(v as View);setState('ready')
  }).catch(()=>{if(!ctrl.signal.aborted)setState('unavailable')})
  return ()=>ctrl.abort()
 },[month,account,revision])
 const message=state==='disabled'?'Client 360 is installed but not released for employee access.':
  state==='login'?'Sign in with your verified CHUCK Slack OTP identity.':
  state==='denied'?'This account is not in your verified COE/APM/PM reporting scope, or your role has not been onboarded.':
  'The signed ledger or account evidence could not be read safely. No synthetic results are displayed.'
 return <main className="min-h-dvh bg-[#f6f8fc] px-4 py-8 text-[#26354c] sm:px-8">
  <div className="mx-auto max-w-[1390px]">
   <nav className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
    <Link to="/COEOps" className="inline-flex items-center gap-2 text-indigo-700 hover:underline"><ArrowLeft className="h-4 w-4"/>Operations workspace</Link>
    <Link to="/Insights/clients" className="text-slate-500 hover:text-indigo-700">Legacy client insights</Link>
   </nav>
   <header className="overflow-hidden rounded-[28px] bg-[#16243f] px-6 py-8 text-white sm:px-9">
    <div className="flex flex-wrap items-end justify-between gap-5">
     <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-300">CHUCK · PERMISSIONED CLIENT INTELLIGENCE</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[38px]">Client 360</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[#c5d1e9]">Verified account production, contributor evidence, opportunity linkage and operational review.</p>
      {data&&<p className="mt-4 text-xs text-indigo-200">{data.subject.role} · {data.visibility.replaceAll('_',' ').toLowerCase()} · Read-only</p>}
     </div>
     <div className="flex flex-wrap items-end gap-3"><label className="text-[11px] font-semibold text-indigo-200">Reporting month
      <select aria-label="Client reporting month" value={month} onChange={e=>{
       if(months.includes(e.target.value)){setMonth(e.target.value);setAccount(null)}
      }} className="mt-2 block min-w-[170px] rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold text-[#22314d]">
       {months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}
      </select></label>
      <button type="button" onClick={()=>setRevision(x=>x+1)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold hover:bg-white/10">
       <RefreshCw className="h-4 w-4"/>Refresh</button></div>
    </div>
   </header>
   {state==='loading'&&<section role="status" className={card+' mt-6 flex items-center gap-3 text-sm text-slate-600'}><Clock3 className="h-5 w-5 animate-pulse text-indigo-600"/>Verifying account ownership and ledger evidence…</section>}
   {state!=='loading'&&state!=='ready'&&<section role="alert" className={card+' mt-6 flex gap-4'}>
    <LockKeyhole className="h-6 w-6 shrink-0 text-amber-700"/><div><h2 className="text-base font-semibold">Client 360 is not available for this session</h2><p className="mt-2 text-sm text-slate-600">{message}</p>
     {account&&<button type="button" onClick={()=>setAccount(null)} className="mt-3 text-xs font-semibold text-indigo-700 hover:underline">Return to authorized accounts</button>}</div>
   </section>}
   {state==='ready'&&data&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs">
     <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-700"/>
      <strong>Signed account ledger reconciled</strong><span className="text-slate-500">· {data.summary.status.replaceAll('_',' ').toLowerCase()}</span></p>
     <span className={data.sourceCoverage.freshness==='FRESH'?'text-emerald-700':'text-amber-800'}>
      QFR source: {data.sourceCoverage.freshness==='FRESH'?'Fresh':'Stale or not certified'}</span>
    </div>
    <div className="mt-5 flex flex-wrap items-end gap-3">
     <label className="text-xs font-semibold text-slate-700">Client account
      <select aria-label="Authorized client account" value={account||''} onChange={e=>setAccount(e.target.value||null)}
       className="mt-1.5 block min-w-[240px] max-w-[360px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
       <option value="">All authorized accounts</option>
       {data.accounts.map(a=><option key={a.account} value={a.account}>{a.account}</option>)}
      </select></label>
     {account&&<button type="button" onClick={()=>setAccount(null)}
      className="rounded-lg border border-indigo-200 px-4 py-2.5 text-xs font-semibold text-indigo-700">Clear filter</button>}
    </div>
    <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
     <Stat title="Verified client QBOs" value={fmt(data.summary.verifiedQbos)} detail="Only active eligible signed QBO awards"/>
     <Stat title="Approved Meetings" value={fmt(data.summary.mix.Meeting)} detail="Not a completed-meeting or show-rate claim"/>
     <Stat title="Verified NDAs + RFQs" value={fmt(data.summary.mix.NDA+data.summary.mix.RFQ)}
      detail={data.summary.mix.NDA+' NDA · '+data.summary.mix.RFQ+' RFQ'}/>
     <Stat title="Authorized client accounts" value={fmt(data.summary.authorizedAccountCount)} detail="Current owner mapping and verified hierarchy only"/>
    </section>
    {data.summary.status==='NO_VERIFIED_LEDGER_AWARDS'&&<div role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
     No signed Championship QBOs are available for this view. Raw source rows are not substitutes for verified production, and a zero score is not an inactivity or client-quality verdict.
    </div>}
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.1fr_.9fr]"><DailyChart data={data}/><AccountTable data={data} onSelect={setAccount}/></div>
    <section className={card+' mt-6'}>
     <h2 className="text-sm font-semibold">Authorized QBO contributors</h2>
     <p className="mt-1 text-xs text-slate-500">People attributed to this client's signed QBO achievements, not company performance ratings</p>
     <div className="mt-4 flex flex-wrap gap-2">{data.contributors.length?data.contributors.map(x=>
      <span key={x.memberId} className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800">{x.name} · {x.verifiedQbos} QBOs</span>):
      <span className="text-xs text-slate-500">No verified contributors in this period</span>}</div>
    </section>
    {account&&<>
     <div className="mt-6 grid gap-5 xl:grid-cols-2"><OpportunityPanel v={data}/><InactivityPanel v={data}/></div>
     <div className="mt-6 grid gap-5 xl:grid-cols-2"><RecurrencePanel v={data}/><MeetingList v={data}/></div>
    </>}
    <section className={card+' mt-6'}>
     <div className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-indigo-700"/><h2 className="text-sm font-semibold">Source coverage & execution review</h2></div>
     <p className="mt-2 text-xs text-slate-500">Only independently documented exceptions produce signals. Unknown aliases and missing relationships remain visible without automatic QBO attribution.</p>
     <div className="mt-4 flex flex-wrap gap-3">
      {data.issues.length?data.issues.map(e=><span key={e.code} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{e.code.replaceAll('_',' ')}</span>):
       <p className="text-xs text-slate-500">No separately qualified issue signals for the selected scope.</p>}
     </div>
     {data.sourceCoverage.rawUnmatchedAliases!==null&&<p className="mt-4 text-xs text-slate-600">Organization-wide unmatched source account rows (Admin-only): <strong>{data.sourceCoverage.rawUnmatchedAliases}</strong>. They are not assigned to clients without evidence.</p>}
     <p className="mt-5 border-t border-slate-100 pt-4 text-[11px] leading-5 text-slate-500">
      Meeting → NDA → RFQ is never inferred by dates or shared company labels. Repeated prospect/company records require deduplication review. No QBO awards, source approvals, account mappings or employee roles can be edited from Client 360.</p>
    </section>
    <footer className="mt-7 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
     <span>CHUCK Client 360 · Source-verified account intelligence · Read-only</span>
     <span>{data.generatedAtUtc?new Date(data.generatedAtUtc).toLocaleString('en-US'):'Freshness unavailable'}</span>
    </footer>
   </>}
  </div>
 </main>
}
