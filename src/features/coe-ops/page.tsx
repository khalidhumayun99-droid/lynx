import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/page-header'

type SdrStatus = 'NOT_SHARED' | 'SHARED'
type VerificationStatus = 'NOT_SENT' | 'SENT' | 'REPLIED'

type Sheet = {
  id: string
  name: string
  client: string
  campaign: string
  year: string
  month: string
  week: string
  processed: string
  rows: number
  leads: number
  sdr: SdrStatus
  sdrWith: string
  sdrSharedAt: string
  verify: VerificationStatus
  sentAt: string
  repliedAt: string
  nextSharingAt: string
  focus: string
  priority: string
  notes: string
  version: number
  updated_at?: string
}

type Editable = Pick<Sheet,
  | 'sdr' | 'sdrWith' | 'sdrSharedAt' | 'verify' | 'sentAt'
  | 'repliedAt' | 'nextSharingAt' | 'focus' | 'priority' | 'notes'
>

const FIELD_LIST: { key: keyof Editable; label: string; kind: 'date' | 'text' | 'textarea' }[] = [
  { key: 'sdrWith', label: 'Shared with SDRs / team', kind: 'text' },
  { key: 'sdrSharedAt', label: 'SDR sharing date', kind: 'date' },
  { key: 'sentAt', label: 'Date shared with client', kind: 'date' },
  { key: 'repliedAt', label: 'Client response date', kind: 'date' },
  { key: 'nextSharingAt', label: 'Next sharing date', kind: 'date' },
  { key: 'focus', label: 'Sheet / campaign focus', kind: 'text' },
  { key: 'priority', label: 'High-priority prospecting changes', kind: 'textarea' },
  { key: 'notes', label: 'Manager notes', kind: 'textarea' },
]

const ALL_EDITABLE: (keyof Editable)[] = [
  'sdr', 'sdrWith', 'sdrSharedAt', 'verify', 'sentAt',
  'repliedAt', 'nextSharingAt', 'focus', 'priority', 'notes',
]

const EXPORT_FIELDS: (keyof Sheet)[] = [
  'id', 'name', 'client', 'year', 'month', 'week', 'campaign',
  'processed', 'rows', 'leads', 'sdr', 'sdrWith', 'sdrSharedAt',
  'verify', 'sentAt', 'repliedAt', 'nextSharingAt', 'focus', 'priority', 'notes',
]

const inputStyle = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40'
const buttonStyle = 'rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50'
const secondaryStyle = 'rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50'

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed. Please retry.'
}

async function apiRequest<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch('/api/coe-ops' + path, {
    method,
    credentials: 'same-origin',
    headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    cache: 'no-store',
  })
  let result: { error?: string } & Record<string, unknown>
  try { result = await response.json() as typeof result }
  catch { throw new Error('COE OPS returned an invalid response.') }
  if (!response.ok) throw new Error(result.error || 'HTTP ' + response.status)
  return result as T
}

function toEditable(sheet: Sheet): Editable {
  const edited = {} as Editable
  for (const field of ALL_EDITABLE) {
    // These fields are all strings in the existing Worker API.
    Object.assign(edited, { [field]: sheet[field] || '' })
  }
  return edited
}

function download(name: string, data: string, type: string) {
  const objectUrl = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 3000)
}

