import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Check, Download, FileSpreadsheet, Mail, MessageCircle, RotateCcw, Search, Send, Upload, X } from 'lucide-react'
import * as XLSX from 'xlsx'
import { PageHeader } from '@/components/page-header'
import {
  ACTIVITY_LABELS, OPS_PREVIEW_STORAGE_KEY, OUTCOME_LABELS, buildDailyReportWorkbook,
  currentFocus, dailyStats, dispatchesFor, parseCleanerExport, pendingVerifications,
  samplePreview, verificationLabel,
  type ActivityKind, type CleanerWorkbook, type OpsActivity, type PreviewState, type ReplyOutcome,
} from './model'

const field = 'w-full rounded-lg border bg-background px-3 py-2 text-[12px] outline-none focus:ring-2 focus:ring-ring/20'
const btn = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border bg-background px-3 py-2 text-[12px] font-medium hover:bg-accent disabled:opacity-40'
const primary = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-[12px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40'
type QuickAction = 'sdr_share' | 'client_sent' | 'client_reply' | 'focus_change'

function dateToday() {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
function readPilot(day: string): PreviewState {
  try {
    const raw = localStorage.getItem(OPS_PREVIEW_STORAGE_KEY)
    if (raw) {
      const value = JSON.parse(raw) as PreviewState
      if ((value.source === 'sample' || value.source === 'import') && Array.isArray(value.workbooks) &&
          value.workbooks.length > 0 && value.workbooks.length <= 5000 &&
          Array.isArray(value.activities) && value.activities.length <= 20000) return value
    }
  } catch { /* Demo fallback if browser storage is blocked. */ }
  return samplePreview(day)
}
function linkFor(url?: string): string | undefined {
  try { return url && new URL(url).protocol === 'https:' ? url : undefined } catch { return undefined }
}
function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'test-' + Date.now()
}

export function CoeOpsTestPage() {
  const [today] = useState(dateToday)
  const [data, setData] = useState<PreviewState>(() => readPilot(today))
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'not_shared' | 'pending' | 'replied'>('all')
  const [active, setActive] = useState<{ id: string, action: QuickAction } | null>(null)
  const [recipient, setRecipient] = useState('')
  const [channel, setChannel] = useState('Email')
  const [when, setWhen] = useState(today)
  const [count, setCount] = useState('')
  const [due, setDue] = useState('')
  const [outcome, setOutcome] = useState<ReplyOutcome>('received')
  const [focus, setFocus] = useState('')
  const [important, setImportant] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [storageFailed, setStorageFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(OPS_PREVIEW_STORAGE_KEY, JSON.stringify(data)); setStorageFailed(false) }
    catch { setStorageFailed(true) }
  }, [data])
  const stat = useMemo(() => dailyStats(data.workbooks, data.activities, today), [data, today])
  const pending = useMemo(() => pendingVerifications(data.activities), [data.activities])
  const workbook = data.workbooks.find((item) => item.id === active?.id)
  const unanswered = pending.filter((item) => item.workbookId === workbook?.id)
  const [requestId, setRequestId] = useState('')
  const chosenRequest = unanswered.find((r) => r.id === requestId) ?? unanswered[0]
  const rows = useMemo(() => data.workbooks.filter((item) => {
    const q = search.trim().toLowerCase()
    const searchable = [item.name, item.id, item.owner, item.client, item.campaign, currentFocus(item, data.activities)]
    if (q && !searchable.some((t) => (t ?? '').toLowerCase().includes(q))) return false
    if (filter === 'not_shared') return !dispatchesFor(item.id, data.activities).length
    if (filter === 'pending') return pending.some((p) => p.workbookId === item.id)
    if (filter === 'replied') return data.activities.some((a) => a.workbookId === item.id && a.kind === 'client_reply')
    return true
  }), [data, search, filter, pending])

  async function importFile(file: File) {
    setError(''); setNotice(''); setBusy(true)
    try {
      const imported = parseCleanerExport(await file.arrayBuffer(), file.name)
      if (data.activities.length && !confirm('Replace the current test sheets and clear local test actions?')) return
      setData({ source: 'import', workbooks: imported, activities: [] })
      setActive(null); setSearch(''); setFilter('all')
      setNotice(imported.length + ' workbook records imported. Cloudflare D1 has not been changed.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to import the file.') }
    finally { setBusy(false) }
  }
  function openAction(id: string, action: QuickAction) {
    setRecipient(''); setChannel('Email'); setWhen(today); setCount(''); setDue(''); setOutcome('received')
    setFocus(currentFocus(data.workbooks.find((w) => w.id === id)!, data.activities) === 'Not supplied' ? '' :
      currentFocus(data.workbooks.find((w) => w.id === id)!, data.activities))
    setImportant(false); setNote(''); setRequestId(''); setError(''); setNotice('')
    setActive({ id, action })
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active || !workbook) return
    if (!when) { setError('Select the actual activity date.'); return }
    if ((active.action === 'sdr_share' || active.action === 'client_sent') && !recipient.trim()) {
      setError('Enter the recipient.'); return
    }
    if (active.action === 'client_reply' && !chosenRequest) { setError('No pending client request was found.'); return }
    if (active.action === 'focus_change' && !focus.trim()) { setError('Enter the sheet focus or important update.'); return }
    if (count && (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count)))) { setError('Enter a valid whole-number contact count.'); return }
    const item: OpsActivity = {
      id: newId(), workbookId: workbook.id, kind: active.action as ActivityKind, occurredOn: when,
      recordedAt: new Date().toISOString(), note: note.trim() || undefined,
    }
    if (active.action === 'sdr_share') {
      item.recipient = recipient.trim(); item.channel = channel
      item.contacts = count ? Number(count) : undefined
    } else if (active.action === 'client_sent') {
      item.recipient = recipient.trim(); item.channel = channel; item.dueOn = due || undefined
    } else if (active.action === 'client_reply') {
      item.requestId = chosenRequest!.id; item.outcome = outcome; item.channel = channel
    } else {
      item.focus = focus.trim(); item.priority = important ? 'high' : 'normal'
    }
    setData((old) => ({ ...old, activities: [...old.activities, item] }))
    setActive(null); setError(''); setNotice('Test update saved locally. No file or message was sent.')
  }
  function reset() {
    if (!confirm('Clear the local test and reload fictional sample workbooks?')) return
    setData(samplePreview(today)); setActive(null); setSearch(''); setFilter('all')
    setError(''); setNotice('Example data restored.')
  }
  function downloadReport() {
    const book = buildDailyReportWorkbook(data.workbooks, data.activities, today)
    XLSX.writeFile(book, 'COE-OPS-TEST-' + today + '.xlsx', { bookType: 'xlsx' })
  }
  const counts = [
    { title: 'Shared today', n: stat.sharedSheets, sub: stat.dispatchEvents + ' sharing events', icon: Send },
    { title: 'Client pending', n: stat.awaitingReply, sub: stat.overdue + ' overdue', icon: Mail },
    { title: 'Replies received', n: stat.replies, sub: 'Today', icon: MessageCircle },
  ]
  return (
    <>
      <PageHeader section="SIR" title="COE OPS" />
      <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 pb-24 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[23px] font-semibold tracking-tight">Daily Sheet Tracker</h1>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[9px] font-semibold text-amber-800 dark:text-amber-300">LOCAL TEST</span>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">See your sheets, mark where they went, and track client replies. No lengthy forms.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className={btn + ' cursor-pointer'}>
              <Upload className="size-4" /> {busy ? 'Importing…' : 'Import cleaner list'}
              <input type="file" className="sr-only" accept=".csv,.xls,.xlsx" disabled={busy}
                onChange={(e) => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) void importFile(file) }} />
            </label>
            <button type="button" className={btn} onClick={downloadReport}><Download className="size-4" /> Excel report</button>
            <button type="button" className={btn} onClick={reset}><RotateCcw className="size-4" /> Demo reset</button>
          </div>
        </div>
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] text-muted-foreground">
          <strong>{data.source === 'sample' ? 'Fictional examples' : 'Imported workbook metadata'}.</strong> This pilot does not connect to Cloudflare, share files, or send messages.
          Test actions are stored only in this browser. Please do not use confidential customer data in this unauthenticated pilot.
        </div>
        {storageFailed && <p role="alert" className="rounded-lg border p-3 text-[12px] text-destructive">Browser storage unavailable: changes may not survive refresh.</p>}
        {(error || notice) && <p role={error ? 'alert' : 'status'} className={'rounded-lg border p-3 text-[12px] ' + (error ? 'text-destructive' : 'text-foreground')}>{error || notice}</p>}
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {counts.map(({ title, n, sub, icon: Icon }) => (
            <div key={title} className="rounded-xl border bg-card p-3 md:p-4">
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] text-muted-foreground md:text-[12px]">{title}</span><Icon className="hidden size-4 text-muted-foreground sm:block" /></div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{n}</div>
              <span className="text-[10px] text-muted-foreground">{sub}</span>
            </div>
          ))}
        </div>
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold">All sheets</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">{rows.length} of {data.workbooks.length} workbook records</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <input className={field + ' w-[220px] pl-9'} aria-label="Search sheets" placeholder="Search sheets…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <select className={field + ' w-auto'} aria-label="Filter sheets" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                <option value="all">All sheets</option><option value="not_shared">Not shared</option>
                <option value="pending">Client pending</option><option value="replied">Client replied</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[12px]">
              <thead className="border-b bg-muted/45 text-[10px] uppercase tracking-wide text-muted-foreground"><tr>
                <th className="px-4 py-3">Sheet</th><th className="px-4 py-3">Owner / campaign</th>
                <th className="px-4 py-3">Focus & updates</th><th className="px-4 py-3">SDR</th>
                <th className="px-4 py-3">Client</th><th className="px-4 py-3">Quick actions</th>
              </tr></thead>
              <tbody className="divide-y">
                {rows.map((row) => {
                  const dispatches = dispatchesFor(row.id, data.activities)
                  const verification = verificationLabel(row.id, data.activities)
                  const clientPending = pending.some((p) => p.workbookId === row.id)
                  const source = linkFor(row.fileUrl)
                  const latestFocus = [...data.activities].reverse().find((a) => a.workbookId === row.id && a.kind === 'focus_change')
                  return <tr key={row.id} className="hover:bg-muted/20">
                    <td className="max-w-[245px] px-4 py-3 align-top">
                      <div className="truncate font-semibold" title={row.name}>{row.name}</div>
                      <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground" title={row.id}>{row.id}</div>
                      {source && <a className="mt-1 inline-block text-[10px] underline" href={source} target="_blank" rel="noopener noreferrer">Source link</a>}
                    </td>
                    <td className="max-w-[165px] px-4 py-3 align-top">
                      <div className="truncate" title={row.owner}>{row.owner || 'Not provided'}</div>
                      <div className="mt-1 truncate text-[10px] text-muted-foreground" title={row.campaign}>{row.campaign || 'Campaign not supplied'}</div>
                    </td>
                    <td className="max-w-[190px] px-4 py-3 align-top">
                      <div className="line-clamp-2" title={currentFocus(row, data.activities)}>{currentFocus(row, data.activities)}</div>
                      {latestFocus?.priority === 'high' && <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300"><AlertTriangle className="size-3" /> Important update</div>}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className={dispatches.length ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                        {dispatches.length ? 'Shared' : 'Not shared'}
                      </span>
                      {dispatches.length > 0 && <div className="mt-1 text-[10px] text-muted-foreground">{dispatches.length} event(s)</div>}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className={clientPending ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-muted-foreground'}>
                        {verification.replace(/ \(\d+\)$/, '')}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className={btn + ' !min-h-7 !px-2 !py-1'} onClick={() => openAction(row.id, 'sdr_share')}><Send className="size-3" /> SDR</button>
                        <button type="button" className={btn + ' !min-h-7 !px-2 !py-1'} onClick={() => openAction(row.id, clientPending ? 'client_reply' : 'client_sent')}><Mail className="size-3" /> {clientPending ? 'Reply' : 'Client'}</button>
                        <button type="button" className={btn + ' !min-h-7 !px-2 !py-1'} onClick={() => openAction(row.id, 'focus_change')}><MessageCircle className="size-3" /> Note</button>
                      </div>
                      {clientPending && <button type="button" className="mt-2 text-[10px] text-muted-foreground underline" onClick={() => openAction(row.id, 'client_sent')}>Log another client send</button>}
                    </td>
                  </tr>
                })}
                {!rows.length && <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">No sheets match your search.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <p className="text-[11px] text-muted-foreground">Daily Excel reports contain a summary and a sheet movement log. This is a testing view, not a verified record of sent messages.</p>
      </main>

      {active && workbook && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setActive(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="ops-action-title" className="w-full max-w-[440px] rounded-2xl border bg-card p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="ops-action-title" className="text-[17px] font-semibold">
                  {active.action === 'sdr_share' ? 'Mark shared with SDR' : active.action === 'client_sent' ? 'Sent for client verification' : active.action === 'client_reply' ? 'Client replied' : 'Sheet focus / important update'}
                </h2>
                <p className="mt-1 break-all text-[11px] text-muted-foreground">{workbook.name}</p>
              </div>
              <button type="button" aria-label="Close" className={btn + ' !px-2'} onClick={() => setActive(null)}><X className="size-4" /></button>
            </div>
            <form onSubmit={save} className="mt-4 space-y-3">
              {(active.action === 'sdr_share' || active.action === 'client_sent') && <>
                <label className="block text-[11px] font-medium">{active.action === 'sdr_share' ? 'SDR name(s)' : 'Client recipient'}
                  <input className={field + ' mt-1'} placeholder={active.action === 'sdr_share' ? 'Who received the sheet?' : 'Who was it sent to?'} required value={recipient} onChange={(e) => setRecipient(e.target.value)} />
                </label>
                <label className="block text-[11px] font-medium">Shared through
                  <select className={field + ' mt-1'} value={channel} onChange={(e) => setChannel(e.target.value)}>
                    {['Email', 'Google Drive', 'Teams', 'WhatsApp', 'Slack', 'Other'].map((v) => <option key={v}>{v}</option>)}
                  </select>
                </label>
              </>}
              {active.action === 'sdr_share' && <label className="block text-[11px] font-medium">Contacts shared (optional)
                <input type="number" min="0" step="1" className={field + ' mt-1'} placeholder="Number of contacts" value={count} onChange={(e) => setCount(e.target.value)} />
              </label>}
              {active.action === 'client_sent' && <label className="block text-[11px] font-medium">Follow up on (optional)
                <input type="date" className={field + ' mt-1'} value={due} onChange={(e) => setDue(e.target.value)} />
              </label>}
              {active.action === 'client_reply' && <>
                <p className="rounded-lg bg-muted/50 p-2 text-[11px]">Reply to: {chosenRequest?.recipient || 'Client'} · {chosenRequest?.occurredOn}</p>
                <label className="block text-[11px] font-medium">What did the client say?
                  <select className={field + ' mt-1'} value={outcome} onChange={(e) => setOutcome(e.target.value as ReplyOutcome)}>
                    {(['received', 'approved', 'changes_requested', 'clarification', 'rejected'] as ReplyOutcome[]).map((v) => <option key={v} value={v}>{OUTCOME_LABELS[v]}</option>)}
                  </select>
                </label>
                {unanswered.length > 1 && <label className="block text-[11px] font-medium">Verification request
                  <select className={field + ' mt-1'} value={chosenRequest?.id || ''} onChange={(e) => setRequestId(e.target.value)}>
                    {unanswered.map((r) => <option key={r.id} value={r.id}>{r.occurredOn} - {r.recipient}</option>)}
                  </select>
                </label>}
              </>}
              {active.action === 'focus_change' && <>
                <label className="block text-[11px] font-medium">Sheet focus / important update
                  <textarea className={field + ' mt-1 min-h-[95px]'} value={focus} onChange={(e) => setFocus(e.target.value)} required placeholder="What is this sheet focused on? Anything important changed?" />
                </label>
                <label className="flex items-center gap-2 text-[11px]"><input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} /> Mark as important</label>
              </>}
              <label className="block text-[11px] font-medium">Date
                <input type="date" className={field + ' mt-1'} required value={when} onChange={(e) => setWhen(e.target.value)} />
              </label>
              <label className="block text-[11px] font-medium">Extra note (optional)
                <input className={field + ' mt-1'} placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              {error && <p role="alert" className="text-[11px] text-destructive">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" className={btn} onClick={() => setActive(null)}>Cancel</button>
                <button type="submit" className={primary} disabled={active.action === 'client_reply' && !chosenRequest}><Check className="size-4" /> Save update</button>
              </div>
              <p className="text-[10px] text-muted-foreground">Saves a test event in this browser only. Nothing is sent.</p>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
