import { useRef, useState, type ChangeEvent } from 'react'
import {
  Activity, BarChart3, ClipboardList, FileInput, FileSearch, Layers3,
  LockKeyhole, RotateCcw, ShieldAlert, PencilLine, BriefcaseBusiness,
} from 'lucide-react'
import {
  MAX_LOCAL_REPORT_BYTES,
  parseLocalWorkspace,
  type OfflineWorkspace,
} from './lib/offline-workspace'
import { fictionalWorkspace } from './lib/fictional-preview'
import { NativeOfflineResearch } from './components/native-offline-research'
import { ClientIntelligencePanel } from './components/client-intelligence'
import {
  ActivityPanel, EvidencePanel, NoResearchPanel,
  OverviewPanel, QueuePanel, ReadinessPanel,
} from './components/panels'

type View='overview'|'client'|'evidence'|'queue'|'activity'|'readiness'|'build'
type LocalSource='fictional'|'local_file'|'local_entry'|null

const VIEWS=[
  {id:'overview',label:'Overview',icon:BarChart3},
  {id:'client',label:'Client intelligence',icon:BriefcaseBusiness},
  {id:'evidence',label:'Evidence',icon:Layers3},
  {id:'queue',label:'Research queue',icon:ClipboardList},
  {id:'activity',label:'Human activity',icon:Activity},
  {id:'readiness',label:'Blockers',icon:ShieldAlert},
  {id:'build',label:'Build research',icon:PencilLine},
] as const

function Metric({label,value,detail}:{
  label:string;value:string|number;detail:string
}) {
  return (
    <div className="lynx-mi-metric min-w-0 rounded-lg border border-border bg-card px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{detail}</p>
    </div>
  )
}

