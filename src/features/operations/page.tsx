import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, CalendarClock, CheckCircle2, ChevronRight, Clock3, Download,
  FileSpreadsheet, LayoutDashboard, Loader2, PencilLine, RefreshCw,
  Search, ShieldAlert, SlidersHorizontal, UsersRound, X,
} from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import {Link} from 'react-router-dom'
import { AccountEditor, SheetEditor } from './editors'
import {
  displayDate, dueLevel, exportSheetRows, fetchOperations, sharingLabel, todayIST,
  verificationLabel, VERIFICATION_OPTIONS,
  type OperationsAccount, type OperationsSheet, type OperationsSummary,
  type SharingStatus, type VerificationStatus,
} from './api'

type Tab = 'today' | 'all' | 'accounts'
const selectStyle = 'w-full min-w-0 rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground outline-none focus:border-foreground/40'
const softButton = 'inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-50'
const heading = 'text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground'

function Pill({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'green' | 'amber' | 'red' | 'blue' | 'neutral' }) {
  const tones = {
    green: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
    amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
    red: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
    blue: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300',
    neutral: 'border-border bg-muted/60 text-muted-foreground',
  }
  return <span className={'inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap ' + tones[tone]}>{children}</span>
}
function SharedStatus({ value }: { value: SharingStatus }) {
  return <Pill tone={value === 'SHARED' ? 'green' : value === 'NOT_SHARED' ? 'amber' : 'neutral'}>{sharingLabel(value)}</Pill>
}
function VerificationStatusBadge({ value }: { value: VerificationStatus }) {
  return <Pill tone={value === 'APPROVED' ? 'green' : value === 'CHANGES_REQUESTED' ? 'red' : value === 'AWAITING_REPLY' ? 'amber' : 'neutral'}>{verificationLabel(value)}</Pill>
}
function DueBadge({ value }: { value: string | null }) {
  const level = dueLevel(value)
  return <Pill tone={level === 'overdue' ? 'red' : level === 'today' ? 'amber' : level === 'soon' ? 'blue' : 'neutral'}>
    {level === 'overdue' ? 'Overdue · ' : level === 'today' ? 'Due today · ' : ''}{displayDate(value)}
  </Pill>
}
function Metric({ title, value, caption, icon: Icon }: { title: string; value: string | number; caption: string; icon: typeof FileSpreadsheet }) {
  return <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
    <div className="flex items-center justify-between">
      <span className={heading}>{title}</span>
      <span className="rounded-xl bg-muted/70 p-2 text-muted-foreground"><Icon className="size-4"/></span>
    </div>
    <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{typeof value === 'number' ? value.toLocaleString('en-IN') : value}</p>
    <p className="mt-1.5 text-[11px] text-muted-foreground">{caption}</p>
  </div>
}

