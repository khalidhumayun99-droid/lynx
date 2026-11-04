import {useEffect,useRef,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {usePrivateRead} from './use-private-read'
import {submitWorkspaceMutation} from '../lib/workspace-mutations'
import {CaseEventForm} from './case-event-form'
import {SourceState,control,primary,panel} from './private-ui'
const CASE=/^case_[a-f0-9]{40}$/,ASM=/^asm_[a-f0-9]{40}$/,HASH=/^[a-f0-9]{64}$/
const plain=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const text=(x:unknown)=>typeof x==='string'?x:'Unknown'
export function CaseWorkspace(){
 const [params]=useSearchParams()
 const pinnedId=params.get('assessmentId'),pinnedHash=params.get('reportHash')
 const linked=!!pinnedId&&!!pinnedHash&&ASM.test(pinnedId)&&HASH.test(pinnedHash)
 const invalidPin=(pinnedId!==null||pinnedHash!==null)&&!linked
 const cases=usePrivateRead<Record<string,unknown>>('cases'),detail=usePrivateRead<Record<string,unknown>>('case'),history=usePrivateRead<Record<string,unknown>>('case-events')
 const [selected,setSelected]=useState<string|null>(null)
 const [question,setQuestion]=useState(''),[hypothesis,setHypothesis]=useState('Requires evidence review'),[market,setMarket]=useState('Unknown'),[application,setApplication]=useState('Unknown')
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
 const [cursor,setCursor]=useState<string|null>(null),[historyOffset,setHistoryOffset]=useState(0)
 const [receiptKey,setReceiptKey]=useState<string|null>(null)
 const [caseUnavailable,setCaseUnavailable]=useState<'stale'|'unauthorized'|null>(null)
 const mounted=useRef(true),activeCase=useRef<string|null>(null)
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;activeCase.current=null}},[])
 useEffect(()=>{setReceiptKey(null)},[pinnedId,pinnedHash])
 const revoked=detail.state.state==='stale'||history.state.state==='stale'?'stale':
  detail.state.state==='unauthorized'||history.state.state==='unauthorized'?'unauthorized':caseUnavailable
 useEffect(()=>{
  if(revoked){setCaseUnavailable(revoked);cases.clear();detail.clear();history.clear()}
 },[revoked,cases.clear,detail.clear,history.clear])
 const directory=!revoked&&cases.state.state==='current'?cases.state.data:null
 const eventPage=!revoked&&history.state.state==='current'&&history.state.data.caseId===selected?history.state.data:null
 const current=!revoked&&detail.state.state==='current'&&detail.state.data.caseId===selected&&plain(detail.state.data.case)?detail.state.data:null
 const record=current?.case as Record<string,unknown>|undefined
 const caseRevision=current&&Number.isSafeInteger(current.revision)?Number(current.revision):null
 async function open(caseId:string){if(!CASE.test(caseId))return;
  if(!mounted.current)return
  activeCase.current=caseId;setCaseUnavailable(null);detail.clear();history.clear();setSelected(caseId);setHistoryOffset(0)
  await Promise.all([detail.load({caseId}),history.load({caseId,offset:0})])
 }
 async function recordCase(){
  if(invalidPin)return setStatus('The assessment link is invalid. Reopen it from the current source assessment.')
  if(question.trim().length<3)return setStatus('A research question is required.')
  setBusy(true);setStatus('')
  const key=receiptKey??crypto.randomUUID();setReceiptKey(key)
  const result=await submitWorkspaceMutation('case-create',{question:question.trim(),hypothesis:hypothesis.trim(),market:market.trim(),application:application.trim(),idempotencyKey:key,
   ...(linked?{assessmentId:pinnedId,expectedReportHash:pinnedHash}:{})})
  if(!mounted.current)return
  setBusy(false)
  if(result.state==='recorded'){
   setReceiptKey(null);setQuestion('');setStatus('Recorded a draft intelligence case. No follow-up was executed.')
   await open(result.receipt.caseId)
  }else setStatus(result.state==='stale'?'The linked report changed. Refresh the source assessment first.':
   result.state==='disabled'?'Case recording is disabled until separately authorized.':
   result.state==='unauthorized'?'Your current Access role cannot create cases.':
   'Record not confirmed. You may retry with the same submission key.')
 }
 const list=directory&&Array.isArray(directory.items)?directory.items:[]
 const events=eventPage&&Array.isArray(eventPage.events)?eventPage.events:[]
 return <section className={panel} aria-label="Intelligence cases and human outcomes">
  <div className="space-y-2">
   <h3 className="text-base font-semibold">Intelligence cases and human feedback</h3>
   <p className="text-xs leading-5 text-muted-foreground">A case is a research question, not a qualified deal. Recorded decisions, actions and reported outcomes are separate immutable entries. Every write requires a signed identity and explicit permission.</p>
  </div>
  <button type="button" className={control} onClick={()=>{
   activeCase.current=null;setSelected(null);setCaseUnavailable(null);detail.clear();history.clear();setCursor(null);void cases.load({})
  }}>Load authorized case directory</button>
  <SourceState state={cases.state} emptyText="No cases recorded yet. Create a case only when you have a real research question."/>
  {cases.state.state==='current'&&<div className="space-y-2">
   <ul className="space-y-2">{list.map((item:unknown)=>{
    const x=plain(item)?item:{};const id=text(x.caseId)
    return <li key={id}>{x.status==='stale'?<p className="text-xs text-muted-foreground">Source changed · case unavailable until reconciled</p>:<button disabled={busy} className={`${control} w-full justify-start text-left`} onClick={()=>void open(id)}>{text(x.question)} · {text(x.lifecycle)} · revision {String(x.revision??'?')}</button>}</li>
   })}</ul>
   {directory?.hasMore===true&&<button className={control} onClick={()=>{const c=directory.nextCursor;if(typeof c==='string'){setCursor(c);void cases.load({cursor:c})}}}>Next case page</button>}
   {cursor&&<p className="text-xs text-muted-foreground">Viewing a bounded directory page; other cases may exist.</p>}
  </div>}
  <div className="space-y-3 border-t border-border pt-4">
   <h4 className="text-sm font-semibold">Create a new intelligence case</h4>
   {linked&&<p className="text-xs text-muted-foreground">Pinned to selected assessment {pinnedId?.slice(0,14)}… with an exact report revision. Source changes will block new approval events.</p>}
   {invalidPin&&<p role="alert" className="text-xs text-destructive">Invalid assessment link. Reopen the current source assessment before recording.</p>}
   {(['question','hypothesis','market','application'] as const).map(k=>{
    const binding={question:[question,setQuestion],hypothesis:[hypothesis,setHypothesis],market:[market,setMarket],application:[application,setApplication]}[k]
    const [value,update]=binding as [string,(v:string)=>void]
    return <label key={k} className="block space-y-1 text-xs font-medium">{k[0].toUpperCase()+k.slice(1)}
     <input disabled={busy} className="w-full rounded-md border border-border bg-background p-2" aria-label={'Case '+k} value={value} maxLength={k==='market'||k==='application'?250:1500} onChange={e=>{update(e.target.value);setReceiptKey(null)}}/>
    </label>
   })}
   <button type="button" className={primary} disabled={busy||invalidPin||question.trim().length<3} onClick={()=>void recordCase()}>{busy?'Recording…':'Create research case'}</button>
   {status&&<p role="status" className="text-xs text-muted-foreground">{status}</p>}
  </div>
  {selected&&<div className="space-y-3 border-t border-border pt-4">
   <h4 className="text-sm font-semibold">Case detail · {selected.slice(0,16)}…</h4>
   <button type="button" className={control} onClick={()=>void open(selected)}>Refresh selected case and history</button>
   <SourceState state={detail.state} emptyText="Case not found in current authorized scope."/>
   {revoked&&<SourceState state={{state:revoked}} emptyText="Case unavailable."/>}
   {record&&<div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
    <p className="font-medium">{text(record.question)}</p><p>Lifecycle: {text(record.lifecycle)} · Review: {text(record.reviewStatus)} · Verification: {text(record.verificationStatus)}</p>
    <p>Revision {caseRevision}. Unknown demand, fit or capability are not automatically negative or qualified.</p>
    {caseRevision!==null&&<CaseEventForm key={`${selected}:${caseRevision}`} caseId={selected} revision={caseRevision} onCommitted={()=>{if(activeCase.current===selected)void open(selected)}}/>}
   </div>}
   <h5 className="text-xs font-semibold">Immutable human event history</h5>
   <SourceState state={history.state} emptyText="No decisions, actions, outcomes or reviews recorded."/>
   {events.length>0&&<ul className="space-y-2">{events.map((row:unknown,i:number)=>{
    const event=plain(row)?row:{},actor=plain(event.actor)?event.actor:{}
    return <li key={String(event.eventId??i)} className="rounded-lg border border-border bg-background p-3 text-xs">
     <p className="font-medium">{text(event.category)} · {text(event.code??event.status)} · {text(event.verificationStatus)}</p>
     <p className="mt-1 whitespace-pre-wrap break-words">{text(event.reason)}</p>
     <p className="mt-1 text-muted-foreground">Actor: {text(actor.subjectId)} · Recorded: {text(event.recordedAt)}</p>
    </li>
   })}</ul>}
   {historyOffset>0&&<button type="button" className={control} onClick={()=>{setHistoryOffset(historyOffset-10);void history.load({caseId:selected,offset:historyOffset-10})}}>Previous event page</button>}
   {eventPage?.hasMore===true&&<button type="button" className={control} onClick={()=>{const n=eventPage.nextOffset;if(Number.isSafeInteger(n)){setHistoryOffset(Number(n));void history.load({caseId:selected,offset:n})}}}>Next event page</button>}
   {historyOffset>0&&<p className="text-xs text-muted-foreground">History offset {historyOffset}. Previous events remain available.</p>}
  </div>}
 </section>
}
