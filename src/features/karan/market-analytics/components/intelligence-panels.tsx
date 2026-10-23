import {MeetingExplorer} from './meeting-explorer'
import {StrategicAssessmentExplorer} from './assessment-panel'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight, BookOpenCheck, ClipboardCheck, Compass, FileSearch,
  FolderOpen, Globe2, Layers3, LockKeyhole, ScanSearch, ShieldCheck,
  Sparkles, Waypoints,
  type LucideIcon,
} from 'lucide-react'

type SourceStatus='Access-controlled'|'Local-only'|'Not connected'|'Review pending'

function StatusLabel({value}:{value:SourceStatus}){
 return <span className="inline-flex items-center rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{value}</span>
}
function EmptyWorkspace({icon:Icon,title,description}:{
 icon:LucideIcon;title:string;description:string
}){
 return (
  <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border bg-card/80 p-6 shadow-sm sm:p-8">
   <span className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Icon className="size-5" aria-hidden="true"/></span>
   <h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>
   <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
  </div>
 )
}
function SectionHeading({eyebrow,title,description}:{
 eyebrow:string;title:string;description:string
}){
 return <header className="space-y-2">
  <p className="text-[11px] font-semibold uppercase tracking-[0.17em] text-muted-foreground">{eyebrow}</p>
  <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h2>
  <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
 </header>
}

const SECTIONS=[
 {label:'Internal Intelligence',href:'/MarketIntelligence/internal',icon:LockKeyhole,
  text:'Verified meetings, operational history and private company context.',status:'Access-controlled' as const},
 {label:'External Intelligence',href:'/MarketIntelligence/external',icon:Globe2,
  text:'Independent market research, the existing offline research editor and the public-source pilot.',status:'Local-only' as const},
 {label:'What It Means to Us',href:'/MarketIntelligence/implications',icon:Compass,
  text:'Compare commercial fit, risks, missing information and evidence-linked directions.',status:'Not connected' as const},
 {label:'Evidence & Review',href:'/MarketIntelligence/evidence',icon:BookOpenCheck,
  text:'Source lineage, verification and accountable human decisions.',status:'Review pending' as const},
]

export function IntelligenceOverview(){
 return <section className="space-y-5" aria-label="Intelligence overview">
  <SectionHeading eyebrow="Workspace overview" title="One place to move from observations to decisions"
   description="Work across company history and market research without treating unpublished, unverified or unavailable information as a finding."/>
  <div className="grid gap-3 sm:grid-cols-2">
   {SECTIONS.map(item=>{
    const Icon=item.icon
    return <Link key={item.href} to={item.href}
     className="group flex min-h-48 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
     <div className="flex items-start justify-between gap-3">
      <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground"><Icon className="size-5" aria-hidden="true"/></span>
      <StatusLabel value={item.status}/>
     </div>
     <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-base font-semibold tracking-tight text-foreground">{item.label}<ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true"/></span>
      <p className="text-sm leading-5 text-muted-foreground">{item.text}</p>
     </div>
    </Link>
   })}
  </div>
  <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
   <p className="max-w-2xl text-sm leading-6 text-muted-foreground"><strong className="font-medium text-foreground">No live metrics shown.</strong> Source availability, identity approval and evidence freshness must be verified before private findings appear in this workspace.</p>
   <Link to="/MarketIntelligence/external" className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Open local research <ArrowUpRight className="size-4" aria-hidden="true"/></Link>
  </div>
 </section>
}

export function InternalIntelligencePanel(){
 return <section className="space-y-5" aria-label="Internal Intelligence workspace">
  <SectionHeading eyebrow="Internal intelligence" title="Company and meeting evidence"
   description="Read authorized archived Bremer meetings, their original Circleback summary notes, deterministic observations, technical requirements, business cases, actions and source provenance."/>
  <MeetingExplorer variant="internal"/>
 </section>
}

export function ExternalIntelligenceIntroduction(){
 return <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6" aria-label="External Intelligence introduction">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight"><Globe2 className="size-5" aria-hidden="true"/> External Intelligence</h2>
   <StatusLabel value="Local-only"/>
  </div>
  <p className="max-w-3xl text-sm leading-6 text-muted-foreground">Your existing offline market research, local JSON import/export and Bremer public-source pilot are available below. They remain independent of internal meeting access. Switching sections will not discard an unfinished local draft or upload it to CHUCK.</p>
  <p className="text-xs text-muted-foreground">Local research and demonstrations are not verified shared intelligence. A shared source library comes in a later step.</p>
 </section>
}

export function IntelligenceImplicationsPanel(){
 return <section className="space-y-5" aria-label="What It Means to Us workspace">
  <SectionHeading eyebrow="What it means to us" title="Direction, with the evidence attached"
   description="See already-published CHUCK rule-based opportunities, risks, blockers and missing information. A review priority is not a win probability or an approved action."/>
  <StrategicAssessmentExplorer variant="strategy"/>
 </section>
}

export function EvidenceReviewPanel(){
 return <section className="space-y-5" aria-label="Evidence and Review workspace">
  <SectionHeading eyebrow="Evidence & review" title="Trace findings to original archived sources"
   description="Review source provenance, current strategic report evidence locators, and existing review status. This is read-only; signed decisions, actions and outcomes come in Step 6."/>
  <div className="grid gap-4 xl:grid-cols-2">
   <MeetingExplorer variant="evidence"/>
   <StrategicAssessmentExplorer variant="review"/>
  </div>
 </section>
}
