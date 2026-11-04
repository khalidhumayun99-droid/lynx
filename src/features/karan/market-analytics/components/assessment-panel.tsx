import {useState} from 'react'
import {Link} from 'react-router-dom'
import {usePrivateRead} from './use-private-read'
import {DataCard,Tag,SourceState,control,primary,panel} from './private-ui'
import {
 asAssessmentDetail,asAssessmentList,asConnectedSummary,reviewPriorityLabel,
 type AssessmentList,type AssessmentSummary,
} from '../lib/private-records'

function ReviewDetails({item,list}:{item:AssessmentSummary;list:AssessmentList}){
 const read=usePrivateRead<Record<string,unknown>>('assessment')
 const data=read.state.state==='current'?asAssessmentDetail(read.state.data,item.id):null
 const changed=!!data&&(data.reportHash!==list.reportHash||data.graphHash!==list.graphHash)
 return <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4" aria-label="Strategic assessment detail">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h4 className="text-sm font-semibold">Source-backed strategic assessment</h4>
   <button className={control} onClick={()=>void read.load({assessmentId:item.id})} type="button" disabled={read.state.state==='loading'}>{read.state.state==='disabled'?'Read assessment detail':'Refresh assessment detail'}</button>
  </div>
  <SourceState state={read.state} emptyText="The selected assessment is no longer current."/>
  {read.state.state==='current'&&!data&&<p role="alert" className="text-sm text-destructive">Assessment validation failed. Findings cannot be displayed.</p>}
  {changed&&<p role="alert" className="text-sm text-muted-foreground">A different report was published while this record was open. Refresh the strategic list.</p>}
  {data&&!changed&&<div className="space-y-4">
   <p className="text-sm leading-6">{data.assessment.summary}</p>
   <div className="flex flex-wrap gap-2"><Tag>Decision rule: {data.assessment.ruleId} v{data.assessment.ruleVersion}</Tag><Tag>Outcome: {data.assessment.status.replaceAll('_',' ')}</Tag><Tag>Approval: {data.assessment.approval.replaceAll('_',' ')}</Tag></div>
   <p className="text-xs text-muted-foreground">Priority: {reviewPriorityLabel(data.assessment.priority.tier,data.assessment.priority.points)}. This is not a sales forecast or approval.</p>
   {data.assessment.warnings.length>0&&<div className="space-y-1"><h5 className="text-xs font-semibold">Warnings and blockers</h5><ul className="flex flex-wrap gap-1.5">{data.assessment.warnings.map((w,i)=><li key={i}><Tag>{w.replaceAll('_',' ')}</Tag></li>)}</ul></div>}
   {data.assessment.dependencies.length>0&&<div className="space-y-1"><h5 className="text-xs font-semibold">Missing information and dependencies</h5><ul className="space-y-1 text-xs text-muted-foreground">{data.assessment.dependencies.map((d,i)=>{
    const record=typeof d==='object'&&d!==null&&!Array.isArray(d)?d as Record<string,unknown>:{}
    const code=typeof record.code==='string'?record.code:'Evidence dependency'
    const state=typeof record.state==='string'?record.state:'Requires human verification'
    return <li key={i}>{code.replaceAll('_',' ')} — {state.replaceAll('_',' ')}</li>
   })}</ul></div>}
   <div className="space-y-1"><h5 className="text-xs font-semibold">Proposed next step — human review only</h5><p className="text-xs leading-6 text-muted-foreground">{data.assessment.nextAction}</p></div>
   <DataCard title="Original source evidence, pinned to exact version">
    <p className="text-xs text-muted-foreground">{data.assessment.evidence.locators.length} referenced source spans in {data.assessment.evidence.source_record_ids.length} archived meetings. Opening a source still requires authorization.</p>
    <ul className="space-y-2">{data.assessment.evidence.locators.slice(0,200).map((e,i)=>{
      const search=new URLSearchParams({meetingId:e.record_id,unitId:e.unit_id,sourceHash:e.source_hash,sourceVersion:String(e.source_version)})
      return <li key={e.record_id+'-'+e.unit_id+'-'+e.start_offset+'-'+i} className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground">
       <span>Line {e.line_number} · text offsets {e.start_offset}–{e.end_offset} · source revision {e.source_version}</span>
       <span className="break-all">Source hash: {e.source_hash.slice(0,14)}…</span>
       <Link className="font-medium text-primary underline-offset-2 hover:underline" to={'/MarketIntelligence/internal?'+search.toString()}>Open verified meeting and source note</Link>
      </li>
    })}</ul>
   </DataCard>
   <p className="text-xs text-muted-foreground">Existing assessment review ledger: {data.review?`${data.review.status.replaceAll('_',' ')} · ${data.review.eventCount} events`:'No review ledger loaded'}. Case reviews remain separate and never imply a verified sale.</p>
   <Link className={control} to={'/MarketIntelligence/implications?'+new URLSearchParams({assessmentId:item.id,reportHash:data.reportHash}).toString()}>Create a case pinned to this assessment</Link>
  </div>}
 </div>
}

