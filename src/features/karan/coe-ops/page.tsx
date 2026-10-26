import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  FileSpreadsheet,
  Inbox,
  Mail,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Target,
  Upload,
} from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import {
  ACTIVITY_LABELS,
  OPS_PREVIEW_STORAGE_KEY,
  OUTCOME_LABELS,
  activityReportCsv,
  currentFocus,
  dailyStats,
  dispatchesFor,
  parseCleanerExport,
  pendingVerifications,
  samplePreview,
  verificationLabel,
  type ActivityKind,
  type CleanerWorkbook,
  type OpsActivity,
  type PreviewState,
  type ReplyOutcome,
} from './model'

type Tab = 'inbox' | 'activity' | 'report'
type Filter = 'all' | 'unshared' | 'pending' | 'replied'

const inputClass = 'min-h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-[12px] outline-none focus:border-foreground/50 focus:ring-2 focus:ring-ring/15'
const primaryButton = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-[12px] font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40'
const lightButton = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border bg-background px-3 py-2 text-[12px] font-medium hover:bg-accent disabled:opacity-40'
const labelClass = 'mb-1 block text-[11px] font-semibold text-foreground'

function currentDay(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

function initialState(day: string): PreviewState {
  try {
    const raw = window.localStorage.getItem(OPS_PREVIEW_STORAGE_KEY)
    if (!raw) return samplePreview(day)
    const candidate = JSON.parse(raw) as Partial<PreviewState>
    if (
      (candidate.source === 'sample' || candidate.source === 'import') &&
      Array.isArray(candidate.workbooks) &&
      candidate.workbooks.length > 0 &&
      candidate.workbooks.length <= 5000 &&
      Array.isArray(candidate.activities) &&
      candidate.activities.length <= 20000
    ) {
      return candidate as PreviewState
    }
  } catch {
    // Storage may be disabled or contain old pilot data. Start with demo rows.
  }
  return samplePreview(day)
}

function safeFileLink(value?: string): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function exportCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function relativeDate(value: string): string {
  if (!value) return 'Not provided'
  // Imported timestamps may not be ISO; never pretend they are a verified completion time.
  return value.length > 24 ? value.slice(0, 24) : value
}

function Kpi({ label, value, detail, icon: Icon }: {
  label: string
  value: number
  detail: string
  icon: typeof Inbox
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>{label}</span>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</div>
      <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
    </div>
  )
}

export function CoeOpsTestPage() {
  const [today] = useState(currentDay)
  const [ops, setOps] = useState<PreviewState>(() => initialState(today))
  const [selectedId, setSelectedId] = useState(() => initialState(today).workbooks[0]?.id ?? '')
  const [tab, setTab] = useState<Tab>('inbox')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [kind, setKind] = useState<ActivityKind>('sdr_share')
  const [occurredOn, setOccurredOn] = useState(today)
  const [recipient, setRecipient] = useState('')
  const [channel, setChannel] = useState('Email')
  const [contactCount, setContactCount] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const [outcome, setOutcome] = useState<ReplyOutcome>('approved')
  const [focus, setFocus] = useState('')
  const [priority, setPriority] = useState<'normal' | 'high'>('normal')
  const [note, setNote] = useState('')
  const [fromDate, setFromDate] = useState(today)
  const [toDate, setToDate] = useState(today)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState(false)
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    document.title = 'COE OPS Pilot — LYNX'
    return () => { document.title = 'LYNX' }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(OPS_PREVIEW_STORAGE_KEY, JSON.stringify(ops))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [ops])

  const selected = ops.workbooks.find((book) => book.id === selectedId) ?? ops.workbooks[0]
  const selectedBookId = selected?.id ?? ''
  const pending = useMemo(() => pendingVerifications(ops.activities), [ops.activities])
  const pendingForSelected = pending.filter((item) => item.workbookId === selectedBookId)
  const currentReplyTo = pendingForSelected.some((item) => item.id === replyTo)
    ? replyTo
    : (pendingForSelected[0]?.id ?? '')
  const stats = useMemo(() => dailyStats(ops.workbooks, ops.activities, today), [ops, today])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ops.workbooks.filter((book) => {
      const matches = !q || [book.id, book.name, book.owner, book.client, book.campaign, currentFocus(book, ops.activities)]
        .some((value) => (value ?? '').toLowerCase().includes(q))
      if (!matches) return false
      if (filter === 'unshared') return dispatchesFor(book.id, ops.activities).length === 0
      if (filter === 'pending') return pending.some((item) => item.workbookId === book.id)
      if (filter === 'replied') return ops.activities.some((item) => item.workbookId === book.id && item.kind === 'client_reply')
      return true
    })
  }, [ops, search, filter, pending])

  const history = useMemo(() => [...ops.activities].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  ), [ops.activities])

  const reported = history.filter((item) => item.occurredOn >= fromDate && item.occurredOn <= toDate)
  const reportBooks = new Set(reported.filter((item) => item.kind === 'sdr_share').map((item) => item.workbookId))

  async function importWorkbookFile(file: File) {
    setError('')
    setNotice('')
    setImporting(true)
    try {
      const records = parseCleanerExport(await file.arrayBuffer(), file.name)
      if (ops.activities.length && !window.confirm(
        'Import will replace the current test workbook list and clear its local test activities. Continue?',
      )) return
      setOps({ source: 'import', workbooks: records, activities: [] })
      setSelectedId(records[0].id)
      setTab('inbox')
      setSearch('')
      setFilter('all')
      setReplyTo('')
      setNotice(records.length.toLocaleString() + ' cleaner workbook metadata records imported in this browser. No D1 data was changed.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to read cleaner export.')
    } finally {
      setImporting(false)
    }
  }

  function resetDemo() {
    if (!window.confirm('Clear this browser-only test and restore fictional demo records?')) return
    const next = samplePreview(today)
    setOps(next)
    setSelectedId(next.workbooks[0].id)
    setError('')
    setNotice('Fictional demo records restored. No production data was changed.')
    setSearch('')
    setFilter('all')
    setTab('inbox')
  }

  function logActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!selected) { setError('Choose a workbook.'); return }
    if (!occurredOn) { setError('Choose the actual activity date.'); return }
    if ((kind === 'sdr_share' || kind === 'client_sent') && !recipient.trim()) {
      setError('Enter the SDR recipient(s) or client recipient.'); return
    }
    if (kind === 'client_reply' && !currentReplyTo) {
      setError('This workbook has no outstanding client verification request to reply to.'); return
    }
    if (kind === 'focus_change' && !focus.trim()) {
      setError('Describe the revised campaign or sheet focus.'); return
    }
    if (contactCount.trim() && (!/^\d+$/.test(contactCount.trim()) || !Number.isSafeInteger(Number(contactCount)))) {
      setError('Contacts delivered must be a whole number.'); return
    }

    const item: OpsActivity = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'local-' + Date.now(),
      workbookId: selected.id,
      kind,
      occurredOn,
      recordedAt: new Date().toISOString(),
      note: note.trim() || undefined,
    }
    if (kind === 'sdr_share') {
      item.recipient = recipient.trim()
      item.channel = channel
      item.contacts = contactCount.trim() ? Number(contactCount) : undefined
    }
    if (kind === 'client_sent') {
      item.recipient = recipient.trim()
      item.channel = channel
      item.dueOn = dueOn || undefined
    }
    if (kind === 'client_reply') {
      item.requestId = currentReplyTo
      item.outcome = outcome
      item.channel = channel
    }
    if (kind === 'focus_change') {
      item.focus = focus.trim()
      item.priority = priority
    }
    setOps((prev) => ({ ...prev, activities: [...prev.activities, item] }))
    setRecipient('')
    setContactCount('')
    setDueOn('')
    setReplyTo('')
    setFocus('')
    setNote('')
    setNotice(ACTIVITY_LABELS[kind] + ' recorded in this browser-only prototype. No email or file was sent.')
  }

  function beginActivity(book: CleanerWorkbook, activityKind: ActivityKind) {
    setSelectedId(book.id)
    setKind(activityKind)
    setReplyTo('')
    setNotice('')
    setError('')
    setTab('activity')
  }

  const bookById = new Map(ops.workbooks.map((book) => [book.id, book]))

  return (
    <>
      <PageHeader section="SIR" title="COE OPS Pilot">
        <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          TEST ONLY · NO CLOUD WRITES
        </span>
      </PageHeader>

      <main className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-5 pb-28 md:px-6 md:py-7">
        <section className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">SIR / COE OPS / Prototype</p>
            <h1 className="mt-1 text-[23px] font-semibold tracking-tight md:text-[27px]">Sheet Movement Control</h1>
            <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
              Cleaner metadata comes in automatically from a table export. SIR logs only what happened afterward:
              SDR delivery, client verification, client replies, and priority strategy changes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className={lightButton + ' cursor-pointer'}>
              <Upload className="size-4" aria-hidden="true" />
              {importing ? 'Reading file…' : 'Import coe_workbooks'}
              <input
                type="file"
                className="sr-only"
                accept=".csv,.xls,.xlsx"
                disabled={importing}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ''
                  if (file) void importWorkbookFile(file)
                }}
              />
            </label>
            <button type="button" className={lightButton} onClick={resetDemo}>
              <RotateCcw className="size-4" aria-hidden="true" /> Demo reset
            </button>
          </div>
        </section>

        <section className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>{ops.source === 'sample' ? 'Fictional example data' : 'Locally imported cleaner metadata'}.</strong>{' '}
            This pilot never reads or writes Cloudflare D1, sends emails, or actually distributes files.
            Actions are saved only in this browser for testing; do not use it as your team's production tracker.
          </span>
        </section>

        {storageError && (
          <div role="alert" className="rounded-lg border border-destructive/30 px-3 py-2 text-[12px] text-destructive">
            Browser storage is unavailable or full. Your test changes may disappear on refresh.
          </div>
        )}
        {(notice || error) && (
          <div role={error ? 'alert' : 'status'} className={
            'rounded-lg border px-3 py-2 text-[12px] ' +
            (error ? 'border-destructive/30 text-destructive' : 'bg-muted/60 text-foreground')
          }>
            {error || notice}
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Kpi icon={Database} label="Cleaner workbook records" value={stats.registered} detail="Registered or imported, not independently verified complete" />
          <Kpi icon={Send} label="Unique sheets shared today" value={stats.sharedSheets} detail={stats.dispatchEvents + ' manually logged SDR dispatch events'} />
          <Kpi icon={Mail} label="Client replies pending" value={stats.awaitingReply} detail={stats.overdue + ' overdue based on logged due dates'} />
          <Kpi icon={Target} label="Client replies today" value={stats.replies} detail={stats.priorityUpdates + ' high-priority focus updates today'} />
        </section>

        <nav aria-label="COE OPS test sections" className="flex flex-wrap items-center gap-1 rounded-xl border bg-card p-1.5">
          {([
            ['inbox', 'Cleaned Sheets Inbox', Inbox],
            ['activity', 'Log Activity', Plus],
            ['report', 'Daily Report & History', BarChart3],
          ] as const).map(([value, title, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => { setTab(value); setError(''); setNotice('') }}
              aria-current={tab === value ? 'page' : undefined}
              className={
                'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[11.5px] font-semibold transition-colors ' +
                (tab === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')
              }
            >
              <Icon className="size-4" aria-hidden="true" /> {title}
            </button>
          ))}
          <span className="ml-auto hidden px-2 text-[10px] text-muted-foreground sm:inline">
            Local test · {ops.workbooks.length.toLocaleString()} workbooks
          </span>
        </nav>

        {tab === 'inbox' && (
          <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <div>
                <h2 className="text-[14px] font-semibold">Cleaned Sheets Inbox</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Match workbook_id to cleaner source. Importing does not mean a sheet was shared.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
                  <input
                    aria-label="Search workbook records"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search workbook, owner, campaign…"
                    className={inputClass + ' w-[245px] pl-9'}
                  />
                </label>
                <select aria-label="Filter sheet status" value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className={inputClass + ' w-auto'}>
                  <option value="all">All workbooks</option>
                  <option value="unshared">Not sent to SDR</option>
                  <option value="pending">Client reply pending</option>
                  <option value="replied">Client replied</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[11px]">
                <thead className="bg-muted/50 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    {['Sheet / ID', 'Cleaner owner', 'Campaign & focus', 'SDR sharing', 'Client verification', 'Next action'].map((name) => (
                      <th key={name} className="border-b px-4 py-3 font-semibold">{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {shown.map((book) => {
                    const sentCount = dispatchesFor(book.id, ops.activities).length
                    const clientStatus = verificationLabel(book.id, ops.activities)
                    return (
                      <tr key={book.id} className="hover:bg-muted/20">
                        <td className="max-w-[310px] px-4 py-3 align-top">
                          <div className="truncate font-semibold" title={book.name}>{book.name}</div>
                          <div className="mt-1 truncate font-mono text-[9px] text-muted-foreground" title={book.id}>{book.id}</div>
                          {safeFileLink(book.fileUrl) && (
                            <a href={safeFileLink(book.fileUrl)!} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-[10px] underline">
                              Open source file reference
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top font-mono text-[10px]">{book.owner || 'Unknown'}</td>
                        <td className="max-w-[210px] px-4 py-3 align-top">
                          <div className="truncate font-medium" title={book.campaign}>{book.campaign || 'Not supplied'}</div>
                          <div className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">{currentFocus(book, ops.activities)}</div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span className={sentCount > 0 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                            {sentCount > 0 ? 'Shared · ' + sentCount + ' dispatch(es)' : 'Not logged'}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span className={clientStatus.startsWith('Awaiting') ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}>
                            {clientStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col gap-1">
                            <button type="button" className="text-left font-semibold underline underline-offset-2" onClick={() => beginActivity(book, 'sdr_share')}>Share with SDR</button>
                            <button type="button" className="text-left text-muted-foreground underline underline-offset-2" onClick={() => beginActivity(book, 'client_sent')}>Client verification</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {shown.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No workbooks match this filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t bg-muted/20 px-4 py-2 text-[10px] text-muted-foreground">
              Showing {shown.length.toLocaleString()} of {ops.workbooks.length.toLocaleString()} workbook records. Cleaner completion, original file links and campaign values are displayed only when present in imported metadata.
            </div>
          </section>
        )}

        {tab === 'activity' && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(270px,1fr)]">
            <section className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <ClipboardList className="size-5 text-muted-foreground" aria-hidden="true" />
                <div>
                  <h2 className="text-[14px] font-semibold">Log a real-world event</h2>
                  <p className="text-[10px] text-muted-foreground">This action records a test entry. It does not send messages or files.</p>
                </div>
              </div>
              <form onSubmit={logActivity} className="space-y-4">
                <div>
                  <label className={labelClass} htmlFor="pilot-workbook">Cleaner workbook</label>
                  <select id="pilot-workbook" className={inputClass} value={selectedBookId} onChange={(event) => { setSelectedId(event.target.value); setReplyTo(''); setError('') }}>
                    {ops.workbooks.map((book) => (
                      <option key={book.id} value={book.id}>{book.name} — {book.owner || 'No owner'}</option>
                    ))}
                  </select>
                </div>
                {selected && (
                  <div className="rounded-lg border bg-muted/20 p-3 text-[11px]">
                    <div className="truncate font-medium">{selected.name}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">ID: {selected.id} · Owner: {selected.owner || 'Not supplied'} · Campaign: {selected.campaign || 'Not supplied'}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">Focus: {currentFocus(selected, ops.activities)}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">Cleaner date (if in export): {relativeDate(selected.importedAt ?? '')}</div>
                  </div>
                )}
                <div>
                  <span className={labelClass}>Activity type</span>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['sdr_share', 'Share with SDR', Send],
                      ['client_sent', 'Client verification', Mail],
                      ['client_reply', 'Record client reply', CheckCircle2],
                      ['focus_change', 'Focus / strategy update', Target],
                    ] as const).map(([value, title, Icon]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={kind === value}
                        className={
                          'flex min-h-12 items-center justify-center gap-2 rounded-lg border p-2 text-[11px] font-semibold ' +
                          (kind === value ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-muted')
                        }
                        onClick={() => { setKind(value); setError(''); setNotice('') }}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />{title}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="pilot-occurred">Actual activity date</label>
                    <input id="pilot-occurred" type="date" required className={inputClass} value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
                  </div>
                  {(kind === 'sdr_share' || kind === 'client_sent' || kind === 'client_reply') && (
                    <div>
                      <label className={labelClass} htmlFor="pilot-channel">Channel</label>
                      <select id="pilot-channel" className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value)}>
                        {['Email', 'Google Drive', 'Teams', 'WhatsApp', 'Slack', 'Other'].map((value) => <option key={value}>{value}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                {(kind === 'sdr_share' || kind === 'client_sent') && (
                  <div>
                    <label className={labelClass} htmlFor="pilot-recipients">
                      {kind === 'sdr_share' ? 'SDR recipient(s)' : 'Client recipient(s)'}
                    </label>
                    <input id="pilot-recipients" className={inputClass} value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={kind === 'sdr_share' ? 'SDR A, SDR B' : 'Client team / contact'} required />
                  </div>
                )}
                {kind === 'sdr_share' && (
                  <div>
                    <label className={labelClass} htmlFor="pilot-count">Contacts shared (optional)</label>
                    <input id="pilot-count" type="number" min="0" step="1" className={inputClass} value={contactCount} onChange={(e) => setContactCount(e.target.value)} placeholder="Enter actual count, not inferred count" />
                  </div>
                )}
                {kind === 'client_sent' && (
                  <div>
                    <label className={labelClass} htmlFor="pilot-due">Follow-up due (optional)</label>
                    <input id="pilot-due" type="date" className={inputClass} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
                  </div>
                )}
                {kind === 'client_reply' && (
                  <div className="space-y-3">
                    {pendingForSelected.length === 0 ? (
                      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                        No outstanding verification request is recorded for this workbook. Log a client verification send first.
                      </p>
                    ) : (
                      <div>
                        <label className={labelClass} htmlFor="pilot-request">Reply to verification request</label>
                        <select id="pilot-request" className={inputClass} value={currentReplyTo} onChange={(e) => setReplyTo(e.target.value)}>
                          {pendingForSelected.map((request) => <option value={request.id} key={request.id}>{request.occurredOn} — {request.recipient || 'Client'} — {request.channel}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className={labelClass} htmlFor="pilot-outcome">Client response outcome</label>
                      <select id="pilot-outcome" className={inputClass} value={outcome} onChange={(e) => setOutcome(e.target.value as ReplyOutcome)}>
                        {(Object.keys(OUTCOME_LABELS) as ReplyOutcome[]).map((value) => <option key={value} value={value}>{OUTCOME_LABELS[value]}</option>)}
                      </select>
                    </div>
                  </div>
                )}
                {kind === 'focus_change' && (
                  <div className="space-y-3">
                    <div>
                      <label className={labelClass} htmlFor="pilot-focus">New sheet / campaign targeting focus</label>
                      <textarea id="pilot-focus" className={inputClass + ' min-h-20'} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="What changed: geography, product, persona, exclusions…" required />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="pilot-priority">Priority</label>
                      <select id="pilot-priority" className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'high')}>
                        <option value="normal">Normal</option><option value="high">High priority</option>
                      </select>
                    </div>
                  </div>
                )}
                <div>
                  <label className={labelClass} htmlFor="pilot-note">Notes / source reference (optional)</label>
                  <textarea id="pilot-note" className={inputClass + ' min-h-20'} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., email subject, Drive link, instructions, client reply summary" />
                </div>
                <button type="submit" className={primaryButton + ' w-full'} disabled={!selected || (kind === 'client_reply' && !currentReplyTo)}>
                  <Plus className="size-4" aria-hidden="true" /> Record test activity
                </button>
              </form>
            </section>

            <section className="rounded-xl border bg-card p-4 shadow-sm">
              <h2 className="text-[14px] font-semibold">Workbook movement history</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">Verification and SDR dispatch use separate event histories.</p>
              <div className="mt-4 space-y-3">
                {history.filter((item) => item.workbookId === selectedBookId).map((item) => (
                  <div key={item.id} className="rounded-lg border bg-muted/20 p-3 text-[11px]">
                    <div className="font-semibold">{ACTIVITY_LABELS[item.kind]}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">{item.occurredOn} · {item.channel || 'Internal note'}</div>
                    {item.recipient && <p className="mt-2">To: {item.recipient}</p>}
                    {item.outcome && <p className="mt-1">Outcome: {OUTCOME_LABELS[item.outcome]}</p>}
                    {item.focus && <p className="mt-1">Focus: {item.focus}</p>}
                    {item.priority === 'high' && <span className="mt-1 inline-flex gap-1 text-amber-700 dark:text-amber-400"><AlertTriangle className="size-3" /> High priority</span>}
                    {item.note && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{item.note}</p>}
                  </div>
                ))}
                {!history.some((item) => item.workbookId === selectedBookId) && (
                  <p className="rounded-lg border border-dashed p-6 text-center text-[11px] text-muted-foreground">No activity recorded for this workbook.</p>
                )}
              </div>
            </section>
          </div>
        )}

        {tab === 'report' && (
          <section className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold">Daily Reporting & Event History</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">Every value comes from a manually recorded test event. Imported workbooks are not counted as dispatched.</p>
              </div>
              <button
                type="button"
                className={lightButton}
                onClick={() => exportCsv(
                  activityReportCsv(ops.workbooks, ops.activities, fromDate, toDate),
                  'coe-ops-test-' + fromDate + '-to-' + toDate + '.csv',
                )}
                disabled={fromDate > toDate}
              >
                <Download className="size-4" aria-hidden="true" /> Download report CSV
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label className={labelClass} htmlFor="pilot-from">From</label>
                <input id="pilot-from" type="date" className={inputClass} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div>
                <label className={labelClass} htmlFor="pilot-to">To</label>
                <input id="pilot-to" type="date" className={inputClass} value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
              <p className="pb-2 text-[11px] text-muted-foreground">
                {reported.length} events · {reportBooks.size} unique sheets shared
              </p>
            </div>
            {fromDate > toDate && <p role="alert" className="mt-2 text-[11px] text-destructive">From date must be on or before To date.</p>}
            <div className="mt-4 overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[750px] text-left text-[11px]">
                <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground">
                  <tr>{['Date', 'Event', 'Sheet', 'Recipient / Outcome', 'Notes'].map((title) => <th key={title} className="px-3 py-2.5">{title}</th>)}</tr>
                </thead>
                <tbody className="divide-y">
                  {reported.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-3 align-top font-mono text-[10px]">{item.occurredOn}</td>
                      <td className="px-3 py-3 align-top">{ACTIVITY_LABELS[item.kind]}</td>
                      <td className="max-w-[240px] truncate px-3 py-3 align-top" title={bookById.get(item.workbookId)?.name}>{bookById.get(item.workbookId)?.name ?? item.workbookId}</td>
                      <td className="px-3 py-3 align-top">{item.recipient || (item.outcome ? OUTCOME_LABELS[item.outcome] : item.focus || '—')}</td>
                      <td className="max-w-[280px] px-3 py-3 align-top text-muted-foreground">{item.note || '—'}</td>
                    </tr>
                  ))}
                  {reported.length === 0 && <tr><td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">No events were logged in this date range.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border bg-card p-4">
            <FileSpreadsheet className="size-5 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-2 text-[12px] font-semibold">Automatic metadata, manual movements</h3>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Import workbook_id, workbook_name and workbook_owner. Campaign, date, contact counts and file URL are only displayed if present in the exported schema.</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <CalendarDays className="size-5 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-2 text-[12px] font-semibold">Separate timelines</h3>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">SDR sharing never automatically approves client verification, and client replies never erase or rewrite previous dispatches.</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <AlertTriangle className="size-5 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-2 text-[12px] font-semibold">Pilot limitations</h3>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">No live COE Cleaner connection, login, team sync, actual file transfer, messaging, or permanent Cloudflare storage. Clear this browser's pilot data on shared computers.</p>
          </div>
        </section>
      </main>
    </>
  )
}
