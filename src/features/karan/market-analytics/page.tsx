import { PageHeader } from '@/components/page-header'
import { MarketAnalyticsWorkspace } from './workspace'
import { IntelligenceHub } from './components/intelligence-hub'
import './market-neumorphism.css'

export function MarketAnalyticsPage() {
  return (
    <div className="lynx-mi-route">
      <PageHeader section="Intelligence" title="Market Analytics">
        <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-muted-foreground" aria-hidden="true" />
          CHUCK · Offline
        </span>
      </PageHeader>

      <main aria-label="Market Analytics" className="lynx-mi-canvas px-4 pb-10 pt-7 md:px-8 md:pt-9">
        <section
          id="market-analytics-root"
          data-lynx-feature="market-analytics"
          className="lynx-mi mx-auto w-full max-w-[1600px]"
        >
          <MarketAnalyticsWorkspace />
        </section>
      </main>
    </div>
  )
}

/** MI-04: permanent, five-section workspace; legacy /market-analytics stays unchanged. */
export function MarketIntelligencePage() {
  return <IntelligenceHub />
}
