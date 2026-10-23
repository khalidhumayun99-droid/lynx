import {useRef,useState} from 'react'
import {submitWorkspaceMutation} from '../lib/workspace-mutations'
import {primary} from './private-ui'
const codes={
 decision:['advance','disqualify','defer','close','reopen'],
 action:['contacted','research_requested','followup_scheduled','quotation_sent'],
 outcome:['reply_received','no_response','requirements_confirmed','qualified','order_placed','lost'],
} as const
const label=(x:string)=>x.replaceAll('_',' ')
export function CaseEventForm({caseId,revision,onCommitted}:{caseId:string;revision:number;onCommitted:()=>void}){
 const [kind,setKind]=useState<'decision'|'action'|'outcome'|'review'>('decision')
 const [code,setCode]=useState('defer'),[reason,setReason]=useState(''),[review,setReview]=useState('in_review')
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
 const pendingKey=useRef<string|null>(null)
 const pendingOccurrence=useRef<string|null>(null)
 const change=(next:typeof kind)=>{setKind(next);setCode(next==='review'?'':codes[next][0]);setStatus('');pendingKey.current=null}
 async function submit(){
  if(reason.trim().length<4)return setStatus('Enter a meaningful reason before recording this event.')
  setBusy(true);setStatus('')
  if(!pendingKey.current){pendingKey.current=crypto.randomUUID();pendingOccurrence.current=new Date().toISOString()}
  const idempotencyKey=pendingKey.current
  const result=await submitWorkspaceMutation(kind==='review'?'review-record':'event-record',{
   caseId,expectedRevision:revision,idempotencyKey,reason:reason.trim(),
   ...(kind==='review'?{status:review}:{category:kind,code,occurredAt:pendingOccurrence.current})
  })
  setBusy(false)
  if(result.state==='recorded'){
   pendingKey.current=null;setReason('')
   setStatus('Recorded as an immutable, actor-attributed '+kind+'; no external contact was sent.')
   onCommitted()
  }else setStatus(result.state==='stale'?'The case changed. Refresh before submitting again.':
   result.state==='disabled'?'Workspace writes are disabled until Cloudflare access and owner approval.':
   result.state==='unauthorized'?'Your identity does not have this recording permission.':
   'Could not verify the write; keep this input and retry with the same idempotency key.')
 }
 return <section className="space-y-3 rounded-xl border border-border bg-card p-4" aria-label="Record human feedback">
  <h4 className="text-sm font-semibold">Record human feedback · expected case revision {revision}</h4>
  <p className="text-xs text-muted-foreground">Recording a contact does not send a message. A reported outcome is unverified until supported by evidence and reviewed separately.</p>
  <label className="block space-y-1 text-xs font-medium">Record type
   <select disabled={busy} aria-label="Feedback type" className="w-full rounded-md border border-border bg-background p-2" value={kind} onChange={e=>change(e.target.value as typeof kind)}>
    <option value="decision">Human decision</option><option value="action">Action already taken</option>
    <option value="outcome">Reported outcome</option><option value="review">Human evidence review</option>
   </select>
  </label>
  <label className="block space-y-1 text-xs font-medium">{kind==='review'?'Review status':'Code'}
   {kind==='review'?<select disabled={busy} aria-label="Review status" className="w-full rounded-md border border-border bg-background p-2" value={review} onChange={e=>{setReview(e.target.value);pendingKey.current=null}}>
    <option value="in_review">In review</option><option value="approved">Approved for review scope only</option><option value="rejected">Rejected</option>
   </select>:<select disabled={busy} aria-label="Feedback code" className="w-full rounded-md border border-border bg-background p-2" value={code} onChange={e=>{setCode(e.target.value);pendingKey.current=null}}>
    {codes[kind].map(c=><option value={c} key={c}>{label(c)}</option>)}
   </select>}
  </label>
  <label className="block space-y-1 text-xs font-medium">Reason or evidence gap
   <textarea disabled={busy} aria-label="Feedback reason" className="min-h-24 w-full rounded-md border border-border bg-background p-2" maxLength={1200} value={reason} onChange={e=>{setReason(e.target.value);pendingKey.current=null}} placeholder="Describe what actually happened, or why this case should change"/>
  </label>
  <button type="button" className={primary} disabled={busy||reason.trim().length<4} onClick={()=>void submit()}>{busy?'Checking authority…':'Record '+label(kind)}</button>
  {status&&<p className="text-xs text-muted-foreground" role="status">{status}</p>}
 </section>
}
