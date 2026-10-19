import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle, ArrowRight, ChevronRight,
  ClipboardList, FileSearch, LockKeyhole, Search, ShieldAlert,
} from 'lucide-react'
import type {
  DeclaredSource, OfflineWorkspace, ResearchPriority, ResearchTask,
} from '../lib/offline-workspace'

const card='lynx-mi-card min-w-0 rounded-lg border border-border bg-card'
const title='text-[13px] font-semibold text-foreground'
const hint='text-[12px] leading-5 text-muted-foreground'
const smallLabel='text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground'

function words(s:string): string {return s.replaceAll('_',' ')}
function priorityClass(priority: ResearchPriority): string {
  return priority==='P0'?'border-foreground/20 bg-foreground/5 font-bold':
    'border-border bg-muted/50'
}
export function SectionCard({
  heading,children,description,action,
}:{
  heading:string;children:ReactNode;description?:string;action?:ReactNode
}) {
  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h3 className={title}>{heading}</h3>
          {description && <p className={'mt-0.5 '+hint}>{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  )
}
function PriorityTag({priority}:{priority:ResearchPriority}) {
  return (
    <span className={'inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] '+priorityClass(priority)}>
      {priority}
    </span>
  )
}
function StateTag({state}:{state:ResearchTask['state']}) {
  const logged=state==='OPERATOR_ACTIVITY_LOGGED_UNVERIFIED'
  return <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
    <span className={'size-1.5 rounded-full '+(logged?'bg-foreground/60':'bg-muted-foreground/40')} />
    {logged?'Activity logged · unverified':'Awaiting human review'}
  </span>
}
export function NoResearchPanel({onDemo,onImport}:{
  onDemo:()=>void;onImport:()=>void
}) {
  const steps=[
    ['01','Review research scope','The market, region, question and declared sources stay visible.'],
    ['02','Inspect competing signals','Demand, capacity, supply, costs, policy, technology and risk need comparable evidence.'],
    ['03','Resolve manual research gaps','P0/P1/P2 questions and human notes remain unverified until independently checked.'],
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
      <section className={card+' flex min-h-[360px] flex-col justify-between p-5 md:p-7'}>
        <div>
          <span className={smallLabel}>CHUCK Phase 2 / Market Intelligence</span>
          <h3 className="mt-3 max-w-xl text-xl font-semibold tracking-tight md:text-2xl">
            One workspace for market evidence and research decisions.
          </h3>
          <p className="mt-3 max-w-2xl text-[13px] leading-6 text-muted-foreground">
            View evidence quality, opposing operator observations, source lineage and research work.
            No live CHUCK API is connected to this page yet, and no market direction is established.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button" onClick={onDemo}
            className="lynx-mi-action lynx-mi-action-primary inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-[12px] font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Explore fictional sample <ArrowRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button" onClick={onImport}
            className="lynx-mi-action inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-[12px] font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Import local 10N report
          </button>
        </div>
      </section>
      <section className={card+' p-5'}>
        <h3 className={title}>How this section works</h3>
        <p className={'mt-1 '+hint}>The native LYNX interface is ready for source-only research previews.</p>
        <ol className="mt-5 grid gap-5">
          {steps.map(([id,head,description])=>(
            <li className="flex gap-3" key={id}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 font-mono text-[11px] text-muted-foreground">{id}</span>
              <div>
                <p className="text-[12px] font-semibold">{head}</p>
                <p className={'mt-0.5 '+hint}>{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-md border border-border bg-muted/40 p-3">
          <p className="flex items-center gap-2 text-[11px] font-medium"><LockKeyhole size={13}/> No production connection</p>
          <p className={'mt-1 '+hint}>Live publisher fetching, production databases and automated market conclusions remain disabled.</p>
        </div>
      </section>
    </div>
  )
}
export function OverviewPanel({report}:{report:OfflineWorkspace}) {
  const prioritized=useMemo(()=>[...report.tasks].sort((a,b)=>
    ['P0','P1','P2'].indexOf(a.priority)-['P0','P1','P2'].indexOf(b.priority)
  ).slice(0,5),[report])
  return (
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(275px,1fr)]">
      <div className="grid min-w-0 gap-4">
        <SectionCard heading="Market signal landscape" description="Counts represent submitted operator assertions, never verified publisher claims.">
          <div className="max-w-full min-w-0 overflow-x-auto">
            <table className="w-full min-w-[540px] border-separate border-spacing-0 text-left text-[12px]">
              <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr><th className="pb-3 font-medium">Research angle</th><th className="pb-3 font-medium">Notes</th>
                  <th className="pb-3 font-medium">Gaps</th><th className="pb-3 font-medium">Opposition</th>
                  <th className="pb-3 font-medium">Conclusion</th></tr>
              </thead>
              <tbody>
                {report.signals.map(s=>(
                  <tr key={s.signal} className="border-t border-border">
                    <td className="border-t border-border py-3 font-medium capitalize">{words(s.signal)}</td>
                    <td className="border-t border-border py-3 tabular-nums">{s.submittedSourceCards}</td>
                    <td className="border-t border-border py-3 tabular-nums">{s.researchTasksDisplayed}</td>
                    <td className="border-t border-border py-3 text-muted-foreground">
                      {s.potentialOperatorTaggedOpposition?'Possible · operator-tagged':'Not established'}
                    </td>
                    <td className="border-t border-border py-3 text-muted-foreground">Not established</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.signals.length===0&&<p className={hint}>No research angles were submitted.</p>}
        </SectionCard>
        <SectionCard heading="Next research tasks" description="Highest-priority questions requiring independent manual follow-up.">
          {prioritized.length===0?<p className={hint}>No research tasks in this snapshot.</p>:(
            <div className="divide-y divide-border">
              {prioritized.map(t=>(
                <article className="flex gap-3 py-3 first:pt-0 last:pb-0" key={t.taskId}>
                  <PriorityTag priority={t.priority}/>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium leading-5">{t.question}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={'capitalize '+hint}>{words(t.signal)}</span>
                      <StateTag state={t.state}/>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
      <div className="grid gap-4">
        <SectionCard heading="Research context">
          <div className="grid gap-3">
            {[
              ['Market',report.research.market],['Region',report.research.region],
              ['Question',report.research.question],
              ['Snapshot (UTC)',report.asOf],['Verdict','Not established'],
            ].map(([key,value])=>(
              <div key={key} className="border-b border-border pb-2 last:border-0 last:pb-0">
                <p className={smallLabel}>{key}</p>
                <p className="mt-1 break-words text-[12px] leading-5">{value}</p>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard heading="Evidence safeguards" description="These safeguards cannot be cleared by importing a JSON file.">
          <div className="grid gap-3">
            <p className="flex items-start gap-2 text-[12px]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground"/>
              Original publisher bytes: <strong>not authenticated</strong>
            </p>
            <p className="flex items-start gap-2 text-[12px]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground"/>
              Reuse and automated collection rights: <strong>not cleared</strong>
            </p>
            <p className="flex items-start gap-2 text-[12px]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground"/>
              Market decision and publication: <strong>blocked</strong>
            </p>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
function uniqueDeclaredSources(report: OfflineWorkspace): DeclaredSource[] {
  const ids=new Map<string,DeclaredSource>()
  for(const task of report.tasks){
    for(const source of task.declaredSources)if(!ids.has(source.sourceId))ids.set(source.sourceId,source)
  }
  return [...ids.values()]
}
export function EvidencePanel({report}:{report:OfflineWorkspace}) {
  const sources=useMemo(()=>uniqueDeclaredSources(report),[report])
  return (
    <div className="grid gap-4">
      <SectionCard heading="Unverified source references" description="The original 10N report exposes source references used by research tasks, not original publisher documents.">
        {sources.length===0?(
          <div className="py-10 text-center">
            <FileSearch className="mx-auto size-6 text-muted-foreground"/>
            <p className="mt-2 text-[12px] font-medium">No source references on displayed research tasks</p>
            <p className={'mt-1 '+hint}>This does not establish that no evidence exists outside the bounded worklist.</p>
          </div>
        ):(
          <div className="overflow-x-auto">
            <table className="w-full min-w-[590px] text-left text-[12px]">
              <thead className="border-b border-border text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="pb-3 pr-3 font-medium">Declared source</th>
                  <th className="pb-3 pr-3 font-medium">Operator publisher label</th>
                  <th className="pb-3 pr-3 font-medium">Claimed original family</th>
                  <th className="pb-3 font-medium">Trust</th>
                </tr>
              </thead>
              <tbody>{sources.map(source=>(
                <tr key={source.sourceId} className="border-b border-border last:border-0">
                  <td className="max-w-[280px] break-all py-3 pr-3 font-mono text-[11px]">{source.sourceId}</td>
                  <td className="py-3 pr-3">{source.publisherLabel}</td>
                  <td className="max-w-[240px] break-all py-3 pr-3 text-muted-foreground">{source.reportedOriginal}</td>
                  <td className="py-3 text-muted-foreground">Unverified</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </SectionCard>
      <SectionCard heading="Data quality diagnostics" description="Missing values remain unknown, not zero. Different NAICS vintages are not joined automatically.">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ['Missing or suppressed',report.summary.missingOrSuppressedValues],
            ['Stale or undated',report.summary.staleOrUnknownPublication],
            ['Reused original families',report.summary.repeatedRootFamilies],
          ].map(([label,value])=>(
            <div key={label} className="rounded-md border border-border bg-background p-3">
              <p className={smallLabel}>{label}</p>
              <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}
export function QueuePanel({report}:{report:OfflineWorkspace}) {
  const [priority,setPriority]=useState('all')
  const [search,setSearch]=useState('')
  const [signal,setSignal]=useState('all')
  const [selectedId,setSelectedId]=useState<string|null>(null)
  const filtered=useMemo(()=>report.tasks.filter(task=>{
    if(priority!=='all'&&task.priority!==priority)return false
    if(signal!=='all'&&task.signal!==signal)return false
    const needle=search.trim().toLowerCase()
    return !needle||[task.taskId,task.question,task.issueCode,task.requiredManualProof].some(x=>x.toLowerCase().includes(needle))
  }),[report,priority,search,signal])
  const selected=filtered.find(t=>t.taskId===selectedId)??filtered[0]??null
  return (
    <SectionCard heading="Research queue" description="Prioritized manual follow-up; none of these tasks is factually resolved."
      action={<span className="font-mono text-[11px] text-muted-foreground">{filtered.length} of {report.tasks.length} tasks</span>}>
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[190px] flex-1">
          <Search aria-hidden="true" className="absolute left-2.5 top-2.5 size-4 text-muted-foreground"/>
          <input aria-label="Search research tasks" value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Search task, issue or proof..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"/>
        </label>
        <select aria-label="Filter priority" value={priority} onChange={e=>setPriority(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-[12px]">
          <option value="all">All priorities</option><option value="P0">P0</option><option value="P1">P1</option><option value="P2">P2</option>
        </select>
        <select aria-label="Filter research angle" value={signal} onChange={e=>setSignal(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-[12px]">
          <option value="all">All angles</option>
          {report.signals.map(s=><option value={s.signal} key={s.signal}>{words(s.signal)}</option>)}
        </select>
      </div>
      {report.queueIncomplete&&(
        <div className="mb-3 rounded-md border border-border bg-muted/50 px-3 py-2 text-[12px]">
          The source bounded this worklist. {report.summary.researchTasksNotDisplayed} additional tasks are not displayed or reviewed.
        </div>
      )}
      <div className="grid min-h-[240px] gap-3 lg:grid-cols-[minmax(250px,0.92fr)_minmax(0,1.2fr)]">
        <div className="max-h-[550px] overflow-y-auto rounded-md border border-border">
          {filtered.length===0?<p className="p-5 text-[12px] text-muted-foreground">No tasks match these filters.</p>:
            filtered.map(t=>(
              <button type="button" key={t.taskId} onClick={()=>setSelectedId(t.taskId)}
                aria-pressed={selected?.taskId===t.taskId}
                className={'flex w-full items-start gap-3 border-b border-border p-3 text-left transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring '+(selected?.taskId===t.taskId?'bg-muted/70':'')}>
                <PriorityTag priority={t.priority}/>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium leading-5">{t.question}</span>
                  <span className={'mt-1 block '+hint}>{words(t.signal)} · {words(t.issueCode)}</span>
                </span>
                <ChevronRight aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-muted-foreground"/>
              </button>
            ))}
        </div>
        <div className="rounded-md border border-border bg-background p-4">
          {selected?(
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <PriorityTag priority={selected.priority}/>
                <span className={'capitalize '+hint}>{words(selected.signal)}</span>
                <StateTag state={selected.state}/>
              </div>
              <h4 className="text-[13px] font-semibold leading-6">{selected.question}</h4>
              <div className="mt-4 space-y-3 text-[12px]">
                <div><p className={smallLabel}>Independent proof required</p><p className="mt-1 leading-5">{selected.requiredManualProof}</p></div>
                <div><p className={smallLabel}>Issue code</p><p className="mt-1 break-all font-mono text-[11px]">{selected.issueCode}</p></div>
                <div><p className={smallLabel}>Operator-declared sources · unverified</p>
                  <p className="mt-1 break-all leading-5">{selected.declaredSources.map(s=>s.sourceId).join(', ')||'None supplied'}</p>
                </div>
                {selected.operatorNotes&&<div><p className={smallLabel}>Human-reported note (unverified)</p><p className="mt-1 leading-5">{selected.operatorNotes}</p></div>}
                {selected.nextManualAction&&<div><p className={smallLabel}>Next manual action</p><p className="mt-1 leading-5">{selected.nextManualAction}</p></div>}
              </div>
              <p className="mt-5 rounded-md border border-border bg-card p-2 text-[11px] text-muted-foreground">
                Task review is not source authentication or permission to publish.
              </p>
            </>
          ):<p className={hint}>Choose a research task to inspect proof requirements.</p>}
        </div>
      </div>
    </SectionCard>
  )
}
export function ActivityPanel({report}:{report:OfflineWorkspace}) {
  const reviewed=report.tasks.filter(t=>t.activityOutcome!==null)
  return <SectionCard heading="Human research activity" description="Human check notes are not verified source facts, and activity does not close the underlying gap."
    action={<span className="font-mono text-[11px] text-muted-foreground">{reviewed.length} recorded</span>}>
    {reviewed.length===0?(
      <div className="py-10 text-center">
        <ClipboardList className="mx-auto size-6 text-muted-foreground"/>
        <p className="mt-2 text-[12px] font-medium">No human activity logged</p>
        <p className={'mt-1 '+hint}>Research tasks remain awaiting manual verification.</p>
      </div>
    ):<div className="divide-y divide-border">
      {reviewed.map(t=>(
        <div key={t.taskId} className="grid gap-2 py-4 first:pt-0 last:pb-0 md:grid-cols-[185px_1fr]">
          <div>
            <p className={'font-mono '+smallLabel}>{words(t.activityOutcome??'')}</p>
            <p className={'mt-1 '+hint}>{t.activityReportedAt??'Reported time unknown'}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Unverified operator activity</p>
          </div>
          <div>
            <p className="text-[12px] font-medium">{t.question}</p>
            <p className={'mt-1 '+hint}>{t.operatorNotes??'No operator notes supplied'}</p>
            {t.nextManualAction&&<p className={'mt-2 '+hint}><strong className="font-medium text-foreground">Next:</strong> {t.nextManualAction}</p>}
          </div>
        </div>
      ))}
    </div>}
  </SectionCard>
}
export function ReadinessPanel({report}:{report:OfflineWorkspace|null}) {
  const unresolved=report?.blockers??[
    'publisher_byte_authentication_not_established',
    'live_source_collection_and_reuse_rights_not_cleared',
    'source_independence_and_historical_naics_comparability_not_verified',
    'market_verdicts_and_production_api_integration_not_enabled',
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
      <SectionCard heading="Unresolved evidence and publication gates" description="Importing a locally generated report does not remove any source or deployment gate.">
        <div className="divide-y divide-border">
          {unresolved.map((blocker,i)=>(
            <div className="flex gap-3 py-3 first:pt-0 last:pb-0" key={i}>
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground"/>
              <p className="text-[12px] leading-5">{words(blocker)}</p>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard heading="Connection and release state" description="Capabilities are intentionally disabled in this source-only UI.">
        <div className="space-y-3">
          {[
            ['CHUCK API gateway','Not connected'],
            ['Publisher authentication','Not established'],
            ['Automated source collection','Disabled'],
            ['Market conclusions','Blocked'],
            ['Production intelligence database','Not accessed'],
          ].map(([key,value])=>(
            <div className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-0" key={key}>
              <span className="text-[12px] text-muted-foreground">{key}</span>
              <strong className="text-right text-[11px] font-medium">{value}</strong>
            </div>
          ))}
        </div>
        <p className={'mt-4 '+hint}>
          This view does not probe backend health, run a collector or use any LYNX/CHUCK secret.
        </p>
      </SectionCard>
    </div>
  )
}
