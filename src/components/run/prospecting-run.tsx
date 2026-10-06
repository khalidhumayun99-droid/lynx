import { useMemo, useState, useTransition } from 'react'
import { runDomainCheck } from '@/lib/api'
import { KpiCards, type StatusFilter } from '@/components/run/kpi-cards'
import { ResultsTable } from '@/components/run/results-table'
import { RunContextPanel } from '@/components/run/run-context-panel'
import { RunInputPanel } from '@/components/run/run-input-panel'
import { parseDomains } from '@/lib/domains'
import type { Campaign, Client, DomainStatus, RunResult } from '@/lib/types'

export function ProspectingRun({
  clients,
  campaigns,
  initialInput,
}: {
  clients: Client[]
  campaigns: Campaign[]
  initialInput: string
}) {
  const [clientId, setClientId] = useState(clients[0].id)
  const clientCampaigns = campaigns.filter((c) => c.clientId === clientId)

  const [campaignId, setCampaignId] = useState(clientCampaigns[0]?.id ?? '')
  const [text, setText] = useState(initialInput)
  const [run, setRun] = useState<RunResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [added, setAdded] = useState<Set<string>>(new Set())
  const [pending, startTransition] = useTransition()

  const parsed = useMemo(() => parseDomains(text), [text])

  const client = clients.find((c) => c.id === clientId)
  const campaign = campaigns.find((c) => c.id === campaignId)

  const rows = run?.results ?? []

  const counts = useMemo(() => {
    const c: Record<DomainStatus, number> = {
      new: 0,
      existing: 0,
      dnp: 0,
      qbo: 0,
    }

    for (const r of rows) {
      c[r.status]++
    }

    return c
  }, [rows])

  const handleClientChange = (id: string) => {
    setClientId(id)
    setCampaignId(campaigns.find((c) => c.clientId === id)?.id ?? '')
  }

  const handleRun = () => {
    setError(null)

    startTransition(async () => {
      const res = await runDomainCheck({
        clientId,
        campaignId,
        domains: parsed.domains,
      })

      if (!res.ok) {
        setError(res.error)
        return
      }

      setRun(res.data)
      setFilter('all')
      setAdded(new Set())
    })
  }

  return (
    <div className="flex flex-col gap-6 px-4 py-5 md:px-6 md:py-6">

      {/* Page intro */}
      <section className="flex flex-col gap-1">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-foreground md:text-[22px]">
          New Prospecting Run
        </h1>

        <p className="max-w-2xl text-[12px] leading-5 text-muted-foreground md:text-[13px]">
          Paste today's prospected domains and classify them against client
          history, suppression, QBO, and enrichment sources.
        </p>
      </section>

      {/* Input workspace */}
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <RunInputPanel
          clients={clients}
          campaigns={clientCampaigns}
          clientId={clientId}
          campaignId={campaignId}
          onClientChange={handleClientChange}
          onCampaignChange={setCampaignId}
          text={text}
          onTextChange={setText}
          parsed={parsed}
          onNormalize={() => setText(parsed.domains.join('\n'))}
          onClear={() => {
            setText('')
            setError(null)
          }}
          onRun={handleRun}
          pending={pending}
          error={error}
        />

        <RunContextPanel
          client={client}
          campaign={campaign}
        />
      </section>

      {/* Results heading */}
      <section className="flex items-end justify-between gap-4 border-t pt-5">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h2 className="text-[14px] font-semibold tracking-tight text-foreground">
              Results
            </h2>

            {run && (
              <span className="rounded-full border bg-muted/40 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {run.runId}
              </span>
            )}
          </div>

          <p className="text-[12px] text-muted-foreground">
            {run
              ? `${new Date(run.checkedAt).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })} · ${
                  clients.find((c) => c.id === run.clientId)?.name
                }`
              : 'Run a domain check to classify the current prospecting batch.'}
          </p>
        </div>

        {added.size > 0 && (
          <div
            className="rounded-md border bg-card px-3 py-2 text-[12px] shadow-sm"
            aria-live="polite"
          >
            <span className="font-mono font-semibold text-status-new">
              {added.size}
            </span>{' '}
            <span className="text-muted-foreground">added to</span>{' '}
            <span className="font-medium text-foreground">
              {
                campaigns.find((c) => c.id === run?.campaignId)
                  ?.name
              }
            </span>
          </div>
        )}
      </section>

      {/* Results workspace */}
      <section
        className={
          pending
            ? 'pointer-events-none opacity-55 transition-opacity duration-200'
            : 'transition-opacity duration-200'
        }
      >
        <div className="flex flex-col gap-4">
          <KpiCards
            counts={counts}
            total={rows.length}
            active={filter}
            onSelect={setFilter}
            durationMs={run?.durationMs ?? null}
          />

          <ResultsTable
            key={run?.runId ?? 'empty'}
            rows={rows}
            counts={counts}
            filter={filter}
            onFilterChange={setFilter}
            added={added}
            onAdd={(d) =>
              setAdded((prev) => new Set(prev).add(d))
            }
            onAddMany={(ds) =>
              setAdded((prev) => new Set([...prev, ...ds]))
            }
            runId={run?.runId ?? null}
          />
        </div>
      </section>
    </div>
  )
}