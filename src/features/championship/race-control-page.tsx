import {useEffect,useMemo,useState,type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,Clock3,
 Flag,LockKeyhole,RefreshCw,ShieldCheck,Trophy,UsersRound} from 'lucide-react'

type Subject={memberId:string;role:string;administrativeRole:string}
type Race={raceNumber:number;weekStart:string;from:string;to:string;lockStatus:string;isPartialWeek:boolean}
type Opponent={memberId:string;name:string}
type Outcome={winnerId:string|null;beneficiaryAtlId:string|null;constructorBonusPoints:number
 challengerQbos:number;opponentQbos:number;resultEventId:string}
type Challenge={challengeId:string;weekStart:string;raceFrom:string;raceTo:string
 challengerId:string;opponentId:string;challengerAtlId:string;opponentAtlId:string
 tlId:string;invitationEvidence:string;decision:string;outcome:Outcome|null
 correctionPending:boolean;dispute:{state:string;outcome:string|null}|null}
type Hall={seasonMonth:string;driverWinners:{memberId:string;productionPoints:number}[]
 constructorWinners:{memberId:string;productionPoints:number;bonusPoints:number;totalPoints:number}[]
 constructorStandings:{memberId:string;productionPoints:number;bonusPoints:number;totalPoints:number}[]
 monthlyCapPoints:number|null}
type View={ok:true;schema:'CHUCK_CHALLENGES_RACE_CONTROL/v1';readOnly:true
 month:string;timeZone:string;seasonState:string;official:boolean
 subject:Subject;races:Race[];challenges:Challenge[];potentialOpponents:Opponent[]
 cap:{perConstructorMonthlyPoints:number;approvedAtUtc:string}|null
 bonuses:{memberId:string;bonusPoints:number}[];hallOfFame:Hall|null
 governance:{writeFlag:boolean;raceControlFlag:boolean;ownerOnly:boolean
 constructorBonusOnly:boolean;noProductionOrTargetInflation:boolean}}
type State='loading'|'ready'|'disabled'|'login'|'denied'|'unavailable'
type ActionName='CAP_APPROVE'|'INVITE'|'ACCEPT'|'DECLINE'|'CANCEL'|'SETTLE'|
 'DISPUTE_OPEN'|'DISPUTE_RESOLVE'|'REVERSE'|'RACE_LOCK'|'RACE_UNLOCK'|
 'SEASON_OPEN'|'SEASON_FINALIZE'|'SEASON_REOPEN'|'HALL_PUBLISH'
type Draft={requestId:string;action:ActionName;weekStart:string;challengeId:string
 opponentId:string;capPoints:string;outcome:string;evidenceRef:string;reason:string}
