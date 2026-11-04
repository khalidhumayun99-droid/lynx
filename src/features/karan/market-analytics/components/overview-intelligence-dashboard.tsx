import {useEffect} from 'react'
import {usePrivateRead} from './use-private-read'
import {control,panel,SourceState} from './private-ui'
import {FreshnessBreakdown} from './freshness-breakdown'
import {IncidentStatusCard} from './incident-status-card'

type OverviewMetric={
 id:string
 value:number|null
 unit:'cases'|'events'
 sampleSize:number
 basis:'current_snapshot'|'recorded_at_in_period'
 state:'current'|'partial'|'unavailable'
 exclusions:string[]
 reliabilityNote:string
 dataAsOf:string|null
 lastComputedAt:string
 periodStart:string
 periodEnd:string
 sourceSets:string[]
 permissionScope:string
 denominator:null
}
type Overview={
 schema:'CHUCK_MI10_WORKSPACE_OVERVIEW/v1'
 status:'current'|'partial'
 period:{start:string;end:string}
 metrics:OverviewMetric[]
 computedAt:string
}
const LABELS:Record<string,string>={
 visible_cases:'Cases visible to your current access',
 cases_draft:'Draft cases',
 cases_investigating:'Cases investigating',
 cases_contacted:'Cases contacted',
 cases_advanced:'Cases advanced',
 cases_disqualified:'Cases disqualified',
 cases_closed:'Cases closed',
 cases_review_pending:'Cases awaiting review',
 cases_review_in_review:'Cases in review',
 cases_review_approved:'Cases with approved review',
 cases_review_rejected:'Cases with rejected review',
 human_reviews_completed:'Human reviews completed',
 human_decisions:'Human decisions recorded',
 actions_recorded:'Actions recorded (not executed)',
 reported_outcomes_unverified:'Reported outcomes (unverified)',
 verified_outcomes:'Independently verified outcomes',
}
const GROUPS=[
 {title:'Research',ids:['visible_cases','cases_investigating','cases_advanced']},
 {title:'Review & decisions',ids:['cases_review_pending','human_reviews_completed','human_decisions']},
 {title:'Follow-up & reported outcomes',ids:['actions_recorded','reported_outcomes_unverified','verified_outcomes']},
] as const
const SECONDARY_IDS=[
 'cases_draft','cases_contacted','cases_disqualified','cases_closed',
 'cases_review_in_review','cases_review_approved','cases_review_rejected'
] as const
function MetricCard({metric}:{metric:OverviewMetric}){
 return <article className="space-y-2 rounded-lg border border-border bg-background p-3">
  <div className="flex items-start justify-between gap-3">
   <h4 className="text-xs font-medium leading-5">{LABELS[metric.id]??'Metric'}</h4>
   <span className="shrink-0 text-[10px] text-muted-foreground">{metric.unit}</span>
  </div>
  <p className="text-2xl font-semibold tabular-nums">{metric.value===null?'Unavailable':metric.value}</p>
  {metric.value!==null&&<p className="text-[11px] text-muted-foreground">
   {metric.basis==='current_snapshot'?'Current snapshot':'Recorded in period'} · Sample: {metric.sampleSize}
  </p>}
  {metric.state==='unavailable'&&<p className="text-[11px] leading-4 text-muted-foreground">{metric.reliabilityNote}</p>}
  <details className="text-[11px] leading-5 text-muted-foreground">
   <summary className="cursor-pointer">Scope and reliability</summary>
   <p className="break-words">Scope: {metric.sourceSets.join(', ')} · {metric.permissionScope}.</p>
   <p className="break-words">Period (UTC): {metric.periodStart}–{metric.periodEnd}.</p>
   <p className="break-words">Last computed (UTC): {metric.lastComputedAt}. Latest included update: {metric.dataAsOf??'Unavailable'}.</p>
   <p>State: {metric.state}. Denominator: unavailable; no rate is inferred.</p>
   {metric.exclusions.length>0&&<p className="break-words">Exclusions: {metric.exclusions.join('; ')}.</p>}
   <p>{metric.reliabilityNote}</p>
  </details>
 </article>
}

export function OverviewIntelligenceDashboard(){
 const overview=usePrivateRead<Overview>('overview')
 useEffect(()=>{
  const clear=()=>overview.clear()
  const clearWhenHidden=()=>{if(document.visibilityState==='hidden')clear()}
  window.addEventListener('pagehide',clear)
  window.addEventListener('pageshow',clear)
  document.addEventListener('visibilitychange',clearWhenHidden)
  return ()=>{
   window.removeEventListener('pagehide',clear)
   window.removeEventListener('pageshow',clear)
   document.removeEventListener('visibilitychange',clearWhenHidden)
   clear()
  }
 },[overview.clear])
 const result=overview.state.state==='current'?overview.state.data:null
 return <section className={panel} aria-label="Authorized operating overview">
  <div className="space-y-1">
   <h2 className="text-base font-semibold">Authorized operating overview</h2>
   <p className="text-xs leading-5 text-muted-foreground">A bounded, current-actor Bremer-private R2 projection. It is not a sales funnel, an atomic snapshot, or an account-wide total.</p>
  </div>
  <button type="button" className={control} disabled={overview.state.state==='loading'}
   onClick={()=>void overview.load({})}>
   {overview.state.state==='loading'?'Loading authorized summary…':'Load or refresh authorized summary'}
  </button>
  <SourceState state={overview.state} emptyText="No authorized cases were found in this scope."/>
  {result&&<div className="space-y-3">
   {result.status==='partial'&&<p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-muted-foreground">Partial read: stale or incomplete records were excluded. The displayed values are not complete totals.</p>}
   <p className="text-[11px] text-muted-foreground">
    Recorded-event period (UTC): {result.period.start}–{result.period.end}. Computed (UTC): {result.computedAt}.
   </p>
   {GROUPS.map(group=><section key={group.title} className="space-y-2" aria-label={group.title}>
    <h3 className="text-xs font-semibold">{group.title}</h3>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
     {group.ids.map(id=>result.metrics.find(metric=>metric.id===id)).filter((metric):metric is OverviewMetric=>!!metric)
      .map(metric=><MetricCard key={metric.id} metric={metric}/>)}
    </div>
   </section>)}
   <details className="rounded-lg border border-border p-3">
    <summary className="cursor-pointer text-xs font-medium">Other lifecycle and review states</summary>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
     {SECONDARY_IDS.map(id=>result.metrics.find(metric=>metric.id===id)).filter((metric):metric is OverviewMetric=>!!metric)
      .map(metric=><MetricCard key={metric.id} metric={metric}/>)}
    </div>
   </details>
   <div className="grid gap-3 lg:grid-cols-2">
    <FreshnessBreakdown computedAt={result.computedAt} dataAsOf={result.metrics[0]?.dataAsOf??null} partial={result.status==='partial'}/>
    <IncidentStatusCard/>
   </div>
  </div>}
 </section>
}