function csvCell(value: unknown): string {
  let safe = String(value ?? '')
  // Prevent spreadsheet applications interpreting untrusted sheet names or notes as formulas.
  if (/^[=+\-@\t\r]/.test(safe)) safe = "'" + safe
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function CoeOpsPage() {
  const [connected, setConnected] = useState(false)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [message, setMessage] = useState('Loading your COE OPS sheets…')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState<Sheet | null>(null)
  const [draft, setDraft] = useState<Editable | null>(null)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newLeads, setNewLeads] = useState('0')
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10))
  const importInput = useRef<HTMLInputElement>(null)

  async function load() {
    setBusy(true)
    try {
      const result = await apiRequest<{ records: Sheet[] }>('/sheets')
      setSheets(result.records || [])
      setConnected(true)
      setError(false)
      setMessage('Connected. ' + (result.records || []).length + ' sheets loaded from Cloudflare.')
    } catch (cause) {
      setConnected(false)
      setSheets([])
      setError(true)
      setMessage(describeError(cause))
    } finally { setBusy(false) }
  }

  useEffect(() => {
    document.title = 'COE OPS — LYNX'
    void load()
    return () => { document.title = 'LYNX' }
    // Load once per mounted page; refresh button reloads on demand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function saveSheet(sheet: Sheet, changes: Partial<Editable>): Promise<boolean> {
    if (!connected) return false
    setBusy(true)
    try {
      const result = await apiRequest<{ record: Sheet }>(
        '/api/sheets/' + encodeURIComponent(sheet.id),
        'PUT',
        { version: sheet.version, ...changes },
      )
      setSheets(previous => previous.map(item => item.id === sheet.id ? result.record : item))
      setMessage('Saved to the shared database.')
      setError(false)
      return true
    } catch (cause) {
      const text = describeError(cause)
      setMessage('NOT SAVED: ' + text)
      setError(true)
      if (/someone else updated/i.test(text)) {
        const result = await apiRequest<{ records: Sheet[] }>('//api/sheets').catch(() => null)
        if (result) setSheets(result.records || [])
      }
      return false
    } finally {
      setBusy(false)
    }
  }

  function openDetails(sheet: Sheet) {
    setEditing(sheet)
    setDraft(toEditable(sheet))
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || !draft) return
    if (await saveSheet(editing, draft)) {
      setEditing(null)
      setDraft(null)
    }
  }

  async function addSheet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!connected) return
    setBusy(true)
    try {
      const leads = Number(newLeads)
      if (!Number.isSafeInteger(leads) || leads < 0) throw new Error('Enter a valid nonnegative lead count.')
      await apiRequest('/sheets', 'POST', {
        name: newName.trim(),
        leads,
        rows: leads,
        processed: newDate + 'T00:00:00Z',
      })
      const response = await apiRequest<{ records: Sheet[] }>('//api/sheets')
      setSheets(response.records || [])
      setAdding(false)
      setNewName('')
      setNewLeads('0')
      setMessage('Sheet added and saved to Cloudflare.')
      setError(false)
    } catch (cause) {
      setMessage('NOT SAVED: ' + describeError(cause))
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  async function importBackup(file: File | undefined) {
    if (!file || !connected) return
    setBusy(true)
    try {
      const payload: unknown = JSON.parse(await file.text())
      if (!payload || typeof payload !== 'object' || !('records' in payload) || !Array.isArray(payload.records) || payload.records.length > 500) {
        throw new Error('Select a JSON backup containing up to 500 records.')
      }
      if (!window.confirm('Import ' + payload.records.length + ' sheets? Existing workbook IDs will not be overwritten.')) return
      const result = await apiRequest<{ inserted: number; skipped: number }>('/import', 'POST', { records: payload.records })
      const response = await apiRequest<{ records: Sheet[] }>('//api/sheets')
      setSheets(response.records || [])
      setMessage('Imported ' + result.inserted + ' sheets; ' + result.skipped + ' already existed.')
      setError(false)
    } catch (cause) {
      setMessage('Import failed: ' + describeError(cause))
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return sheets.filter(sheet => {
      const matchesText = [sheet.name, sheet.client, sheet.campaign].join(' ').toLowerCase().includes(query)
      const matchesFilter =
        filter === 'all' ||
        (filter === 'pending-sdr' && sheet.sdr !== 'SHARED') ||
        (filter === 'shared' && sheet.sdr === 'SHARED') ||
        (filter === 'verification-pending' && sheet.verify === 'SENT') ||
        (filter === 'replied' && sheet.verify === 'REPLIED')
      return matchesText && matchesFilter
    })
  }, [sheets, search, filter])

  const totalLeads = sheets.reduce((sum, sheet) => sum + Number(sheet.leads || 0), 0)
  const shared = sheets.filter(sheet => sheet.sdr === 'SHARED').length
  const pending = sheets.filter(sheet => sheet.verify === 'SENT').length

  return (
    <>
      <PageHeader section="SIR" title="COE OPS" />
      <main className="mx-auto max-w-[1500px] space-y-5 p-4 pb-20 md:p-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">COE OPS</h1>
          <p className="mt-1 text-sm text-muted-foreground">Shared sheet operations, client verification and SDR handoffs</p>
        </div>

        <section className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-medium">Shared Cloudflare operations</div>
            <button className={secondaryStyle} disabled={busy} onClick={() => void load()}>{busy ? 'Loading…' : 'Refresh'}</button>
          </div>
          <p role="status" className={'mt-2 text-sm ' + (error ? 'text-destructive' : connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground')}>{message}</p>
          {error && <p className="mt-1 text-xs text-muted-foreground">If you are a team member, ask your administrator to grant COE OPS access. No API key is required.</p>}
        </section>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Sheets cleaned', sheets.length],
            ['New contacts', totalLeads.toLocaleString()],
            ['Shared with SDRs', shared],
            ['Client replies pending', pending],
          ].map(([label, value]) => (
            <div className="rounded-xl border bg-card p-4" key={label}>
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{connected ? value : '—'}</div>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            <input className={inputStyle + ' max-w-xs flex-1'} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search client, campaign or file" aria-label="Search sheets" />
            <select className={inputStyle + ' max-w-[220px]'} value={filter} onChange={event => setFilter(event.target.value)} aria-label="Sheet filter">
              <option value="all">All sheets</option>
              <option value="pending-sdr">Not shared with SDRs</option>
              <option value="shared">Shared with SDRs</option>
              <option value="verification-pending">Awaiting client reply</option>
              <option value="replied">Client replied</option>
            </select>
            <button className={buttonStyle} disabled={busy || !connected} onClick={() => setAdding(true)}>+ Add sheet manually</button>
            <button className={secondaryStyle} disabled={!connected || busy} onClick={() => download('coe-ops-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ format: 'lynx-coe-ops-cloud-v1', exportedAt: new Date().toISOString(), records: sheets }, null, 2), 'application/json')}>JSON backup</button>
            <button className={secondaryStyle} disabled={!connected || busy} onClick={() => importInput.current?.click()}>Import JSON</button>
            <input ref={importInput} type="file" accept=".json,application/json" className="hidden" aria-label="Import JSON backup" onChange={event => { void importBackup(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
            <button className={secondaryStyle} disabled={!connected || busy} onClick={() => download('coe-ops-sheets.csv', [EXPORT_FIELDS.join(','), ...sheets.map(row => EXPORT_FIELDS.map(field => csvCell(row[field])).join(','))].join('\r\n'), 'text/csv;charset=utf-8')}>Export CSV</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>{['Client / sheet', 'Campaign', 'Cleaned', 'New contacts', 'SDR sharing', 'Client verification', 'Shared with client', 'Next sharing', 'Details'].map(label => <th className="p-3 font-medium" key={label}>{label}</th>)}</tr>
              </thead>
              <tbody>
                {!connected && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">Employee access required to load the shared database.</td></tr>}
                {connected && visible.length === 0 && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">No matching sheets. Add a sheet to begin.</td></tr>}
                {connected && visible.map(sheet => (
                  <tr key={sheet.id} className="border-t align-middle">
                    <td className="p-3"><div className="font-medium">{sheet.client}</div><div className="mt-1 max-w-[230px] break-words text-muted-foreground" title={sheet.name}>{sheet.month} {sheet.year} · Week {sheet.week}</div></td>
                    <td className="p-3">{sheet.campaign}</td>
                    <td className="p-3 whitespace-nowrap">{String(sheet.processed || '').slice(0, 10)}</td>
                    <td className="p-3"><div className="font-semibold">{Number(sheet.leads || 0).toLocaleString()}</div><div className="text-muted-foreground">{Number(sheet.rows || 0)} total rows</div></td>
                    <td className="p-3">
                      <select className={inputStyle} value={sheet.sdr} disabled={busy} aria-label={'SDR sharing for ' + sheet.client} onChange={event => void saveSheet(sheet, { sdr: event.target.value as SdrStatus })}>
                        <option value="NOT_SHARED">Not shared</option><option value="SHARED">Shared</option>
                      </select>
                    </td>
                    <td className="p-3">
                      <select className={inputStyle} value={sheet.verify} disabled={busy} aria-label={'Client verification for ' + sheet.client} onChange={event => void saveSheet(sheet, { verify: event.target.value as VerificationStatus })}>
                        <option value="NOT_SENT">Not sent</option><option value="SENT">Sent</option><option value="REPLIED">Replied</option>
                      </select>
                    </td>
                    <td className="p-3 whitespace-nowrap">{sheet.sentAt || '—'}</td>
                    <td className="p-3 whitespace-nowrap">{sheet.nextSharingAt || '—'}</td>
                    <td className="p-3"><button className={secondaryStyle} disabled={busy} onClick={() => openDetails(sheet)}>Edit details</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p className="text-xs text-muted-foreground">SDR sharing and client verification are independent. Click Refresh to see edits made from another computer. For now new sheets are entered manually.</p>
      </main>

      {editing && draft && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3">
          <form role="dialog" aria-modal="true" aria-label="Edit sheet details" onSubmit={event => void saveDetails(event)} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
            <h2 className="text-lg font-semibold">Edit sheet details</h2>
            <p className="mt-1 break-all text-xs text-muted-foreground">{editing.name}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-muted-foreground">SDR sharing
                <select className={inputStyle + ' mt-1'} value={draft.sdr} onChange={event => setDraft({ ...draft, sdr: event.target.value as SdrStatus })}>
                  <option value="NOT_SHARED">Not shared</option><option value="SHARED">Shared</option>
                </select>
              </label>
              <label className="text-xs text-muted-foreground">Client verification
                <select className={inputStyle + ' mt-1'} value={draft.verify} onChange={event => setDraft({ ...draft, verify: event.target.value as VerificationStatus })}>
                  <option value="NOT_SENT">Not sent</option><option value="SENT">Sent</option><option value="REPLIED">Replied</option>
                </select>
              </label>
              {FIELD_LIST.map(field => (
                <label key={field.key} className={'text-xs text-muted-foreground ' + (field.kind === 'textarea' ? 'sm:col-span-2' : '')}>
                  {field.label}
                  {field.kind === 'textarea'
                    ? <textarea className={inputStyle + ' mt-1'} rows={3} value={draft[field.key]} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />
                    : <input className={inputStyle + ' mt-1'} type={field.kind} value={draft[field.key]} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />}
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={secondaryStyle} disabled={busy} onClick={() => { setEditing(null); setDraft(null) }}>Cancel</button>
              <button type="submit" className={buttonStyle} disabled={busy}>{busy ? 'Saving…' : 'Save to Cloudflare'}</button>
            </div>
          </form>
        </div>
      )}

      {adding && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3">
          <form role="dialog" aria-modal="true" aria-label="Add new sheet" onSubmit={event => void addSheet(event)} className="w-full max-w-lg rounded-xl border bg-card p-5 shadow-xl">
            <h2 className="text-lg font-semibold">Add cleaned sheet</h2>
            <p className="mt-1 text-xs text-muted-foreground">Use CLIENT_YEAR_MONTH_WEEK_CAMPAIGN.csv — the client and campaign are extracted automatically.</p>
            <div className="mt-4 space-y-3">
              <label className="block text-xs text-muted-foreground">Workbook filename<input className={inputStyle + ' mt-1'} required value={newName} onChange={event => setNewName(event.target.value)} placeholder="ACRO_2026_DECEMBER_4_AUTOMOTIVE.csv" /></label>
              <label className="block text-xs text-muted-foreground">New contacts<input className={inputStyle + ' mt-1'} required type="number" min="0" value={newLeads} onChange={event => setNewLeads(event.target.value)} /></label>
              <label className="block text-xs text-muted-foreground">Cleaning date<input className={inputStyle + ' mt-1'} required type="date" value={newDate} onChange={event => setNewDate(event.target.value)} /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={secondaryStyle} disabled={busy} onClick={() => setAdding(false)}>Cancel</button>
              <button type="submit" className={buttonStyle} disabled={busy}>{busy ? 'Saving…' : 'Add and save'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