const shell='rounded-[22px] border border-[#e2e8f2] bg-white p-5 shadow-[0_12px_30px_rgba(19,34,70,.045)]'
const actionStyle='rounded-xl bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-indigo-800'
const pretty=(x:string)=>x.toLowerCase().replaceAll('_',' ')
const count=(x:number|null|undefined)=>x==null?'Not certified':x.toLocaleString('en-US')
const format=(s:string)=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
function chicagoMonth(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',
  year:'numeric',month:'2-digit'}).formatToParts(new Date())
 const get=(k:string)=>parts.find(x=>x.type===k)?.value||''
 const m=get('year')+'-'+get('month')
 return m<'2026-11'?'2026-11':m
}
function chicagoDay(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',
  year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 const get=(k:string)=>parts.find(x=>x.type===k)?.value||''
 return get('year')+'-'+get('month')+'-'+get('day')
}
function months(){
 const now=chicagoMonth(),[y,m]=now.split('-').map(Number),items:string[]=[]
 for(let i=0;i<15;i++){
  const v=new Date(Date.UTC(y,m-i-1,1)).toISOString().slice(0,7)
  if(v<'2026-11')break
  items.push(v)
 }
 return items
}
function newDraft(action:ActionName,options:Partial<Draft>={}):Draft{
 return {requestId:crypto.randomUUID(),action,weekStart:'',challengeId:'',
  opponentId:'',capPoints:'',outcome:'CONFIRMED',
  evidenceRef:'',reason:'',...options}
}
function Metrics({v}:{v:View}){
 return <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  {[
   ['Season control',pretty(v.seasonState),'Official only after signed finalization and Hall publication'],
   ['Weekly race windows',String(v.races.length),'Monthly partial weeks are respected'],
   ['Accepted challenges',String(v.challenges.filter(x=>x.decision==='ACCEPT').length),'Scoped accepted-before-start opt-ins'],
   ['Constructor bonus points',count(v.bonuses.reduce((s,b)=>s+b.bonusPoints,0)),'Distinct from Driver and Constructor QBO production']
  ].map(([title,value,detail])=><article key={title} className={shell}>
   <p className="text-xs text-slate-500">{title}</p>
   <strong className="mt-3 block text-2xl text-[#182a49]">{value}</strong>
   <p className="mt-3 text-[11px] leading-5 text-slate-500">{detail}</p>
  </article>)}
 </section>
}
function RowButton({label,onClick,disabled=false}:{label:string;onClick:()=>void;disabled?:boolean}){
 return <button type="button" onClick={onClick} disabled={disabled}
  className="rounded-lg border border-indigo-200 px-3 py-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-40">{label}</button>
}
function ActionEditor({d,set,onCancel,onDone,month,opponents}:{
 d:Draft;set:(x:Draft)=>void;onCancel:()=>void;onDone:()=>void;
 month:string;opponents:Opponent[]
}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const setField=(k:keyof Draft,value:string)=>set({...d,[k]:value})
 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return
  setBusy(true);setError('')
  const input:Record<string,unknown>={requestId:d.requestId,action:d.action,
   seasonMonth:month,reason:d.reason.trim(),evidenceRef:d.evidenceRef.trim()}
  if(d.weekStart)input.weekStart=d.weekStart
  if(d.challengeId)input.challengeId=d.challengeId
  if(d.action==='INVITE')input.opponentId=d.opponentId
  if(d.action==='CAP_APPROVE')input.capPoints=Number(d.capPoints)
  if(d.action==='DISPUTE_RESOLVE')input.outcome=d.outcome
  try{
   const r=await fetch('/api/lynx-auth/championship/race-control/action',{
    method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(input)})
   if(!r.ok){
    setError(r.status===409?'Race source, ledger state or role evidence is not ready; refresh and review.':
     r.status===403?'This action is outside your verified scope.':
     r.status===404?'Race Control action release is disabled.':
     'Your reviewed action could not be accepted.');return
   }
   const raw:unknown=await r.json()
   if(!raw||typeof raw!=='object'||(raw as {ok?:boolean}).ok!==true)
    throw Error('Action not verified')
   onDone()
  }catch{setError('Action could not be confirmed. The request ID has been retained for safe retry.')}
  finally{setBusy(false)}
 }
 return <section className={shell+' mt-6'} aria-label="Audited Race Control action">
  <div className="flex flex-wrap justify-between gap-3">
   <div><p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">IMMUTABLE CHAMPIONSHIP ACTION</p>
    <h2 className="mt-1 text-lg font-semibold">{pretty(d.action)}</h2></div>
   <button type="button" onClick={onCancel} className="text-xs font-semibold text-slate-500">Cancel</button>
  </div>
  <p className="mt-2 text-xs leading-5 text-slate-500">Your authenticated identity and a durable request ID are recorded. Every action requires evidence and a reason; challenge production points cannot be edited here.</p>
  <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
   {d.weekStart&&<p className="text-xs text-slate-600">Weekly race: <b>{d.weekStart}</b></p>}
   {d.challengeId&&<p className="break-all text-xs text-slate-600">Challenge: <b>{d.challengeId}</b></p>}
   {d.action==='INVITE'&&<label className="text-xs font-semibold">Verified cross-team opponent
    <select required value={d.opponentId} onChange={e=>setField('opponentId',e.target.value)}
     className="mt-2 block w-full rounded-xl border border-slate-200 px-3 py-2.5">
     <option value="">Select independently verified opponent</option>
     {opponents.map(x=><option key={x.memberId} value={x.memberId}>{x.name}</option>)}
    </select></label>}
   {d.action==='CAP_APPROVE'&&<label className="text-xs font-semibold">Monthly constructor cap (approved even points)
    <input type="number" min="2" max="100" step="2" required value={d.capPoints}
     onChange={e=>setField('capPoints',e.target.value)}
     className="mt-2 block w-full rounded-xl border border-slate-200 px-3 py-2.5"/>
    <p className="mt-2 text-[11px] text-amber-800">One immutable cap per season. This is a policy approval, not an automatic default.</p>
   </label>}
   {d.action==='DISPUTE_RESOLVE'&&<label className="text-xs font-semibold">Verified dispute outcome
    <select value={d.outcome} onChange={e=>setField('outcome',e.target.value)}
     className="mt-2 block w-full rounded-xl border border-slate-200 px-3 py-2.5">
     <option value="CONFIRMED">Reviewed result confirmed</option>
     <option value="CORRECTED">Signed correction recorded and verified</option>
    </select></label>}
   <label className="text-xs font-semibold sm:col-span-2">Reviewed evidence reference
    <input required minLength={12} maxLength={250} value={d.evidenceRef}
     onChange={e=>setField('evidenceRef',e.target.value)}
     placeholder="Immutable source event ID, approved source reference, signed review"
     className="mt-2 block w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
   <label className="text-xs font-semibold sm:col-span-2">Reason and observed evidence (minimum 16 characters)
    <textarea required minLength={16} maxLength={500} rows={3} value={d.reason}
     onChange={e=>setField('reason',e.target.value)}
     placeholder="Explain what was independently verified and why the action is appropriate."
     className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"/></label>
   {error&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 sm:col-span-2">{error}</p>}
   <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
    <p className="text-[11px] text-slate-500">Request ID: {d.requestId.slice(0,8)}… retained on retry</p>
    <button className={actionStyle} type="submit" disabled={busy||
     d.action==='INVITE'&&!d.opponentId}>{busy?'Verifying…':'Submit audited action'}</button>
   </div>
  </form>
 </section>
}
function ChallengeCard({c,v,onAction}:{c:Challenge;v:View;
 onAction:(a:ActionName,options:Partial<Draft>)=>void}){
 const me=v.subject.memberId,canWrite=v.governance.writeFlag
 const owner=v.governance.ownerOnly,manager=v.subject.role==='TL'&&c.tlId===me||owner
 const party=[c.challengerId,c.opponentId].includes(me)
 const locked=v.races.find(r=>r.weekStart===c.weekStart)?.lockStatus==='LOCK'
 const finish=chicagoDay()>c.raceTo,pre=chicagoDay()<c.raceFrom
 return <article className={shell}>
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">WEEK OF {format(c.raceFrom)} – {format(c.raceTo)}</p>
    <h3 className="mt-2 text-base font-semibold">{c.challengerId} <span className="text-slate-400">vs.</span> {c.opponentId}</h3>
    <p className="mt-1 text-[11px] text-slate-500">Cross-ATL · same verified TL · separate constructor bonus only</p></div>
   <span className="rounded-lg bg-indigo-50 px-3 py-2 text-[11px] font-semibold text-indigo-700">{pretty(c.decision)}</span>
  </div>
  {c.outcome?<div className="mt-4 rounded-xl bg-indigo-50/70 p-4">
   <p className="text-xs font-semibold">Signed challenge result: {c.outcome.winnerId||'TIE'}</p>
   <p className="mt-2 text-xs text-slate-600">{c.outcome.challengerQbos} vs. {c.outcome.opponentQbos} verified QBOs · Constructor bonus: <b>{c.outcome.constructorBonusPoints} points</b></p>
   <p className="mt-1 text-[11px] text-slate-500">No Driver award, QBO count or target change.</p></div>:
   <p className="mt-4 text-xs text-slate-500">{c.correctionPending?'Signed result reversed and awaiting evidence-backed re-settlement.':
    c.decision==='ACCEPT'?'Accepted; awaits race close, QFR reconciliation and independent settlement.':
    'No signed result exists. No contest bonus has been awarded.'}</p>}
  {c.dispute&&<p className="mt-3 text-xs font-semibold text-amber-800">
   Dispute: {pretty(c.dispute.state)} · {c.dispute.outcome?pretty(c.dispute.outcome):'Awaiting independent review'}</p>}
  <p className="mt-4 break-all text-[11px] text-slate-500">Invitation proof: {c.invitationEvidence}</p>
  {canWrite&&!locked&&<div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
   {c.decision==='PENDING_ACCEPTANCE'&&pre&&me===c.opponentId&&
    <><RowButton label="Accept before start" onClick={()=>onAction('ACCEPT',{challengeId:c.challengeId})}/>
     <RowButton label="Decline" onClick={()=>onAction('DECLINE',{challengeId:c.challengeId})}/></>}
   {c.decision==='PENDING_ACCEPTANCE'&&pre&&me===c.challengerId&&
    <RowButton label="Cancel invitation" onClick={()=>onAction('CANCEL',{challengeId:c.challengeId})}/>}
   {c.decision==='ACCEPT'&&finish&&manager&&!c.outcome&&!c.dispute&&
    <RowButton label="Settle from verified QBOs" onClick={()=>onAction('SETTLE',{challengeId:c.challengeId})}/>}
   {c.correctionPending&&finish&&manager&&c.dispute?.state==='OPEN'&&
    <RowButton label="Re-settle verified result" onClick={()=>onAction('SETTLE',{challengeId:c.challengeId})}/>}
   {c.outcome&&!c.dispute&&party&&
    <RowButton label="Open evidenced dispute" onClick={()=>onAction('DISPUTE_OPEN',{challengeId:c.challengeId})}/>}
   {c.dispute?.state==='OPEN'&&manager&&c.outcome&&
    <RowButton label="Resolve reviewed dispute" onClick={()=>onAction('DISPUTE_RESOLVE',{challengeId:c.challengeId})}/>}
   {c.dispute?.state==='OPEN'&&owner&&c.outcome&&
    <RowButton label="Reverse signed result" onClick={()=>onAction('REVERSE',{challengeId:c.challengeId})}/>}
  </div>}
 </article>
}
export function RaceControlPage(){
 const [month,setMonth]=useState(chicagoMonth)
 const [revision,setRevision]=useState(0),[state,setState]=useState<State>('loading')
 const [view,setView]=useState<View|null>(null),[draft,setDraft]=useState<Draft|null>(null)
 const choices=useMemo(months,[])
 useEffect(()=>{
  const controller=new AbortController()
  setState('loading');setView(null);setDraft(null)
  void fetch('/api/lynx-auth/championship/race-control?month='+month,{
   credentials:'same-origin',cache:'no-store',signal:controller.signal
  }).then(async r=>{
   if(controller.signal.aborted)return
   if(r.status===404){setState('disabled');return}
   if(r.status===401){setState('login');return}
   if(r.status===403){setState('denied');return}
   if(!r.ok){setState('unavailable');return}
   const x:unknown=await r.json(),data=x as Partial<View>|null
   if(!data||data.ok!==true||data.schema!=='CHUCK_CHALLENGES_RACE_CONTROL/v1'||
      data.month!==month||!Array.isArray(data.races)||!Array.isArray(data.challenges)){
    setState('unavailable');return
   }
   setView(data as View);setState('ready')
  }).catch(()=>{if(!controller.signal.aborted)setState('unavailable')})
  return ()=>controller.abort()
 },[month,revision])
 const show=(action:ActionName,options:Partial<Draft>={})=>
  setDraft(newDraft(action,options))
 const message=state==='disabled'?'The Step 10 code is installed but challenge access has not been released.':
  state==='login'?'Log in with your verified Slack OTP identity.':
  state==='denied'?'This user has no verified Championship/Team Principal access.':
  'Trusted Race Control evidence is unavailable. No simulated results are displayed.'
 const owner=view?.governance.ownerOnly===true,canWrite=view?.governance.writeFlag===true,
  canControl=owner&&view?.governance.raceControlFlag===true
 const future=view?.races.find(r=>r.from>chicagoDay())||null
 return <main className="min-h-dvh bg-[#f6f8fc] px-4 py-8 text-[#25354f] sm:px-8">
  <div className="mx-auto max-w-[1390px]">
   <nav className="mb-6 flex flex-wrap justify-between gap-3 text-xs font-semibold">
    <Link to="/Championship" className="inline-flex items-center gap-2 text-indigo-700"><ArrowLeft className="h-4 w-4"/>Championship</Link>
    <Link to="/COOControl" className="text-slate-500 hover:text-indigo-700">COO Operations Control</Link>
   </nav>
   <header className="rounded-[28px] bg-[#132744] px-6 py-8 text-white sm:px-9">
    <div className="flex flex-wrap items-end justify-between gap-5">
     <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-300">CHUCK · CHAMPIONSHIP · STEP 10</p>
      <h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold tracking-tight sm:text-[38px]"><Flag className="h-8 w-8 text-indigo-300"/>Race Control</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-indigo-100">Verified weekly challenges, bounded Constructor bonuses, evidence-led disputes and immutable Championship records.</p>
      <p className="mt-3 text-xs text-indigo-300">Opt-in before start · +2 cross-team Constructor bonus · tie = 0 · audited locks</p>
     </div>
     <div className="flex items-end gap-3"><label className="text-[11px] font-semibold text-indigo-200">
      Season <select value={month} onChange={e=>setMonth(e.target.value)}
       className="mt-2 block rounded-xl bg-white px-3 py-2.5 text-sm text-[#1a2b46]">
       {choices.map(m=><option value={m} key={m}>{m}</option>)}</select></label>
      <button type="button" onClick={()=>setRevision(x=>x+1)}
       className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold"><RefreshCw className="h-4 w-4"/>Refresh</button>
     </div>
    </div>
   </header>
   {state==='loading'&&<div role="status" className={shell+' mt-6 flex items-center gap-2 text-sm'}>
    <Clock3 className="h-4 w-4 animate-pulse"/>Validating signed races and member scope…</div>}
   {state!=='ready'&&state!=='loading'&&<section role="alert" className={shell+' mt-6 flex gap-3'}>
    <LockKeyhole className="h-6 w-6 shrink-0 text-amber-700"/>
    <div><h2 className="font-semibold">Race Control unavailable for this session</h2>
     <p className="mt-2 text-sm text-slate-600">{message}</p></div></section>}
   {state==='ready'&&view&&<>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs">
     <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-700"/>
      <b>Authenticated {view.subject.role}</b><span className="text-slate-500">· {view.official?'Official finalized results':'Provisional, not official'}</span></p>
     <p className="text-slate-500">One SDR slot per weekly race; no retroactive acceptance.</p>
    </div>
    <Metrics v={view}/>
    <section className={shell+' mt-6'}>
     <div className="flex flex-wrap justify-between gap-3">
      <div><h2 className="text-sm font-semibold">Weekly Race Calendar</h2>
       <p className="mt-1 text-xs text-slate-500">Race windows use America/Chicago achievement dates. Locking freezes later QBO corrections until a reviewed unlock.</p></div>
      {owner&&canWrite&&!view.cap&&view.seasonState!=='FINALIZED'&&
       <RowButton label="Approve monthly bonus cap" onClick={()=>show('CAP_APPROVE')}/>}
     </div>
     <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {view.races.map(r=><div key={r.weekStart} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
       <div className="flex justify-between gap-3"><span className="text-xs font-semibold">Race {r.raceNumber}</span>
        <span className={'text-[11px] font-semibold '+(r.lockStatus==='LOCK'?'text-emerald-700':'text-slate-500')}>{pretty(r.lockStatus)}</span></div>
       <p className="mt-3 text-sm font-semibold">{format(r.from)} – {format(r.to)}</p>
       {r.isPartialWeek&&<p className="mt-1 text-[11px] text-slate-500">Partial month week</p>}
       {canControl&&chicagoDay()>r.to&&view.seasonState!=='FINALIZED'&&
        <div className="mt-4">
         <RowButton label={r.lockStatus==='LOCK'?'Review unlock':'Lock verified race'}
          onClick={()=>show(r.lockStatus==='LOCK'?'RACE_UNLOCK':'RACE_LOCK',{
           weekStart:r.weekStart})}/></div>}
      </div>)}
     </div>
     <p className="mt-5 text-[11px] text-slate-500">Approved cap: <b>{view.cap?view.cap.perConstructorMonthlyPoints+' bonus points per ATL per month':'Not approved'}</b>. The cap is not inferred from QBO targets.</p>
    </section>
    {view.subject.role==='SDR'&&canWrite&&future&&view.potentialOpponents.length>0&&
     <section className={shell+' mt-6 flex flex-wrap items-center justify-between gap-4'}>
      <div><h2 className="text-sm font-semibold">Opt in to a future cross-team challenge</h2>
       <p className="mt-2 text-xs text-slate-600">Verified eligible opponents only. Your invitation reserves the week's slot.</p></div>
      <button type="button" className={actionStyle}
       onClick={()=>show('INVITE',{weekStart:future.weekStart})}>Create challenge invitation</button>
     </section>}
    <div className="mt-6 flex flex-wrap justify-between gap-3">
     <h2 className="flex items-center gap-2 text-base font-semibold"><UsersRound className="h-5 w-5 text-indigo-700"/>Scoped weekly challenges</h2>
     <span className="text-xs text-slate-500">{view.challenges.length} verified challenge records</span>
    </div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
     {view.challenges.map(c=><ChallengeCard c={c} key={c.challengeId}
      v={view} onAction={show}/>)}
    </div>
    {!view.challenges.length&&<section className={shell+' mt-3 text-xs leading-5 text-slate-500'}>
     No challenge evidence is currently visible for your verified role. This is not evidence of zero SDR production.
    </section>}
    {draft&&<ActionEditor key={draft.requestId} d={draft} set={setDraft}
     onCancel={()=>setDraft(null)} onDone={()=>{setDraft(null);setRevision(x=>x+1)}}
     month={month} opponents={view.potentialOpponents}/>}
    <section className={shell+' mt-6'}>
     <div className="flex flex-wrap justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-sm font-semibold"><Trophy className="h-5 w-5 text-indigo-700"/>Hall of Fame</h2>
       <p className="mt-2 text-xs text-slate-500">Official Driver and Constructor honors use signed production only; Constructors also display the separate capped challenge bonus.</p></div>
      {canControl&&view.seasonState==='FINALIZED'&&!view.official&&
       <RowButton label="Publish certified Hall of Fame" onClick={()=>show('HALL_PUBLISH')}/>}
     </div>
     {view.official&&view.hallOfFame?<div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl bg-indigo-50 p-4"><h3 className="text-xs font-semibold">Joint-rank Driver champions</h3>
       {view.hallOfFame.driverWinners.map(w=><p key={w.memberId} className="mt-3 text-sm">{w.memberId} · <b>{w.productionPoints} production pts</b></p>)}</div>
      <div className="rounded-xl bg-indigo-50 p-4"><h3 className="text-xs font-semibold">Joint-rank Constructor champions</h3>
       {view.hallOfFame.constructorWinners.map(w=><p key={w.memberId} className="mt-3 text-sm">{w.memberId} · {w.productionPoints} production + {w.bonusPoints} challenge = <b>{w.totalPoints}</b></p>)}</div>
     </div>:<p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
      No certified Hall of Fame for this season. Race locks, bonus reconciliation, full source review and signed season finalization must succeed first.</p>}
     {canControl&&canWrite&&<div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
      {view.seasonState==='NOT_OPEN'&&<RowButton label="Open reviewed season" onClick={()=>show('SEASON_OPEN')}/>}
      {['OPEN','REOPENED'].includes(view.seasonState)&&<RowButton label="Run governed season finalization" onClick={()=>show('SEASON_FINALIZE')}/>}
      {view.seasonState==='FINALIZED'&&<RowButton label="Review season reopening" onClick={()=>show('SEASON_REOPEN')}/>}
     </div>}
    </section>
    <section className={shell+' mt-6'}>
     <h2 className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="h-4 w-4 text-indigo-700"/>Race integrity and release policy</h2>
     <p className="mt-2 text-xs leading-5 text-slate-600">One accepted challenge per SDR per race. Challenge results are deterministic from the immutable eligible QBO source; ties earn zero and winners receive at most +2 Constructor-only points, under an approved per-ATL monthly cap. Disputes and corrections are recorded as new immutable events. Neither personal QBO production, target attainment nor quality outcomes can be changed by challenge bonuses.</p>
     <p className="mt-4 text-[11px] text-slate-500">Unmatched source records, stale QFR, unverified team history and pending disputes block governed finalization. All approvals require a verified session; only the designated Super Admin may control monthly cap, race locks, audited corrections and final publication.</p>
    </section>
    <footer className="mt-7 flex justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
     <span>CHUCK Championship Race Control · Source-controlled and auditable</span>
     <Link to="/Performance" className="text-indigo-700">Performance intelligence <ArrowRight className="inline h-3 w-3"/></Link>
    </footer>
   </>}
  </div>
 </main>
}
