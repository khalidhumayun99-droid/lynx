import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,ArrowRight,BarChart3,CalendarDays,CheckCircle2,
 ClipboardCheck,Clock3,FileCheck2,LockKeyhole,RefreshCw,ShieldAlert,
 ShieldCheck,Target,UsersRound} from 'lucide-react'

type Owner={memberId:string;name:string}
type Scope={kind:'ATL'|'TL'|'CLIENT';ref:string;label:string;ownerOptions:Owner[]}
type Stage='DETECTED'|'REVIEWED'|'ASSIGNED'|'ACTIONED'|'RESOLVED'
type Kind='TARGET_PACE'|'SAGI_EVIDENCE'|'CLIENT_COVERAGE'|'MEETING_EXECUTION'|'DATA_RECONCILIATION'|'COACHING_PLAN'|'OTHER'
type Priority='LOW'|'MEDIUM'|'HIGH'|'CRITICAL'
type Entry={eventId:string;stage:Stage;actorMemberId:string;priority:Priority;observation:string
 stepEvidenceRef:string;afterEvidenceRef:string|null;ownerMemberId:string|null;dueOn:string|null;atUtc:string}
type Case={caseId:string;eventId:string;stage:Stage;scopeKind:Scope['kind'];scopeRef:string;category:Kind
 priority:Priority;observation:string;sourceEvidenceRef:string;stepEvidenceRef:string
 afterEvidenceRef:string|null;ownerMemberId:string|null;dueOn:string|null
 createdAtUtc:string;updatedAtUtc:string;history:Entry[]}
type ManagerSource={status:string;verifiedQbos:number|null;productiveDays:number|null
 target:{targetQbos:number|null;remainingQbos:number|null;forecastStatus:string}|null
 sagi:{status:string;outboundCalls:number|null;unknownDispositionCalls:number|null}|null
 atlComparison:{memberId:string;verifiedQbos:number|null;productionPoints:number|null}[]
 pacing:{status:string;last7Qbos:number|null;previous7Qbos:number|null}|null
 diagnostics:{code:string;interpretation:string}[]}
type ClientSource={status:string;verifiedQbos:number|null;authorizedAccounts:number|null
 issues:{code:string}[]}
type View={ok:true;schema:'CHUCK_OPS_CONTROL/v1';readOnly:true;month:string
 generatedAtUtc:string;timeZone:'America/Chicago'
 subject:{memberId:string;role:string;administrativeRole:string};visibility:string
 sourceIntegrity:{historicalAttribution:string;sourceAvailability:{
 manager:ManagerSource;client:ClientSource}}
 operations:{writeEnabled:boolean;scopeCount:number;scopes:Scope[];cases:Case[]
 queueMayRequirePagination:boolean;counts:{detected:number;reviewed:number;assigned:number;actioned:number
 resolved:number;open:number;overdue:number}}
}
type LoadState='loading'|'ready'|'disabled'|'login'|'denied'|'unavailable'
const STAGES:Stage[]=['DETECTED','REVIEWED','ASSIGNED','ACTIONED','RESOLVED']
const CATEGORIES:[Kind,string][]=[
 ['TARGET_PACE','Verified target pace'],['SAGI_EVIDENCE','SAGI evidence coverage'],
 ['CLIENT_COVERAGE','Client coverage'],['MEETING_EXECUTION','Meeting execution'],
 ['DATA_RECONCILIATION','Source reconciliation'],['COACHING_PLAN','Coaching plan'],['OTHER','Other evidence review']
]
const PRIORITIES:Priority[]=['LOW','MEDIUM','HIGH','CRITICAL']
const card='rounded-[22px] border border-[#e3e9f2] bg-white p-5 shadow-[0_8px_26px_rgba(20,35,68,.04)]'
const pretty=(s:string)=>s.replaceAll('_',' ').toLowerCase()
const display=(n:number|null|undefined)=>n===null||n===undefined?'Unverified':n.toLocaleString('en-US')
function chicagoMonth(){
 const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(new Date())
 const part=(k:string)=>p.find(x=>x.type===k)?.value||''
 const m=part('year')+'-'+part('month')
 return m<'2026-11'?'2026-11':m
}
function chicagoDay(){
 const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 const part=(k:string)=>p.find(x=>x.type===k)?.value||''
 return part('year')+'-'+part('month')+'-'+part('day')
}
const dateText=(s:string)=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{
 timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const timeText=(s:string)=>new Date(s).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})