function SheetTable({ rows, onEdit, emptyMessage }: {
  rows: OperationsSheet[]; onEdit: (sheet: OperationsSheet) => void; emptyMessage?: string
}) {
  if (!rows.length) return <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
    <FileSpreadsheet className="mb-3 size-7 text-muted-foreground/50"/>
    <p className="text-sm font-semibold">No sheets found</p>
    <p className="mt-1 text-xs text-muted-foreground">{emptyMessage ?? 'Try a different filter or date.'}</p>
  </div>
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[970px] border-collapse text-left">
      <thead className="border-b border-border bg-muted/30">
        <tr>{['Client / campaign','Cleaned','Total leads','SIR · ATL','SDR sharing','Client verification',''].map(name =>
          <th key={name} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{name}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map(sheet => <tr key={sheet.workbook_id} className="transition hover:bg-muted/25">
          <td className="max-w-[280px] px-4 py-4">
            <div className="flex items-center gap-2"><p className="truncate text-sm font-semibold">{sheet.client_name || 'Unknown account'}</p>
              {sheet.mapping_status !== 'MATCHED' && <Pill tone="red">Unmapped</Pill>}</div>
            <p title={sheet.workbook_name} className="mt-1 max-w-[280px] truncate text-xs text-muted-foreground">{sheet.campaign || sheet.workbook_name}</p>
            {sheet.week != null && <p className="mt-1 text-[10px] text-muted-foreground">Week {sheet.week} · {sheet.month} {sheet.year}</p>}
          </td>
          <td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{displayDate(sheet.processed_at, true)}</td>
          <td className="px-4 py-4 text-sm font-semibold tabular-nums">{sheet.total_leads.toLocaleString('en-IN')}</td>
          <td className="px-4 py-4">
            <p className="whitespace-nowrap text-xs font-medium">{sheet.sir_name || 'Not mapped'}</p>
            <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">{sheet.atl_name || 'Not mapped'}</p>
          </td>
          <td className="px-4 py-4"><SharedStatus value={sheet.sdr_sharing_status}/></td>
          <td className="px-4 py-4"><VerificationStatusBadge value={sheet.client_verification_status}/></td>
          <td className="px-4 py-4 text-right">
            <button type="button" disabled={sheet.mapping_status !== 'MATCHED'} onClick={() => onEdit(sheet)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30"
              aria-label={'Update ' + sheet.workbook_name}><PencilLine className="size-3.5"/>Update</button>
          </td>
        </tr>)}
      </tbody>
    </table>
  </div>
}
function SectionHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
    <div><h2 className="text-sm font-semibold">{title}</h2>{description && <p className="mt-1 text-[11px] text-muted-foreground">{description}</p>}</div>
    {children}
  </div>
}
function AccountTable({ accounts, countByAccount, onEdit }: {
  accounts: OperationsAccount[]; countByAccount: Map<string, number>; onEdit: (account: OperationsAccount) => void
}) {
  if (!accounts.length) return <p className="p-12 text-center text-sm text-muted-foreground">No accounts match these filters.</p>
  return <div className="overflow-x-auto"><table className="w-full min-w-[830px] text-left">
    <thead className="border-b border-border bg-muted/30"><tr>{['Account','Assigned SIR','Assigned ATL','Cleaned workbooks','Next delivery',''].map(label =>
      <th key={label} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</th>)}</tr></thead>
    <tbody className="divide-y divide-border">{accounts.map(a => <tr key={a.account_id} className="hover:bg-muted/25">
      <td className="px-4 py-4 text-sm font-semibold">{a.client_name}</td>
      <td className="px-4 py-4 text-xs">{a.sir_name}</td>
      <td className="px-4 py-4 text-xs">{a.atl_name}</td>
      <td className="px-4 py-4 text-sm tabular-nums">{countByAccount.get(a.account_id) || 0}</td>
      <td className="px-4 py-4"><DueBadge value={a.next_delivery_due_date}/></td>
      <td className="px-4 py-4 text-right"><button type="button" onClick={() => onEdit(a)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><PencilLine className="size-3.5"/>Set date</button></td>
    </tr>)}</tbody>
  </table></div>
}

export function OperationsHubPage() {
  const [tab, setTab] = useState<Tab>('today')
  const [sheets, setSheets] = useState<OperationsSheet[]>([])
  const [accounts, setAccounts] = useState<OperationsAccount[]>([])
  const [summary, setSummary] = useState<OperationsSummary | null>(null)
  const [scanTruncated, setScanTruncated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [search, setSearch] = useState('')
  const [sir, setSir] = useState('')
  const [atl, setAtl] = useState('')
  const [share, setShare] = useState('')
  const [verification, setVerification] = useState('')
  const [sheetEditor, setSheetEditor] = useState<OperationsSheet | null>(null)
  const [accountEditor, setAccountEditor] = useState<OperationsAccount | null>(null)
  const [moreFilters, setMoreFilters] = useState(false)
  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const result = await fetchOperations()
      setSheets(result.sheets); setAccounts(result.accounts)
      setSummary(result.summary); setScanTruncated(result.scanTruncated)
      setError(null); setUpdatedAt(new Date())
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load Operations Hub') }
    finally { setLoading(false); setRefreshing(false) }
  }, [])
  useEffect(() => {
    void reload()
    const refresh = window.setInterval(() => { void reload(true) }, 30000)
    return () => window.clearInterval(refresh)
  }, [reload])
  const today = todayIST()
  const todayRows = useMemo(() => sheets.filter(s => s.processed_at && todayIST(new Date(s.processed_at)) === today), [sheets,today])
  const sirOptions = useMemo(() => [...new Set(accounts.map(a => a.sir_name))].sort(), [accounts])
  const atlOptions = useMemo(() => [...new Set(accounts.map(a => a.atl_name))].sort(), [accounts])
  const rows = useMemo(() => {
    const base = tab === 'today' ? todayRows : sheets
    const term = search.trim().toLowerCase()
    return base.filter(s =>
      (!term || [s.client_name,s.campaign,s.workbook_name,s.sir_name,s.atl_name].some(v => v?.toLowerCase().includes(term))) &&
      (!sir || s.sir_name === sir) && (!atl || s.atl_name === atl) &&
      (!share || (share === 'UNRECORDED' ? s.sdr_sharing_status === null : s.sdr_sharing_status === share)) &&
      (!verification || (verification === 'UNRECORDED' ? s.client_verification_status === null : s.client_verification_status === verification)))
  }, [tab,todayRows,sheets,search,sir,atl,share,verification])
  const filteredAccounts = useMemo(() => accounts.filter(a =>
    (!search || [a.client_name,a.sir_name,a.atl_name].some(v => v.toLowerCase().includes(search.toLowerCase().trim()))) &&
    (!sir || a.sir_name === sir) && (!atl || a.atl_name === atl)), [accounts,search,sir,atl])
  const countByAccount = useMemo(() => {
    const counts = new Map<string, number>()
    for (const sheet of sheets) if (sheet.account_id) counts.set(sheet.account_id,(counts.get(sheet.account_id)||0)+1)
    return counts
  }, [sheets])
  const upcoming = useMemo(() => accounts.filter(a => ['overdue','today','soon'].includes(dueLevel(a.next_delivery_due_date,today)))
    .sort((a,b) => (a.next_delivery_due_date || '').localeCompare(b.next_delivery_due_date || '')), [accounts,today])
  const attention = useMemo(() => sheets.filter(s => s.sdr_sharing_status !== 'SHARED' ||
    s.client_verification_status === 'AWAITING_REPLY' || s.client_verification_status === 'CHANGES_REQUESTED')
    .slice(0,6), [sheets])
  function downloadCSV() {
    const blob = new Blob(['\ufeff',exportSheetRows(rows)],{type:'text/csv;charset=utf-8'})
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href=url; a.download='lynx-operations-' + today + '.csv'; document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
  }
  return <div className="min-h-screen bg-background text-foreground">
    <PageHeader section="Operations" title="Operations Hub">
      <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex"><span className="size-1.5 rounded-full bg-amber-500"/>No-login pilot</div>
    </PageHeader>
    <main className="mx-auto w-full max-w-[1540px] px-4 pb-16 pt-8 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2"><span className="rounded-lg bg-primary p-2 text-primary-foreground"><LayoutDashboard className="size-4"/></span><span className={heading}>Shared SIR / ATL workspace</span></div>
          <h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">Operations Hub</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Track cleaned datasets, SDR handoffs, client verification and upcoming delivery deadlines from one place.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/Client360" className={softButton}><LayoutDashboard className="size-4"/>Verified Client 360 <ArrowRight className="size-4"/></Link>
          <Link to="/COOControl" className={softButton}><LayoutDashboard className="size-4"/>COO Operations Control <ArrowRight className="size-4"/></Link>
          <Link to="/RaceControl" className={softButton}><LayoutDashboard className="size-4"/>Championship Race Control <ArrowRight className="size-4"/></Link>
          <button type="button" className={softButton} onClick={downloadCSV} disabled={!rows.length}><Download className="size-4"/>Export CSV</button>
          <button type="button" className={softButton} disabled={refreshing} onClick={() => {void reload(true)}}>
            <RefreshCw className={'size-4 ' + (refreshing ? 'animate-spin' : '')}/>Refresh
          </button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
        <span className="flex items-center gap-2"><ShieldAlert className="size-4 shrink-0"/>Temporary open review: anyone with this page link can view and edit operations records. Employee identity is not verified.</span>
        <span className="text-[10px] opacity-70">{updatedAt ? 'Last refreshed ' + updatedAt.toLocaleTimeString('en-IN') : 'Updates every 30 seconds'}</span>
      </div>
      {error && <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-300/50 bg-rose-50 p-4 text-rose-950 dark:bg-rose-950/20 dark:text-rose-200">
        <ShieldAlert className="mt-0.5 size-5 shrink-0"/>
        <div className="min-w-0"><p className="text-sm font-semibold">Operations data is not available</p><p className="mt-1 text-xs leading-5">{error}. The backend may still be disabled for this network. No data has been changed.</p></div>
      </div>}
      {scanTruncated && <div className="mt-4 rounded-xl border border-amber-300/40 bg-amber-50/60 p-3 text-xs text-amber-900 dark:bg-amber-950/20 dark:text-amber-300">More than 2,000 cleaned workbooks exist. Totals may be incomplete until server pagination is extended.</div>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Cleaned today" value={summary?.cleaned_today ?? '—'} caption="Completed CHUCK workbooks · India time" icon={FileSpreadsheet}/>
        <Metric title="Leads today" value={summary?.total_leads_today ?? '—'} caption="Total rows from completed workbooks" icon={UsersRound}/>
        <Metric title="Not yet shared" value={summary?.not_shared ?? '—'} caption={(summary?.unrecorded ?? '—') + ' additional sheets unrecorded'} icon={Clock3}/>
        <Metric title="Client replies pending" value={summary?.awaiting_reply ?? '—'} caption="Verification awaiting a reply" icon={CalendarClock}/>
      </div>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <nav aria-label="Operations views" className="flex gap-1">
          {([
            ['today','Today'],['all','All sheets'],['accounts','Accounts & due dates'],
          ] as const).map(([id,name]) =>
            <button key={id} type="button" onClick={() => setTab(id)}
              className={'border-b-2 px-3 pb-3 pt-2 text-xs font-semibold transition sm:px-5 ' +
                (tab === id ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>{name}</button>)}
        </nav>
        <span className="mb-2 hidden text-[11px] text-muted-foreground sm:inline">{loading ? 'Loading…' : tab === 'accounts' ? filteredAccounts.length + ' accounts' : rows.length + ' workbook records'}</span>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[190px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search account, campaign or workbook…"
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-9 text-xs outline-none focus:border-foreground/40"/>
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="size-4"/></button>}
        </div>
        <div className="min-w-[125px] flex-1 sm:max-w-[220px]"><select className={selectStyle} aria-label="Filter SIR" value={sir} onChange={e => setSir(e.target.value)}><option value="">All SIRs</option>{sirOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></div>
        <div className="min-w-[125px] flex-1 sm:max-w-[220px]"><select className={selectStyle} aria-label="Filter ATL" value={atl} onChange={e => setAtl(e.target.value)}><option value="">All ATLs</option>{atlOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></div>
        {tab !== 'accounts' && <button type="button" className={softButton} onClick={() => setMoreFilters(v => !v)} aria-expanded={moreFilters}><SlidersHorizontal className="size-4"/>Statuses</button>}
      </div>
      {moreFilters && tab !== 'accounts' && <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-border bg-muted/30 p-3">
        <select className={selectStyle + ' max-w-[225px]'} value={share} aria-label="SDR sharing filter" onChange={e => setShare(e.target.value)}>
          <option value="">All sharing statuses</option><option value="SHARED">Shared</option><option value="NOT_SHARED">Not shared</option><option value="UNRECORDED">Unrecorded</option>
        </select>
        <select className={selectStyle + ' max-w-[225px]'} value={verification} aria-label="Client verification filter" onChange={e => setVerification(e.target.value)}>
          <option value="">All client statuses</option><option value="UNRECORDED">Unrecorded</option>
          {VERIFICATION_OPTIONS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
        </select>
        <button type="button" className="px-3 text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={() => { setShare(''); setVerification('') }}>Clear status filters</button>
      </div>}
      {tab === 'today' && !loading && !error && <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <SectionHeader title="Today's cleaned sheets" description="Completed by CHUCK today, ready for manual follow-up">
            <button type="button" onClick={() => setTab('all')} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">View all <ArrowRight className="size-3.5"/></button>
          </SectionHeader>
          <div className="divide-y divide-border">{rows.slice(0,10).map(s => <button key={s.workbook_id} type="button" disabled={s.mapping_status !== 'MATCHED'}
            onClick={() => setSheetEditor(s)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-muted/40 disabled:cursor-default sm:px-5">
            <div className="rounded-xl bg-muted/60 p-2"><FileSpreadsheet className="size-4 text-muted-foreground"/></div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{s.client_name || 'Unmapped client'} <span className="font-normal text-muted-foreground">· {s.campaign || s.workbook_name}</span></p>
              <p className="mt-1 text-[11px] text-muted-foreground">{s.total_leads.toLocaleString('en-IN')} leads · {s.sir_name || 'Unassigned'} / {s.atl_name || 'Unassigned'}</p></div>
            <SharedStatus value={s.sdr_sharing_status}/><ChevronRight className="size-4 shrink-0 text-muted-foreground"/></button>)}
            {!rows.length && <p className="px-5 py-10 text-center text-sm text-muted-foreground">No completed sheets today under the current filters.</p>}
          </div>
        </section>
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <SectionHeader title="Upcoming client deliveries" description="Next seven days and overdue"/>
            <div className="divide-y divide-border">
              {upcoming.slice(0,7).map(a => <button type="button" key={a.account_id} onClick={() => setAccountEditor(a)} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-muted/40">
                <div className="min-w-0"><p className="truncate text-xs font-semibold">{a.client_name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{a.sir_name}</p></div><DueBadge value={a.next_delivery_due_date}/></button>)}
              {!upcoming.length && <p className="p-6 text-xs text-muted-foreground">No due dates in the next seven days. Add them in Accounts & due dates.</p>}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <SectionHeader title="Needs attention" description="Unshared and verification follow-ups"/>
            <div className="divide-y divide-border">{attention.map(s => <button type="button" disabled={s.mapping_status !== 'MATCHED'} key={s.workbook_id} onClick={() => setSheetEditor(s)} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/40 disabled:cursor-default">
              <div className="min-w-0"><p className="truncate text-xs font-semibold">{s.client_name || 'Unmapped client'}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{s.campaign ?? s.workbook_name}</p></div>
              <SharedStatus value={s.sdr_sharing_status}/></button>)}
              {!attention.length && <p className="p-6 text-xs text-muted-foreground">No pending handoffs or replies recorded.</p>}
            </div>
          </div>
        </section>
      </div>}
      {tab === 'all' && <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeader title="All cleaned workbooks" description="Only COMPLETED records from coe_workbooks. Entries are not duplicated.">
          <span className="text-xs text-muted-foreground">{rows.length} results</span>
        </SectionHeader>
        {loading && <div className="flex items-center justify-center gap-2 p-12 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading workbooks…</div>}
        {!loading && !error && <SheetTable rows={rows} onEdit={setSheetEditor}/>}
      </section>}
      {tab === 'accounts' && <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeader title="Account ownership & delivery schedule" description="Each account has one SIR and one ATL; due dates are manually maintained.">
          <span className="text-xs text-muted-foreground">{filteredAccounts.length} accounts</span>
        </SectionHeader>
        {loading && <div className="flex items-center justify-center gap-2 p-12 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading accounts…</div>}
        {!loading && !error && <AccountTable accounts={filteredAccounts} countByAccount={countByAccount} onEdit={setAccountEditor}/>}
      </section>}
      {!loading && !error && <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground"><CheckCircle2 className="size-3.5 text-emerald-600"/>Account assignments and lead counts come from CHUCK and the approved mapping. Sharing and client statuses are always manual.</div>}
    </main>
    {sheetEditor && <SheetEditor key={sheetEditor.workbook_id} sheet={sheetEditor} onClose={() => setSheetEditor(null)} onSaved={() => reload(true)}/>}
    {accountEditor && <AccountEditor key={accountEditor.account_id} account={accountEditor} onClose={() => setAccountEditor(null)} onSaved={() => reload(true)}/>}
  </div>
}
