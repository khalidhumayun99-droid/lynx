import { History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/page-header'
import { ProspectingRun } from '@/components/run/prospecting-run'
import { CAMPAIGNS, CLIENTS, SAMPLE_INPUT } from '@/lib/data'

export function NewRunPage() {
  return (
    <>
      <PageHeader section="Prospecting" title="New Run">
        <span className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
          All sources synced
        </span>
        <Link
          to="/history"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-[12px] font-medium transition-colors hover:bg-accent"
        >
          <History className="size-3.5 text-muted-foreground" aria-hidden="true" />
          Run history
        </Link>
      </PageHeader>
      <main>
        <ProspectingRun clients={CLIENTS} campaigns={CAMPAIGNS} initialInput={SAMPLE_INPUT} />
      </main>
    </>
  )
}
