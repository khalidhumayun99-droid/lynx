import {useMemo, useState} from 'react'
import {
  AlertTriangle, ArrowUpRight, Building2, ChevronRight, Factory,
  FileSearch, MessageSquareText, SearchCheck, Target,
} from 'lucide-react'
import {buildClientPilot, type ClientPilotLead, type ClientResearchPriority} from
  '../client-pilot/clientIntelligence.js'
import bremerSnapshot from '../client-pilot/bremer-public-pilot.v1.json'

// Native LYNX presentation of CHUCK's exact, pinned offline pilot rules.
// Public issuer announcements are NOT proof of casting demand or buyer intent.
// All records are public-only and checked into the repository deliberately.

const priority:Record<ClientResearchPriority,{label:string;detail:string}>={
  investigate_first:{
    label:'Research first',detail:'Recent public activity and plausible capability adjacency',
  },
  investigate_later:{
    label:'Research later',detail:'Possible adjacency; refresh the event and technical context',
  },
  watch_only:{
    label:'Watch only',detail:'Weak adjacency or no observed relevant application',
  },
  hold:{
    label:'Hold / mismatch',detail:'Known material or process disqualifier',
  },
}
type ListFilter='all'|'investigate_first'|'investigate_later'|'watch_only'
function label(value:string) {
  return value.replaceAll('_',' ').replace(/\b\w/g,match=>match.toUpperCase())
}
function emphasis(value:ClientResearchPriority) {
  return value==='investigate_first'?'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-950 dark:bg-emerald-950/25 dark:text-emerald-200':
    value==='hold'?'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-950 dark:bg-amber-950/25 dark:text-amber-200':
    'border-border bg-muted/60 text-muted-foreground'
}
function StatusPill({value}:{value:ClientResearchPriority}) {
  return <span className={'inline-flex items-center rounded border px-2 py-1 text-[10px] font-semibold '+emphasis(value)}>
    {priority[value].label}
  </span>
}
function LeadCard({lead,selected,onChoose}:{lead:ClientPilotLead;selected:boolean;onChoose:()=>void}) {
  return (
    <button type="button" onClick={onChoose} aria-pressed={selected}
      data-client-lead={lead.id}
      className={'w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring '+
        (selected?'border-foreground/40 bg-muted/70':'border-border bg-card hover:bg-muted/40')}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[14px] font-semibold text-foreground">{lead.company}</span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        {label(lead.industry)} · {lead.publishedAt}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <StatusPill value={lead.researchPriority}/>
        <span className="text-[10px] text-muted-foreground">{label(lead.freshness)} signal</span>
      </div>
    </button>
  )
}
const sectionLabel='text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground'
const card='lynx-mi-card min-w-0 rounded-lg border border-border bg-card p-4'
const muted='text-[13px] leading-6 text-muted-foreground'
function Indicator({title,value,detail,icon: Icon}:{title:string;value:string;detail:string;icon:typeof Factory}) {
  return <div className={card+' lynx-mi-client-metric'}>
    <div className="flex items-start justify-between gap-3">
      <p className={sectionLabel}>{title}</p>
      <span className="lynx-mi-metric-emblem" aria-hidden="true">
        <Icon className="size-4"/>
      </span>
    </div>
    <p className="lynx-mi-metric-value mt-1 text-[18px] font-semibold leading-6">{value}</p>
    <p className="mt-2 text-[12px] leading-5 text-muted-foreground">{detail}</p>
  </div>
}

