import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { PageHeader } from '@/components/page-header'
import { MarketAnalyticsWorkspace } from '../workspace'
import {ExternalSharedLibrary} from './external-shared-library'
import {CaseAssessmentPanel} from './case-assessment-panel'
import {WorkspaceRefreshPanel} from './workspace-refresh-panel'
import {WorkspaceBatchPanel} from './workspace-batch-panel'
import {WorkspaceConnectedPanel} from './workspace-connected-panel'
import {invalidateAssessments} from '../lib/assessment-private-api'
import {invalidateSharedPrivate} from '../lib/external-private-api'
import { getIntelligenceView, INTELLIGENCE_VIEWS } from '../lib/intelligence-navigation'
import {
  EvidenceReviewPanel, ExternalIntelligenceIntroduction, IntelligenceImplicationsPanel,
  IntelligenceOverview, InternalIntelligencePanel,
} from './intelligence-panels'

/**
 * MI-04: navigable, five-part shell. Private data is NOT prefetched or cached.
 * External editor stays mounted after first visit so unsaved local research
 * survives in-page navigation, without localStorage or network transfers.
 */
export function IntelligenceHub(){
 const {pathname}=useLocation()
 const view=getIntelligenceView(pathname)??'overview'
 const [externalOpened,setExternalOpened]=useState(()=>view==='external')
 useEffect(()=>{if(view==='external')setExternalOpened(true)},[view])
 useEffect(()=>{if(view!=='external')invalidateSharedPrivate()},[view])
 useEffect(()=>{invalidateAssessments()},[view])

 return <div className="lynx-mi-route min-h-dvh">
  <PageHeader section="Intelligence" title="Market Intelligence">
   <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 text-[11px] font-medium text-muted-foreground"><span className="size-1.5 rounded-full bg-muted-foreground" aria-hidden="true"/> Private reads require Access</span>
  </PageHeader>
  <main className="lynx-mi-canvas min-h-[calc(100dvh-3.5rem)] px-4 pb-28 pt-6 md:px-8 md:pt-8" aria-label="Market Intelligence">
   <div className="mx-auto max-w-[1600px] space-y-5">
    <header className="relative overflow-hidden rounded-2xl border border-border bg-card px-5 py-6 shadow-sm sm:px-7 sm:py-7">
     <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-primary/5 blur-3xl" aria-hidden="true"/>
     <div className="relative space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">LYNX / CHUCK · Intelligence workspace</p>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Market Intelligence</h1>
      <p className="max-w-3xl text-sm leading-6 text-muted-foreground">Observe the market, compare it with what your business already knows, and identify the next evidence-backed decision.</p>
      <div className="flex flex-wrap gap-2 pt-1" aria-label="Source availability">
       <span className="rounded-md border border-border bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground">Internal · access-controlled</span>
       <span className="rounded-md border border-border bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground">External · local research</span>
       <span className="rounded-md border border-border bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground">Strategic results · not loaded</span>
      </div>
     </div>
    </header>
    <nav aria-label="Intelligence sections" className="overflow-x-auto rounded-xl border border-border bg-card p-1.5 shadow-sm">
     <div className="flex min-w-max items-center gap-1" role="list">
      {INTELLIGENCE_VIEWS.map((item,index)=><div key={item.id} role="listitem">
       <NavLink to={item.path} end aria-label={item.label} className={({isActive})=>[
        'inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isActive?'bg-primary text-primary-foreground shadow-sm':'text-muted-foreground hover:bg-accent hover:text-foreground'
       ].join(' ')}>
        <span className="text-[10px] tabular-nums opacity-65" aria-hidden="true">0{index+1}</span>
        {item.label}
       </NavLink>
      </div>)}
     </div>
    </nav>
    <div className="min-w-0" data-intelligence-view={view}>
     {view==='overview'&&<IntelligenceOverview/>}
     {view==='internal'&&<InternalIntelligencePanel/>}
     {view==='implications'&&<div className="space-y-4"><IntelligenceImplicationsPanel/><CaseAssessmentPanel/></div>}
     {view==='evidence'&&<div className="space-y-4"><EvidenceReviewPanel/><WorkspaceRefreshPanel/><WorkspaceBatchPanel/><WorkspaceConnectedPanel/><ExternalSharedLibrary/><CaseAssessmentPanel/></div>}
     {externalOpened&&<section hidden={view!=='external'} aria-label="External research workspace" className="space-y-4">
      <ExternalIntelligenceIntroduction/>
      {view==='external'&&<ExternalSharedLibrary/>}
      <MarketAnalyticsWorkspace/>
     </section>}
    </div>
   </div>
  </main>
 </div>
}
