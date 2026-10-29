import {useState} from 'react'
import {clearPendingBatchCommand,clearPendingBatchKey,executePendingBatchCommand,loadPendingBatchKey,preparePendingBatchCommand,
 previewWorkspaceBatch,readPendingBatchCommand,readWorkspaceBatchStatus,startWorkspaceBatch,
 type BatchResult,type PendingBatchCommand,type SourcePin} from '../lib/workspace-batch-api'
import {clearPendingDispatchKey,loadPendingDispatchKey,queueApprovedWorkDispatch,readApprovedWorkDispatch,reconcileApprovedWorkDispatch,controlApprovedWorkDispatch,type ApprovedDispatchResult} from '../lib/workspace-refresh-api'

const field='w-full rounded-md border border-border bg-background px-3 py-2 text-xs'
const button='rounded-md border border-border bg-background px-3 py-2 text-xs font-medium disabled:opacity-50'
async function selectionId(previewToken:string,selectedSources:SourcePin[]){
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({previewToken,selectedSources})))
 return Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')
}
const displayTime=(iso?:string)=>{if(!iso||!Number.isFinite(Date.parse(iso)))return 'unknown';const date=new Date(iso);return `${date.toISOString()} UTC | ${date.toLocaleString()} local`}

/** User-triggered only. No effects, background prefetch, polling or automatic retries. */
export function WorkspaceBatchPanel(){
 const [limit,setLimit]=useState('5'),[preview,setPreview]=useState<BatchResult|null>(null),[selected,setSelected]=useState<string[]>([])
 const [batchId,setBatchId]=useState(''),[status,setStatus]=useState<BatchResult|null>(null),[busy,setBusy]=useState(false)
 const [dispatchId,setDispatchId]=useState(''),[dispatchStatus,setDispatchStatus]=useState<ApprovedDispatchResult|null>(null)
 const [pending,setPending]=useState<PendingBatchCommand|null>(null)
 const [message,setMessage]=useState('No batch loaded. Nothing runs automatically.')
 const current=status?.status==='current'?status:null
 const activeItem=current?.items?.[current.cursor??0]
 async function run(command:()=>Promise<BatchResult>):Promise<BatchResult|null>{
  if(busy)return null;setBusy(true)
  try{
   const result=await command()
   if(result.status==='current'){
    setStatus(result);if(result.batchId)setBatchId(result.batchId)
    setMessage('Current signed status loaded. Processing completion is not human verification.')
   }else if(result.status==='replayed'){
    setStatus(null);setMessage('Original command receipt recovered. Read current batch status before any new action.')
   }else if(result.status==='not_found'){
    setStatus(null);setMessage('No approved batch found.')
   }else{
    setMessage('Preview ready. Select exact source revisions and explicitly start.')
   }
   return result
  }catch(e){
   const error=String((e as Error)?.message??'MI09C_BATCH_UNAVAILABLE')
   // Fail closed on access revocation or stale policy. No private meeting content is retained.
   if(/UNAUTHORIZED|STALE|INVALID|UNAVAILABLE|DISABLED/.test(error)){setStatus(null);setPreview(null);setSelected([])}
   setMessage(error+'. No automatic retry occurred. Use the same approved command only after checking its outcome.')
   return null
  }finally{setBusy(false)}
 }
 async function discover(next=false){
  const previous=next?preview:null
  const result=await run(()=>previewWorkspaceBatch({expectedDiscoveryRevision:previous?.discoveryRevision??null,
   limit:Number(limit),cursor:previous?.nextCursor??null}))
  if(result?.status==='ready'){setPreview(result);setSelected([])}
 }
 function toggle(id:string){setSelected(old=>old.includes(id)?old.filter(x=>x!==id):old.length>=5?old:[...old,id])}
 async function start(){
  const chosen=(preview?.candidates??[]).filter(x=>selected.includes(x.sourceId))
  if(!preview?.previewToken||!chosen.length)return
  const identity=await selectionId(preview.previewToken,chosen),key=loadPendingBatchKey('start',identity)
  const result=await run(()=>startWorkspaceBatch({previewToken:preview.previewToken!,selectedSources:chosen,idempotencyKey:key}))
  if(result?.status==='current')clearPendingBatchKey('start',identity)
 }
 async function readStatus(){
  const result=await run(()=>readWorkspaceBatchStatus(batchId))
  if(result?.status==='current')setPending(readPendingBatchCommand(batchId))
 }
 async function command(kind:'advance'|'pause'|'resume'|'reconcile'){
  if(!current?.batchId||!current.revision)return
  if(readPendingBatchCommand(current.batchId)){setPending(readPendingBatchCommand(current.batchId));setMessage('Recover the previous command receipt before starting another checkpoint.');return}
  const saved=preparePendingBatchCommand(kind,{batchId:current.batchId,expectedBatchRevision:current.revision,
   ...(kind==='advance'?{expectedActiveJobRevision:activeItem?.jobRevision??null}:{})})
  setPending(saved);const result=await run(()=>executePendingBatchCommand(saved))
  if(result?.status==='current'||result?.status==='replayed'){clearPendingBatchCommand(current.batchId);setPending(null)}
 }
 async function recover(){
  if(!current?.batchId)return
  const saved=readPendingBatchCommand(current.batchId);if(!saved){setPending(null);return}
  const result=await run(()=>executePendingBatchCommand(saved))
  if(result?.status==='current'||result?.status==='replayed'){clearPendingBatchCommand(current.batchId);setPending(null)}
 }
 async function queueDispatch(){
  if(!current?.batchId||!current.revision||current.phase!=='ready')return
  const key=loadPendingDispatchKey(current.batchId)
  try{setBusy(true);const result=await queueApprovedWorkDispatch({target:'selective_batch',batchId:current.batchId,
   expectedBatchRevision:current.revision,expectedActiveJobRevision:activeItem?.jobRevision??null,idempotencyKey:key})
   clearPendingDispatchKey(current.batchId);setDispatchId(result.dispatchId);setDispatchStatus(result)
   setMessage('One explicitly approved batch checkpoint was queued. No following batch item is authorized.')
  }catch(error){setMessage(String((error as Error).message||'Dispatch unavailable')+'. No automatic retry occurred.')}
  finally{setBusy(false)}
 }
 async function readDispatch(){
  if(!dispatchId)return
  try{setBusy(true);setDispatchStatus(await readApprovedWorkDispatch(dispatchId));setMessage('Signed dispatch status loaded. No polling or retry was started.')}
  catch(error){setMessage(String((error as Error).message||'Dispatch unavailable'))}finally{setBusy(false)}
 }
 async function reconcileDispatch(){
  if(!dispatchStatus||dispatchStatus.status!=='outcome_unknown')return
  const key=loadPendingDispatchKey(dispatchId+'-reconcile')
  try{setBusy(true);const result=await reconcileApprovedWorkDispatch({dispatchId,expectedRevision:dispatchStatus.revision??0,idempotencyKey:key})
   clearPendingDispatchKey(dispatchId+'-reconcile');setDispatchStatus(result);setMessage('Outcome reconciled without re-running source processing. Review the batch status before another action.')
  }catch(error){setMessage(String((error as Error).message||'Reconciliation unavailable'))}finally{setBusy(false)}
 }
 async function controlDispatch(action:'pause'|'resume'){
  if(!dispatchStatus)return
  const identity=dispatchId+'-'+action,key=loadPendingDispatchKey(identity)
  try{setBusy(true);const result=await controlApprovedWorkDispatch(action,{dispatchId,expectedRevision:dispatchStatus.revision??0,idempotencyKey:key})
   clearPendingDispatchKey(identity);setDispatchStatus(result);setMessage(action==='pause'?'Dispatch paused. No further queue delivery will execute it.':'Dispatch resumed and one queue delivery submitted.')
  }catch(error){setMessage(String((error as Error).message||'Dispatch control unavailable'))}finally{setBusy(false)}
 }
 return <section aria-label="Internal selective archived-source batch" className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm">
  <div><h3 className="text-sm font-semibold">Selective batch — 9C-1</h3>
   <p className="text-xs leading-5 text-muted-foreground">Reviewer-only, approved archived Bremer revisions. No new source collection, crawling, scheduling or automatic processing. Each advance processes at most one source revision.</p></div>
  <div className="flex flex-wrap items-end gap-2">
   <label className="max-w-32 text-xs">Candidates (1–5)<input className={field} type="number" min={1} max={5} value={limit} onChange={(e:{target:{value:string}})=>setLimit(e.target.value)}/></label>
   <button type="button" className={button} disabled={busy||!Number.isInteger(Number(limit))||Number(limit)<1||Number(limit)>5} onClick={()=>discover(false)}>Discover &amp; preview</button>
   <button type="button" className={button} disabled={busy||!preview?.nextCursor} onClick={()=>discover(true)}>Next bounded page</button>
  </div>
  {preview&&<div className="space-y-2 rounded bg-muted p-3 text-xs">
   <p>Changed archived sources: {preview.candidateCount??0} · scanned: {preview.scanned??0} · quota remaining: {preview.quota?.remaining??'unknown'} (UTC day {preview.quota?.utcDay??'unknown'})</p>
   {(preview.candidates??[]).map((source,i)=><label key={source.sourceId} className="flex items-center gap-2">
    <input type="checkbox" disabled={busy} checked={selected.includes(source.sourceId)} onChange={()=>toggle(source.sourceId)}/>
    <span>Approved archived revision {i+1} · version {source.sourceVersion} · source {source.sourceId.slice(0,10)}…</span>
   </label>)}
   <button type="button" className={button} disabled={busy||selected.length===0||!preview.previewToken} onClick={start}>Start selected ({selected.length})</button>
  </div>}
  <div className="flex flex-wrap items-end gap-2">
   <label className="min-w-64 flex-1 text-xs">Batch ID<input className={field} value={batchId} onChange={(e:{target:{value:string}})=>setBatchId(e.target.value)} placeholder="batch_<40 hex digits>"/></label>
   <button type="button" className={button} disabled={busy||!/^batch_[a-f0-9]{40}$/.test(batchId)} onClick={readStatus}>Read current status</button>
  </div>
  <div className="flex flex-wrap gap-2">
   <button type="button" className={button} disabled={busy||pending!==null||current?.phase!=='ready'} onClick={()=>command('advance')}>Advance one source</button>
   <button type="button" className={button} disabled={busy||pending!==null||current?.phase!=='ready'} onClick={queueDispatch}>Queue one approved source</button>
   <button type="button" className={button} disabled={busy||pending!==null||current?.phase!=='ready'} onClick={()=>command('pause')}>Pause batch</button>
   <button type="button" className={button} disabled={busy||pending!==null||current?.phase!=='paused'} onClick={()=>command('resume')}>Resume batch</button>
   <button type="button" className={button} disabled={busy||pending===null} onClick={recover}>Recover previous command receipt</button>
   <button type="button" className={button} disabled={busy||pending!==null||!((current?.phase==='blocked'&&(current.counts?.needs_operator??0)>0)||
    (current?.phase==='running'&&activeItem?.phase==='executing'))} onClick={()=>command('reconcile')}>Reconcile observed outcome</button>
  </div>
  {dispatchId&&<div className="space-y-2 rounded bg-muted p-3 text-xs"><div className="flex flex-wrap items-end gap-2"><label className="min-w-64 flex-1">Dispatch ID<input className={field} value={dispatchId} onChange={e=>setDispatchId(e.target.value)}/></label><button type="button" className={button} disabled={busy} onClick={readDispatch}>Read dispatch status</button><button type="button" className={button} disabled={busy||dispatchStatus?.status!=='queued'&&dispatchStatus?.status!=='retry_wait'} onClick={()=>controlDispatch('pause')}>Pause dispatch</button><button type="button" className={button} disabled={busy||dispatchStatus?.status!=='paused'} onClick={()=>controlDispatch('resume')}>Resume dispatch</button><button type="button" className={button} disabled={busy||dispatchStatus?.status!=='outcome_unknown'} onClick={reconcileDispatch}>Reconcile observed outcome</button></div>{dispatchStatus&&<dl className="grid gap-2 sm:grid-cols-3"><div><dt>Queue status</dt><dd>{dispatchStatus.status}</dd></div><div><dt>Attempts</dt><dd>{dispatchStatus.attempts??'—'} / {dispatchStatus.maxAttempts??'—'}</dd></div><div><dt>Batch phase</dt><dd>{dispatchStatus.targetPhase??'unknown'}</dd></div><div><dt>Batch revision</dt><dd>{dispatchStatus.targetRevision??'unknown'}</dd></div><div><dt>Last issue</dt><dd>{dispatchStatus.lastErrorCode??'none'}</dd></div></dl>}</div>}
  {current&&<div className="rounded bg-muted p-3 text-xs">
   <dl className="grid gap-2 sm:grid-cols-3"><div><dt>Batch phase</dt><dd>{current.phase}</dd></div>
    <div><dt>Processed / total</dt><dd>{current.cursor??0} / {current.total??0}</dd></div>
    <div><dt>Batch revision</dt><dd>{current.revision}</dd></div>
    <div><dt>Updated</dt><dd>{displayTime(current.updatedAt)}</dd></div>
    <div><dt>Completed source receipts</dt><dd>{current.counts?.completed??0} (not human-verified)</dd></div>
    <div><dt>Requires review</dt><dd>{(current.counts?.stale??0)+(current.counts?.needs_operator??0)+(current.counts?.quarantined??0)} source(s)</dd></div></dl>
   {current.phase==='running'&&<p>Interrupted or in-progress checkpoint: verify the original command before retrying. No automatic recovery was started.</p>}
   {activeItem?.jobId&&<p>Admitted Step 9B job: <code>{activeItem.jobId}</code>. If reconciliation leaves this source needing operator review, use that ID in the existing manual refresh controls.</p>}
  </div>}
  <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{message}</p>
 </section>
}
