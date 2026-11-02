import { useState } from 'react'
import { CalendarDays, Check, X } from 'lucide-react'
import {
  displayDate, patchAccount, patchSheet, SHARING_OPTIONS, VERIFICATION_OPTIONS,
  type OperationsAccount, type OperationsSheet, type SheetDraft, type AccountDraft,
} from './api'

const inputClass = 'mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-foreground/40 focus:ring-2 focus:ring-ring/20'
const labelClass = 'block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground'
const emptyToNull = (v: string) => v.trim() || null

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className={labelClass}>{label}</span>{children}</label>
}
function EditorFrame({ title, subtitle, saving, error, onClose, onSave, children }: {
  title: string; subtitle: string; saving: boolean; error: string | null
  onClose: () => void; onSave: () => void; children: React.ReactNode
}) {
  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation">
    <div className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:max-h-[90dvh] sm:rounded-3xl" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close editor" className="rounded-full border border-border p-2 transition hover:bg-muted"><X className="size-4"/></button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      <div className="border-t border-border bg-card px-5 py-4 sm:px-6">
        {error && <p role="alert" className="mb-3 rounded-lg border border-rose-300/40 bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/25 dark:text-rose-300">{error}</p>}
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted">Cancel</button>
          <button type="button" disabled={saving} onClick={onSave} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            <Check className="size-4"/>{saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  </div>
}

export function SheetEditor({ sheet, onClose, onSaved }: {
  sheet: OperationsSheet; onClose: () => void; onSaved: () => Promise<void>
}) {
  const [draft, setDraft] = useState<SheetDraft>({
    sdr_sharing_status: sheet.sdr_sharing_status,
    sdr_shared_date: sheet.sdr_shared_date,
    client_verification_status: sheet.client_verification_status,
    client_shared_date: sheet.client_shared_date,
    client_response_date: sheet.client_response_date,
    client_followup_due_date: sheet.client_followup_due_date,
    campaign_focus: sheet.campaign_focus,
    priority_notes: sheet.priority_notes,
    manager_notes: sheet.manager_notes,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof SheetDraft>(key: K, value: SheetDraft[K]) =>
    setDraft(current => ({ ...current, [key]: value }))
  async function save() {
    setSaving(true); setError(null)
    try {
      await patchSheet(sheet.workbook_id, sheet.record_version, draft)
      await onSaved()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save changes')
    } finally { setSaving(false) }
  }
  return <EditorFrame title={sheet.client_name ?? 'Unmatched workbook'} subtitle={sheet.workbook_name}
    onClose={onClose} onSave={() => { void save() }} saving={saving} error={error}>
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <p className="text-xs font-semibold text-foreground">Workbook information · automatically captured</p>
      <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
        <div><p className="text-xs text-muted-foreground">Total number of leads</p><p className="mt-1 font-semibold tabular-nums">{sheet.total_leads.toLocaleString('en-IN')}</p></div>
        <div><p className="text-xs text-muted-foreground">Cleaned</p><p className="mt-1 font-semibold">{displayDate(sheet.processed_at, true)}</p></div>
        <div><p className="text-xs text-muted-foreground">SIR</p><p className="mt-1 font-medium">{sheet.sir_name ?? 'Unmapped'}</p></div>
        <div><p className="text-xs text-muted-foreground">ATL SDR</p><p className="mt-1 font-medium">{sheet.atl_name ?? 'Unmapped'}</p></div>
      </div>
    </div>
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">SDR sharing</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Shared with ATL">
          <select className={inputClass} value={draft.sdr_sharing_status ?? ''}
            onChange={e => {
              const v = e.target.value as SheetDraft['sdr_sharing_status'] | ''
              setDraft(cur => ({ ...cur, sdr_sharing_status: v || null, sdr_shared_date: v === 'SHARED' ? cur.sdr_shared_date : null }))
            }}>
            <option value="">Unrecorded</option>
            {SHARING_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </Field>
        <Field label="Date shared with ATL">
          <input className={inputClass} type="date" disabled={draft.sdr_sharing_status !== 'SHARED'}
            value={draft.sdr_shared_date ?? ''} onChange={e => set('sdr_shared_date', emptyToNull(e.target.value))}/>
        </Field>
      </div>
    </div>
    <div className="space-y-3 border-t border-border pt-5">
      <h3 className="text-sm font-semibold">Client verification</h3>
      <Field label="Verification status">
        <select className={inputClass} value={draft.client_verification_status ?? ''}
          onChange={e => set('client_verification_status', e.target.value as SheetDraft['client_verification_status'] || null)}>
          <option value="">Unrecorded</option>
          {VERIFICATION_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sent to client"><input className={inputClass} type="date" value={draft.client_shared_date ?? ''} onChange={e => set('client_shared_date', emptyToNull(e.target.value))}/></Field>
        <Field label="Client replied"><input className={inputClass} type="date" value={draft.client_response_date ?? ''} onChange={e => set('client_response_date', emptyToNull(e.target.value))}/></Field>
      </div>
      <Field label="Client follow-up due">
        <div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-4 size-4 text-muted-foreground"/>
          <input className={inputClass + ' pl-10'} type="date" value={draft.client_followup_due_date ?? ''} onChange={e => set('client_followup_due_date', emptyToNull(e.target.value))}/>
        </div>
      </Field>
    </div>
    <div className="space-y-3 border-t border-border pt-5">
      <h3 className="text-sm font-semibold">Operational notes</h3>
      {([['campaign_focus','Campaign focus'],['priority_notes','Priority changes'],['manager_notes','Manager notes']] as const).map(([key,label]) =>
        <Field key={key} label={label}>
          <textarea className={inputClass + ' min-h-20 resize-y'} maxLength={2000} value={draft[key] ?? ''} onChange={e => set(key, emptyToNull(e.target.value))}/>
        </Field>)}
    </div>
    <p className="rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">These statuses are entered manually. Cleaning completion does not automatically mark a sheet as shared or client-approved. Changes are saved centrally for everyone using the pilot.</p>
  </EditorFrame>
}

export function AccountEditor({ account, onClose, onSaved }: {
  account: OperationsAccount; onClose: () => void; onSaved: () => Promise<void>
}) {
  const [draft, setDraft] = useState<AccountDraft>({
    next_delivery_due_date: account.next_delivery_due_date,
    delivery_schedule_note: account.delivery_schedule_note,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    setSaving(true); setError(null)
    try {
      await patchAccount(account.account_id, account.record_version, draft)
      await onSaved(); onClose()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save changes') }
    finally { setSaving(false) }
  }
  return <EditorFrame title={account.client_name + ' · Next delivery'} subtitle={'SIR: ' + account.sir_name + ' · ATL: ' + account.atl_name}
    saving={saving} error={error} onClose={onClose} onSave={() => { void save() }}>
    <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <p className="text-xs font-medium text-muted-foreground">Upcoming client delivery</p>
      <p className="mt-1 font-semibold">{displayDate(account.next_delivery_due_date)}</p>
    </div>
    <Field label="Next delivery due date">
      <input className={inputClass} type="date" value={draft.next_delivery_due_date ?? ''} onChange={e => setDraft(current => ({...current,next_delivery_due_date:emptyToNull(e.target.value)}))}/>
    </Field>
    <Field label="Delivery notes">
      <textarea className={inputClass + ' min-h-28 resize-y'} maxLength={2000} value={draft.delivery_schedule_note ?? ''}
        placeholder="e.g. Weekly Friday delivery; confirm targeting changes"
        onChange={e => setDraft(current => ({...current,delivery_schedule_note:emptyToNull(e.target.value)}))}/>
    </Field>
    <p className="text-xs leading-5 text-muted-foreground">This is the next planned delivery for the account, not the date an existing cleaned workbook was shared. Keep client follow-up dates on each workbook.</p>
  </EditorFrame>
}