export function ClientIntelligencePanel() {
  const report=useMemo(()=>buildClientPilot(bremerSnapshot),[])
  const [chosenId,setChosenId]=useState(report.prospects[0]?.id??'')
  const [filter,setFilter]=useState<ListFilter>('all')
  const visible=report.prospects.filter(item=>filter==='all'||item.researchPriority===filter)
  const lead=visible.find(item=>item.id===chosenId)??visible[0]

  return (
    <div data-lynx-client-intelligence="bremer-public-only" className="space-y-6">
      <section className="lynx-mi-client-hero flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <p className={sectionLabel+' lynx-mi-kicker'}>CHUCK / Client Intelligence / Limited pilot</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Bremer Manufacturing</h2>
          <p className={'mt-1 max-w-3xl '+muted}>
            A manufacturer's publicly documented capabilities evaluated against current,
            individually sourced U.S. business developments. This is an offline
            research demonstration, not a verified prospecting pipeline.
          </p>
        </div>
        <span className="lynx-mi-snapshot shrink-0 rounded-md border border-border bg-muted/50 px-3 py-2 text-[11px] font-medium text-muted-foreground">
          Public-source snapshot · {report.generatedFor}
        </span>
      </section>

      <div role="note" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 p-3 text-[12px] leading-5 text-amber-900 dark:border-amber-950 dark:bg-amber-950/20 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
        <div>
          <strong>Not buyer intent:</strong> These manufacturers announced business activity.
          Their announcements do not confirm any need for Bremer castings, an open RFQ,
          or a Qualified Business Opportunity. Campaign records, confidential meeting
          notes and OS onboarding records are not connected to this demonstration.
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Indicator title="Manufacturing base" value="Wisconsin, USA" icon={Factory}
          detail="Public Bremer manufacturing footprint"/>
        <Indicator title="Manufacturing scope" value="Aluminum cast + machine" icon={Building2}
          detail="Sand casting and machining on own castings"/>
        <Indicator title="Public company signals" value={String(report.prospects.length)} icon={Target}
          detail="Research leads, not confirmed buyers"/>
        <Indicator title="Confirmed QBOs" value="0" icon={SearchCheck}
          detail="No qualification evidence available"/>
      </div>

      <section className="grid gap-6 xl:grid-cols-[minmax(270px,0.86fr)_minmax(0,1.14fr)]">
        <div className="space-y-4">
          <div className={card}>
            <div className="flex items-center gap-2">
              <Factory className="size-4 text-muted-foreground" aria-hidden="true"/>
              <h3 className="text-[13px] font-semibold">Bremer business DNA</h3>
            </div>
            <p className={'mt-2 '+muted}>
              Manufacturer with publicly documented aluminum sand-casting, molding,
              core-making and cast-component CNC capability.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.client.capabilities.map(cap=>(
                <span key={cap} className="rounded border border-border bg-muted/40 px-2 py-1 text-[10px] text-foreground">
                  {label(cap)}
                </span>
              ))}
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <p className={sectionLabel}>Technical exclusion</p>
              <p className={'mt-1 '+muted}>
                Cast-iron sand casting is outside this recorded capability set.
                A buyer requiring it must not be recommended to Bremer solely
                because its industry looks attractive.
              </p>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Based on public company sources. Private capacity, tolerances and
              certifications require separate permissioned verification.
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
              {report.client.publicSources.map((url,index)=>(
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2 hover:text-foreground/70">
                  Bremer source {index+1}<ArrowUpRight className="size-3" aria-hidden="true"/>
                </a>
              ))}
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold">
                <Building2 className="size-4 text-muted-foreground" aria-hidden="true"/>
                Public market research leads
              </h3>
              <span className="text-[11px] text-muted-foreground">{visible.length} shown</span>
            </div>
            <div aria-label="Research priority filters" className="mt-3 flex flex-wrap gap-1.5">
              {([
                ['all','All'],
                ['investigate_first','First'],
                ['investigate_later','Later'],
                ['watch_only','Watch'],
              ] as const).map(([key,text])=>(
                <button type="button" key={key} aria-pressed={filter===key}
                  onClick={()=>setFilter(key)}
                  className={'rounded-md border px-2.5 py-1 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring '+
                    (filter===key?'border-foreground bg-foreground text-background':'border-border bg-background text-muted-foreground hover:bg-muted')}>
                  {text}
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {visible.length
                ?visible.map(item=><LeadCard key={item.id} lead={item}
                  selected={item.id===lead?.id} onChoose={()=>setChosenId(item.id)}/>)
                :<p className={muted}>No leads match this research-order filter.</p>
              }
            </div>
            <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
              Ranking is a rule-based research order, not a predicted purchase probability.
            </p>
          </div>
        </div>

        {lead && (
          <div className="space-y-4">
            <article className={card} aria-label={'Assessment for '+lead.company}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className={sectionLabel}>Research dossier / {lead.publisher}</p>
                  <h3 className="mt-1 text-base font-semibold">{lead.company}</h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Published {lead.publishedAt} · {label(lead.industry)}
                  </p>
                </div>
                <StatusPill value={lead.researchPriority}/>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <p className={sectionLabel}>What the publisher says</p>
                  <p className={'mt-1 '+muted}>{lead.announcement}</p>
                  <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-2">
                    View dated source <ArrowUpRight className="size-3" aria-hidden="true"/>
                  </a>
                </div>

                <div className="lynx-mi-inset rounded-md border border-border bg-muted/40 p-3">
                  <p className={sectionLabel}>Client-fit hypothesis — not a confirmed requirement</p>
                  <p className={'mt-1 '+muted}>{lead.hypothesis}</p>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="lynx-mi-inset rounded-md border border-border p-3">
                    <p className={sectionLabel}>Required material</p>
                    <p className="mt-1 text-[12px] font-semibold">{label(lead.buyerRequirement.material)}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Buyer has not directly confirmed it</p>
                  </div>
                  <div className="lynx-mi-inset rounded-md border border-border p-3">
                    <p className={sectionLabel}>Required process</p>
                    <p className="mt-1 text-[12px] font-semibold">{label(lead.buyerRequirement.process)}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">No procurement requirement verified</p>
                  </div>
                </div>

                <div className="lynx-mi-inset lynx-mi-fit-gate p-3" data-fit={lead.blocks.length?'blocked':lead.technicalFit==='technical_candidate_unqualified'?'candidate':'unknown'} aria-label="Explainable manufacturing fit">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className={sectionLabel}>Manufacturing fit · buyer vs Bremer</p>
                      <p className="mt-1 text-[12px] font-semibold">
                        {lead.blocks.length?'Known technical mismatch — do not recommend':
                          lead.technicalFit==='technical_candidate_unqualified'?
                            'Potential technical fit — qualification still required':
                            'Requirements unknown — no positive fit verdict'}
                      </p>
                    </div>
                    <span className="rounded-md border border-border bg-card px-2 py-1 text-[10px] text-muted-foreground">
                      {lead.blocks.length?'Mismatch':lead.technicalFit==='technical_candidate_unqualified'?'Provisional':'Not established'}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-border bg-card p-3">
                      <p className={sectionLabel}>Material comparison</p>
                      <p className="mt-1 text-[12px]">Buyer: <strong>{label(lead.buyerRequirement.material)}</strong></p>
                      <p className="text-[12px]">Bremer: <strong>{report.client.materials.map(label).join(', ')}</strong></p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {lead.buyerRequirement.material==='unknown'?'Unknown — ask buyer':
                          report.client.materials.includes(lead.buyerRequirement.material)?'Within documented material set':'Not supported'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-3">
                      <p className={sectionLabel}>Process comparison</p>
                      <p className="mt-1 text-[12px]">Buyer: <strong>{label(lead.buyerRequirement.process)}</strong></p>
                      <p className="text-[12px]">Bremer: <strong>{report.client.capabilities.map(label).join(', ')}</strong></p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {lead.buyerRequirement.process==='unknown'?'Unknown — ask buyer':
                          report.client.capabilities.includes(lead.buyerRequirement.process)?'Within documented capability set':'Not supported'}
                      </p>
                    </div>
                  </div>
                  {lead.blocks.length>0&&<p className="mt-2 text-[11px] font-medium text-destructive">
                    Hard veto: {lead.blocks.join('; ')}. Industry similarity cannot override this mismatch.
                  </p>}
                  <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                    This compares documented capability scope only. Buyer drawings, tolerances,
                    volumes, qualification, external sourcing and purchase intent remain unverified.
                  </p>
                </div>

                <div>
                  <p className={sectionLabel}>Questions before calling this a prospect</p>
                  <ol className="mt-2 space-y-2">
                    {lead.discoveryQuestions.map((question,index)=>(
                      <li key={question} className="flex gap-2 text-[12px] leading-5">
                        <span className="w-4 shrink-0 font-mono text-[11px] text-muted-foreground">{index+1}.</span>
                        <span>{question}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
              <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
                {priority[lead.researchPriority].detail}. {lead.qualifiedBusinessOpportunity
                  ?'':'No Qualified Business Opportunity is established.'}
              </p>
            </article>

            <section className="grid gap-3 md:grid-cols-2">
              <div className={card}>
                <div className="flex items-center gap-2">
                  <Target className="size-4 text-muted-foreground" aria-hidden="true"/>
                  <h3 className="text-[13px] font-semibold">GTM research direction</h3>
                </div>
                <p className={sectionLabel+' mt-3'}>Candidate industry</p>
                <p className="mt-1 text-[12px] font-medium">{label(lead.industry)}</p>
                <p className={'mt-2 '+muted}>
                  Investigate project application, technical requirements and supplier
                  selection before prioritizing outreach. This is not a strategy verdict.
                </p>
              </div>
              <div className={card}>
                <div className="flex items-center gap-2">
                  <SearchCheck className="size-4 text-muted-foreground" aria-hidden="true"/>
                  <h3 className="text-[13px] font-semibold">Campaign fit</h3>
                </div>
                <p className="mt-3 text-[12px] font-medium">Not enough information — no campaign recommendation</p>
                <p className={'mt-1 '+muted}>
                  Existing Bremer campaign records have not been supplied. CHUCK will
                  not invent a winner from industry overlap.
                </p>
              </div>
            </section>

            <section className={card}>
              <div className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-muted-foreground" aria-hidden="true"/>
                <h3 className="text-[13px] font-semibold">SDR research prompt</h3>
              </div>
              <div className="mt-3 space-y-2">
                <div className="lynx-mi-inset p-3">
                  <p className={sectionLabel}>What happened</p>
                  <p className={'mt-1 '+muted}>{lead.announcement}</p>
                </div>
                <div className="lynx-mi-inset p-3">
                  <p className={sectionLabel}>Why it might matter</p>
                  <p className={'mt-1 '+muted}>{lead.hypothesis}</p>
                </div>
                <div className="lynx-mi-inset p-3">
                  <p className={sectionLabel}>What to ask</p>
                  <p className={'mt-1 '+muted}>{lead.sdrConversationQuestion}</p>
                </div>
                <div className="lynx-mi-inset p-3">
                  <p className={sectionLabel}>What not to assume</p>
                  <p className={'mt-1 '+muted}>Do not claim an RFQ, validated casting requirement,
                    purchasing intention or qualified opportunity from a public announcement.</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Analyst-authored question only; do not claim a live purchasing need.
                Validate buyer relevance and obtain internal outreach clearance first.
              </p>
            </section>
          </div>
        )}
      </section>

      <div role="note" className="flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3 text-[11px] leading-5 text-muted-foreground">
        <FileSearch className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
        <p>
          This tab uses the exact pinned CHUCK public-source matching engine and a
          manually reviewed October 19 snapshot. It performs no browser API calls,
          paid AI inference, crawling, or data writes. The original nationwide
          Market Intelligence research tabs remain independent.
        </p>
      </div>
    </div>
  )
}
