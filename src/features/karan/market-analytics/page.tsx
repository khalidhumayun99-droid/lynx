import { PageHeader } from '@/components/page-header'
import { MarketAnalyticsWorkspace } from './workspace'

export function MarketAnalyticsPage() {
  return (
    <>
      <PageHeader section="Intelligence" title="Market Analytics">
        <span className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
          CHUCK Phase 2
        </span>
      </PageHeader>

      <main className="p-4 md:p-6">
        <section
          id="market-analytics-root"
          data-lynx-feature="market-analytics"
          className="mx-auto w-full max-w-[1600px]"
        >
          <MarketAnalyticsWorkspace />
        </section>
      </main>
    </>
  )
}
