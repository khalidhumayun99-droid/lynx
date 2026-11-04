import {useEffect,useRef,useState} from 'react'
import type {EntryDraft} from '../lib/offline-entry'
import {COMPANY_SCOPE,PRIVATE_INVALIDATION,invalidateSharedPrivate,selectLocalSource,sharedWrite,validateSharedInput} from '../lib/external-private-api'

export const sharedField='min-w-0 w-full rounded-md border border-border bg-background px-3 py-2 text-xs'
export const sharedButton='rounded-md border border-border bg-card px-3 py-2 text-xs hover:bg-muted disabled:opacity-50'
const blank={publisher:'',url:'',publishedAt:'',originUrl:'',syndicatedFrom:'',eventAt:'',collectedAt:'',rightsNote:'',reuseStatus:'unknown',retention:'metadata_only',excerpt:'',claim:'',assertionKind:'reported',modality:'unknown',polarity:'unknown'}
type Seed={sourceId:string;revision:number;source:Record<string,unknown>;manifest:Record<string,unknown>;excerpt:string}
export function ExternalPublishReview({draft,edit,onRecorded}:{draft?:EntryDraft|null;edit?:Seed;onRecorded?:()=>void}){
 const [selected,setSelected]=useState(''),[form,setForm]=useState(()=>{
  const s=edit?.source,rights=s?.rights as Record<string,unknown>|undefined,lineage=s?.lineage as Record<string,unknown>|undefined
  return {...blank,collectedAt:new Date().toISOString(),...(s?{publisher:String(s.publisher),url:String(s.url),publishedAt:String(s.publishedAt??''),collectedAt:String(s.collectedAt),originUrl:String(lineage?.originUrl??s.url),syndicatedFrom:String(lineage?.syndicatedFrom??''),reuseStatus:String(rights?.reuseStatus??'unknown'),rightsNote:String(rights?.note??''),retention:String(edit?.manifest.retention??'metadata_only'),eventAt:String(edit?.manifest.eventAt??''),excerpt:edit?.excerpt??''}:{})}
 }),[observation,setObservation]=useState(false),[consent,setConsent]=useState(false),[preview,setPreview]=useState<Record<string,unknown>|null>(null),[receipt,setReceipt]=useState<Record<string,unknown>|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const pending=useRef<Record<string,unknown>|null>(null),abort=useRef<AbortController|null>(null),alive=useRef(true)
 useEffect(()=>{alive.current=true;const clear=()=>{setReceipt(null);abort.current?.abort();setBusy(false)};window.addEventListener(PRIVATE_INVALIDATION,clear);return()=>{alive.current=false;abort.current?.abort();window.removeEventListener(PRIVATE_INVALIDATION,clear)}},[])
 useEffect(()=>{if(!edit){setSelected('');setPreview(null);setConsent(false);pending.current=null}},[draft,edit])
 const reset=()=>{setPreview(null);setConsent(false);pending.current=null;setReceipt(null)}
 function choose(id:string){
  reset();setSelected(id);const metadata=selectLocalSource(draft,id)
  setForm(p=>({...p,publisher:metadata?.publisher??'',url:metadata?.url??'',publishedAt:metadata?.publishedAt??'',originUrl:metadata?.url??'',excerpt:'',claim:''}));setObservation(false)
 }
 function change(key:keyof typeof blank,value:string){reset();setForm(p=>({...p,[key]:value,...(key==='retention'&&value==='metadata_only'?{excerpt:'',claim:''}:{})}));if(key==='retention'&&value==='metadata_only')setObservation(false)}
 function prepare(){
  if(!edit&&!selectLocalSource(draft,selected)){setMessage('Select one existing local source record first.');return}
  const body={scope:COMPANY_SCOPE,idempotencyKey:crypto.randomUUID(),consent:true,expectedRevision:edit?.revision??0,...(edit?{sourceId:edit.sourceId}:{}),draft:{
   publisher:form.publisher,url:form.url,publishedAt:form.publishedAt||null,collectedAt:form.collectedAt,eventAt:form.eventAt||null,originUrl:form.originUrl,syndicatedFrom:form.syndicatedFrom||null,reuseStatus:form.reuseStatus,rightsNote:form.rightsNote,retention:form.retention,excerpt:form.retention==='excerpt'?form.excerpt:'',
   observations:observation&&form.retention==='excerpt'?[{observationId:'selected_001',claim:form.claim,assertionKind:form.assertionKind,modality:form.modality,polarity:form.polarity,startOffset:0,endOffset:form.excerpt.length}]:[],
  }}
  const accepted=validateSharedInput('source-submit',body)
  if(!accepted){setMessage('Check HTTPS URLs, UTC timestamps, rights and selected excerpt. Unknown or restricted rights permit metadata only.');return}
  pending.current=accepted;setPreview(accepted);setConsent(false);setMessage('Review the exact selected payload below before consenting. No data has been sent.')
 }
 async function save(){
  if(!consent||!preview||!pending.current||busy)return
  abort.current?.abort();const current=new AbortController();abort.current=current;setBusy(true)
  const result=await sharedWrite('source-submit',pending.current,{signal:current.signal})
  if(!alive.current||current.signal.aborted)return
  setBusy(false)
  if(result.state==='recorded'){setReceipt(result.data);setConsent(false);pending.current=null;setPreview(null);setMessage('Source saved as an unverified claim. Human review is separate.');onRecorded?.()}
  else{invalidateSharedPrivate();setMessage(result.state==='unauthorized'?'Access expired or your current role cannot submit sources. Your local draft remains.':result.state==='disabled'?'Shared storage is disabled. Your local draft remains.':result.state==='stale'?'Source revision is stale. Reload the source before preparing another revision. Your local draft remains.':'Could not verify the save. Your local draft remains; retry sends the exact same payload and key.');if(result.state==='stale'){pending.current=null;setPreview(null);setConsent(false)}}
 }
 return <section aria-label={edit?'Edit shared source revision':'Publish selected local evidence'} className="space-y-3 rounded-lg border border-border bg-card p-4">
  <h3 className="text-sm font-semibold">{edit?'Prepare a new source revision':'Publish selected external evidence'}</h3>
  <p className="text-xs text-muted-foreground">Choose one local record. Its URL, publisher and claimed publication time are copied. Local notes, annotations, research questions and other records stay local. Enter only an allowed quotation and deliberately selected claim. Claims remain unverified.</p>
  {!edit&&<label className="block text-xs">Existing local source record<select aria-label="Existing local source record" className={sharedField} value={selected} onChange={e=>choose(e.target.value)}><option value="">Choose one record</option>{draft?.brief.cards.map(c=><option key={c.sourceId} value={c.sourceId}>{c.publisher} · {c.title}</option>)}</select></label>}
  {(edit||selected)&&<>
   <p className="text-xs">Destination: company internal · {edit?`source ${edit.sourceId}, expected revision ${edit.revision}`:'new source, expected revision 0'} · no client assignment</p>
   <div className="grid gap-3 md:grid-cols-2">
    {(['publisher','url','publishedAt','collectedAt','eventAt','originUrl','syndicatedFrom','rightsNote'] as const).map(k=><label key={k} className="block text-xs">{({publisher:'Publisher',url:'Source HTTPS URL',publishedAt:'Claimed publication time (UTC, optional)',collectedAt:'Manually collected time (UTC)',eventAt:'Reported event time (UTC, optional)',originUrl:'Original HTTPS URL',syndicatedFrom:'Syndicated from HTTPS URL (optional)',rightsNote:'Rights / permission note'})[k]}<input aria-label={'Shared '+k} className={sharedField} maxLength={k==='rightsNote'?1500:k.includes('Url')||k==='url'||k==='syndicatedFrom'?2048:250} value={form[k]} onChange={e=>change(k,e.target.value)}/></label>)}
    <label className="text-xs">Reuse rights<select aria-label="Reuse rights" className={sharedField} value={form.reuseStatus} onChange={e=>change('reuseStatus',e.target.value)}>{['unknown','permitted','restricted','prohibited'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="text-xs">Retained content<select aria-label="Retained content" className={sharedField} value={form.retention} onChange={e=>change('retention',e.target.value)}><option value="metadata_only">Metadata only</option><option value="excerpt">Allowed selected excerpt</option></select></label>
   </div>
   {form.retention==='excerpt'&&<><label className="block text-xs">Allowed selected quotation<textarea aria-label="Allowed selected quotation" className={sharedField} rows={4} maxLength={12000} value={form.excerpt} onChange={e=>change('excerpt',e.target.value)}/></label>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={observation} onChange={e=>{reset();setObservation(e.target.checked)}}/>Include this deliberately selected observation</label>
    {observation&&<><label className="block text-xs">Selected observation claim<textarea aria-label="Selected observation claim" className={sharedField} maxLength={2500} value={form.claim} onChange={e=>change('claim',e.target.value)}/></label><div className="grid gap-3 md:grid-cols-3">{(['assertionKind','modality','polarity'] as const).map(k=><label key={k} className="text-xs">{k}<select aria-label={'Observation '+k} className={sharedField} value={form[k]} onChange={e=>change(k,e.target.value)}>{({assertionKind:['reported','inferred','negated','hypothetical'],modality:['confirmed','proposed','conditional','unknown'],polarity:['positive','negative','neutral','unknown']})[k].map(x=><option key={x}>{x}</option>)}</select></label>)}</div><p className="text-xs text-muted-foreground">Evidence offsets: 0–{form.excerpt.length} in the selected quotation. This records the scope of evidence, not independent verification.</p></>}
   </>}
   <button type="button" className={sharedButton} disabled={busy} onClick={prepare}>Preview selected publication</button>
   {preview&&<div className="space-y-3"><h4 className="text-xs font-semibold">Exact outbound payload · not yet sent</h4><pre aria-label="Selected publication preview" className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded border border-border p-3 text-[11px]">{JSON.stringify(preview,null,2)}</pre><label className="flex items-start gap-2 text-xs"><input type="checkbox" aria-label="Consent to store selected source" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I approve storing exactly this selected metadata / quotation and claim in the company internal shared workspace, subject to server policy and human review.</label><button type="button" className={sharedButton} disabled={!consent||busy} onClick={()=>void save()}>{busy?'Saving selected source…':'Save selected source'}</button></div>}
  </>}
  {message&&<p role="status" className="text-xs">{message}</p>}
  {receipt&&<p className="break-all text-xs">Authoritative server receipt: {String(receipt.sourceId)} · revision {String(receipt.revision)} · {String(receipt.reviewStatus)} · {String(receipt.revisionHash)} · recorded {String(receipt.recordedAt)}. Claim verification: unverified.</p>}
 </section>
}