export function StrategicAssessmentExplorer({variant='strategy'}:{variant?:'strategy'|'review'}){
 const graphReq=usePrivateRead<Record<string,unknown>>('connected')
 const listReq=usePrivateRead<Record<string,unknown>>('assessments')
 const [selected,setSelected]=useState<AssessmentSummary|null>(null)
 const [offset,setOffset]=useState(0)
 const [bad,setBad]=useState(false)
 const graph=graphReq.state.state==='current'?asConnectedSummary(graphReq.state.data):null
 const list=listReq.state.state==='current'?asAssessmentList(listReq.state.data):null
 const mismatch=!!graph&&!!list&&graph.graphHash!==list.graphHash
 async function load(off=0){
  setSelected(null);setOffset(off);setBad(false)
  const [g,l]=await Promise.all([graphReq.load({}),listReq.load({offset:off})])
  if((g?.state==='current'&&!asConnectedSummary(g.data))||
     (l?.state==='current'&&!asAssessmentList(l.data)))setBad(true)
 }
 return <section className="space-y-4" aria-label={variant==='review'?'Strategic evidence review':'Published strategic assessments'}>
  <div className="space-y-2"><h3 className="text-base font-semibold">Bremer · published strategic intelligence</h3>
   <p className="text-xs leading-5 text-muted-foreground">Only current, source-verified CHUCK reports appear after an explicit private read. No new analysis or contact is triggered. All assessments require human review.</p>
   <button type="button" className={primary} onClick={()=>void load(0)} disabled={graphReq.state.state==='loading'||listReq.state.state==='loading'}>Load published graph and assessments</button>
  </div>
  <SourceState state={graphReq.state} emptyText="No published connected graph is available."/>
  <SourceState state={listReq.state} emptyText="No actionable assessments in the current report; do not infer a qualified opportunity."/>
  {bad&&<p role="alert" className="text-sm text-destructive">The report structure could not be verified.</p>}
  {mismatch&&<p role="alert" className="text-sm text-destructive">Graph and assessments refer to different publication hashes. Refresh before reviewing.</p>}
  {graph&&!bad&&<div className={panel}>
   <div className="space-y-2"><h4 className="text-sm font-semibold">Connected knowledge graph · metadata</h4>
    <p className="text-xs text-muted-foreground">This endpoint returns coverage and graph identity, not individual graph nodes or edges.</p>
    <div className="flex flex-wrap gap-2"><Tag>Source documents: {graph.sourceCount}</Tag><Tag>Processing: {graph.processingStatus.replaceAll('_',' ')}</Tag>
     {Object.entries(graph.coverage).slice(0,16).map(([key,value])=><Tag key={key}>{key.replaceAll('_',' ')}: {value}</Tag>)}
    </div>
   </div>
  </div>}
  {list&&!mismatch&&!bad&&graph&&<>
   <p className="text-xs text-muted-foreground">Rulebook {list.rulebookVersion} · {list.assessmentCount} published assessment records · showing {list.items.length} from offset {offset}. Review scores are deterministic sorting aids, not probabilities.</p>
   {list.assessmentCount===0&&<p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">No actionable strategic assessments were published for this graph. A no-show or missing business case must not become an invented opportunity.</p>}
   <ul className="grid gap-2 lg:grid-cols-2">{list.items.map(a=><li key={a.id}><button type="button" className="flex h-full w-full flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 text-left hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>setSelected(a)}>
    <span className="text-sm font-semibold leading-5">{a.title}</span><span className="flex flex-wrap gap-2"><Tag>{a.kind}</Tag><Tag>{a.status.replaceAll('_',' ')}</Tag><Tag>{a.approval.replaceAll('_',' ')}</Tag></span><span className="text-xs text-muted-foreground">{reviewPriorityLabel(a.tier,a.priority)}</span><span className="text-xs font-medium text-primary">Read evidence and rule detail</span>
   </button></li>)}</ul>
   <div className="flex flex-wrap gap-2"><button type="button" className={control} disabled={offset===0} onClick={()=>void load(offset-20)}>Previous 20</button><button type="button" className={control} disabled={!list.hasMore||list.nextOffset===null||list.nextOffset>500} onClick={()=>{if(list.nextOffset!==null)void load(list.nextOffset)}}>Next 20</button></div>
   {list.hasMore&&(list.nextOffset??0)>500&&<p className="text-xs text-muted-foreground">More assessments exist beyond this bounded viewer. Do not interpret the visible list as complete.</p>}
   {selected&&<ReviewDetails key={selected.id+list.reportHash} item={selected} list={list}/>}
  </>}
 </section>
}
