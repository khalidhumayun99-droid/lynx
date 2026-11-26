import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {OgPageLead,OgFocusLine} from '@/features/lynx-og/core-work'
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
  <main className="og-mi-main lynx-mi-canvas min-h-[calc(100dvh-3.5rem)] px-4 pb-28 pt-6 md:px-8 md:pt-8" aria-label="Market Intelligence">
   <div className="mx-auto max-w-[1600px] space-y-5">
    <OgPageLead eyebrow="Intelligence / Evidence-led research" title="Market Intelligence" description="Observe the market, compare it with what your business already knows, and identify the next evidence-backed decision.">
     <div className="mt-4 flex flex-wrap gap-2" aria-label="Source access">
      <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-foreground">Internal · access-controlled</span>
      <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-foreground">External · local research</span>
      <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-foreground">Private reads require Access</span>
     </div>
    </OgPageLead>
    <OgFocusLine aside={INTELLIGENCE_VIEWS.find(item=>item.id===view)?.label}>Research workflow</OgFocusLine>
    <nav aria-label="Intelligence sections" className="og-mi-stage-nav">
      {INTELLIGENCE_VIEWS.map((item,index)=><NavLink to={item.path} end key={item.id} aria-label={item.label} className="og-mi-stage-link">
       <span className="og-core-step-number" aria-hidden="true">0{index+1}</span>
       <strong>{item.label}</strong><small>{item.summary}</small>
      </NavLink>)}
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
