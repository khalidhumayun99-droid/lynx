import {useRef, useState, type ChangeEvent, type ReactNode} from 'react'
import {
  addNote, deleteReview, downloadLocalReview, exportLocalEvidence, ENTRY_SIGNALS, newCase,
  removeNote, restoreLocalResearch, restoreTaskForm, startReview, updateReview, viewDraft, viewReview,
  type EntryCase, type EntryCitation, type EntryDraft, type EntryNote,
  type EntryReview, type EntrySignal, type ReviewDraft,
} from '../lib/offline-entry'
import type {OfflineWorkspace} from '../lib/offline-workspace'
import {ExternalPublishReview} from './external-publish-review'

const field='lynx-mi-input w-full rounded-md border border-border bg-background px-3 py-2 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const button='lynx-mi-action rounded-md border border-border bg-card px-3 py-2 text-[12px] font-medium hover:bg-muted'
const prominent='lynx-mi-action lynx-mi-action-primary rounded-md bg-primary px-3 py-2 text-[12px] font-medium text-primary-foreground hover:bg-primary/90'
const caption='text-[11px] leading-5 text-muted-foreground'
const currentDay=()=>new Date().toISOString().slice(0,10)
const blankNote=(angle:EntrySignal):EntryNote=>({
 publisher:'',url:'',title:'',publishedOn:'',signalType:angle,polarity:'context_only',
 note:'',rootGroup:'',sourceRole:'operator_note',indicatorId:'context_observation',
 unit:'qualitative',geography:'US',referenceYear:'',naicsVintage:'',naicsCode:'',
 methodologyId:'operator_notes',valueStatus:'not_applicable',value:'',
})
const blankCitation=():EntryCitation=>({url:'',title:'',section:'',publisherLabel:'',publishedOn:''})
type Props={onReport:(result:OfflineWorkspace|null)=>void}
function Label({title,children}:{title:string;children:ReactNode}){
 return <label className="block space-y-1.5 text-[11px] font-medium">{title}{children}</label>
}
export function NativeOfflineResearch({onReport}:Props){
 const inputFile=useRef<HTMLInputElement|null>(null)
 const [importing,setImporting]=useState(false)
 const [caseForm,setCaseForm]=useState<EntryCase>({
  origin:'operator_supplied',asOfDate:currentDay(),market:'',region:'',
  question:'',lookbackDays:90,signalTypes:['demand','capacity','risk'],
 })
 const [draft,setDraft]=useState<EntryDraft|null>(null)
 const [review,setReview]=useState<ReviewDraft|null>(null)
 const [note,setNote]=useState<EntryNote>(blankNote('demand'))
 const [reviewForm,setReviewForm]=useState<EntryReview|null>(null)
 const [error,setError]=useState<string|null>(null)
 const [message,setMessage]=useState<string|null>(null)
 const fail=(e:unknown)=>{setError(e instanceof Error?e.message:'Offline validation rejected this input.');setMessage(null)}
 const success=(text:string)=>{setError(null);setMessage(text)}
 const chooseSignal=(s:EntrySignal,checked:boolean)=>{
  setCaseForm(p=>({...p,signalTypes:checked?[...p.signalTypes,s]:p.signalTypes.filter(x=>x!==s)}))
 }
 function begin(){
  try{
   const next=newCase(caseForm);const report=viewDraft(next)
   setDraft(next);setReview(null);setReviewForm(null)
   setNote(blankNote(caseForm.signalTypes[0]??'demand'));onReport(report)
   success('Local research case created. All signals are unverified.')
  }catch(e){fail(e)}
 }
 function add(){
  if(!draft)return
  try{
   if(review?.reviews.length && !window.confirm('Adding evidence discards existing task-linked human reviews. Continue?'))return
   const next=addNote(draft,note);const report=viewDraft(next)
   setDraft(next);setReview(null);setReviewForm(null);onReport(report)
   setNote(blankNote(draft.brief.research.signalTypes[0]??'demand'))
   success('Unverified source note added; any previous task-linked review was cleared.')
  }catch(e){fail(e)}
 }
 function remove(id:string){
  if(!draft)return
  try{
   if(review?.reviews.length && !window.confirm('Removing evidence discards existing task-linked human reviews. Continue?'))return
   const next=removeNote(draft,id);const report=viewDraft(next)
   setDraft(next);setReview(null);setReviewForm(null);onReport(report)
   success('Source removed; task-linked reviews cleared.')
  }catch(e){fail(e)}
 }
 function prepare(){
  if(!draft)return
  try{
   const next=review??startReview(draft);setReview(next);setReviewForm(null)
   onReport(viewReview(next));success('Research task queue prepared. Reviews remain unverified.')
  }catch(e){fail(e)}
 }
 function log(){
  if(!review||!reviewForm)return
  try{
   const next=updateReview(review,reviewForm);const report=viewReview(next)
   setReview(next);onReport(report);success('Unverified human activity saved in this browser session.')
  }catch(e){fail(e)}
 }
 function erase(){
  if(!review||!reviewForm)return
  try{
   const next=deleteReview(review,reviewForm.taskId)
   setReview(next);onReport(viewReview(next));setReviewForm(null)
   success('Unverified activity removed.')
  }catch(e){fail(e)}
 }
 function downloadFile(filename:string,contents:string){
  const blob=new Blob([contents],{type:'application/json'})
  const url=URL.createObjectURL(blob)
  const anchor=document.createElement('a')
  anchor.href=url;anchor.download=filename
  // A temporary DOM link is more interoperable than clicking a detached anchor.
  document.body.appendChild(anchor)
  anchor.click();anchor.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1500)
 }
 function download(kind:'evidence'|'review'){
  try{
   if(kind==='evidence'&&draft)
    downloadFile('market.operator-evidence-quality.json',exportLocalEvidence(draft))
   else if(kind==='review'&&review)
    downloadFile('market.operator-human-review.json',downloadLocalReview(review))
   else return
   success('Original offline research JSON prepared for local download. No upload occurred.')
  }catch(e){fail(e)}
 }
 function discard(){
  if(!draft||!window.confirm('Discard this browser-only research and any unsaved activity?'))return
  setDraft(null);setReview(null);setReviewForm(null)
  onReport(null);success('Local case cleared. Start a new case or import a saved 10K/10M file.')
 }
 async function importFile(event:ChangeEvent<HTMLInputElement>){
  const picker=event.currentTarget,selected=picker.files?.[0]
  if(!selected)return
  if(draft&&!window.confirm('Replace the browser-only case with this saved 10K/10M file?')){
   picker.value='';return
  }
  setImporting(true)
  try{
   if(selected.size===0||selected.size>256*1024)
    throw new TypeError('Original CHUCK input must be nonempty and at most 256 KiB; 10K limit is 64 KiB.')
   const found=restoreLocalResearch(selected.name,await selected.text())
   const source=found.draft.brief
   setCaseForm({
    origin:source.origin,asOfDate:source.asOf.slice(0,10),
    market:source.research.market,region:source.research.region,
    question:source.research.question,lookbackDays:source.research.lookbackDays,
    signalTypes:[...source.research.signalTypes],
   })
   setDraft(found.draft);setReview(found.review);setReviewForm(null)
   setNote(blankNote(source.research.signalTypes[0]??'demand'))
   onReport(found.workspace)
   success('Original 10K/10M research resumed locally; all evidence and citations remain unverified.')
  }catch(e){fail(e)}
  finally{setImporting(false);picker.value=''}
 }
 function setCitation(index:number,key:keyof EntryCitation,value:string){
  setReviewForm(p=>p?({...p,citations:p.citations.map((c,i)=>i===index?{...c,[key]:value}:c)}):p)
 }
 const taskItems=review?viewReview(review).tasks:[]
 return <div className="space-y-4">
  <header className="lynx-mi-card rounded-lg border border-border bg-card p-4">
   <h2 className="text-[14px] font-semibold">Build research · offline</h2>
   <p className={caption+' mt-1'}>Create a local research case, record unverified evidence, and log task-linked human work. The original CHUCK 10K–10N validation rules are reused. Research stays local. Shared publication below requires selecting a record, previewing its exact payload and explicit consent.</p>
  </header>
  {error&&<div role="alert" className="rounded-md border border-destructive/40 p-3 text-[12px]">{error}</div>}
  {message&&<p role="status" className={caption}>{message}</p>}
  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
   <input ref={inputFile} type="file" accept=".json,application/json" aria-label="Select original CHUCK 10K or 10M JSON" className="sr-only" onChange={importFile}/>
   <button className={button} disabled={importing} type="button" onClick={()=>inputFile.current?.click()}>{importing?'Checking original file locally…':'Resume saved 10K / 10M research'}</button>
   <span className={caption}>Editable source-of-truth inputs only; result-only 10N reports cannot be edited.</span>
  </div>
  {!draft?<section className="space-y-4 rounded-lg border border-border bg-card p-4">
   <h3 className="text-[13px] font-semibold">1. Research question</h3>
   <div className="grid gap-3 md:grid-cols-2">
    <Label title="Market"><input className={field} maxLength={120} value={caseForm.market} onChange={e=>setCaseForm(p=>({...p,market:e.target.value}))} placeholder="e.g., industrial casting"/></Label>
    <Label title="Region"><input className={field} maxLength={80} value={caseForm.region} onChange={e=>setCaseForm(p=>({...p,region:e.target.value}))} placeholder="e.g., United States"/></Label>
    <div className="md:col-span-2"><Label title="Research question"><textarea aria-label="Research question" rows={2} className={field} maxLength={500} value={caseForm.question} onChange={e=>setCaseForm(p=>({...p,question:e.target.value}))} placeholder="What evidence suggests changing demand, supply and risk?"/></Label></div>
    <Label title="Snapshot date (UTC)"><input type="date" className={field} max={currentDay()} value={caseForm.asOfDate} onChange={e=>setCaseForm(p=>({...p,asOfDate:e.target.value}))}/></Label>
    <Label title="Lookback days"><input type="number" min={1} max={365} className={field} value={caseForm.lookbackDays} onChange={e=>setCaseForm(p=>({...p,lookbackDays:Number(e.target.value)}))}/></Label>
    <Label title="Source origin"><select className={field} value={caseForm.origin} onChange={e=>setCaseForm(p=>({...p,origin:e.target.value as EntryCase['origin']}))}>
      <option value="operator_supplied">Operator-supplied public URL · unverified</option>
      <option value="fictional_demo">Fictional demonstration only</option>
    </select></Label>
   </div>
   <fieldset><legend className="mb-2 text-[11px] font-medium">Research angles (1–8)</legend>
    <div className="flex flex-wrap gap-3">{ENTRY_SIGNALS.map(s=><label key={s} className="flex items-center gap-1.5 text-[12px] capitalize"><input type="checkbox" checked={caseForm.signalTypes.includes(s)} onChange={e=>chooseSignal(s,e.target.checked)}/>{s.replaceAll('_',' ')}</label>)}</div>
   </fieldset>
   <button className={prominent} type="button" onClick={begin}>Start new local case</button>
  </section>:<section className="lynx-mi-card rounded-lg border border-border bg-card p-4">
   <h3 className="text-[13px] font-semibold">Active local case · inputs locked to the current snapshot</h3>
   <p className={caption+' mt-1'}>{draft.brief.research.market} · {draft.brief.research.region} · {draft.brief.asOf.slice(0,10)}</p>
   <p className={caption+' mt-1'}>{draft.brief.research.question}</p>
   <div className="mt-3 flex flex-wrap gap-2">
    <button className={button} type="button" onClick={()=>download('evidence')}>Download original 10K evidence</button>
    <button className={button} type="button" onClick={discard}>Discard case and start another</button>
   </div>
  </section>}
  {draft&&<section className="space-y-4 rounded-lg border border-border bg-card p-4">
   <h3 className="text-[13px] font-semibold">2. Add unverified evidence</h3>
   <p className={caption}>Maximum ten original source IDs. A headline, operator-entered value or citation is not independently checked.</p>
   <div className="grid gap-3 md:grid-cols-2">
    {(['publisher','title','url','publishedOn'] as const).map(k=><Label key={k} title={k==='publishedOn'?'Claimed publication day (optional)':k}>
     <input type={k==='publishedOn'?'date':'text'} className={field} maxLength={k==='url'?2048:240} value={note[k]} max={k==='publishedOn'?draft.brief.asOf.slice(0,10):undefined} onChange={e=>setNote(p=>({...p,[k]:e.target.value}))}/>
    </Label>)}
    <Label title="Research angle"><select className={field} value={note.signalType} onChange={e=>setNote(p=>({...p,signalType:e.target.value as EntrySignal}))}>{draft.brief.research.signalTypes.map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></Label>
    <Label title="Operator interpretation"><select className={field} value={note.polarity} onChange={e=>setNote(p=>({...p,polarity:e.target.value as EntryNote['polarity']}))}>{['context_only','supports','contradicts','mixed'].map(v=><option key={v}>{v}</option>)}</select></Label>
    <div className="md:col-span-2"><Label title="Observation (20–700 characters)"><textarea aria-label="Observation (20–700 characters)" className={field} rows={3} maxLength={700} value={note.note} onChange={e=>setNote(p=>({...p,note:e.target.value}))}/></Label></div>
    <Label title="Original-family key (blank for independent operator note)"><input className={field} value={note.rootGroup} onChange={e=>setNote(p=>({...p,rootGroup:e.target.value}))} placeholder="original_report_a"/></Label>
    <Label title="Document role"><select className={field} value={note.sourceRole} onChange={e=>setNote(p=>({...p,sourceRole:e.target.value as EntryNote['sourceRole']}))}>{['operator_note','primary_release','secondary_report'].map(s=><option key={s}>{s}</option>)}</select></Label>
    <Label title="Indicator ID"><input className={field} value={note.indicatorId} onChange={e=>setNote(p=>({...p,indicatorId:e.target.value}))}/></Label>
    <Label title="Methodology ID"><input className={field} value={note.methodologyId} onChange={e=>setNote(p=>({...p,methodologyId:e.target.value}))}/></Label>
    <Label title="Measurement units"><select className={field} value={note.unit} onChange={e=>setNote(p=>({...p,unit:e.target.value as EntryNote['unit'],referenceYear:e.target.value==='qualitative'?'':p.referenceYear,valueStatus:e.target.value==='qualitative'?'not_applicable':'missing',value:''}))}>{['qualitative','persons','establishments','usd','thousand_usd','index','percent','days'].map(s=><option key={s}>{s}</option>)}</select></Label>
    <Label title="Geography: US or two-digit state FIPS"><input className={field} value={note.geography} onChange={e=>setNote(p=>({...p,geography:e.target.value}))}/></Label>
    {note.unit!=='qualitative'&&<>
     <Label title="Reference year"><input className={field} value={note.referenceYear} onChange={e=>setNote(p=>({...p,referenceYear:e.target.value}))} placeholder="2023"/></Label>
     <Label title="Measurement status"><select className={field} value={note.valueStatus} onChange={e=>setNote(p=>({...p,valueStatus:e.target.value as EntryNote['valueStatus'],value:''}))}>{['reported','missing','suppressed'].map(s=><option key={s}>{s}</option>)}</select></Label>
     {note.valueStatus==='reported'&&<Label title="Reported numeric value"><input className={field} value={note.value} onChange={e=>setNote(p=>({...p,value:e.target.value}))}/></Label>}
     <Label title="NAICS vintage (optional)"><select className={field} value={note.naicsVintage} onChange={e=>setNote(p=>({...p,naicsVintage:e.target.value,naicsCode:e.target.value?p.naicsCode:''}))}><option value="">Not specified</option><option>2017</option><option>2022</option></select></Label>
     {note.naicsVintage&&<Label title="Six-digit NAICS code"><input className={field} value={note.naicsCode} onChange={e=>setNote(p=>({...p,naicsCode:e.target.value}))}/></Label>}
    </>}
   </div>
   <button type="button" className={prominent} onClick={add}>Add source note</button>
   <div className="space-y-2">{draft.brief.cards.map(c=><div key={c.sourceId} className="flex items-center justify-between gap-2 border-t border-border pt-2 text-[12px]"><span className="min-w-0 truncate">{c.publisher}: {c.title} · Unverified</span><button className={button} type="button" onClick={()=>remove(c.sourceId)}>Remove</button></div>)}</div>
   <ExternalPublishReview draft={draft}/>
   <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
    <button className={button} type="button" onClick={prepare}>Prepare human review queue</button><span className={caption}>Source changes reset task-linked review activity rather than silently carrying it forward.</span>
   </div>
  </section>}
  {review&&<section className="space-y-4 rounded-lg border border-border bg-card p-4">
    <h3 className="text-[13px] font-semibold">3. Task-linked human activity · unverified</h3>
    <p className={caption}>Select a generated research task. Every activity remains unresolved until separate independent verification.</p>
    <Label title="Research task"><select className={field} value={reviewForm?.taskId??''} onChange={e=>setReviewForm(e.target.value?restoreTaskForm(e.target.value,review):null)}>
     <option value="">Choose pending question</option>{taskItems.map(t=><option key={t.taskId} value={t.taskId}>{t.priority} · {t.question.slice(0,110)}</option>)}
    </select></Label>
    {reviewForm&&<>
     <p className={caption}>{taskItems.find(t=>t.taskId===reviewForm.taskId)?.requiredManualProof}</p>
     <Label title="Activity outcome"><select className={field} value={reviewForm.outcome} onChange={e=>setReviewForm(p=>p?({...p,outcome:e.target.value as EntryReview['outcome'],citations:[]}):p)}>
       <option value="manual_deferred">Deferred</option><option value="manual_evidence_not_located">Evidence not located</option>
       <option value="manual_document_checked">Document checked by operator</option><option value="manual_conflict_noted">Conflicting documents noted</option>
     </select></Label>
     <Label title="Reported check day"><input type="date" className={field} max={draft?.brief.asOf.slice(0,10)} value={reviewForm.checkedOn} onChange={e=>setReviewForm(p=>p?({...p,checkedOn:e.target.value}):p)}/></Label>
     {(['notes','limitations','nextAction'] as const).map(k=><Label title={k} key={k}><textarea aria-label={k} className={field} rows={2} minLength={30} maxLength={500} value={reviewForm[k]} onChange={e=>setReviewForm(p=>p?({...p,[k]:e.target.value}):p)}/></Label>)}
     {(reviewForm.outcome==='manual_document_checked'||reviewForm.outcome==='manual_conflict_noted')&&<div className="space-y-3 border-t border-border pt-3">
      <h4 className="text-[12px] font-semibold">Human-claimed citation pointers (not fetched)</h4>
      <button className={button} type="button" disabled={reviewForm.citations.length>=3} onClick={()=>setReviewForm(p=>p?({...p,citations:[...p.citations,blankCitation()]}):p)}>Add citation (maximum 3)</button>
      {reviewForm.citations.map((c,i)=><div key={i} className="space-y-2 rounded-md border border-border p-3">
       <p className="text-[11px] font-medium">Citation {i+1}</p>
       {(['url','title','section','publisherLabel','publishedOn'] as const).map(k=><Label key={k} title={k}><input className={field} type={k==='publishedOn'?'date':'text'} value={c[k]} onChange={e=>setCitation(i,k,e.target.value)}/></Label>)}
       <button className={button} type="button" onClick={()=>setReviewForm(p=>p?({...p,citations:p.citations.filter((_,j)=>i!==j)}):p)}>Remove citation</button>
      </div>)}
     </div>}
     <div className="flex flex-wrap gap-2"><button className={prominent} type="button" onClick={log}>Save unverified activity</button>{review.reviews.some(r=>r.taskId===reviewForm.taskId)&&<button className={button} onClick={erase} type="button">Remove logged activity</button>}</div>
    </>}
    <div className="border-t border-border pt-3"><button className={button} type="button" onClick={()=>download('review')}>Download original 10M JSON</button><p className={caption+' mt-2'}>Saved explicitly to your device; browser reload discards unsaved work. A 10N report alone cannot be edited.</p></div>
   </section>}
 </div>
}
