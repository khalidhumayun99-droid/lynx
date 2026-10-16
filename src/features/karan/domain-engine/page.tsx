import { Fragment, useMemo, useState, useTransition } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  Loader2,
  Play,
  Users,
  Wand2,
} from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import {
  getDomainIntelBatch,
  type BuyerContact,
  type DomainIntelResult,
} from '@/lib/api'
import { parseDomains } from '@/lib/domains'
import { cn } from '@/lib/utils'

const MAX_LIVE_DOMAINS = 100

export function DomainEngineLivePage() {
  const [text, setText] = useState('')
  const [results, setResults] = useState<DomainIntelResult[]>([])
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const parsed = useMemo(() => parseDomains(text), [text])

  const summary = useMemo(() => {
    const verified = results.filter((item) => item.verified).length
    const contacts = results.reduce((sum, item) => sum + item.contactCount, 0)
    const matched = results.reduce((sum, item) => sum + item.matchedContactCount, 0)

    return {
      verified,
      noIntel: results.length - verified,
      contacts,
      matched,
    }
  }, [results])

  const runLiveLookup = () => {
    setError(null)

    if (parsed.valid === 0) {
      setError('Paste at least one valid domain.')
      return
    }

    if (parsed.valid > MAX_LIVE_DOMAINS) {
      setError(`Live runs are limited to ${MAX_LIVE_DOMAINS} domains for this first release.`)
      return
    }

    startTransition(async () => {
      const response = await getDomainIntelBatch(parsed.domains)

      if (!response.ok) {
        setError(response.error)
        return
      }

      setResults(response.data.results)
      setExpanded(response.data.results[0]?.website ?? null)
    })
  }

  const exportContacts = () => {
    const header = [
      'domain',
      'verified',
      'commodity',
      'name',
      'job_title',
      'email',
      'persona_priority',
      'persona_order',
      'persona_keyword',
      'persona_matched',
    ]

    const escape = (value: string | number | boolean | null | undefined) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`

    const lines = results.flatMap((result) =>
      result.contacts.map((contact) => [
        result.website,
        result.verified,
        result.intel?.commodity,
        [contact.first_name, contact.last_name].filter(Boolean).join(' '),
        contact.job_title,
        contact.email_id,
        contact.personaPriority,
        contact.personaOrder,
        contact.personaKeyword,
        contact.personaMatched,
      ].map(escape).join(',')),
    )

    const blob = new Blob([[header.join(','), ...lines].join('\n')], {
      type: 'text/csv',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `domain-engine-contacts-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader section="SIR" title="Domain Engine">
        <span className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
          Live D1 intelligence
        </span>
      </PageHeader>

      <main className="flex flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
        <section className="flex flex-col gap-1">
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-foreground md:text-[22px]">
            Company Intelligence + Buyer Contacts
          </h1>
          <p className="max-w-3xl text-[12px] leading-5 text-muted-foreground md:text-[13px]">
            Paste company domains to check the live Commodity Dictionary and COE_MASTER using the
            shared permanent domain hash. Buyer contacts are ranked with the active persona priority mapping.
          </p>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.04)]">
          <div className="border-b px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[14px] font-semibold tracking-[-0.01em]">Domain input</h2>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                  Domains, URLs, and email addresses are normalized before lookup.
                </p>
              </div>
              <span className="rounded-md border bg-muted/40 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                max {MAX_LIVE_DOMAINS} live domains
              </span>
            </div>
          </div>

          <div className="px-5 pt-4">
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !pending) {
                  event.preventDefault()
                  runLiveLookup()
                }
              }}
              spellCheck={false}
              placeholder={'10xgenomics.com\nhttps://www.example.com\nbuyer@company.com'}
              className="block min-h-44 w-full resize-y rounded-lg border border-input bg-background px-4 py-3 font-mono text-[12.5px] leading-5 text-foreground outline-none transition-all placeholder:text-muted-foreground/45 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
            />
          </div>

          <dl className="mx-5 mt-4 grid grid-cols-2 overflow-hidden rounded-lg border bg-muted/20 sm:grid-cols-5">
            <InputStat label="Pasted" value={parsed.total} />
            <InputStat label="Valid" value={parsed.valid} />
            <InputStat label="Dupes" value={parsed.duplicates} />
            <InputStat label="Invalid" value={parsed.invalid} />
            <InputStat label="Normalized" value={parsed.normalized} />
          </dl>

          {parsed.invalidTokens.length > 0 && (
            <div className="mx-5 mt-3 rounded-md border border-destructive/15 bg-destructive/[0.035] px-3 py-2 text-[11px] text-muted-foreground">
              <span className="font-semibold text-status-dnp">Invalid input:</span>{' '}
              <span className="font-mono">{parsed.invalidTokens.slice(0, 8).join(' · ')}</span>
              {parsed.invalidTokens.length > 8 && ` +${parsed.invalidTokens.length - 8} more`}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t bg-muted/20 px-5 py-3.5">
            <button
              type="button"
              onClick={() => setText(parsed.domains.join('\n'))}
              disabled={parsed.total === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[12px] font-medium shadow-xs hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
            >
              <Wand2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Normalize
            </button>

            <button
              type="button"
              onClick={() => {
                setText('')
                setResults([])
                setExpanded(null)
                setError(null)
              }}
              disabled={text.length === 0 && results.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[12px] font-medium shadow-xs hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
            >
              <Eraser className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Clear
            </button>

            {error && <p role="alert" className="text-[12px] font-medium text-destructive">{error}</p>}

            <button
              type="button"
              onClick={runLiveLookup}
              disabled={pending || parsed.valid === 0 || parsed.valid > MAX_LIVE_DOMAINS}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground shadow-sm hover:bg-primary/95 disabled:pointer-events-none disabled:opacity-40"
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              {pending ? 'Checking live data…' : `Run Live Check (${parsed.valid})`}
            </button>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Domains checked" value={results.length} />
          <Kpi label="Verified intel" value={summary.verified} detail={results.length ? `${summary.noIntel} without dictionary intel` : undefined} />
          <Kpi label="COE contacts" value={summary.contacts} />
          <Kpi label="Persona matched" value={summary.matched} detail={summary.contacts ? `${summary.contacts - summary.matched} unmatched` : undefined} />
        </section>

        <section className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.035)]">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold">Live results</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Matched contacts are ordered by persona priority, then mapping order. Unmatched contacts appear last.
              </p>
            </div>
            <button
              type="button"
              onClick={exportContacts}
              disabled={summary.contacts === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[11.5px] font-medium shadow-xs hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
            >
              <Download className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Export contacts
            </button>
          </div>

          {results.length === 0 ? (
            <div className="flex min-h-52 flex-col items-center justify-center px-6 py-12 text-center">
              <Users className="mb-3 size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-[13px] font-semibold">Ready for a live lookup</p>
              <p className="mt-1 max-w-lg text-[11.5px] leading-5 text-muted-foreground">
                Run a domain check to retrieve Commodity Dictionary intelligence and ranked COE buyer contacts.
              </p>
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full min-w-[1040px] border-collapse text-[12px]">
                <thead className="bg-muted/80 text-left text-[9.5px] font-semibold uppercase tracking-[0.075em] text-muted-foreground">
                  <tr>
                    <th className="border-b px-4 py-2.5">Domain</th>
                    <th className="border-b px-3 py-2.5">Intel</th>
                    <th className="border-b px-3 py-2.5">Commodity</th>
                    <th className="border-b px-3 py-2.5">Buyer contacts</th>
                    <th className="border-b px-3 py-2.5">Best match</th>
                    <th className="border-b px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => {
                    const best = result.contacts.find((contact) => contact.personaMatched) ?? result.contacts[0]
                    const isOpen = expanded === result.website

                    return (
                      <Fragment key={result.website}>
                        <tr className="border-b border-border/60 align-top hover:bg-accent/25">
                          <td className="px-4 py-3">
                            <a
                              href={`https://${result.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-mono font-semibold hover:text-primary"
                            >
                              {result.website}
                              <ArrowUpRight className="size-3 text-muted-foreground" aria-hidden="true" />
                            </a>
                            <div className="mt-1 font-mono text-[9px] text-muted-foreground/70">
                              {result.domainHash}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <IntelBadge verified={result.verified} confidence={result.intel?.evidence_confidence} />
                          </td>
                          <td className="max-w-[240px] px-3 py-3">
                            <div className="font-medium">{result.intel?.commodity ?? '—'}</div>
                            {result.intel?.what_they_make && (
                              <div className="mt-1 line-clamp-2 text-[10.5px] leading-4 text-muted-foreground">
                                {result.intel.what_they_make}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-mono font-semibold">{result.contactCount}</div>
                            <div className="mt-1 text-[10px] text-muted-foreground">
                              {result.matchedContactCount} persona matched
                            </div>
                          </td>
                          <td className="max-w-[260px] px-3 py-3">
                            {best ? (
                              <ContactName contact={best} />
                            ) : (
                              <span className="text-muted-foreground">No COE contacts</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setExpanded(isOpen ? null : result.website)}
                              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                            >
                              {isOpen ? 'Hide' : 'Open'}
                              {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="border-b border-border/60 bg-muted/15">
                            <td colSpan={6} className="px-4 py-4">
                              <DomainDetail result={result} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-[10.5px] leading-4 text-muted-foreground">
          This screen is using live Domain Engine data for Commodity Dictionary and COE buyer contacts.
          Client history, DNP, QBO, campaign writes, and run history are separate backend integrations and are not represented as live on this screen.
        </p>
      </main>
    </>
  )
}

function InputStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-r border-border/60 px-3 py-2.5 last:border-r-0">
      <dt className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function Kpi({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3 shadow-sm">
      <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums">{value.toLocaleString()}</div>
      {detail && <div className="mt-1 text-[10.5px] text-muted-foreground">{detail}</div>}
    </div>
  )
}

function IntelBadge({ verified, confidence }: { verified: boolean; confidence?: string | null }) {
  if (!verified) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-muted/25 px-2 text-[10.5px] font-medium text-muted-foreground">
        <span className="size-1.5 rounded-full bg-muted-foreground/45" />
        No Intel
      </span>
    )
  }

  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 rounded-md border border-status-new/20 bg-status-new-bg px-2 text-[10.5px] font-semibold text-status-new"
      title={confidence ? `Evidence confidence: ${confidence}` : 'Verified by Company Commodity Dictionary'}
    >
      <Check className="size-3" aria-hidden="true" />
      Verified
    </span>
  )
}

function ContactName({ contact }: { contact: BuyerContact }) {
  const name = [contact.first_name, contact.last_name].filter(Boolean).join(' ') || 'Unnamed contact'

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="font-medium">{name}</span>
        {contact.personaPriority !== null && (
          <span className="rounded border bg-muted/40 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
            P{contact.personaPriority}
          </span>
        )}
      </div>
      <div className="mt-0.5 truncate text-[10.5px] text-muted-foreground">{contact.job_title ?? 'No title'}</div>
      {contact.email_id && (
        <a href={`mailto:${contact.email_id}`} className="mt-0.5 block truncate font-mono text-[10px] text-primary hover:underline">
          {contact.email_id}
        </a>
      )}
    </div>
  )
}

function DomainDetail({ result }: { result: DomainIntelResult }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)]">
      <div className="rounded-lg border bg-background p-4">
        <h3 className="text-[12px] font-semibold">Company intelligence</h3>
        <dl className="mt-3 space-y-3">
          <Detail label="What they make" value={result.intel?.what_they_make} />
          <Detail label="Commodity" value={result.intel?.commodity} />
          <Detail label="Materials required" value={result.intel?.materials_required} />
          <Detail label="Manufacturing role" value={result.intel?.manufacturing_role} />
          <Detail label="Buyer / supplier class" value={result.intel?.buyer_supplier_classification} />
          <Detail label="Fit note" value={result.intel?.fit_note} />
          <Detail label="Evidence confidence" value={result.intel?.evidence_confidence} />
        </dl>
      </div>

      <div className="overflow-hidden rounded-lg border bg-background">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h3 className="text-[12px] font-semibold">Ranked buyer contacts</h3>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              {result.matchedContactCount} matched of {result.contactCount} total · ranking v{result.rankingVersion}
            </p>
          </div>
        </div>

        {result.contacts.length === 0 ? (
          <div className="px-4 py-8 text-center text-[11.5px] text-muted-foreground">
            No COE contacts found for this domain hash.
          </div>
        ) : (
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full min-w-[680px] text-[11px]">
              <thead className="sticky top-0 bg-muted/90 text-left text-[9px] uppercase tracking-[0.06em] text-muted-foreground backdrop-blur">
                <tr>
                  <th className="border-b px-3 py-2">Priority</th>
                  <th className="border-b px-3 py-2">Name</th>
                  <th className="border-b px-3 py-2">Title</th>
                  <th className="border-b px-3 py-2">Keyword</th>
                  <th className="border-b px-3 py-2">Email</th>
                </tr>
              </thead>
              <tbody>
                {result.contacts.map((contact) => (
                  <tr key={contact.id} className={cn('border-b border-border/50 last:border-0', !contact.personaMatched && 'text-muted-foreground')}>
                    <td className="px-3 py-2 font-mono">
                      {contact.personaPriority === null ? '—' : `P${contact.personaPriority} / ${contact.personaOrder}`}
                    </td>
                    <td className="px-3 py-2 font-medium">
                      {[contact.first_name, contact.last_name].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="px-3 py-2">{contact.job_title ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-[10px]">{contact.personaKeyword ?? '—'}</td>
                    <td className="px-3 py-2">
                      {contact.email_id ? (
                        <a href={`mailto:${contact.email_id}`} className="font-mono text-[10px] text-primary hover:underline">
                          {contact.email_id}
                        </a>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-[9px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[11px] leading-4 text-foreground">{value || '—'}</dd>
    </div>
  )
}
