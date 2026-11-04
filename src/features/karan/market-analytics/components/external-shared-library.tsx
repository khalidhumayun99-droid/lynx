import {useEffect,useRef,useState} from 'react'
import {COMPANY_SCOPE,PRIVATE_INVALIDATION,invalidateSharedPrivate,sharedRead,sharedWrite,type SharedResult,type SharedRoute} from '../lib/external-private-api'
import {ExternalPublishReview,sharedButton,sharedField} from './external-publish-review'
import {ExternalSourceLineage} from './external-source-lineage'
type Row={sourceId:string;revision:number;revisionHash:string;publisher:string;url:string;reviewStatus:string;availability:string;originGroupId:string;status?:string}
type Detail={sourceId:string;revision:number;revisionHash:string;source:Record<string,unknown>;manifest:Record<string,unknown>;excerpt:string}
const stateText=(state:string)=>state==='unauthorized'?'Access expired or your current role does not permit this operation.':state==='disabled'?'Shared external storage is disabled.':state==='stale'?'Source rights or revision changed. Reload explicitly before continuing.':'Unable to verify this request. Reload explicitly before continuing.'
export function ExternalSharedLibrary(){
 const [items,setItems]=useState<Row[]>([]),[detail,setDetail]=useState<Detail|null>(null),[history,setHistory]=useState<Record<string,unknown>[]>([]),[historyCursor,setHistoryCursor]=useState<string|null>(null),[cursor,setCursor]=useState<string|null>(null),[filter,setFilter]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reason,setReason]=useState(''),[decision,setDecision]=useState('approved'),[edit,setEdit]=useState(false),[caseForm,setCaseForm]=useState({question:'',hypothesis:'Needs independent evidence review',market:'Unknown',application:'Unknown'})
 const active=useRef<AbortController|null>(null),generation=useRef(0),alive=useRef(true),retry=useRef<{route:SharedRoute;fingerprint:string;body:Record<string,unknown>}|null>(null)
 function clear(){setItems([]);setDetail(null);setHistory([]);setHistoryCursor(null);setCursor(null);setLoaded(false);setEdit(false);retry.current=null}
 useEffect(()=>{
  alive.current=true
  const invalidate=()=>{generation.current++;active.current?.abort();setBusy(false);clear()}
  const hidden=()=>{if(document.hidden)invalidateSharedPrivate()}
  const expiry=window.setInterval(invalidateSharedPrivate,5*60*1000)
  window.addEventListener(PRIVATE_INVALIDATION,invalidate);document.addEventListener('visibilitychange',hidden)
  return()=>{alive.current=false;generation.current++;active.current?.abort();window.clearInterval(expiry);window.removeEventListener(PRIVATE_INVALIDATION,invalidate);document.removeEventListener('visibilitychange',hidden)}
 },[])
 async function run(route:SharedRoute,body:Record<string,unknown>,write=false):Promise<SharedResult|null>{
  active.current?.abort();const controller=new AbortController();active.current=controller;const current=++generation.current;setBusy(true);setMessage('')
  const result=write?await sharedWrite(route,body,{signal:controller.signal}):await sharedRead(route,body,{enabled:true,signal:controller.signal})
  if(!alive.current||controller.signal.aborted||generation.current!==current)return null
  setBusy(false)
  if(result.state!=='current'&&result.state!=='recorded'){const retained=write&&result.state==='error'?retry.current:null;invalidateSharedPrivate();retry.current=retained;setMessage(stateText(result.state)+' All loaded shared records were cleared. Offline research remains local.');return null}
  return result
 }
 async function load(next?:string){
  clear()
  const result=await run('sources',{scope:COMPANY_SCOPE,pageSize:5,...(next?{cursor:next}:{}),...(filter?{reviewStatus:filter}:{})})
  if(result?.state==='current'){setItems(result.data.items as Row[]);setCursor(typeof result.data.nextCursor==='string'?result.data.nextCursor:null);setLoaded(true);setMessage('Loaded one bounded library page. Claims remain unverified.')}
 }
 async function select(row:Row){
  setDetail(null);setHistory([]);setHistoryCursor(null);setEdit(false);retry.current=null
  const result=await run('source',{scope:COMPANY_SCOPE,sourceId:row.sourceId})
  if(result?.state==='current')setDetail(result.data as unknown as Detail)
 }
 async function loadHistory(next?:string){
  if(!detail)return
  const expected=detail.sourceId
  const result=await run('source-history',{scope:COMPANY_SCOPE,sourceId:expected,...(next?{cursor:next}:{})})
  if(result?.state==='current'){setHistory(result.data.items as Record<string,unknown>[]);setHistoryCursor(typeof result.data.nextCursor==='string'?result.data.nextCursor:null)}
 }
 async function mutate(route:'source-review'|'case-create'){
  if(!detail)return
  const base=route==='source-review'?{scope:COMPANY_SCOPE,sourceId:detail.sourceId,expectedRevision:detail.revision,decision,reason}:{scope:COMPANY_SCOPE,...caseForm,sourceRefs:[{scope:COMPANY_SCOPE,sourceId:detail.sourceId,revision:detail.revision,contentHash:detail.source.sourceHash}]}
  const fingerprint=JSON.stringify(base)
  if(retry.current?.route!==route||retry.current.fingerprint!==fingerprint)retry.current={route,fingerprint,body:{...base,idempotencyKey:crypto.randomUUID()}}
  const pending=retry.current
  const result=await run(route,pending.body,true)
  if(result?.state==='recorded'){
   invalidateSharedPrivate();setReason('');setMessage(route==='source-review'?`Human source review recorded, revision ${String(result.data.revision)}. Reload to inspect the current source. Claims remain unverified.`:`Company internal case recorded: ${String(result.data.caseId)}. It has no client assignment and remains unverified.`)
  }
 }
 return <section aria-label="Shared external evidence library" className="space-y-4 rounded-xl border border-border bg-card p-4">
  <header><h2 className="text-base font-semibold">Shared external evidence library</h2><p className="mt-1 text-xs text-muted-foreground">Company internal · bounded R2 catalog. Shared search index is not enabled (INDEX_UNAVAILABLE). This is a limited library page, not full market coverage. Nothing loads until you request it.</p></header>
  <div className="flex flex-wrap items-end gap-2"><label className="text-xs">Library review filter<select aria-label="Library review filter" className={sharedField} value={filter} onChange={e=>{setFilter(e.target.value);clear()}}><option value="">Authorized sources</option><option value="pending">Pending human review (reviewers only)</option><option value="approved">Approved for research use</option><option value="rejected">Rejected (reviewers only)</option></select></label><button type="button" className={sharedButton} disabled={busy} onClick={()=>void load()}>Load shared external library</button>{cursor&&<button type="button" className={sharedButton} disabled={busy} onClick={()=>void load(cursor)}>Load next bounded page</button>}<button type="button" className={sharedButton} onClick={()=>{active.current?.abort();generation.current++;setBusy(false);clear();setMessage('Shared records cleared from this view.')}}>Clear loaded shared records</button></div>
  {busy&&<p role="status" className="text-xs">Checking authorized shared data…</p>}{message&&<p role="status" className="text-xs">{message}</p>}
  {retry.current&&!detail&&<button className={sharedButton} disabled={busy} type="button" onClick={()=>{const pending=retry.current;if(pending)void run(pending.route,pending.body,true).then(result=>{if(result?.state==='recorded'){invalidateSharedPrivate();setMessage('Exact pending submission was recorded. Reload explicitly to inspect current shared data.')}})}}>Retry exact pending submission</button>}
  {loaded&&items.length===0&&<p className="text-xs">No authorized records in this bounded page.</p>}
  <ul className="space-y-2">{items.map(row=><li key={row.sourceId} className="min-w-0 rounded border border-border p-3 text-xs">{row.status&&row.status!=='current'?<p className="break-all">Source unavailable · {row.status} · {row.sourceId}. Content and metadata are withheld.</p>:<><p className="break-all font-medium">{row.publisher} · {row.reviewStatus} · revision {row.revision}</p><p className="break-all text-muted-foreground">{row.url} · {row.availability} · origin {row.originGroupId}</p><button className={sharedButton+' mt-2'} disabled={busy} type="button" onClick={()=>void select(row)}>Load source {row.sourceId}</button></>}</li>)}</ul>
  {detail&&<article aria-label="Current shared source" className="space-y-4 border-t border-border pt-4">
   <h3 className="break-all text-sm font-semibold">Current shared source · {detail.sourceId} · revision {detail.revision}</h3>
   <ExternalSourceLineage source={detail.source} manifest={detail.manifest} excerpt={detail.excerpt}/>
   <button className={sharedButton} disabled={busy} type="button" onClick={()=>void loadHistory()}>Load source revision history</button>
   {historyCursor&&<button className={sharedButton} disabled={busy} type="button" onClick={()=>void loadHistory(historyCursor)}>Load next source history page</button>}
   {history.length>0&&<section aria-label="Shared source revision history"><h4 className="text-xs font-semibold">Immutable source revision history</h4><ol className="space-y-2">{history.map(item=><li key={String(item.revision)} className="min-w-0 text-xs"><p className="break-all">Revision {String(item.revision)} · {String(item.revisionHash)}</p>{!!item.source&&!!item.manifest&&<ExternalSourceLineage source={item.source as Record<string,unknown>} manifest={item.manifest as Record<string,unknown>} excerpt={typeof item.excerpt==='string'?item.excerpt:''}/>}</li>)}</ol></section>}
   <section aria-label="Human source review" className="space-y-3 rounded border border-border p-3"><h4 className="text-sm font-semibold">Record a human source review</h4><p className="text-xs">Requires a separate authorized reviewer or rights administrator. Server attributes the actor and audit time. Approval does not verify claims.</p><label className="block text-xs">Review decision<select aria-label="Source review decision" className={sharedField} value={decision} onChange={e=>{setDecision(e.target.value);retry.current=null}}>{['approved','rejected','rights_revoked','temporarily_inaccessible','content_changed','removed'].map(x=><option key={x}>{x}</option>)}</select></label><label className="block text-xs">Review reason<textarea aria-label="Source review reason" className={sharedField} maxLength={1200} value={reason} onChange={e=>{setReason(e.target.value);retry.current=null}}/></label><button className={sharedButton} disabled={busy||reason.trim().length<4} type="button" onClick={()=>void mutate('source-review')}>Record source review</button></section>
   <button className={sharedButton} disabled={busy} type="button" onClick={()=>setEdit(x=>!x)}>Prepare new source revision</button>
   {edit&&<ExternalPublishReview key={detail.sourceId+':'+detail.revision} edit={detail} onRecorded={()=>{invalidateSharedPrivate();setMessage('New immutable revision saved. Reload to inspect its pending human review.')}}/>}
   {detail.source.reviewStatus==='approved'&&Array.isArray(detail.source.observations)&&detail.source.observations.length>0&&<section aria-label="Company internal research case" className="space-y-3 rounded border border-border p-3"><h4 className="text-sm font-semibold">Create a company internal research case</h4><p className="text-xs">No client assignment. Pins this approved source revision and content hash; the server rechecks current rights. Reported claims remain unverified.</p>{(['question','hypothesis','market','application'] as const).map(k=><label key={k} className="block text-xs">{k}<input aria-label={'Shared case '+k} className={sharedField} maxLength={k==='question'||k==='hypothesis'?1500:250} value={caseForm[k]} onChange={e=>{setCaseForm(p=>({...p,[k]:e.target.value}));retry.current=null}}/></label>)}<button className={sharedButton} disabled={busy||caseForm.question.trim().length<3} type="button" onClick={()=>void mutate('case-create')}>Create no-client research case</button></section>}
  </article>}
 </section>
}
