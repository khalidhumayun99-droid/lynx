import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, CalendarClock, CheckCircle2, Clock3, Download,
  FileSpreadsheet, LayoutDashboard, Loader2, RefreshCw,
  Search, ShieldAlert, UsersRound, X,
} from 'lucide-react'
import {OgPageLead,OgSectionTitle,OgMetricStrip,OgMetric,OgToolbar,OgFocusLine} from '@/features/lynx-og/core-work'
import {Link} from 'react-router-dom'
import {CampaignLauncher} from './campaign-launcher'
import {getCampaignClients} from './campaign-client'
import {canonicalDirectory} from './client-directory'
import type {CampaignClient} from './campaign-client'
import {
  displayDate, dueLevel, exportSheetRows, exportVerificationRows,
  fetchOperations, fetchVerifications, todayIST, verificationFileLabel,
  type OperationsAccount, type OperationsSheet, type OperationsSummary, type OperationsVerificationFile,
} from './api'

type Tab = 'today' | 'all' | 'verification' | 'accounts' | 'campaigns'
const selectStyle = 'w-full min-w-0 rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground outline-none focus:border-foreground/40'
const softButton = 'inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-50'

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
function DueBadge({ value }: { value: string | null }) {
  const level = dueLevel(value)
  return <Pill tone={level === 'overdue' ? 'red' : level === 'today' ? 'amber' : level === 'soon' ? 'blue' : 'neutral'}>
    {level === 'overdue' ? 'Overdue · ' : level === 'today' ? 'Due today · ' : ''}{displayDate(value)}
  </Pill>
}
function Metric({ title, value, caption, icon: Icon }: { title: string; value: string | number; caption: string; icon: typeof FileSpreadsheet }) {
 return <OgMetric label={title} value={typeof value==='number'?value.toLocaleString('en-IN'):value} detail={caption} icon={<Icon className="size-4"/>}/>
}
function SheetTable({ rows, emptyMessage }: {
  rows: OperationsSheet[]; emptyMessage?: string
}) {
  if (!rows.length) return <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
    <FileSpreadsheet className="mb-3 size-7 text-muted-foreground/50"/>
    <p className="text-sm font-semibold">No sheets found</p>
    <p className="mt-1 text-xs text-muted-foreground">{emptyMessage ?? 'Try a different filter or date.'}</p>
  </div>
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[970px] border-collapse text-left">
      <thead className="border-b border-border bg-muted/30">
        <tr>{['Client / campaign','Cleaned','Total leads','SIR · ATL',''].map(name =>
          <th key={name} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{name}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map(sheet => <tr key={sheet.workbook_id} className="transition hover:bg-muted/25">
          <td className="max-w-[280px] px-4 py-4">
            <div className="flex items-center gap-2"><p className="truncate text-sm font-semibold">{sheet.client_name || 'Unknown account'}</p>
              {sheet.mapping_status !== 'MATCHED' && <Pill tone="amber">Unverified client</Pill>}</div>
            <p title={sheet.workbook_name} className="mt-1 max-w-[280px] truncate text-xs text-muted-foreground">{sheet.campaign || sheet.workbook_name}</p>
            {sheet.week != null && <p className="mt-1 text-[10px] text-muted-foreground">Week {sheet.week} · {sheet.month} {sheet.year}</p>}
          </td>
          <td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{displayDate(sheet.processed_at, true)}</td>
          <td className="px-4 py-4 text-sm font-semibold tabular-nums">{sheet.total_leads.toLocaleString('en-IN')}</td>
          <td className="px-4 py-4">
            <p className="whitespace-nowrap text-xs font-medium">{sheet.sir_name || 'Not mapped'}</p>
             {sheet.ownership_display_status === 'NAME_ONLY_HINT' && <p className="mt-1 text-[10px] text-muted-foreground">Current owner suggested by filename only</p>}
            <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">{sheet.atl_name || 'Not mapped'}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">Created by: {sheet.created_by_name || 'Not verified'}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">COE at first verification: {sheet.assigned_at_creation_name || 'Not verified'}</p>
          </td>
          <td className="px-4 py-4 text-right">
            <span className="text-xs text-muted-foreground">View only</span>
          </td>
        </tr>)}
      </tbody>
    </table>
  </div>
}
function VerificationTable({ rows }: { rows: OperationsVerificationFile[] }) {
  if (!rows.length) return <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
    <FileSpreadsheet className="mb-3 size-7 text-muted-foreground/50"/>
    <p className="text-sm font-semibold">No verification workbooks found</p>
    <p className="mt-1 text-xs text-muted-foreground">Slack verification uploads will appear here automatically from the CHUCK database.</p>
  </div>
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[1080px] border-collapse text-left">
      <thead className="border-b border-border bg-muted/30">
        <tr>{['Client / file','Workbook ID','Assigned member','Uploaded by','Uploaded','Sent to client','Follow-up','R2 expiry'].map(label =>
          <th key={label} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map(v => <tr key={v.workbook_id} className="transition hover:bg-muted/25">
          <td className="max-w-[290px] px-4 py-4">
            <p className="truncate text-sm font-semibold" title={v.client_name}>{v.client_name}</p>
            <p className="mt-1 max-w-[290px] truncate text-xs text-muted-foreground" title={v.original_filename}>{v.original_filename}</p>
          </td>
          <td className="max-w-[160px] px-4 py-4 text-xs text-muted-foreground"><span className="block truncate" title={v.workbook_id}>{v.workbook_id}</span></td>
          <td className="px-4 py-4 text-xs">{v.assigned_member_id}</td>
          <td className="px-4 py-4 text-xs">{v.uploaded_by}</td>
          <td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{displayDate(v.uploaded_at_utc, true)}</td>
          <td className="px-4 py-4">
            <Pill tone={v.sent_at_utc ? 'blue' : 'amber'}>{verificationFileLabel(v)}</Pill>
            <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">{v.sent_at_utc ? displayDate(v.sent_at_utc, true) : '—'}</p>
          </td>
          <td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{displayDate(v.followup_at_utc, true)}</td>
          <td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{displayDate(v.expires_at_utc, true)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>
}
function SectionHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
 return <OgSectionTitle title={title} description={description} actions={children}/>
}
function CentralClientTable({clients}:{clients:readonly CampaignClient[]}){
 if(!clients.length)return <p className="p-8 text-center text-xs text-muted-foreground">
  No active clients assigned to your current operational scope match these filters.
 </p>;
 return <div className="overflow-x-auto"><table className="w-full min-w-[630px] text-left">
  <thead className="border-b border-border bg-muted/30"><tr>
   {['Client ID','Client','Assigned COE','Assigned ATL'].map(label=>
    <th key={label} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</th>)}
  </tr></thead>
  <tbody className="divide-y divide-border">
   {clients.map(c=><tr key={c.client_id} className="hover:bg-muted/25">
    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">{c.client_id}</td>
    <td className="px-4 py-3 text-xs font-semibold">{c.client_name}</td>
    <td className="px-4 py-3 text-xs">{c.coe_name||'Not assigned'}</td>
    <td className="px-4 py-3 text-xs">{c.atl_name||'Not assigned'}</td>
   </tr>)}
  </tbody>
 </table></div>;
}
function AccountTable({ accounts }: {
  accounts: OperationsAccount[]
}) {
  if (!accounts.length) return <p className="p-12 text-center text-sm text-muted-foreground">No accounts match these filters.</p>
  return <div className="overflow-x-auto"><table className="w-full min-w-[690px] text-left">
    <thead className="border-b border-border bg-muted/30"><tr>{['Account','Assigned SIR','Assigned ATL','Next delivery',''].map(label =>
      <th key={label} className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</th>)}</tr></thead>
    <tbody className="divide-y divide-border">{accounts.map(a => <tr key={a.account_id} className="hover:bg-muted/25">
      <td className="px-4 py-4 text-sm font-semibold">{a.client_name}</td>
      <td className="px-4 py-4 text-xs">{a.sir_name}</td>
      <td className="px-4 py-4 text-xs">{a.atl_name}</td>
      <td className="px-4 py-4"><DueBadge value={a.next_delivery_due_date}/></td>
      <td className="px-4 py-4 text-right"><span className="text-xs text-muted-foreground">View only</span></td>
    </tr>)}</tbody>
  </table></div>
}

export function OperationsHubPage() {
  const [tab, setTab] = useState<Tab>('today')
  const [sheets, setSheets] = useState<OperationsSheet[]>([])
  const [verifications, setVerifications] = useState<OperationsVerificationFile[]>([])
  const [verificationError, setVerificationError] = useState<string | null>(null)
  const [verificationScanTruncated, setVerificationScanTruncated] = useState(false)
  const [accounts, setAccounts] = useState<OperationsAccount[]>([])
  const [directoryClients,setDirectoryClients] = useState<CampaignClient[]>([])
  const [directoryError,setDirectoryError] = useState<string|null>(null)
  const [summary, setSummary] = useState<OperationsSummary | null>(null)
  const [scanTruncated, setScanTruncated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [search, setSearch] = useState('')
  const [sir, setSir] = useState('')
  const [atl, setAtl] = useState('')
  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      // One source must not hide the other when a separate API becomes unavailable.
      // Canonical client directory is independent of the 42-row Cleaner delivery
      // tracker. Preserve the legacy delivery records without name matching.
      const [cleaned, verificationFiles, newClients] = await Promise.allSettled([
        fetchOperations(),fetchVerifications(),getCampaignClients()
      ])
      if (cleaned.status === 'fulfilled') {
        setSheets(cleaned.value.sheets)
        setAccounts(cleaned.value.accounts)
        setSummary(cleaned.value.summary); setScanTruncated(cleaned.value.scanTruncated)
        setError(null)
      } else setError(cleaned.reason instanceof Error ? cleaned.reason.message : 'Unable to load cleaned workbooks')
      if(newClients.status==='fulfilled'){
        setDirectoryClients(canonicalDirectory(newClients.value.clients))
        setDirectoryError(null)
      }else{
        setDirectoryClients([])
        setDirectoryError(newClients.reason instanceof Error?newClients.reason.message:'Central client directory unavailable')
      }
      if (verificationFiles.status === 'fulfilled') {
        setVerifications(verificationFiles.value.verifications)
        setVerificationScanTruncated(verificationFiles.value.scanTruncated)
        setVerificationError(null)
      } else setVerificationError(verificationFiles.reason instanceof Error ? verificationFiles.reason.message : 'Unable to load client verification files')
      setUpdatedAt(new Date())
    } finally { setLoading(false); setRefreshing(false) }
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
      (!sir || s.sir_name === sir) && (!atl || s.atl_name === atl))
  }, [tab,todayRows,sheets,search,sir,atl])
  const verificationRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return verifications.filter(v => !term || [v.client_name,v.original_filename,v.workbook_id,v.assigned_member_id,v.uploaded_by]
      .some(value => value.toLowerCase().includes(term)))
  }, [verifications,search])
  const filteredAccounts = useMemo(() => accounts.filter(a =>
    (!search || [a.client_name,a.sir_name,a.atl_name].some(v => v.toLowerCase().includes(search.toLowerCase().trim()))) &&
    (!sir || a.sir_name === sir) && (!atl || a.atl_name === atl)), [accounts,search,sir,atl])
  const filteredDirectory = useMemo(()=>directoryClients.filter(c=>
    (!search||[c.client_name,String(c.client_id),c.coe_name,c.atl_name].some(v=>v?.toLowerCase().includes(search.toLowerCase().trim()))) &&
    (!sir||c.coe_name===sir)&&(!atl||c.atl_name===atl)
  ),[directoryClients,search,sir,atl])
  const upcoming = useMemo(() => accounts.filter(a => ['overdue','today','soon'].includes(dueLevel(a.next_delivery_due_date,today)))
    .sort((a,b) => (a.next_delivery_due_date || '').localeCompare(b.next_delivery_due_date || '')), [accounts,today])
  function downloadCSV() {
    const blob = new Blob(['\ufeff',tab === 'verification' ? exportVerificationRows(verificationRows) : exportSheetRows(rows)],{type:'text/csv;charset=utf-8'})
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href=url; a.download=(tab === 'verification' ? 'lynx-client-verification-' : 'lynx-cleaned-workbooks-') + today + '.csv'; document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
  }
  return <div className="min-h-screen bg-background text-foreground">
    <main className="og-operations-main mx-auto w-full max-w-[1540px] px-4 pb-16 pt-8 sm:px-6 lg:px-10">
      <OgPageLead eyebrow="Core work / Delivery" title="Operations Hub" description="Campaign planning, tasks, cleaned workbooks, client verification and delivery schedules share one operational workspace." actions={<>
          <Link to="/Client360" className={softButton}><LayoutDashboard className="size-4"/>Verified Client 360 <ArrowRight className="size-4"/></Link>
          <Link to="/COOControl" className={softButton}><LayoutDashboard className="size-4"/>COO Operations Control <ArrowRight className="size-4"/></Link>
          <Link to="/RaceControl" className={softButton}><LayoutDashboard className="size-4"/>Championship Race Control <ArrowRight className="size-4"/></Link>
          {tab !== 'campaigns' && <button type="button" className={softButton} onClick={downloadCSV} disabled={tab === 'verification' ? !verificationRows.length : !rows.length}><Download className="size-4"/>Export CSV</button>}
          <button type="button" className={softButton} disabled={refreshing} onClick={() => {void reload(true)}}>
            <RefreshCw className={'size-4 ' + (refreshing ? 'animate-spin' : '')}/>Refresh
          </button>
</>}/>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
        <span className="flex items-center gap-2"><ShieldAlert className="size-4 shrink-0"/>Verified LYNX sign-in required. Only COE ATL, COE TL, SDR ATL and SDR TL may view this dashboard.</span>
        <span className="text-[10px] opacity-70">{updatedAt ? 'Last refreshed ' + updatedAt.toLocaleTimeString('en-IN') : 'Updates every 30 seconds'}</span>
      </div>
      {error && <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-300/50 bg-rose-50 p-4 text-rose-950 dark:bg-rose-950/20 dark:text-rose-200">
        <ShieldAlert className="mt-0.5 size-5 shrink-0"/>
        <div className="min-w-0"><p className="text-sm font-semibold">Operations data is not available</p><p className="mt-1 text-xs leading-5">{error}. The backend may still be disabled for this network. No data has been changed.</p></div>
      </div>}
      {verificationScanTruncated && <div className="mt-4 rounded-xl border border-amber-300/40 bg-amber-50/60 p-3 text-xs text-amber-900 dark:bg-amber-950/20 dark:text-amber-300">More than 2,000 verification files exist. The verification list may be incomplete.</div>}
      {scanTruncated && <div className="mt-4 rounded-xl border border-amber-300/40 bg-amber-50/60 p-3 text-xs text-amber-900 dark:bg-amber-950/20 dark:text-amber-300">More than 2,000 cleaned workbooks exist. Totals may be incomplete until server pagination is extended.</div>}
      <OgFocusLine aside={today}>Delivery overview</OgFocusLine>
      <OgMetricStrip label="Delivery overview">
        <Metric title="Cleaned today" value={summary?.cleaned_today ?? '—'} caption="Completed CHUCK workbooks · India time" icon={FileSpreadsheet}/>
        <Metric title="Leads today" value={summary?.total_leads_today ?? '—'} caption="Total rows from completed workbooks" icon={UsersRound}/>
        <Metric title="Cleaned workbooks" value={sheets.length} caption="All completed Cleaner workbook records" icon={Clock3}/>
        <Metric title="Verification files" value={verificationError ? '—' : verifications.length} caption="Uploaded through Slack / CHUCK" icon={CalendarClock}/>
      </OgMetricStrip>
      <OgFocusLine aside={loading?'Loading…':tab==='campaigns'?'Campaign Launcher':tab==='accounts'?filteredDirectory.length+' registry clients':tab==='verification'?verificationRows.length+' verification records':rows.length+' cleaned records'}>Delivery workspace</OgFocusLine>
      <OgToolbar label="Delivery views and filters">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Operations views" className="og-operations-tab">
          {([
            ['campaigns','Campaign launcher'],['today','Today'],['all','Cleaned workbooks'],['verification','Client verification'],['accounts','Accounts & due dates'],
          ] as const).map(([id,name]) =>
            <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab===id}>{name}</button>)}
        </nav>
        <span className="mb-2 hidden text-[11px] text-muted-foreground sm:inline">{loading ? 'Loading…' : tab === 'campaigns' ? 'Campaign Launcher' : tab === 'accounts' ? filteredDirectory.length + ' registry clients' : tab === 'verification' ? verificationRows.length + ' verification records' : rows.length + ' cleaned records'}</span>
      </div>
      <div className="og-operations-filter-row">
        <div className="relative min-w-[190px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search client or workbook…"
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-9 text-xs outline-none focus:border-foreground/40"/>
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="size-4"/></button>}
        </div>
        {tab !== 'verification' && tab !== 'campaigns' && <div className="min-w-[125px] flex-1 sm:max-w-[220px]"><select className={selectStyle} aria-label="Filter SIR" value={sir} onChange={e => setSir(e.target.value)}><option value="">All SIRs</option>{sirOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></div>}
        {tab !== 'verification' && tab !== 'campaigns' && <div className="min-w-[125px] flex-1 sm:max-w-[220px]"><select className={selectStyle} aria-label="Filter ATL" value={atl} onChange={e => setAtl(e.target.value)}><option value="">All ATLs</option>{atlOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></div>}
        {(search || (tab !== 'verification' && (sir || atl))) && <button type="button" className={softButton} onClick={()=>{setSearch('');setSir('');setAtl('')}}>Reset filters</button>}
      </div>
      </OgToolbar>
      {tab === 'campaigns' && <CampaignLauncher search={search}/>}
      {tab === 'today' && loading && <div role="status" className="og-core-card mt-5 flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading delivery overview…</div>}
      {tab === 'today' && !loading && !error && <div className="og-delivery-grid mt-6 grid gap-4">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <SectionHeader title="Today's cleaned sheets" description="Completed by CHUCK today, ready for manual follow-up">
            <button type="button" onClick={() => setTab('all')} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">View all <ArrowRight className="size-3.5"/></button>
          </SectionHeader>
          <div className="divide-y divide-border">{rows.slice(0,10).map(s => <div key={s.workbook_id} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-muted/40 disabled:cursor-default sm:px-5">
            <div className="rounded-xl bg-muted/60 p-2"><FileSpreadsheet className="size-4 text-muted-foreground"/></div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{s.client_name || 'Unmapped client'} <span className="font-normal text-muted-foreground">· {s.campaign || s.workbook_name}</span></p>
              <p className="mt-1 text-[11px] text-muted-foreground">{s.total_leads.toLocaleString('en-IN')} leads · {s.sir_name || 'Unassigned'} / {s.atl_name || 'Unassigned'}</p></div>
            <span className="text-[11px] text-muted-foreground">{displayDate(s.processed_at, true)}</span></div>)}
            {!rows.length && <p className="px-5 py-10 text-center text-sm text-muted-foreground">No completed sheets today under the current filters.</p>}
          </div>
        </section>
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <SectionHeader title="Upcoming client deliveries" description="Next seven days and overdue"/>
            <div className="divide-y divide-border">
              {upcoming.slice(0,7).map(a => <div key={a.account_id} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-muted/40">
                <div className="min-w-0"><p className="truncate text-xs font-semibold">{a.client_name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{a.sir_name}</p></div><DueBadge value={a.next_delivery_due_date}/></div>)}
              {!upcoming.length && <p className="p-6 text-xs text-muted-foreground">No due dates in the next seven days or overdue in the returned records.</p>}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <SectionHeader title="Client verification uploads" description="Latest workbooks sent through CHUCK's Slack command">
              <button type="button" onClick={() => setTab('verification')} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">View all <ArrowRight className="size-3.5"/></button>
            </SectionHeader>
            <div className="divide-y divide-border">
              {verifications.slice(0,6).map(v => <div key={v.workbook_id} className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{v.client_name}</p>
                  <p className="mt-1 truncate text-[10px] text-muted-foreground" title={v.original_filename}>{v.original_filename}</p>
                </div>
                <Pill tone={v.sent_at_utc ? 'blue' : 'amber'}>{verificationFileLabel(v)}</Pill>
              </div>)}
              {verificationError && <p role="alert" className="p-5 text-xs text-rose-700 dark:text-rose-300">Verification files could not be loaded: {verificationError}</p>}
              {!verificationError && !verifications.length && <p className="p-6 text-xs text-muted-foreground">No verification uploads recorded yet.</p>}
            </div>
          </div>
        </section>
      </div>}
      {tab === 'all' && <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeader title="All cleaned workbooks" description="Only COMPLETED records from coe_workbooks. Entries are not duplicated.">
          <span className="text-xs text-muted-foreground">{rows.length} results</span>
        </SectionHeader>
        {loading && <div className="flex items-center justify-center gap-2 p-12 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading workbooks…</div>}
        {!loading && !error && <SheetTable rows={rows}/>}
      </section>}
      {tab === 'verification' && <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeader title="Client verification workbooks" description="Independent records from ops_client_verification_files, uploaded through Slack / CHUCK.">
          <span className="text-xs text-muted-foreground">{verificationRows.length} results</span>
        </SectionHeader>
        {loading && <div className="flex items-center justify-center gap-2 p-12 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading verification files…</div>}
        {!loading && verificationError && <div role="alert" className="p-6 text-sm text-rose-700 dark:text-rose-300">Client verification files are currently unavailable: {verificationError}. Cleaned workbooks remain available in their separate tab.</div>}
        {!loading && !verificationError && <VerificationTable rows={verificationRows}/>}
      </section>}
      {tab === 'accounts' && <div className="mt-6 space-y-4">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <SectionHeader title="Central client directory" description="Active clients from client_registry. Employees see only verified assigned scope; no separate Ops enrollment table.">
            <span className="text-xs text-muted-foreground">{filteredDirectory.length} accessible clients</span>
          </SectionHeader>
          {loading&&<p className="p-6 text-xs text-muted-foreground">Loading client registry…</p>}
          {!loading&&directoryError&&<p role="alert" className="p-5 text-xs text-rose-700">Central directory unavailable: {directoryError}</p>}
          {!loading&&!directoryError&&<CentralClientTable clients={filteredDirectory}/>}
        </section>
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <SectionHeader title="Existing delivery schedule" description="Original Cleaner/Ops account mapping retained separately for historical dates and workbook continuity; not a second client registry.">
            <span className="text-xs text-muted-foreground">{filteredAccounts.length} delivery records</span>
          </SectionHeader>
          {loading&&<p className="p-6 text-xs text-muted-foreground">Loading delivery records…</p>}
          {!loading&&!error&&<AccountTable accounts={filteredAccounts}/>}
        </section>
      </div>}
      {!loading && !error && <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground"><CheckCircle2 className="size-3.5 text-emerald-600"/>Cleaned workbooks come from coe_workbooks; client verification uploads come independently from ops_client_verification_files. No workbook IDs are matched.</div>}
    </main>
  </div>
}
