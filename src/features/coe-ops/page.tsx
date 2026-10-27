import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/page-header'

const DEFAULT_API_URL = 'https://coe-ops-api.injindiaops.workers.dev'
const URL_STORAGE_KEY = 'lynx-coe-ops-api-url'
const TAB_KEY = 'lynx-coe-ops-tab-access-key-v2'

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

type Connection = { url: string; key: string }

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

function readStorage(storage: Storage, key: string): string {
  try { return storage.getItem(key) || '' } catch { return '' }
}

function validOrigin(value: string): string {
  let parsed: URL
  try { parsed = new URL(value.trim()) } catch { throw new Error('Enter a valid HTTPS Worker URL.') }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.pathname !== '/' && parsed.pathname !== '') || parsed.search || parsed.hash) {
    throw new Error('Enter only the full HTTPS Worker URL, without /api/sheets or other paths.')
  }
  return parsed.origin
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed. Please retry.'
}

async function apiRequest<T>(connection: Connection, path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch(connection.url + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + connection.key,
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    cache: 'no-store',
  })
  let result: { error?: string } & Record<string, unknown>
  try {
    result = await response.json() as typeof result
  } catch {
    throw new Error('The Worker returned an invalid response. Check its URL and connection.')
  }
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
  const [url, setUrl] = useState(() => readStorage(localStorage, URL_STORAGE_KEY) || DEFAULT_API_URL)
  const [enteredKey, setEnteredKey] = useState('')
  const [connection, setConnection] = useState<Connection | null>(null)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [message, setMessage] = useState('Connect to load the COE OPS sheets saved in Cloudflare.')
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

  async function load(key: string, rawUrl: string) {
    setBusy(true)
    try {
      if (!key) throw new Error('Enter your team access key.')
      const nextConnection = { url: validOrigin(rawUrl), key }
      const result = await apiRequest<{ records: Sheet[] }>(nextConnection, '/api/sheets')
      setConnection(nextConnection)
      setSheets(result.records || [])
      setError(false)
      setMessage('Connected. ' + (result.records || []).length + ' sheets loaded from the shared Cloudflare database.')
      setEnteredKey('')
      try {
        sessionStorage.setItem(TAB_KEY, key)
        localStorage.setItem(URL_STORAGE_KEY, nextConnection.url)
      } catch { /* storage may be disabled; server records remain safe */ }
    } catch (cause) {
      const text = describeError(cause)
      setError(true)
      setMessage(text)
      setConnection(null)
      setSheets([])
      if (/unauthorized|api key/i.test(text)) {
        try { sessionStorage.removeItem(TAB_KEY) } catch { /* ignore */ }
      }
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    document.title = 'COE OPS — LYNX'
    const saved = readStorage(sessionStorage, TAB_KEY)
    if (saved) void load(saved, url)
    return () => { document.title = 'LYNX' }
    // Restore only when the page mounts; normal refreshes use the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function disconnect() {
    try { sessionStorage.removeItem(TAB_KEY) } catch { /* ignore */ }
    setConnection(null)
    setSheets([])
    setEnteredKey('')
    setMessage('Disconnected from this tab. Saved sheets remain in Cloudflare D1.')
    setError(false)
  }

  async function saveSheet(sheet: Sheet, changes: Partial<Editable>): Promise<boolean> {
    if (!connection) return false
    setBusy(true)
    try {
      const result = await apiRequest<{ record: Sheet }>(
        connection,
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
        const result = await apiRequest<{ records: Sheet[] }>(connection, '/api/sheets').catch(() => null)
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
    if (!connection) return
    setBusy(true)
    try {
      const leads = Number(newLeads)
      if (!Number.isSafeInteger(leads) || leads < 0) throw new Error('Enter a valid nonnegative lead count.')
      await apiRequest(connection, '/api/sheets', 'POST', {
        name: newName.trim(),
        leads,
        rows: leads,
        processed: newDate + 'T00:00:00Z',
      })
      const response = await apiRequest<{ records: Sheet[] }>(connection, '/api/sheets')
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
    if (!file || !connection) return
    setBusy(true)
    try {
      const payload: unknown = JSON.parse(await file.text())
      if (!payload || typeof payload !== 'object' || !('records' in payload) || !Array.isArray(payload.records) || payload.records.length > 500) {
        throw new Error('Select a JSON backup containing up to 500 records.')
      }
      if (!window.confirm('Import ' + payload.records.length + ' sheets? Existing workbook IDs will not be overwritten.')) return
      const result = await apiRequest<{ inserted: number; skipped: number }>(connection, '/api/import', 'POST', { records: payload.records })
      const response = await apiRequest<{ records: Sheet[] }>(connection, '/api/sheets')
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
          <div className="mb-3 text-sm font-medium">Cloudflare connection</div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-[260px] flex-[2] text-xs text-muted-foreground">
              Worker URL
              <input className={inputStyle + ' mt-1'} value={url} onChange={event => setUrl(event.target.value)} aria-label="COE OPS Worker URL" />
            </label>
            <label className="min-w-[200px] flex-1 text-xs text-muted-foreground">
              Team access key
              <input className={inputStyle + ' mt-1'} type="password" autoComplete="off" value={enteredKey} placeholder={connection ? 'Key active for this tab' : 'Enter team key'} onChange={event => setEnteredKey(event.target.value)} />
            </label>
            <button className={buttonStyle} disabled={busy} onClick={() => void load(enteredKey || connection?.key || readStorage(sessionStorage, TAB_KEY), url)}>
              {busy ? 'Working…' : 'Connect / refresh'}
            </button>
            {connection && <button className={secondaryStyle} onClick={disconnect} disabled={busy}>Disconnect</button>}
          </div>
          <p role="status" className={'mt-3 text-sm ' + (error ? 'text-destructive' : connection ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground')}>{message}</p>
          <p className="mt-2 text-xs text-muted-foreground">The API key is never committed to GitHub. The test connection remains available only in this browser tab, including refreshes.</p>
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
              <div className="mt-2 text-2xl font-semibold tabular-nums">{connection ? value : '—'}</div>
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
            <button className={buttonStyle} disabled={busy || !connection} onClick={() => setAdding(true)}>+ Add sheet manually</button>
            <button className={secondaryStyle} disabled={!connection || busy} onClick={() => download('coe-ops-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ format: 'lynx-coe-ops-cloud-v1', exportedAt: new Date().toISOString(), records: sheets }, null, 2), 'application/json')}>JSON backup</button>
            <button className={secondaryStyle} disabled={!connection || busy} onClick={() => importInput.current?.click()}>Import JSON</button>
            <input ref={importInput} type="file" accept=".json,application/json" className="hidden" aria-label="Import JSON backup" onChange={event => { void importBackup(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
            <button className={secondaryStyle} disabled={!connection || busy} onClick={() => download('coe-ops-sheets.csv', [EXPORT_FIELDS.join(','), ...sheets.map(row => EXPORT_FIELDS.map(field => csvCell(row[field])).join(','))].join('\r\n'), 'text/csv;charset=utf-8')}>Export CSV</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>{['Client / sheet', 'Campaign', 'Cleaned', 'New contacts', 'SDR sharing', 'Client verification', 'Shared with client', 'Next sharing', 'Details'].map(label => <th className="p-3 font-medium" key={label}>{label}</th>)}</tr>
              </thead>
              <tbody>
                {!connection && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">Connect with your team key to see the shared database.</td></tr>}
                {connection && visible.length === 0 && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">No matching sheets. Add a sheet to begin.</td></tr>}
                {connection && visible.map(sheet => (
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
        <p className="text-xs text-muted-foreground">SDR sharing and client verification are independent. Refresh to see edits made from another computer. For now new sheets are entered manually.</p>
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
