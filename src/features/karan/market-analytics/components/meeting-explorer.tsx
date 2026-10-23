import {useEffect,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {usePrivateRead} from './use-private-read'
import {SourceState,SourceUrl,DataCard,Tag,control,primary,panel} from './private-ui'
import {
 MEETING_ID,SOURCE_HASH,asMeetingList,asMeetingDetail,asEvidencePage,asIntelligencePage,
 caseScreeningLabel,observationValue,
 type Meeting,type SourceMessage,type SourcePin,
 type IntelligenceKind,type IntelligenceFact,
} from '../lib/private-records'

const FACT_KINDS=[
 {id:'observations',label:'Observations & requirements'},
 {id:'cases',label:'Business cases & fit'},
 {id:'actions',label:'Follow-up actions'},
 {id:'entities',label:'Entities'},
] as const
function VerificationHint(){return <p className="text-xs leading-5 text-muted-foreground">Circleback content is an archived meeting summary and notes, not a verbatim transcript. A rule-based observation or follow-up is not evidence that a deal was qualified or won.</p>}

function FullNote({pin,unit}:{pin:SourcePin;unit:SourceMessage}){
 const reader=usePrivateRead<Record<string,unknown>>('evidence-page')
 const [chunks,setChunks]=useState('')
 const [cursor,setCursor]=useState<number|null>(0)
 const [expectedChars,setExpectedChars]=useState<number|null>(null)
 async function next(){
  if(cursor===null)return
  const requested=cursor
  const result=await reader.load({...pin,unitId:unit.unitId,cursor:requested})
  if(result?.state!=='current'){setChunks('');setCursor(0);setExpectedChars(null);return}
  const page=asEvidencePage(result.data,pin,unit.unitId,requested)
  if(!page||page.contentHash!==unit.contentHash){reader.clear();setChunks('');setCursor(0);return}
  setChunks(old=>requested===0?page.chunk:old+page.chunk)
  setCursor(page.nextCursor)
  setExpectedChars(page.totalChars)
 }
 const started=expectedChars!==null
 return <div className="space-y-2 border-t border-border pt-3">
  {!started&&<button type="button" className={control} onClick={()=>void next()} disabled={reader.state.state==='loading'}>Read full archived note in 8,000-character pages</button>}
  {reader.state.state!=='current'&&reader.state.state!=='disabled'&&<SourceState state={reader.state}/>}
  {started&&<div className="space-y-2">
   <p className="text-xs text-muted-foreground">Showing {chunks.length.toLocaleString()} of {expectedChars?.toLocaleString()} source characters · {cursor===null?'Complete retrieved note':'Partial source; more available'}</p>
   <div className="max-h-96 overflow-auto rounded-lg border border-border bg-muted/30 p-3 text-xs leading-6 whitespace-pre-wrap break-words" aria-label="Retrieved full archived note">{chunks}</div>
   {cursor!==null&&<button type="button" onClick={()=>void next()} className={control} disabled={reader.state.state==='loading'}>Next source chunk</button>}
  </div>}
 </div>
}

function FactItem({fact,onJump}:{fact:IntelligenceFact;onJump:(page:number,unitId:string)=>void}){
 const e=fact.evidence
 const display=fact.title||fact.text||fact.name||observationValue(fact.value)
 return <li className="space-y-2 rounded-xl border border-border bg-card px-4 py-3">
  <p className="text-sm font-medium leading-6 break-words">{display}</p>
  <div className="flex flex-wrap gap-1.5">
   {fact.predicate&&<Tag>{fact.predicate.replaceAll('_',' ')}</Tag>}
   {fact.polarity&&<Tag>Polarity: {fact.polarity}</Tag>}
   {fact.modality&&<Tag>Modality: {fact.modality}</Tag>}
   {fact.verification&&<Tag>Verification: {fact.verification}</Tag>}
   {fact.reviewStatus&&<Tag>Review: {fact.reviewStatus}</Tag>}
   {fact.status&&<Tag>Status: {fact.status}</Tag>}
  </div>
  {fact.fit!==undefined&&<p className="text-xs text-muted-foreground">Fit record: {observationValue(fact.fit)} — subject to evidence review</p>}
  {e?<div className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-xs leading-5">
   <p className="font-semibold">Supporting archived source note · line {e.lineNumber}</p>
   <p className="whitespace-pre-wrap break-words text-muted-foreground">{e.text}</p>
   <div className="flex flex-wrap items-center gap-3">
    <SourceUrl url={e.sourceUrl} label="Open original Slack note"/>
    <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={()=>onJump(e.messagePage,e.unitId)}>Jump to archived note</button>
   </div>
  </div>:<p className="text-xs text-muted-foreground">No source excerpt attached to this projected item; do not treat it as independently verified.</p>}
 </li>
}

function FactPages({pin,kind,onJump}:{pin:SourcePin;kind:IntelligenceKind;onJump:(page:number,unitId:string)=>void}){
 const request=usePrivateRead<Record<string,unknown>>('intelligence-page')
 const [offset,setOffset]=useState(0)
 const [issue,setIssue]=useState(false)
 const data=request.state.state==='current'?asIntelligencePage(request.state.data,pin,kind,offset):null
 async function go(next:number){
  setOffset(next);setIssue(false)
  const result=await request.load({...pin,kind,offset:next})
  if(result?.state==='current'&&!asIntelligencePage(result.data,pin,kind,next))setIssue(true)
 }
 return <div className="space-y-3">
  {request.state.state==='disabled'&&<button type="button" className={control} onClick={()=>void go(0)}>Load {kind} from verified archived evidence</button>}
  <SourceState state={request.state} emptyText="No extracted items available for this category."/>
  {issue&&<p role="alert" className="text-sm text-destructive">Source page failed validation. Refresh this meeting before reviewing.</p>}
  {data&&<>
   {kind==='cases'&&<p className="text-xs text-muted-foreground">{caseScreeningLabel({status:'current',total:data.total})}</p>}
   <p className="text-xs text-muted-foreground">{data.total===0?'No items in this category':`Showing ${offset+1}–${offset+data.items.length} of ${data.total}`} · source pinned to version {pin.sourceVersion}</p>
   <ul className="space-y-2">{data.items.map(item=><FactItem key={item.id} fact={item} onJump={onJump}/>)}</ul>
   <div className="flex flex-wrap gap-2">
    <button type="button" className={control} disabled={offset===0||request.state.state==='loading'} onClick={()=>void go(Math.max(0,offset-15))}>Previous {kind}</button>
    <button type="button" className={control} disabled={!data.hasMore||data.nextOffset===null||request.state.state==='loading'} onClick={()=>{if(data.nextOffset!==null)void go(data.nextOffset)}}>Next {kind}</button>
   </div>
  </>}
 </div>
}

export function MeetingDetail({meetingId,expected,expectedSource,unitFromLink,variant='internal'}:{meetingId:string;expected?:Meeting|null;expectedSource?:SourcePin|null;unitFromLink?:string|null;variant?:'internal'|'evidence'}){
 const request=usePrivateRead<Record<string,unknown>>('meeting')
 const [page,setPage]=useState(0)
 const [focusUnit,setFocusUnit]=useState<string|null>(unitFromLink??null)
 const [kind,setKind]=useState<IntelligenceKind>('observations')
 useEffect(()=>{void request.load({meetingId,page:0})},[meetingId,request.load])
 const current=request.state.state==='current'?asMeetingDetail(request.state.data,meetingId):null
 const pin:SourcePin|null=current?{meetingId:current.meeting.id,sourceHash:current.meeting.sourceHash,sourceVersion:current.meeting.sourceVersion}:null
 const changedFromList=!!current&&!!expected&&(expected.sourceHash!==current.meeting.sourceHash||expected.sourceVersion!==current.meeting.sourceVersion)
 const changedFromCitation=!!current&&!!expectedSource&&(expectedSource.sourceHash!==current.meeting.sourceHash||expectedSource.sourceVersion!==current.meeting.sourceVersion)
 const changed=changedFromList||changedFromCitation
 async function goPage(n:number,unit:string|null=null){setFocusUnit(unit);setPage(n);await request.load({meetingId,page:n})}
 return <div className={panel} aria-label="Selected archived meeting">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <h3 className="text-base font-semibold">Archived meeting detail</h3>
   <button type="button" onClick={()=>void goPage(0)} className={control}>Refresh selected meeting</button>
  </div>
  <SourceState state={request.state}/>
  {request.state.state==='current'&&!current&&<p role="alert" className="text-sm text-destructive">The source response was invalid. No content can be displayed.</p>}
  {changed&&<p className="rounded-lg border border-border bg-muted p-3 text-sm" role="alert">{changedFromCitation?'Source revision differs from the evidence cited by the strategic assessment. This citation cannot verify the current archive.':'The archived meeting changed since the list was loaded. Refresh the meeting list before reviewing source evidence.'}</p>}
  {current&&!changed&&pin&&<>
   <div className="space-y-2">
    <h4 className="text-lg font-semibold break-words">{current.meeting.title}</h4>
    <div className="flex flex-wrap gap-2"><Tag>{current.meeting.date}</Tag><Tag>{current.meeting.meetingType.replaceAll('_',' ')}</Tag><Tag>Source revision {current.meeting.sourceVersion}</Tag><Tag>{current.totalMessages} archived messages</Tag></div>
    <SourceUrl url={current.meeting.sourceUrl} label="Open original Circleback meeting"/>
    <VerificationHint/>
   </div>
   <DataCard title="Original archived summary notes">
    <p className="text-xs text-muted-foreground">Page {page+1} · {current.messages.length} notes on this page · {current.totalMessages} total · 10 notes per page</p>
    <ol className="space-y-4">{current.messages.map(note=><li key={note.unitId} className={'space-y-2 rounded-lg border p-3 '+(note.unitId===focusUnit?'border-primary bg-primary/5':'border-border')}>
     <div className="flex flex-wrap items-center gap-2"><Tag>{note.kind==='meeting_header'?'Meeting heading':'Circleback summary note'}</Tag><Tag>Source unit v{note.version}</Tag>{note.truncated&&<Tag>Preview truncated at 16,000 characters</Tag>}</div>
     <p className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs leading-6">{note.text}</p>
     <SourceUrl url={note.sourceUrl} label="Open original Slack source"/>
     {note.truncated&&<FullNote key={note.unitId+pin.sourceHash} pin={pin} unit={note}/>}
    </li>)}</ol>
    <div className="flex flex-wrap gap-2"><button className={control} type="button" disabled={page===0} onClick={()=>void goPage(page-1)}>Previous 10 notes</button><button className={control} type="button" disabled={!current.hasMore} onClick={()=>void goPage(page+1)}>Next 10 notes</button></div>
   </DataCard>
   <DataCard title="Processing status and coverage">
    {current.intelligence.status==='not_processed'?<p className="text-sm text-muted-foreground">Not processed. An archived note is not an extracted or qualified business opportunity.</p>:
    current.intelligence.status==='stale'?<p className="text-sm text-muted-foreground" role="alert">Derived intelligence is stale after a source edit. Its conclusions are not displayed.</p>:
    <div className="space-y-3">
     <p className="text-xs text-muted-foreground">Current deterministic extraction · pending human accuracy review.</p>
     <div className="flex flex-wrap gap-2">{current.intelligence.coverage&&Object.entries(current.intelligence.coverage).filter((entry):entry is [string,number]=>typeof entry[1]==='number'&&Number.isFinite(entry[1])).map(([name,n])=><Tag key={name}>{name.replaceAll('_',' ')}: {n}</Tag>)}</div>
     <p className="text-xs text-muted-foreground">The original detail preview is bounded. Open a category below to retrieve every authorized extracted item in 15-item pages.</p>
    </div>}
   </DataCard>
   {variant==='internal'&&current.intelligence.status==='current'&&<DataCard title="Source-linked observations, technical fit and follow-ups">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Intelligence item categories">{FACT_KINDS.map(k=><button key={k.id} type="button" aria-pressed={kind===k.id} className={kind===k.id?primary:control} onClick={()=>setKind(k.id)}>{k.label}</button>)}</div>
    <FactPages key={meetingId+pin.sourceHash+kind} pin={pin} kind={kind} onJump={(p,unit)=>void goPage(p,unit)}/>
   </DataCard>}
  </>}
 </div>
}

export function MeetingExplorer({variant='internal'}:{variant?:'internal'|'evidence'}){
 const [params]=useSearchParams()
 const linkedId=params.get('meetingId')
 const unit=params.get('unitId')
 const linkedHash=params.get('sourceHash')
 const linkedVersion=params.get('sourceVersion')
 const fromLink=linkedId&&MEETING_ID.test(linkedId)?linkedId:null
 const linkPin:SourcePin|null=fromLink&&linkedHash&&SOURCE_HASH.test(linkedHash)&&linkedVersion&&/^[1-9]\d{0,8}$/.test(linkedVersion)?{meetingId:fromLink,sourceHash:linkedHash,sourceVersion:Number(linkedVersion)}:null
 const malformedLinkPin=!!fromLink&&(linkedHash!==null||linkedVersion!==null)&&!linkPin
 const [selected,setSelected]=useState<{id:string;expected:Meeting|null}|null>(null)
 const request=usePrivateRead<Record<string,unknown>>('meetings')
 const [offset,setOffset]=useState(0)
 const [invalid,setInvalid]=useState(false)
 const list=request.state.state==='current'?asMeetingList(request.state.data):null
 async function load(n:number){
  setSelected(null);setOffset(n);setInvalid(false)
  const result=await request.load({offset:n})
  if(result?.state==='current'&&!asMeetingList(result.data))setInvalid(true)
 }
 return <section className="space-y-4" aria-label={variant==='internal'?'Bremer meeting explorer':'Bremer evidence explorer'}>
  <div className="space-y-2">
   <h3 className="text-base font-semibold">Bremer · authorized archived meeting explorer</h3>
   <p className="text-xs leading-5 text-muted-foreground">Explicit, read-only Cloudflare Access requests. No meeting data is fetched until you choose to load or open an approved record; nothing is saved in browser storage.</p>
   <div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={()=>void load(0)} disabled={request.state.state==='loading'}>Load archived Bremer meetings</button>
    {fromLink&&!malformedLinkPin&&<button type="button" className={control} onClick={()=>setSelected({id:fromLink,expected:null})}>Open referenced meeting</button>}
    {malformedLinkPin&&<p role="alert" className="text-xs text-destructive">This evidence link has an invalid source version. Open a fresh meeting from the list instead.</p>}
   </div>
  </div>
  {request.state.state==='disabled'&&<h4 className="text-sm font-medium text-muted-foreground">Private data not loaded</h4>}
  <SourceState state={request.state} emptyText="No authorized archived Bremer meetings were returned."/>
  {invalid&&<p role="alert" className="text-sm text-destructive">Meeting list response could not be verified.</p>}
  {list&&<div className="space-y-3">
   <p className="text-xs text-muted-foreground">Showing {list.meetings.length} archived meetings · starting at record {offset+1} · {list.hasMore?'More meetings available':'End of available indexed page'}</p>
   <ul className="grid gap-2 lg:grid-cols-2">{list.meetings.map(meeting=><li key={meeting.id}>
    <button className="flex w-full flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 text-left shadow-sm hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" type="button" onClick={()=>setSelected({id:meeting.id,expected:meeting})}>
     <span className="text-sm font-semibold leading-5 break-words">{meeting.title}</span><span className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span>{meeting.date}</span><span>• {meeting.messageCount} messages</span><span>• Source v{meeting.sourceVersion}</span></span>
     <span className="text-xs font-medium text-primary">Read archived evidence</span>
    </button>
   </li>)}</ul>
   <div className="flex gap-2"><button type="button" className={control} disabled={offset===0} onClick={()=>void load(offset-25)}>Previous 25 meetings</button><button type="button" className={control} disabled={!list.hasMore} onClick={()=>void load(offset+25)}>Next 25 meetings</button></div>
  </div>}
  {selected&&<MeetingDetail key={selected.id} meetingId={selected.id} expected={selected.expected} expectedSource={selected.expected===null&&selected.id===fromLink?linkPin:null} unitFromLink={selected.id===fromLink?unit:null} variant={variant}/>}
 </section>
}