export function MarketAnalyticsWorkspace() {
  const fileInput=useRef<HTMLInputElement|null>(null)
  const [report,setReport]=useState<OfflineWorkspace|null>(null)
  const [source,setSource]=useState<LocalSource>(null)
  const [filename,setFilename]=useState<string|null>(null)
  const [view,setView]=useState<View>('overview')
  const [error,setError]=useState<string|null>(null)
  const [loading,setLoading]=useState(false)

  function viewFictional() {
    setReport(fictionalWorkspace())
    setSource('fictional')
    setFilename(null)
    setView('overview')
    setError(null)
  }
  function openPicker() {
    fileInput.current?.click()
  }
  function clearReport() {
    setReport(null)
    setSource(null)
    setFilename(null)
    setView('overview')
    setError(null)
    if(fileInput.current)fileInput.current.value=''
  }
  async function openLocalReport(event:ChangeEvent<HTMLInputElement>) {
    const chosen=event.currentTarget.files?.[0]
    if(!chosen)return
    setLoading(true)
    setError(null)
    try{
      if(chosen.size===0||chosen.size>MAX_LOCAL_REPORT_BYTES)
        throw new TypeError('Select a nonempty CHUCK 10N JSON file of at most 512 KiB.')
      const content=await chosen.text()
      const checked=parseLocalWorkspace(chosen.name,content)
      setReport(checked)
      setSource('local_file')
      setFilename(chosen.name)
      setView('overview')
    }catch(cause){
      // Preserve the last valid in-memory view if the next file is unsafe.
      setError(cause instanceof Error?cause.message:'Unable to open local CHUCK report.')
    }finally{
      setLoading(false)
      event.currentTarget.value=''
    }
  }
  const stats=report?.summary
  const modeLabel=view==='client'?'Bremer public-source pilot · no live collection':
    source==='fictional'?'Fictional UI sample':
    source==='local_file'?'Local operator report · unverified':
    source==='local_entry'?'Local authored research · unverified':'No research report loaded'

  return (
    <div className="space-y-4">
      <header className="lynx-mi-header flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="lynx-mi-kicker text-[11px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
              Intelligence / Markets / CHUCK Phase 2
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-muted-foreground/70" aria-hidden="true" />
              Offline preview
            </span>
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight md:text-2xl">
            Market Intelligence
          </h1>
          <p className="mt-2 max-w-3xl text-[13px] leading-6 text-muted-foreground">
            Evidence quality, competing research signals and outstanding manual work,
            presented inside LYNX. Independent market conclusions are not available yet.
          </p>
        </div>
        <div className={'lynx-mi-toolbar flex flex-wrap items-center gap-2'+(view==='client'?' hidden':'')}>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            onChange={openLocalReport}
            className="sr-only"
            aria-label="Choose a local BUILD_10N operator-workspace-report JSON file"
          />
          <button type="button" onClick={viewFictional}
            className="lynx-mi-action inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-[12px] font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <FileSearch className="size-3.5" aria-hidden="true" />
            Fictional sample
          </button>
          <button type="button" onClick={openPicker} disabled={loading}
            className="lynx-mi-action lynx-mi-action-primary inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-[12px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <FileInput className="size-3.5" aria-hidden="true" />
            {loading?'Reading locally…':'Import offline report'}
          </button>
          {report&&(
            <button type="button" onClick={clearReport} aria-label="Clear local market intelligence preview"
              title="Clear local report"
              className="lynx-mi-action inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <RotateCcw className="size-3.5" aria-hidden="true"/>
            </button>
          )}
        </div>
      </header>

      <div className="lynx-mi-status flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <LockKeyhole className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>
          <div className="min-w-0">
            <p className="text-[11px] font-medium">{modeLabel}</p>
            <p className="break-all text-[11px] text-muted-foreground">
              {view==='client'?'No OS client records, campaign history or buyer intelligence imported.':
                filename??'No live publisher, model, CHUCK API, or production database connection.'}
            </p>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground">
          {view==='client'?'Static public-source snapshot · No QBO verification':
            'Local browser memory only · No upload · No source approvals'}
        </p>
      </div>

      {error&&(
        <div role="alert" className="rounded-md border border-border bg-muted/50 px-3 py-2 text-[12px]">
          <span className="font-semibold">File not loaded:</span> {error}
          <span className="ml-2 text-muted-foreground">The previous view was preserved.</span>
        </div>
      )}

      <div className={'grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5'+
        (view==='client'?' hidden':'')}>
        <Metric label="Submitted notes" value={stats?.submittedSourceCards??'—'}
          detail="Operator-declared evidence" />
        <Metric label="Research angles" value={report?.signals.length??'—'}
          detail="Signals under investigation" />
        <Metric label="P0 research gaps" value={stats?.priorityP0??'—'}
          detail="Priority manual follow-up" />
        <Metric label="Human activity" value={stats?.manualActivityLogged??'—'}
          detail="Unverified operator logs" />
        <Metric label="Market verdict" value="Not established"
          detail="Independent proof required" />
      </div>

      <div className="lynx-mi-tabs-shell overflow-x-auto border-b border-border">
        <nav role="tablist" aria-label="Market intelligence sections" className="flex min-w-max gap-1">
          {VIEWS.map(item=>{
            const Icon=item.icon
            const selected=item.id===view
            return (
              <button
                type="button" role="tab" key={item.id}
                aria-selected={selected} aria-controls="market-analytics-panel"
                onClick={()=>setView(item.id)}
                className={'lynx-mi-tab inline-flex h-10 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring '+
                  (selected?'border-foreground text-foreground':'border-transparent text-muted-foreground hover:text-foreground')}
              >
                <Icon className="size-3.5" aria-hidden="true"/>
                {item.label}
              </button>
            )
          })}
        </nav>
      </div>

      <div id="market-analytics-panel" role="tabpanel" aria-label={VIEWS.find(x=>x.id===view)?.label}
        className="min-w-0">
        {view==='build'?null:
          view==='client'?<ClientIntelligencePanel/>:
          view==='readiness'?<ReadinessPanel report={report}/>:
          !report?<NoResearchPanel onDemo={viewFictional} onImport={openPicker}/>:
          view==='overview'?<OverviewPanel report={report}/>:
          view==='evidence'?<EvidencePanel report={report}/>:
          view==='queue'?<QueuePanel key={source==='local_file'?filename??'import':'fictional'} report={report}/>:
          <ActivityPanel report={report}/>
        }
      </div>

      <div hidden={view!=='build'}>
        <NativeOfflineResearch onReport={next=>{
          setReport(next)
          setSource(next?'local_entry':null)
          setFilename(null)
          setError(null)
        }}/>
      </div>

      <p className="pb-2 text-[11px] leading-5 text-muted-foreground">
        CHUCK Phase 2 source-only preview. Local files and fictional examples are not authenticated.
        Original documents, publisher access rights, and comparable market measurements still require independent review.
        No background collection, AI calls or production writes are performed.
      </p>
    </div>
  )
}
