import { LayoutDashboard } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SdrWorkspaceFrame } from '../src/features/sdr/workspace'
import { SDR_DASHBOARDS } from './dashboards/catalog'

export function SdrInsightsPage() {
  return (
    <SdrWorkspaceFrame
      title="Insights"
      description="A home for SDR dashboards. Existing operational intelligence stays in its current systems until we decide which dashboards belong here."
    >
      <section aria-labelledby="insights-dashboards-heading" className="rounded-2xl border bg-card/70 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b p-5 sm:p-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Insights / Dashboards</p>
            <h2 id="insights-dashboards-heading" className="mt-2 text-lg font-semibold tracking-tight">Dashboard library</h2>
            <p className="mt-1 text-xs text-muted-foreground">One location for all future SDR insight dashboards.</p>
          </div>
          <span className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
            {SDR_DASHBOARDS.length} dashboards
          </span>
        </div>

        {SDR_DASHBOARDS.length === 0 ? (
          <div className="flex min-h-[370px] flex-col items-center justify-center px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl border bg-background text-muted-foreground">
              <LayoutDashboard className="size-5" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-base font-semibold">Your dashboards will appear here</h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              The dashboard workspace is ready. No dashboards, sample metrics, or data sources have been configured yet.
            </p>
            <Link to="/SDR" className="mt-6 inline-flex h-9 items-center rounded-lg border px-3 text-xs font-medium hover:bg-accent">
              Back to SDR workspace
            </Link>
          </div>
        ) : (
          <ul className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            {SDR_DASHBOARDS.map((dashboard) => (
              <li key={dashboard.id}>
                <Link to={dashboard.path} className="block rounded-xl border bg-background p-4 transition-colors hover:bg-accent">
                  <h3 className="text-sm font-semibold">{dashboard.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{dashboard.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SdrWorkspaceFrame>
  )
}
