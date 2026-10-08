import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Ban,
  Check,
  Download,
  FileSearch,
  ListPlus,
  Plus,
  Search,
  SearchX,
} from 'lucide-react'

import { StatusBadge } from '@/components/status-badge'
import type { StatusFilter } from '@/components/run/kpi-cards'
import {
  STATUS_META,
  STATUS_ORDER,
  type DomainStatus,
  type ResultRow,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  getDomainIntel,
  type DomainIntelResult,
} from '@/lib/api'

export function ResultsTable({
  rows,
  counts,
  filter,
  onFilterChange,
  added,
  onAdd,
  onAddMany,
  runId,
}: {
  rows: ResultRow[]
  counts: Record<DomainStatus, number>
  filter: StatusFilter
  onFilterChange: (filter: StatusFilter) => void
  added: Set<string>
  onAdd: (domain: string) => void
  onAddMany: (domains: string[]) => void
  runId: string | null
}) {
  const [query, setQuery] = useState('')
  const [industry, setIndustry] = useState('all')

  /*
   * Feature 2:
   * Holds the Company Commodity Dictionary result for each domain.
   *
   * Possible states:
   * loading = request in progress
   * error = Intel API unavailable
   * DomainIntelResult = lookup completed
   */
  const [intelByDomain, setIntelByDomain] = useState<
    Record<
      string,
      DomainIntelResult | 'loading' | 'error'
    >
  >({})

  /*
   * Look up every result domain against chuck-intel-db.
   *
   * This is intentionally the simple V1 implementation.
   * Later we will replace this with one batch API request
   * instead of one request per domain.
   */
  useEffect(() => {
    let cancelled = false

    if (rows.length === 0) {
      setIntelByDomain({})
      return
    }

    setIntelByDomain(
      Object.fromEntries(
        rows.map((row) => [row.domain, 'loading']),
      ),
    )

    const loadIntel = async () => {
      const results = await Promise.all(
        rows.map(async (row) => {
          const result = await getDomainIntel(row.domain)

          return {
            domain: row.domain,
            result,
          }
        }),
      )

      if (cancelled) return

      const next: Record<
        string,
        DomainIntelResult | 'loading' | 'error'
      > = {}

      for (const item of results) {
        next[item.domain] = item.result.ok
          ? item.result.data
          : 'error'
      }

      setIntelByDomain(next)
    }

    void loadIntel()

    return () => {
      cancelled = true
    }
  }, [rows])

  const industries = useMemo(
    () => [...new Set(rows.map((r) => r.industry))].sort(),
    [rows],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()

    return rows.filter(
      (r) =>
        (filter === 'all' || r.status === filter) &&
        (industry === 'all' || r.industry === industry) &&
        (!q ||
          r.domain.toLowerCase().includes(q) ||
          r.previousClient?.toLowerCase().includes(q) ||
          r.industry.toLowerCase().includes(q) ||
          r.product?.toLowerCase().includes(q)),
    )
  }, [rows, filter, industry, query])

  const pendingNew = rows
    .filter(
      (r) =>
        r.status === 'new' &&
        !added.has(r.domain),
    )
    .map((r) => r.domain)

  const exportCsv = () => {
    const header = [
      'domain',
      'status',
      'intel_status',
      'evidence_confidence',
      'previous_client',
      'last_touched',
      'industry',
      'product',
      'note',
    ]

    const escape = (value: string | null) =>
      `"${(value ?? '').replace(/"/g, '""')}"`

    const lines = visible.map((r) => {
      const intel = intelByDomain[r.domain]

      let intelStatus = 'Unknown'
      let evidenceConfidence: string | null = null

      if (
        intel &&
        intel !== 'loading' &&
        intel !== 'error'
      ) {
        intelStatus = intel.verified
          ? 'Verified'
          : 'No Intel'

        evidenceConfidence =
          intel.intel?.evidence_confidence ?? null
      } else if (intel === 'error') {
        intelStatus = 'Unavailable'
      }

      return [
        r.domain,
        STATUS_META[r.status].label,
        intelStatus,
        evidenceConfidence,
        r.previousClient,
        r.lastTouched,
        r.industry,
        r.product,
        r.note,
      ]
        .map(escape)
        .join(',')
    })

    const blob = new Blob(
      [[header.join(','), ...lines].join('\n')],
      {
        type: 'text/csv',
      },
    )

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')

    a.href = url
    a.download = `${runId ?? 'domain-run'}-${filter}.csv`
    a.click()

    URL.revokeObjectURL(url)
  }

  const tabs: {
    key: StatusFilter
    label: string
    count: number
  }[] = [
    {
      key: 'all',
      label: 'All',
      count: rows.length,
    },
    ...STATUS_ORDER.map((status) => ({
      key: status,
      label: STATUS_META[status].label,
      count: counts[status],
    })),
  ]

  return (
    <section
      aria-labelledby="results-heading"
      className="min-w-0 overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.035)]"
    >
      {/* Toolbar */}
      <div className="border-b bg-card">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <h2
            id="results-heading"
            className="sr-only"
          >
            Results
          </h2>

          {/* Status tabs */}
          <div
            role="tablist"
            aria-label="Filter by status"
            className="flex items-center gap-1 rounded-lg border bg-muted/35 p-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                role="tab"
                type="button"
                aria-selected={filter === tab.key}
                onClick={() =>
                  onFilterChange(tab.key)
                }
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium transition-all',
                  filter === tab.key
                    ? 'bg-background text-foreground shadow-sm ring-1 ring-border'
                    : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
                )}
              >
                {tab.label}

                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums',
                    filter === tab.key
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground',
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative min-w-[220px] flex-1 sm:max-w-[320px]">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />

            <label
              htmlFor="results-search"
              className="sr-only"
            >
              Search results
            </label>

            <input
              id="results-search"
              type="search"
              value={query}
              onChange={(e) =>
                setQuery(e.target.value)
              }
              placeholder="Search domain, client, industry, product…"
              className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-3 text-[12px] outline-none transition-all placeholder:text-muted-foreground/60 focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10"
            />
          </div>

          {/* Industry filter */}
          <label
            htmlFor="industry-filter"
            className="sr-only"
          >
            Industry
          </label>

          <select
            id="industry-filter"
            value={industry}
            onChange={(e) =>
              setIndustry(e.target.value)
            }
            className="h-8 rounded-md border border-input bg-background px-2.5 text-[12px] outline-none transition-all focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10"
          >
            <option value="all">
              All industries
            </option>

            {industries.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden font-mono text-[10px] tabular-nums text-muted-foreground md:inline">
              {visible.length.toLocaleString()} of{' '}
              {rows.length.toLocaleString()}
            </span>

            <button
              type="button"
              onClick={exportCsv}
              disabled={visible.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[11.5px] font-medium shadow-xs transition-all hover:-translate-y-px hover:bg-accent hover:shadow-sm disabled:pointer-events-none disabled:opacity-40"
            >
              <Download
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              Export
            </button>

            <button
              type="button"
              onClick={() =>
                onAddMany(pendingNew)
              }
              disabled={pendingNew.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[11.5px] font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-px hover:bg-primary/95 hover:shadow-md disabled:pointer-events-none disabled:opacity-40"
            >
              <ListPlus
                className="size-3.5"
                aria-hidden="true"
              />

              Add all new

              <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums">
                {pendingNew.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="max-h-[580px] overflow-auto">
        <table className="w-full min-w-[1040px] border-collapse text-[12px]">
          <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-md">
            <tr className="text-left text-[9.5px] font-semibold uppercase tracking-[0.075em] text-muted-foreground">
              <th
                scope="col"
                className="w-10 border-b px-3 py-2.5 text-right font-semibold"
              >
                #
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Domain
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Status
              </th>

              {/* Feature 2 */}
              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Intel
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Previous client
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Industry
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 font-semibold"
              >
                Product
              </th>

              <th
                scope="col"
                className="border-b px-3 py-2.5 text-right font-semibold"
              >
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            {visible.map((row, index) => (
              <tr
                key={row.domain}
                className="group h-11 border-b border-border/60 transition-colors last:border-0 hover:bg-accent/35"
              >
                <td className="px-3 py-2 text-right font-mono text-[10px] tabular-nums text-muted-foreground/60">
                  {index + 1}
                </td>

                {/* Domain */}
                <td className="px-3 py-2">
                  <a
                    href={`https://${row.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-foreground transition-colors hover:text-primary"
                  >
                    {row.domain}

                    <ArrowUpRight
                      className="size-3 opacity-0 transition-opacity group-hover:opacity-60"
                      aria-hidden="true"
                    />
                  </a>
                </td>

                {/* Status */}
                <td className="px-3 py-2">
                  <StatusBadge
                    status={row.status}
                  />
                </td>

                {/* Feature 2: Company Intelligence */}
                <td className="px-3 py-2">
                  <IntelBadge
                    intel={
                      intelByDomain[row.domain]
                    }
                  />
                </td>

                {/* Previous client */}
                <td className="px-3 py-2">
                  {row.previousClient ? (
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="truncate font-medium">
                          {row.previousClient}
                        </span>

                        {row.lastTouched && (
                          <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground">
                            {formatDate(
                              row.lastTouched,
                            )}
                          </span>
                        )}
                      </div>

                      {row.note && (
                        <p className="mt-0.5 max-w-[260px] truncate text-[10px] text-muted-foreground">
                          {row.note}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground/45">
                      —
                    </span>
                  )}
                </td>

                {/* Industry */}
                <td className="px-3 py-2">
                  <span
                    className={cn(
                      'text-[11.5px]',
                      row.industry ===
                        'Unclassified' &&
                        'text-muted-foreground',
                    )}
                  >
                    {row.industry}
                  </span>
                </td>

                {/* Product */}
                <td className="px-3 py-2">
                  {row.product ? (
                    <span className="inline-flex h-5 items-center rounded-md border bg-muted/35 px-1.5 text-[10.5px] font-medium text-foreground">
                      {row.product}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/45">
                      —
                    </span>
                  )}
                </td>

                {/* Actions */}
                <td className="px-3 py-2 text-right">
                  <RowAction
                    row={row}
                    added={added.has(
                      row.domain,
                    )}
                    onAdd={() =>
                      onAdd(row.domain)
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Empty states */}
        {rows.length === 0 ? (
          <EmptyState
            icon={
              <FileSearch
                className="size-5"
                aria-hidden="true"
              />
            }
            title="Ready for your first run"
            body="Paste today's prospected domains above and run a check to classify them against history, suppression, QBO, and other sources."
          />
        ) : (
          visible.length === 0 && (
            <EmptyState
              icon={
                <SearchX
                  className="size-5"
                  aria-hidden="true"
                />
              }
              title="No matching domains"
              body="Try clearing the search query or adjusting the status and industry filters."
            />
          )
        )}
      </div>
    </section>
  )
}

/* ----------------------------------------
   FEATURE 2:
   COMPANY INTELLIGENCE BADGE
----------------------------------------- */

function IntelBadge({
  intel,
}: {
  intel:
    | DomainIntelResult
    | 'loading'
    | 'error'
    | undefined
}) {
  /*
   * Lookup hasn't completed yet.
   */
  if (!intel || intel === 'loading') {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-muted/30 px-2 text-[10.5px] font-medium text-muted-foreground">
        <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground/60" />
        Checking…
      </span>
    )
  }

  /*
   * API could not be reached.
   *
   * This is deliberately different from "No Intel".
   * No Intel means the API worked but the domain was
   * not present in the dictionary.
   */
  if (intel === 'error') {
    return (
      <span
        className="
          inline-flex h-6 items-center gap-1.5
          rounded-md
          border border-amber-500/20
          bg-amber-500/5
          px-2
          text-[10.5px]
          font-medium
          text-amber-600
          dark:text-amber-400
        "
      >
        <span className="size-1.5 rounded-full bg-amber-500" />
        Unavailable
      </span>
    )
  }

  /*
   * Domain exists in Company Commodity Dictionary.
   *
   * Per current business rule:
   * Dictionary match = Verified.
   */
  if (intel.verified) {
    return (
      <span
        className="
          inline-flex h-6 items-center gap-1.5
          rounded-md
          border border-status-new/20
          bg-status-new-bg
          px-2
          text-[10.5px]
          font-semibold
          text-status-new
        "
        title={
          intel.intel?.evidence_confidence
            ? `Verified · Evidence confidence: ${intel.intel.evidence_confidence}`
            : 'Verified by Company Commodity Dictionary'
        }
      >
        <Check
          className="size-3"
          aria-hidden="true"
        />

        Verified
      </span>
    )
  }

  /*
   * API worked, but domain does not exist
   * in the Commodity Dictionary.
   *
   * IMPORTANT:
   * This does NOT mean the company is invalid.
   * It only means the dictionary has no Intel yet.
   */
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-muted/25 px-2 text-[10.5px] font-medium text-muted-foreground">
      <span className="size-1.5 rounded-full bg-muted-foreground/45" />
      No Intel
    </span>
  )
}

function RowAction({
  row,
  added,
  onAdd,
}: {
  row: ResultRow
  added: boolean
  onAdd: () => void
}) {
  const base =
    'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-all'

  if (row.status === 'new') {
    return added ? (
      <span
        className={cn(
          base,
          'bg-status-new/5 text-status-new',
        )}
      >
        <Check
          className="size-3.5"
          aria-hidden="true"
        />
        Added
      </span>
    ) : (
      <button
        type="button"
        onClick={onAdd}
        className={cn(
          base,
          'border border-primary/25 bg-primary/[0.04] text-primary hover:-translate-y-px hover:bg-primary/[0.08]',
        )}
      >
        <Plus
          className="size-3.5"
          aria-hidden="true"
        />
        Add to campaign
      </button>
    )
  }

  if (row.status === 'dnp') {
    return (
      <span
        className={cn(
          base,
          'cursor-not-allowed bg-muted/40 text-muted-foreground',
        )}
      >
        <Ban
          className="size-3.5"
          aria-hidden="true"
        />
        Suppressed
      </span>
    )
  }

  return (
    <button
      type="button"
      className={cn(
        base,
        'border border-input bg-background text-foreground shadow-xs hover:-translate-y-px hover:bg-accent hover:shadow-sm',
      )}
    >
      {row.status === 'qbo'
        ? 'Review QBO'
        : 'Open account'}

      <ArrowUpRight
        className="size-3 text-muted-foreground"
        aria-hidden="true"
      />
    </button>
  )
}

function EmptyState({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode
  title: string
  body: string
}) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl border bg-muted/35 text-muted-foreground shadow-xs">
        {icon}
      </div>

      <p className="text-[13px] font-semibold tracking-tight">
        {title}
      </p>

      <p className="mt-1 max-w-md text-[11.5px] leading-5 text-muted-foreground">
        {body}
      </p>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(
    `${iso}T00:00:00`,
  ).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
  })
}