const scopeKey=(s:Scope)=>s.kind+':'+s.ref
function Kpi({title,value,footnote}:{title:string;value:string;footnote:string}){
 return <section className={card}>
  <p className="text-xs text-slate-500">{title}</p>
  <strong className="mt-3 block text-3xl tracking-tight text-[#1b2945]">{value}</strong>
  <p className="mt-2 text-[11px] leading-5 text-slate-500">{footnote}</p>
 </section>
}
function Progress({stage}:{stage:Stage}){
 const index=STAGES.indexOf(stage)
 return <ol className="mt-4 grid grid-cols-5 gap-1" aria-label="Intervention lifecycle">
  {STAGES.map((s,i)=><li key={s} title={s} className={'rounded-lg py-2 text-center text-[9px] font-bold tracking-wide '+
   (i<=index?'bg-indigo-600 text-white':'bg-slate-100 text-slate-400')}>
   {s==='DETECTED'?'Detect':s==='REVIEWED'?'Review':s==='ASSIGNED'?'Assign':s==='ACTIONED'?'Act':'Resolve'}</li>)}
 </ol>
}
function SourcePanel({data}:{data:View}){
 const manager=data.sourceIntegrity.sourceAvailability.manager
 const client=data.sourceIntegrity.sourceAvailability.client
 const managerReady=manager.status==='VERIFIED_SCOPED_CHAMPIONSHIP_EVIDENCE'
 const clientReady=client.status==='VERIFIED_SCOPED_CLIENT_360'
 return <section className="mt-6 grid gap-5 lg:grid-cols-2">
  <article className={card}>
   <h2 className="flex items-center gap-2 text-sm font-semibold"><BarChart3 className="h-4 w-4 text-indigo-700"/>Team Principal · Performance Intelligence</h2>
   <p className="mt-2 text-xs text-slate-500">Scoped Step 05/07 production, targets and SAGI diagnostics. Unreleased sources do not become zero activity.</p>
   {managerReady?<div className="mt-5 grid grid-cols-2 gap-3">
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Verified QBOs</span><strong className="mt-2 block text-2xl">{display(manager.verifiedQbos)}</strong></div>
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Approved target gap</span><strong className="mt-2 block text-2xl">{display(manager.target?.remainingQbos)}</strong></div>
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Mapped SAGI calls</span><strong className="mt-2 block text-2xl">{display(manager.sagi?.outboundCalls)}</strong></div>
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Unknown call outcomes</span><strong className="mt-2 block text-2xl">{display(manager.sagi?.unknownDispositionCalls)}</strong></div>
    <p className="col-span-2 text-[11px] text-slate-500">Forecast: {manager.target?.forecastStatus||'Unverified'} · SAGI call-to-QBO conversion is not inferred.</p>
    {manager.atlComparison.length>0&&<div className="col-span-2 border-t border-slate-100 pt-3">
     <p className="mb-2 text-xs font-semibold">Verified constructor comparison</p>
     {manager.atlComparison.map(s=><div key={s.memberId} className="flex justify-between py-1 text-xs">
      <span className="text-slate-500">{s.memberId}</span><strong>{display(s.verifiedQbos)} verified</strong></div>)}</div>}
    {manager.diagnostics.length>0&&<div className="col-span-2 border-t border-slate-100 pt-3">
     <p className="text-xs font-semibold">Investigation prompts · no automatic cases</p>
     {manager.diagnostics.map(d=><p className="mt-2 text-xs leading-5 text-slate-600" key={d.code}>{d.interpretation}</p>)}</div>}
   </div>:<p role="status" className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-800">Step 07 evidence is not released or cannot be certified. Team, employee quality and forecast judgments are withheld.</p>}
   <Link to="/Performance" className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">Open authorized Performance <ArrowRight className="h-3.5 w-3.5"/></Link>
  </article>
  <article className={card}>
   <h2 className="flex items-center gap-2 text-sm font-semibold"><UsersRound className="h-4 w-4 text-indigo-700"/>COO · Client execution and coverage</h2>
   <p className="mt-2 text-xs text-slate-500">Uses authorized current account mappings and signed Step 08 Client 360 data. No inferred Meeting → NDA → RFQ conversion.</p>
   {clientReady?<div className="mt-5 grid grid-cols-2 gap-3">
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Verified client QBOs</span><strong className="mt-2 block text-2xl">{display(client.verifiedQbos)}</strong></div>
    <div className="rounded-xl bg-slate-50 p-3"><span className="text-[11px] text-slate-500">Authorized accounts</span><strong className="mt-2 block text-2xl">{display(client.authorizedAccounts)}</strong></div>
    {client.issues.length>0&&<div className="col-span-2 border-t border-slate-100 pt-3">
     <p className="text-xs font-semibold">Evidence review prompts</p>
     {client.issues.map(x=><p className="mt-2 text-xs text-slate-500" key={x.code}>{pretty(x.code)}</p>)}</div>}
   </div>:<p role="status" className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-800">Step 08 client evidence is not released or its signed account records remain unverified. Missing data is not a negative client score.</p>}
   <p className="mt-4 text-[11px] text-slate-500">Authorized account and roster scope: {pretty(data.sourceIntegrity.historicalAttribution)}.</p>
   <Link to="/Client360" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">Open protected Client 360 <ArrowRight className="h-3.5 w-3.5"/></Link>
  </article>
 </section>
}
type Draft={scopeKey:string;category:Kind;priority:Priority;observation:string;evidenceRef:string
 ownerMemberId:string;dueOn:string}
const freshDraft=(scope:Scope|null):Draft=>({
 scopeKey:scope?scopeKey(scope):'',category:'DATA_RECONCILIATION',priority:'MEDIUM',
 observation:'',evidenceRef:'',ownerMemberId:'',dueOn:''})
function Form({view,caseItem,stage,onClose,onComplete}:{
 view:View;caseItem:Case|null;stage:Stage;onClose:()=>void;onComplete:()=>void}){
 const scopeInitial=caseItem?view.operations.scopes.find(s=>s.kind===caseItem.scopeKind&&s.ref===caseItem.scopeRef)||
  null:view.operations.scopes[0]||null
 const [draft,setDraft]=useState<Draft>(()=>({...freshDraft(scopeInitial),
  ...(caseItem?{category:caseItem.category,priority:caseItem.priority}:{} )}))
 const [saving,setSaving]=useState(false),[error,setError]=useState('')
 const chosen=useMemo(()=>view.operations.scopes.find(s=>scopeKey(s)===draft.scopeKey)||
  scopeInitial,[view,draft.scopeKey,scopeInitial])
 const edit=(k:keyof Draft,v:string)=>setDraft(x=>({...x,[k]:v}))
 async function submit(e:React.FormEvent){
  e.preventDefault()
  if(saving)return
  setSaving(true);setError('')
  const input:Record<string,unknown>={
   requestId:crypto.randomUUID(),stage,
   observation:draft.observation.trim(),evidenceRef:draft.evidenceRef.trim()
  }
  if(stage==='DETECTED'){
   if(!chosen){setError('Select a verified scope.');setSaving(false);return}
   Object.assign(input,{scopeKind:chosen.kind,scopeRef:chosen.ref,
    category:draft.category,priority:draft.priority})
  }else if(caseItem){
   Object.assign(input,{caseId:caseItem.caseId,previousEventId:caseItem.eventId})
   if(stage==='REVIEWED')input.priority=draft.priority
   if(stage==='ASSIGNED')Object.assign(input,{
    ownerMemberId:draft.ownerMemberId,dueOn:draft.dueOn})
  }
  try{
   const r=await fetch('/api/lynx-auth/championship/operations/action',{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(input)
   })
   if(!r.ok){
    setError(r.status===409?'This case has changed. Refresh the latest evidence.':
     r.status===403?'You are not authorized for this action or assignee.':
     r.status===404?'Operational actions are not released.':
     'Evidence was not accepted. Verify the required fields.');return
   }
   const result:unknown=await r.json()
   if(!result||typeof result!=='object'||(result as {ok?:boolean}).ok!==true)
    throw Error('Unverified state change')
   onComplete()
  }catch{setError('The action could not be saved or verified. No completion is claimed.')}
  finally{setSaving(false)}
 }
 return <section className={card+' mt-6'} aria-label="Audited intervention action">
  <div className="flex flex-wrap justify-between gap-2">
   <div><p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">APPEND-ONLY INTERVENTION HISTORY</p>
    <h2 className="mt-1 text-lg font-semibold">{stage==='DETECTED'?'Record a reviewed observation':'Advance to '+pretty(stage)}</h2></div>
   <button type="button" onClick={onClose} className="text-xs font-semibold text-slate-500 hover:text-indigo-700">Cancel</button>
  </div>
  <p className="mt-2 text-xs leading-5 text-slate-500">Record a specific observation and independently checkable source reference. Your verified identity will be recorded. No automatic performance judgment or point change occurs.</p>
  <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={submit}>
   {stage==='DETECTED'&&<label className="text-xs font-semibold text-slate-700">Authorized issue scope
    <select value={draft.scopeKey} onChange={e=>edit('scopeKey',e.target.value)} required
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
     {view.operations.scopes.map(s=><option value={scopeKey(s)} key={scopeKey(s)}>{s.label} · {s.kind}</option>)}
    </select></label>}
   {stage==='DETECTED'&&<label className="text-xs font-semibold text-slate-700">Issue category
    <select value={draft.category} onChange={e=>edit('category',e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
     {CATEGORIES.map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select></label>}
   {['DETECTED','REVIEWED'].includes(stage)&&<label className="text-xs font-semibold text-slate-700">Reviewed priority
    <select value={draft.priority} onChange={e=>edit('priority',e.target.value)}
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
     {PRIORITIES.map(p=><option key={p} value={p}>{pretty(p)}</option>)}</select>
   </label>}
   {stage==='ASSIGNED'&&<><label className="text-xs font-semibold text-slate-700">Verified action owner
    <select value={draft.ownerMemberId} required onChange={e=>edit('ownerMemberId',e.target.value)}
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">
     <option value="">Select an authorized member</option>
     {(chosen?.ownerOptions||[]).map(o=><option value={o.memberId} key={o.memberId}>{o.name}</option>)}
    </select>
    {!chosen?.ownerOptions.length&&<p className="mt-2 text-[11px] text-amber-800">No independently verified owner is available. Check current roster/account assignment before proceeding.</p>}
   </label><label className="text-xs font-semibold text-slate-700">Due date · Chicago calendar
    <input type="date" required min={chicagoDay()} value={draft.dueOn}
     onChange={e=>edit('dueOn',e.target.value)}
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"/>
   </label></>}
   <label className="md:col-span-2 text-xs font-semibold text-slate-700">{stage==='DETECTED'?'Observation':'Reviewed action or follow-through'}
    <textarea required minLength={20} maxLength={1000} rows={3}
     value={draft.observation} onChange={e=>edit('observation',e.target.value)}
     placeholder="Explain what the evidence supports, what is unknown, and the proposed next step."
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-normal"/>
   </label>
   <label className="md:col-span-2 text-xs font-semibold text-slate-700">
    {stage==='ACTIONED'||stage==='RESOLVED'?'After-action evidence reference':'Reviewed source / before-evidence reference'}
    <input required minLength={12} maxLength={250} value={draft.evidenceRef}
     onChange={e=>edit('evidenceRef',e.target.value)}
     placeholder="Source record ID, verified audit reference or reviewed evidence URL"
     className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"/>
   </label>
   {error&&<p role="alert" className="md:col-span-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
   <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
    <p className="text-[11px] text-slate-500">Next state: <b>{pretty(stage)}</b> · no destructive edits</p>
    <button type="submit" disabled={saving||stage==='ASSIGNED'&&!chosen?.ownerOptions.length}
     className="rounded-xl bg-indigo-700 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
     {saving?'Verifying and recording…':'Record audited transition'}
    </button>
   </div>
  </form>
 </section>
}
function CasePanel({item,view,onAdvance}:{item:Case;view:View;
 onAdvance:(stage:Stage)=>void}){
 const index=STAGES.indexOf(item.stage)
 const next=index<STAGES.length-1?STAGES[index+1]:null
 const isOwner=item.ownerMemberId===view.subject.memberId
 const superOwner=view.subject.administrativeRole==='SUPER_ADMIN'&&
  view.subject.memberId==='U0AVDCE4CNB'
 const permit=next==='ACTIONED'?(isOwner||superOwner):
  next==='RESOLVED'?(!isOwner||superOwner):true
 const teamScope=view.operations.scopes.find(s=>s.kind===item.scopeKind&&s.ref===item.scopeRef)
 const ownerName=teamScope?.ownerOptions.find(x=>x.memberId===item.ownerMemberId)?.name||
  item.ownerMemberId||'Not assigned'
 return <article className={card}>
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">{pretty(item.category)} · {pretty(item.priority)}</p>
    <h3 className="mt-1 font-semibold text-[#1f2e4a]">{teamScope?.label||item.scopeRef}</h3></div>
   <span className={'rounded-lg px-3 py-1.5 text-[11px] font-semibold '+
    (item.stage==='RESOLVED'?'bg-emerald-50 text-emerald-800':'bg-indigo-50 text-indigo-700')}>
    {pretty(item.stage)}</span>
  </div>
  <p className="mt-4 text-sm leading-6 text-slate-700">{item.observation}</p>
  <div className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
   <p><b>Owner:</b> {ownerName}</p>
   <p><b>Due:</b> {item.dueOn?dateText(item.dueOn):'Not assigned'}</p>
   <p className="sm:col-span-2 break-all"><b>Source proof:</b> {item.sourceEvidenceRef}</p>
   {item.afterEvidenceRef&&<p className="sm:col-span-2 break-all"><b>After evidence:</b> {item.afterEvidenceRef}</p>}
  </div>
  <Progress stage={item.stage}/>
  <details className="mt-4 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
   <summary className="cursor-pointer text-xs font-semibold text-indigo-700">Full immutable evidence history ({item.history.length})</summary>
   <div className="mt-3 space-y-3">{item.history.map(e=><div key={e.eventId} className="border-l-2 border-indigo-200 pl-3">
    <p className="text-[11px] font-semibold">{pretty(e.stage)} · {timeText(e.atUtc)}</p>
    <p className="mt-1 text-xs text-slate-700">{e.observation}</p>
    <p className="mt-1 break-all text-[11px] text-slate-500">Evidence: {e.stepEvidenceRef} · actor {e.actorMemberId}</p>
   </div>)}</div>
  </details>
  {view.operations.writeEnabled&&next&&permit&&
   <button type="button" onClick={()=>onAdvance(next)}
    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white">
    {next==='ACTIONED'?'Record my action':next==='RESOLVED'?'Independently verify resolution':
     'Review and '+pretty(next)} <ArrowRight className="h-4 w-4"/></button>}
  {next==='RESOLVED'&&isOwner&&!superOwner&&<p className="mt-3 text-[11px] text-slate-500">Resolution requires an independent authorized manager, not the assignee.</p>}
 </article>
}
export function OperationsControlPage(){
 const [month,setMonth]=useState(chicagoMonth)
 const [refresh,setRefresh]=useState(0)
 const [state,setState]=useState<LoadState>('loading')
 const [data,setData]=useState<View|null>(null)
 const [form,setForm]=useState<{caseItem:Case|null;stage:Stage}|null>(null)
 const [filter,setFilter]=useState('OPEN')
 useEffect(()=>{
  const ctrl=new AbortController()
  setState('loading');setData(null);setForm(null)
  void fetch('/api/lynx-auth/championship/operations?month='+month,{
   credentials:'same-origin',cache:'no-store',signal:ctrl.signal
  }).then(async r=>{
   if(ctrl.signal.aborted)return
   if(r.status===404){setState('disabled');return}
   if(r.status===401){setState('login');return}
   if(r.status===403){setState('denied');return}
   if(!r.ok){setState('unavailable');return}
   const raw:unknown=await r.json(),x=raw as Partial<View>|null
   if(!x||x.ok!==true||x.schema!=='CHUCK_OPS_CONTROL/v1'||x.month!==month||
      !x.operations||!Array.isArray(x.operations.scopes)||
      !Array.isArray(x.operations.cases)){setState('unavailable');return}
   setData(x as View);setState('ready')
  }).catch(()=>{if(!ctrl.signal.aborted)setState('unavailable')})
  return ()=>ctrl.abort()
 },[month,refresh])
 const months=useMemo(()=>{
  const x=chicagoMonth(),[y,m]=x.split('-').map(Number),result:string[]=[]
  for(let i=0;i<13;i++){
   const date=new Date(Date.UTC(y,m-1-i,1)).toISOString().slice(0,7)
   if(date<'2026-11')break
   result.push(date)
  }
  return result
 },[])
 const cases=useMemo(()=>{
  const all=data?.operations.cases||[]
  return filter==='ALL'?all:filter==='OPEN'?all.filter(x=>x.stage!=='RESOLVED'):
   all.filter(x=>x.stage===filter)
 },[data,filter])
 const n=data?.operations.counts
 const message=state==='disabled'?'Step 09 is installed but operational access is not released.':
  state==='login'?'Sign in through your verified Slack OTP session.':
  state==='denied'?'This user does not have verified ATL, TL or account-owner management access.':
  'The signed operational source is unavailable; no sample performance or cases are substituted.'
 return <main className="min-h-dvh bg-[#f6f8fc] px-4 py-8 text-[#26344f] sm:px-8">
  <div className="mx-auto max-w-[1410px]">
   <nav className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
    <Link to="/COEOps" className="inline-flex items-center gap-2 text-indigo-700"><ArrowLeft className="h-4 w-4"/>Operations Hub</Link>
    <span className="text-slate-500">CHUCK Championship · Step 09</span>
   </nav>
   <header className="rounded-[28px] bg-[#142643] p-7 text-white sm:p-9">
    <div className="flex flex-wrap items-end justify-between gap-5">
     <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-indigo-300">CHUCK · ACCOUNTABLE OPERATIONS</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[38px]">
       {data?.subject.role==='ATL'?'Team Principal':data?.subject.role==='TL'?'TL · COO Operations Control':'COO Operations Control'}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-[#c5d1e9]">
       Turn source-verified findings into owned interventions. Record observations, review evidence, assign owners, action tasks and verify results.</p>
      <p className="mt-3 text-xs text-indigo-200">{data?.subject.role||'Verified identity required'} · Evidence-led · {data?.operations.writeEnabled?'Audited actions enabled':'Read-only release'}</p>
     </div>
     <div className="flex flex-wrap gap-3">
      <label className="text-[11px] font-semibold text-indigo-200">Evidence month
       <select value={month} onChange={e=>setMonth(e.target.value)}
        className="mt-2 block rounded-xl bg-white px-3 py-2.5 text-sm text-[#182946]">
        {months.map(m=><option value={m} key={m}>{m}</option>)}</select></label>
      <button type="button" onClick={()=>setRefresh(v=>v+1)}
       className="mt-auto inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold hover:bg-white/10">
       <RefreshCw className="h-4 w-4"/>Refresh</button>
     </div>
    </div>
   </header>
   {state==='loading'&&<div role="status" className={card+' mt-6 text-sm text-slate-600'}>
    <Clock3 className="mr-2 inline h-4 w-4 animate-pulse"/>Checking authenticated management scope and signed operations evidence…</div>}
   {state!=='loading'&&state!=='ready'&&<div role="alert" className={card+' mt-6 flex gap-3'}>
    <LockKeyhole className="h-6 w-6 shrink-0 text-amber-700"/>
    <div><h2 className="text-base font-semibold">Operations Control is not available</h2>
     <p className="mt-2 text-sm text-slate-600">{message}</p>
     <p className="mt-2 text-xs text-slate-500">No managerial authorization, employee identity or operational evidence can be inferred from a workspace selection.</p></div>
   </div>}
   {state==='ready'&&data&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs">
     <p className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-700"/>
      <b>Verified management scope</b><span className="text-slate-500">· {data.operations.scopeCount} authorized domains</span></p>
     <span className="text-slate-500">Audit source generated {timeText(data.generatedAtUtc)}</span>
    </div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
     <Kpi title="Open interventions" value={display(n?.open)} footnote="Cases awaiting reviewed follow-through"/>
     <Kpi title="Assigned" value={display(n?.assigned)} footnote="Owner and due date confirmed"/>
     <Kpi title="Overdue" value={display(n?.overdue)} footnote="Unresolved cases past a verified due date"/>
     <Kpi title="Resolved" value={display(n?.resolved)} footnote="Independent closeout evidence recorded"/>
    </div>
    <SourcePanel data={data}/>
    <section className={card+' mt-6'}>
     <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-base font-semibold"><ClipboardCheck className="h-4 w-4 text-indigo-700"/>Accountable intervention queue</h2>
       <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500">
        Detected → Reviewed → Assigned → Actioned → Resolved. Each transition is append-only and linked to source evidence. Observations do not become automatic personnel judgments.</p>
      </div>
      {data.operations.writeEnabled&&data.operations.scopes.length>0&&
       <button type="button" onClick={()=>setForm({caseItem:null,stage:'DETECTED'})}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white">
        <FileCheck2 className="h-4 w-4"/>Record reviewed issue</button>}
     </div>
     <div className="mt-5 flex flex-wrap items-center gap-3">
      <label className="text-xs font-semibold text-slate-600">Queue status
       <select value={filter} onChange={e=>setFilter(e.target.value)}
        className="ml-2 rounded-xl border border-slate-200 px-3 py-2 text-xs">
        {['OPEN','ALL',...STAGES].map(s=><option value={s} key={s}>{pretty(s)}</option>)}
       </select></label>
      <span className="text-[11px] text-slate-500">{cases.length} cases visible in current verified scope</span>
     </div>
     {data.operations.queueMayRequirePagination&&<p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
      More case history may exist beyond this safe window. Do not treat displayed totals as organization-wide completion totals.</p>}
     {!data.operations.writeEnabled&&<p className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs text-indigo-700">
      Audited actions are not released for this session. Reviewing source diagnostics does not create or resolve an issue.</p>}
    </section>
    {form&&<Form key={(form.caseItem?.eventId||'new')+form.stage} view={data}
     caseItem={form.caseItem} stage={form.stage} onClose={()=>setForm(null)}
     onComplete={()=>{setForm(null);setRefresh(v=>v+1)}}/>}
    <div className="mt-5 grid gap-4 lg:grid-cols-2">
     {cases.map(c=><CasePanel key={c.caseId} item={c} view={data}
      onAdvance={stage=>{setForm({caseItem:c,stage});window.scrollTo({top:0,behavior:'smooth'})}}/>)}
    </div>
    {!cases.length&&<div className={card+' mt-5'}>
     <p className="text-sm font-semibold">No interventions in this scope and filter</p>
     <p className="mt-2 text-xs leading-5 text-slate-500">An empty action queue does not establish that the organization has no operational risk. Unreleased or unattributed source diagnostics remain explicitly unavailable above.</p>
    </div>}
    <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-[11px] text-slate-500">
     <span>CHUCK COO Operations Control · Evidence and action history are immutable</span>
     <span>No scores, mappings or role changes from this screen</span>
    </footer>
   </>}
  </div>
 </main>
}
