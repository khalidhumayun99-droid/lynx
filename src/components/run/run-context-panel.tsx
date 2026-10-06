import {
  CheckCircle2,
  Database,
  Receipt,
  ShieldOff,
  Users,
} from 'lucide-react'

import type { Campaign, Client } from '@/lib/types'
import { cn } from '@/lib/utils'

const SOURCES = [
  {
    icon: Users,
    label: 'Client account history',
    count: '18,402',
    synced: '4m ago',
    tone: 'text-blue-600 bg-blue-500/10',
  },
  {
    icon: ShieldOff,
    label: 'Suppression (DNP)',
    count: '1,284',
    synced: '12m ago',
    tone: 'text-red-600 bg-red-500/10',
  },
  {
    icon: Receipt,
    label: 'QBO customers',
    count: '3,412',
    synced: '1h ago',
    tone: 'text-amber-600 bg-amber-500/10',
  },
  {
    icon: Database,
    label: 'Industry enrichment',
    count: '42 SIC',
    synced: 'daily',
    tone: 'text-violet-600 bg-violet-500/10',
  },
]

const RECENT = [
  {
    id: 'RUN-8K2Q4F',
    campaign: 'EV Tier-2 Suppliers',
    total: 412,
    new: 268,
    when: 'Today, 09:14',
  },
  {
    id: 'RUN-8JZ1XA',
    campaign: 'CNC Retrofit — Q3 Midwest',
    total: 1180,
    new: 734,
    when: 'Yesterday',
  },
  {
    id: 'RUN-8JW7MC',
    campaign: 'Robotic Welding Cells',
    total: 96,
    new: 41,
    when: 'Oct 3',
  },
]

export function RunContextPanel({
  client,
  campaign,
}: {
  client?: Client
  campaign?: Campaign
}) {
  return (
    <aside className="flex flex-col gap-4">
      {/* Run context */}
      <section
        aria-labelledby="context-heading"
        className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.035)]"
      >
        <div className="border-b px-4 py-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="context-heading"
                className="text-[13px] font-semibold tracking-[-0.01em]"
              >
                Run context
              </h2>

              <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                Current prospecting configuration
              </p>
            </div>

            <span className="rounded-full border bg-muted/35 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Live
            </span>
          </div>
        </div>

        <dl className="divide-y text-[12px]">
          <Row
            label="Client"
            value={client?.name ?? '—'}
          />

          <Row
            label="Campaign"
            value={campaign?.name ?? '—'}
          />

          <Row
            label="Product"
            value={campaign?.product ?? '—'}
          />

          <Row
            label="Dedupe scope"
            value="Global, all clients"
            muted
          />
        </dl>
      </section>

      {/* Checked against */}
      <section
        aria-labelledby="sources-heading"
        className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.035)]"
      >
        <div className="flex items-center justify-between border-b px-4 py-3.5">
          <div>
            <h2
              id="sources-heading"
              className="text-[13px] font-semibold tracking-[-0.01em]"
            >
              Checked against
            </h2>

            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              Sources used during classification
            </p>
          </div>

          <span className="flex items-center gap-1.5 rounded-full bg-status-new/10 px-2 py-1 text-[10px] font-semibold text-status-new">
            <CheckCircle2
              className="size-3.5"
              aria-hidden="true"
            />
            Healthy
          </span>
        </div>

        <ul className="divide-y">
          {SOURCES.map((source) => (
            <li
              key={source.label}
              className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/30"
            >
              <div
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-lg',
                  source.tone,
                )}
              >
                <source.icon
                  className="size-3.5"
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-foreground">
                  {source.label}
                </p>

                <p className="mt-0.5 text-[9.5px] text-muted-foreground">
                  Synced {source.synced}
                </p>
              </div>

              <span className="shrink-0 font-mono text-[10.5px] font-semibold tabular-nums text-foreground">
                {source.count}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Recent runs */}
      <section
        aria-labelledby="recent-heading"
        className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.035)]"
      >
        <div className="border-b px-4 py-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="recent-heading"
                className="text-[13px] font-semibold tracking-[-0.01em]"
              >
                Recent runs
              </h2>

              <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                Latest prospecting activity
              </p>
            </div>

            <span className="font-mono text-[9.5px] text-muted-foreground">
              {RECENT.length}
            </span>
          </div>
        </div>

        <ul className="divide-y">
          {RECENT.map((run) => {
            const share = Math.round(
              (run.new / run.total) * 100,
            )

            return (
              <li
                key={run.id}
                className="group px-4 py-3 transition-colors hover:bg-accent/30"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] text-muted-foreground">
                    {run.id}
                  </span>

                  <span className="text-[9.5px] text-muted-foreground">
                    {run.when}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-foreground">
                    {run.campaign}
                  </span>

                  <span className="shrink-0 font-mono text-[10px] tabular-nums">
                    <span className="font-semibold text-status-new">
                      {run.new.toLocaleString()}
                    </span>

                    <span className="text-muted-foreground">
                      {' '}
                      / {run.total.toLocaleString()}
                    </span>
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-status-new transition-[width]"
                      style={{
                        width: `${share}%`,
                      }}
                    />
                  </div>

                  <span className="w-8 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
                    {share}%
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </aside>
  )
}

function Row({
  label,
  value,
  muted = false,
}: {
  label: string
  value: string
  muted?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <dt className="shrink-0 text-[10.5px] text-muted-foreground">
        {label}
      </dt>

      <dd
        className={cn(
          'max-w-[185px] truncate text-right text-[11.5px] font-medium',
          muted && 'text-muted-foreground',
        )}
        title={value}
      >
        {value}
      </dd>
    </div>
  )
}