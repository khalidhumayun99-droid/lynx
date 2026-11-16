import { useEffect, useMemo, useState, useTransition } from 'react'
import {
  Check,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  FileSpreadsheet,
  Loader2,
  Play,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SlackOtpGate } from '@/features/lynx-otp/login'
import {
  exportCoeMasterContacts,
  getCoeMasterFields,
  getDomainIntelBatch,
  getSavedDomainLists,
  createSavedDomainList,
  updateSavedDomainList,
  type SavedDomainList,
  type BuyerContact,
  type CoeMasterField,
  type DomainIntelResult,
} from '@/lib/api'
import { parseDomains } from '@/lib/domains'
import {
  DEFAULT_FORMAT_SOURCE_FIELDS,
  CALL_DATA_HEADERS,
  EMAIL_DATA_HEADERS,
  buildDefaultWorkbook,
  downloadDefaultWorkbook,
  inspectSeamlessWorkbook,
  parseDomainMappingFile,
  type DomainMapping,
} from './workbook'
import { CONTACT_COUNT_OPTIONS, getSeamlessProspectingDomains, seamlessProspectingCsv, selectRankedDomainContacts } from './selection'

const MAX_LIVE_DOMAINS = 100

type ExportMode = 'custom' | 'default'

type SeamlessUpload = {
  name: string
  data: ArrayBuffer
  callRows: number
  emailRows: number
}

type DomainMappingUpload = {
  name: string
  rows: number
  uniqueDomains: number
  mapping: DomainMapping
}

const DEFAULT_EXPORT_FIELDS = [
  'company_name',
  'company_domain_name',
  'first_name',
  'last_name',
  'email_id',
  'job_title',
]

const FIELD_GROUPS = [
  {
    name: 'Contact',
    fields: [
      'first_name',
      'last_name',
      'email_id',
      'job_title',
      'contact_e164',
      'contact_phone',
      'extension',
      'linkedin_url',
    ],
  },
  {
    name: 'Company',
    fields: [
      'company_name',
      'industry',
      'company_e164',
      'company_phone',
      'company_domain_name',
      'state',
      'country',
      'time_zone',
    ],
  },
  {
    name: 'COE Data',
    fields: [
      'date',
      'client',
      'tags',
      'product',
      'qbo',
      'email_delivery',
      'call_outcome',
      'appearances',
    ],
  },
] as const

export function DomainEngineLivePage() {
  const [text, setText] = useState('')
  const [results, setResults] = useState<DomainIntelResult[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [listName, setListName] = useState('')
  const [savedLists, setSavedLists] = useState<SavedDomainList[]>([])
  const [currentList, setCurrentList] = useState<SavedDomainList | null>(null)
  const [listsLoading, setListsLoading] = useState(false)
  const [listsAuthorized, setListsAuthorized] = useState(false)
  const [listsSaving, setListsSaving] = useState(false)
  const [listsError, setListsError] = useState<string | null>(null)
  const [listsNotice, setListsNotice] = useState<string | null>(null)
  const [contactLimits, setContactLimits] = useState<Record<string, number>>({})
  const [seamlessListOpen, setSeamlessListOpen] = useState(false)
  const [fields, setFields] = useState<CoeMasterField[]>([])
  const [selectedFields, setSelectedFields] = useState<string[]>([])
  const [fieldPickerOpen, setFieldPickerOpen] = useState(false)
  const [fieldSearch, setFieldSearch] = useState('')
  const [exportMode, setExportMode] = useState<ExportMode>('default')
  const [defaultFieldsOpen, setDefaultFieldsOpen] = useState(false)
  const [seamlessUpload, setSeamlessUpload] = useState<SeamlessUpload | null>(null)
  const [uploadingSeamless, setUploadingSeamless] = useState(false)
  const [domainMappingUpload, setDomainMappingUpload] = useState<DomainMappingUpload | null>(null)
  const [uploadingDomainMapping, setUploadingDomainMapping] = useState(false)
  const [domainMappingError, setDomainMappingError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [pending, startTransition] = useTransition()

  const parsed = useMemo(() => parseDomains(text), [text])

  useEffect(() => {
    let active = true

    getCoeMasterFields().then((response) => {
      if (!active) return

      if (!response.ok) {
        setError(response.error)
        return
      }

      setFields(response.data)
      const available = new Set(response.data.map((field) => field.name))
      setSelectedFields((current) => {
        const stillAvailable = current.filter((field) => available.has(field))
        if (stillAvailable.length > 0) return stillAvailable
        return DEFAULT_EXPORT_FIELDS.filter((field) => available.has(field))
      })
    })

    return () => {
      active = false
    }
  }, [])

  const refreshSavedLists = async () => {
    setListsLoading(true)
    const response = await getSavedDomainLists()
    setListsLoading(false)
    if (!response.ok) { setListsError(response.error); return }
    setSavedLists(response.data.lists)
    setListsError(null)
  }

  useEffect(() => {
    if (listsAuthorized) void refreshSavedLists()
    else setSavedLists([])
  }, [listsAuthorized])

  const openSavedList = async (id: string) => {
    if (!id) return
    const list = savedLists.find((item) => item.id === id)
    if (!list) return
    setListsError(null)
    setListsNotice(null)
    setListsLoading(true)
    try {
      const response = await getDomainIntelBatch(list.domains)
      if (!response.ok) { setListsError(response.error); return }
      const allowed = new Set(response.data.results.flatMap((item) => item.contacts.map((lead) => lead.id)))
      setText(list.domains.join('\n'))
      setResults(response.data.results)
      setExpanded(response.data.results[0]?.website ?? null)
      setSelectedIds(new Set(list.contactIds.filter((id) => allowed.has(id))))
      setCurrentList(list)
      setListName(list.name)
      setListsNotice('List opened from D1. QBO-flagged leads and contacts no longer available were not reselected.')
    } finally { setListsLoading(false) }
  }

  const saveNamedList = async () => {
    if (!listName.trim()) { setListsError('Enter a list name.'); return }
    if (!results.length) { setListsError('Run a domain check before saving a list.'); return }
    setListsError(null)
    setListsNotice(null)
    setListsSaving(true)
    const payload = {
      name:listName.trim(),
      domains:results.map((item) => item.website),
      contactIds:[...selectedIds],
    }
    const response = currentList
      ? await updateSavedDomainList(currentList.id,{...payload,expectedVersion:currentList.version})
      : await createSavedDomainList(payload)
    setListsSaving(false)
    if (!response.ok) { setListsError(response.error); return }
    setCurrentList(response.data.list)
    setListName(response.data.list.name)
    setListsNotice('Saved to D1. This list can be reopened after refreshing or closing LYNX.')
    await refreshSavedLists()
  }

  const startNewList = () => {
    setCurrentList(null)
    setListName('')
    setSelectedIds(new Set())
    setListsError(null)
    setListsNotice(null)
  }

  const summary = useMemo(() => {
    const verified = results.filter((item) => item.verified).length
    const dnp = results.reduce((sum, item) => sum + (item.suppressedContacts ?? 0), 0)
    const contacts = results.reduce((sum, item) => sum + item.contactCount, 0)

    return {
      verified,
      dnp,
      contacts,
      selected: selectedIds.size,
    }
  }, [results, selectedIds])

  const seamlessDomains = useMemo(() => getSeamlessProspectingDomains(results), [results])

  const addDomainToList = (result: DomainIntelResult) => {
    if (result.dnp || result.contacts.length === 0) return
    selectForDomain(result, contactLimits[result.website] ?? 5)
  }

  const listFileName = (suffix:string,extension:'csv'|'xlsx') => {
    const safeName = listName.trim()
      .replace(/[\\/:*?"<>|]/g,'-')
      .replace(/\s+/g,' ')
      .slice(0,90)
      .trim() || 'domain-engine'
    return safeName + '-' + suffix + '-' + new Date().toISOString().slice(0,10) + '.' + extension
  }

  const downloadSeamlessList = () => {
    if (seamlessDomains.length === 0) return
    const blob = new Blob(
      [seamlessProspectingCsv(seamlessDomains)],
      { type: 'text/csv;charset=utf-8' },
    )
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = listFileName('seamless-domains','csv')
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const fieldGroups = useMemo(() => {
    const search = fieldSearch.trim().toLowerCase()
    const byName = new Map(fields.map((field) => [field.name, field]))
    const known = new Set<string>(FIELD_GROUPS.flatMap((group) => [...group.fields]))

    const groups: { name: string; fields: CoeMasterField[] }[] = FIELD_GROUPS.map((group) => ({
      name: group.name,
      fields: group.fields
        .map((name) => byName.get(name))
        .filter((field): field is CoeMasterField => Boolean(field)),
    }))

    const other = fields.filter((field) => !known.has(field.name))
    if (other.length > 0) groups.push({ name: 'Other Fields', fields: other })

    if (!search) return groups

    return groups
      .map((group) => ({
        ...group,
        fields: group.fields.filter((field) =>
          formatFieldLabel(field.name).toLowerCase().includes(search) ||
          field.name.toLowerCase().includes(search),
        ),
      }))
      .filter((group) => group.fields.length > 0)
  }, [fields, fieldSearch])

  const runLiveLookup = () => {
    setError(null)
    setNotice(null)

    if (parsed.valid === 0) {
      setError('Paste at least one valid domain.')
      return
    }

    if (parsed.valid > MAX_LIVE_DOMAINS) {
      setError('Live runs are limited to ' + MAX_LIVE_DOMAINS + ' domains.')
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
      setSelectedIds(new Set())
      setContactLimits({})
      setSeamlessListOpen(false)
      setCurrentList(null)
    })
  }

  const toggleContact = (contactId: number) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(contactId)) next.delete(contactId)
      else next.add(contactId)
      return next
    })
  }

  const selectForDomain = (result: DomainIntelResult, count: number | 'all') => {
    if (result.dnp) return

    setSelectedIds((current) => selectRankedDomainContacts(current, result, count))
  }

  const clearDomainSelection = (result: DomainIntelResult) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      result.contacts.forEach((contact) => next.delete(contact.id))
      return next
    })
  }

  const toggleField = (name: string) => {
    setExportMode('custom')
    setSelectedFields((current) =>
      current.includes(name)
        ? current.filter((field) => field !== name)
        : [...current, name],
    )
  }

  const handleSeamlessUpload = async (file: File | null) => {
    if (!file) return

    setError(null)
    setNotice(null)
    setUploadingSeamless(true)

    try {
      const data = await file.arrayBuffer()
      const summary = inspectSeamlessWorkbook(data)

      setSeamlessUpload({
        name: file.name,
        data,
        callRows: summary.callRows,
        emailRows: summary.emailRows,
      })
      setExportMode('default')
      setFieldPickerOpen(false)
      setNotice(
        'Cleaned Seamless workbook ready: ' +
          summary.callRows.toLocaleString() +
          ' CALL_DATA rows and ' +
          summary.emailRows.toLocaleString() +
          ' EMAIL_DATA rows. Existing values will be appended unchanged.',
      )
    } catch (uploadError) {
      setSeamlessUpload(null)
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : 'Unable to read the cleaned Seamless workbook.',
      )
    } finally {
      setUploadingSeamless(false)
    }
  }

  const handleDomainMappingUpload = async (file: File | null) => {
    if (!file) return

    setError(null)
    setNotice(null)
    setUploadingDomainMapping(true)
    setDomainMappingError(null)

    try {
      const data = await file.arrayBuffer()
      const summary = parseDomainMappingFile(data, file.name)

      setDomainMappingUpload({
        name: file.name,
        rows: summary.rows,
        uniqueDomains: summary.uniqueDomains,
        mapping: summary.mapping,
      })
      setExportMode('default')
      setFieldPickerOpen(false)
      setNotice(
        'Domain mapping ready: ' +
          summary.uniqueDomains.toLocaleString() +
          ' unique domain(s). Extra domains are allowed and will simply be ignored when they are not used by selected Domain Engine contacts.',
      )
    } catch (uploadError) {
      const message = uploadError instanceof Error
        ? uploadError.message
        : 'Unable to read the domain mapping file.'
      setDomainMappingError(message)
      setError(message)
    } finally {
      setUploadingDomainMapping(false)
    }
  }

  const exportSelected = async () => {
    setError(null)
    setNotice(null)

    if (selectedIds.size === 0) {
      setError('Select at least one lead to export.')
      return
    }

    if (exportMode === 'custom' && selectedFields.length === 0) {
      setError('Choose at least one COE_MASTER field.')
      return
    }

    const seamlessForExport = seamlessUpload
    const domainMappingForExport = domainMappingUpload

    if (exportMode === 'default' && !seamlessForExport) {
      setError('Upload the cleaned Seamless workbook before exporting the Default Format.')
      return
    }

    if (exportMode === 'default' && !domainMappingForExport) {
      setError('Upload the DOMAIN | INDUSTRY | PRODUCT | CAMPAIGN mapping file before exporting the Default Format.')
      return
    }

    setExporting(true)

    try {
      if (exportMode === 'default' && seamlessForExport && domainMappingForExport) {
        const response = await exportCoeMasterContacts(
          [...selectedIds],
          [...DEFAULT_FORMAT_SOURCE_FIELDS],
        )

        if (!response.ok) {
          setError(response.error)
          return
        }

        const result = buildDefaultWorkbook(
          response.data.rows,
          seamlessForExport.data,
          domainMappingForExport.mapping,
        )

        downloadDefaultWorkbook(
          result,
          listFileName('sdr','xlsx'),
        )

        const parts = [
          result.summary.domainEngineCallRows.toLocaleString() +
            ' Domain Engine row(s) added to CALL_DATA',
          result.summary.domainEngineEmailRows.toLocaleString() +
            ' valid-email row(s) added to EMAIL_DATA',
        ]

        parts.push(
          result.summary.seamlessCallRows.toLocaleString() +
            ' Seamless CALL_DATA row(s) preserved',
          result.summary.seamlessEmailRows.toLocaleString() +
            ' Seamless EMAIL_DATA row(s) preserved',
          result.summary.mappedDomainEngineRows.toLocaleString() +
            ' Domain Engine row(s) received Industry/Product/Campaign from the domain mapping',
        )

        if (result.summary.missingMappingDomains.length > 0) {
          parts.push(
            result.summary.missingMappingDomains.length.toLocaleString() +
              ' selected domain(s) were missing from the mapping, so Industry/Product/Campaign stayed blank for those Domain Engine rows',
          )
        }

        if (response.data.suppressedContacts > 0) {
          parts.push(
            response.data.suppressedContacts.toLocaleString() +
              ' DNP-suppressed lead(s) excluded',
          )
        }

        setNotice(parts.join('. ') + '.')
        return
      }

      const response = await exportCoeMasterContacts([...selectedIds], selectedFields)

      if (!response.ok) {
        setError(response.error)
        return
      }

      const { fields: exportedFields, rows, suppressedContacts } = response.data
      const header = exportedFields.map((field) => escapeCsv(formatFieldLabel(field))).join(',')
      const lines = rows.map((row) =>
        exportedFields.map((field) => escapeCsv(row[field])).join(','),
      )

      const blob = new Blob([[header, ...lines].join('\n')], {
        type: 'text/csv;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = listFileName('leads','csv')
      anchor.click()
      URL.revokeObjectURL(url)

      if (suppressedContacts > 0) {
        setNotice(
          suppressedContacts.toLocaleString() +
            ' lead(s) were excluded because their company is DNP suppressed.',
        )
      }
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : 'Unable to create the export workbook.',
      )
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader section="SIR" title="Domain Engine">
        <span className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <span className="size-1.5 rounded-full bg-status-new" aria-hidden="true" />
          Live company + COE data
        </span>
      </PageHeader>

      <main className="flex flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[13px] font-semibold">Named Prospecting Lists</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">Save selected COE leads to D1, reopen them later, or create a new list.</p>
            </div>
          </div>
          <SlackOtpGate inline onAuthChange={setListsAuthorized}>
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={startNewList} className="rounded-md border px-3 py-2 text-[11px] hover:bg-accent">New List</button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <input value={listName} onChange={(event)=>setListName(event.target.value)}
              maxLength={150} aria-label="Prospecting list name" placeholder="List name, e.g. Eaton November Prospecting"
              className="h-9 min-w-0 rounded-md border bg-background px-3 text-[12px]" />
            <select aria-label="Open saved prospecting list" value={currentList?.id ?? ''}
              disabled={listsLoading} onChange={(event)=>void openSavedList(event.target.value)}
              className="h-9 min-w-0 rounded-md border bg-background px-2 text-[12px]">
              <option value="">Open saved list…</option>
              {savedLists.map((item)=><option key={item.id} value={item.id}>{item.name} · {item.contactIds.length} leads</option>)}
            </select>
            <button type="button" onClick={()=>void saveNamedList()} disabled={listsSaving || listsLoading}
              className="h-9 rounded-md bg-primary px-4 text-[12px] font-semibold text-primary-foreground disabled:opacity-40">
              {listsSaving ? 'Saving…' : currentList ? 'Update List' : 'Save List'}
            </button>
          </div>
          {listsError && <p role="alert" className="mt-2 text-[11px] text-destructive">{listsError}</p>}
          {listsNotice && <p className="mt-2 text-[11px] text-muted-foreground">{listsNotice}</p>}
          </SlackOtpGate>
        </section>
        <section>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-foreground md:text-[22px]">
            Domain Check
          </h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-5 text-muted-foreground md:text-[13px]">
            Check company intelligence, exclude individually QBO-flagged leads, choose the COE leads you want,
            and export either custom COE_MASTER fields or the final SDR workbook format.
          </p>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="border-b px-5 py-3.5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[13px] font-semibold">Domains</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Paste domains, URLs, or email addresses.
                </p>
              </div>
              <span className="rounded-md border bg-muted/40 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                max {MAX_LIVE_DOMAINS}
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
              placeholder={'eaton.com\ncaterpillar.com\nbuyer@company.com'}
              className="block min-h-36 w-full resize-y rounded-lg border border-input bg-background px-4 py-3 font-mono text-[12.5px] leading-5 outline-none transition-all placeholder:text-muted-foreground/45 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
            />
          </div>

          <dl className="mx-5 mt-3 grid grid-cols-2 overflow-hidden rounded-lg border bg-muted/20 sm:grid-cols-5">
            <InputStat label="Pasted" value={parsed.total} />
            <InputStat label="Valid" value={parsed.valid} />
            <InputStat label="Dupes" value={parsed.duplicates} />
            <InputStat label="Invalid" value={parsed.invalid} />
            <InputStat label="Normalized" value={parsed.normalized} />
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t bg-muted/20 px-5 py-3">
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
                setSelectedIds(new Set())
                setContactLimits({})
                setSeamlessListOpen(false)
                setError(null)
                setNotice(null)
              }}
              disabled={text.length === 0 && results.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[12px] font-medium shadow-xs hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
            >
              <Eraser className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Clear
            </button>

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
              {pending ? 'Checking…' : 'Run Check (' + parsed.valid + ')'}
            </button>
          </div>
        </section>

        {(error || notice) && (
          <div
            className={
              error
                ? 'rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-2.5 text-[12px] text-destructive'
                : 'rounded-lg border bg-muted/30 px-4 py-2.5 text-[12px] text-muted-foreground'
            }
          >
            {error ?? notice}
          </div>
        )}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Domains checked" value={results.length} />
          <Kpi label="Verified intel" value={summary.verified} />
          <Kpi label="QBO leads excluded" value={summary.dnp} />
          <Kpi label="Leads selected" value={summary.selected} detail={summary.contacts ? summary.contacts.toLocaleString() + ' available' : undefined} />
        </section>

        <section className="overflow-visible rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold">Results</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Commodity Dictionary and COE_MASTER stay separate. COE leads are already ordered by the internal ranking.
              </p>
            </div>

          </div>

          {results.length === 0 ? (
            <div className="flex min-h-52 flex-col items-center justify-center px-6 py-12 text-center">
              <Users className="mb-3 size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-[13px] font-semibold">Ready for a domain check</p>
              <p className="mt-1 max-w-lg text-[11.5px] leading-5 text-muted-foreground">
                Run a check to load Company Intelligence and COE_MASTER leads.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {results.map((result) => {
                const isOpen = expanded === result.website
                const selectedForDomain = result.contacts.filter((contact) => selectedIds.has(contact.id)).length

                return (
                  <article key={result.website}>
                    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-accent/20 md:grid-cols-[minmax(150px,1.2fr)_auto_auto_auto_auto_auto]">
                      <button
                        type="button"
                        onClick={() => setExpanded(isOpen ? null : result.website)}
                        aria-expanded={isOpen}
                        aria-label={'Show details for ' + result.website}
                        className="min-w-0 text-left"
                      >
                        <div className="truncate font-mono text-[12.5px] font-semibold">
                          {result.website}
                        </div>
                        <div className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                          {result.intel?.what_they_make ?? 'No Commodity Dictionary description'}
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => addDomainToList(result)}
                          disabled={result.dnp || result.contacts.length === 0}
                          aria-label={'Add ranked contacts from ' + result.website + ' to export selection'}
                          className="h-8 whitespace-nowrap rounded-md border border-primary/25 bg-primary/5 px-2.5 text-[10.5px] font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {selectedForDomain > 0 ? 'Update List' : 'Add to List'}
                        </button>
                        <select
                          aria-label={'Number of contacts to add from ' + result.website}
                          value={contactLimits[result.website] ?? 5}
                          onChange={(event) => setContactLimits((current) => ({
                            ...current,
                            [result.website]: Number(event.target.value),
                          }))}
                          disabled={result.dnp || result.contacts.length === 0}
                          className="h-8 rounded-md border bg-background px-1.5 text-[11px] disabled:opacity-40"
                        >
                          {CONTACT_COUNT_OPTIONS.map((count) => (
                            <option key={count} value={count}>{count}</option>
                          ))}
                        </select>
                      </div>

                      <div className="hidden md:block">
                        <IntelBadge verified={result.verified} />
                      </div>

                      <div className="hidden md:block">
                        <DnpBadge count={result.suppressedContacts ?? 0} />
                      </div>

                      <div className="hidden min-w-24 text-right md:block">
                        <div className="font-mono text-[12px] font-semibold">{result.contactCount.toLocaleString()}</div>
                        <div className="text-[9.5px] text-muted-foreground">COE leads</div>
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedForDomain > 0 && (
                          <span className="rounded-md bg-muted px-2 py-1 font-mono text-[9px] text-muted-foreground">
                            {selectedForDomain} selected
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : result.website)}
                          aria-expanded={isOpen}
                          aria-label={(isOpen ? 'Collapse ' : 'Expand ') + result.website}
                          className="rounded-md p-1 hover:bg-accent"
                        >
                          {isOpen ? (
                            <ChevronUp className="size-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="size-4 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t bg-muted/10 p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-2 md:hidden">
                          <IntelBadge verified={result.verified} />
                          <DnpBadge count={result.suppressedContacts ?? 0} />
                          <span className="text-[10.5px] text-muted-foreground">
                            {result.contactCount.toLocaleString()} COE leads
                          </span>
                        </div>

                        <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.7fr)]">
                          <CommoditySection result={result} />

                          <CoeSection
                            result={result}
                            selectedIds={selectedIds}
                            onToggle={toggleContact}
                            onSelect={(count) => selectForDomain(result, count)}
                            onClear={() => clearDomainSelection(result)}
                          />
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {results.length > 0 && (
          <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <h2 className="flex items-center gap-2 text-[13px] font-semibold">
                  <ClipboardList className="size-4 text-muted-foreground" aria-hidden="true" />
                  Seamless List
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[10px]">{seamlessDomains.length}</span>
                </h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Domains with zero COE_MASTER contacts. Companies with only QBO-flagged contacts are excluded.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setSeamlessListOpen((open) => !open)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-[11px] font-medium hover:bg-accent">
                  {seamlessListOpen ? 'Hide list' : 'View list'}
                  {seamlessListOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </button>
                <button type="button" onClick={downloadSeamlessList} disabled={seamlessDomains.length === 0}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-[11px] font-medium hover:bg-accent disabled:opacity-40">
                  <Download className="size-3.5" aria-hidden="true" /> Download CSV
                </button>
              </div>
            </div>
            {seamlessListOpen && (
              <div className="max-h-64 overflow-y-auto border-t px-4 py-3">
                {seamlessDomains.length ? (
                  <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                    {seamlessDomains.map((domain) => (
                      <li key={domain} className="rounded-md border bg-muted/15 px-3 py-2 font-mono text-[11px]">{domain}</li>
                    ))}
                  </ul>
                ) : <p className="text-[11px] text-muted-foreground">All non-DNP domains have COE_MASTER contacts.</p>}
              </div>
            )}
          </section>
        )}


        <section className="overflow-visible rounded-xl border bg-card shadow-sm">
          <div className="border-b px-4 py-3.5">
            <h2 className="text-[14px] font-semibold">Final SDR Workbook Preparation</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              After reviewing results and selecting leads above, add the cleaned Seamless workbook
              and completed domain mapping to prepare the final SDR export.
            </p>
          </div>

          <div className="grid gap-0 bg-muted/10 md:grid-cols-2 md:divide-x">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-[11px] font-semibold">1. Cleaned Seamless workbook</div>
                <div className="mt-0.5 max-w-md text-[10px] text-muted-foreground">
                  Required for Default Format. Existing CALL_DATA and EMAIL_DATA rows stay unchanged; shared campaign fields are copied to new Domain Engine rows.
                </div>
              </div>

              {seamlessUpload ? (
                <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                  <FileSpreadsheet className="size-4 text-muted-foreground" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="max-w-[220px] truncate text-[10.5px] font-medium">
                      {seamlessUpload.name}
                    </div>
                    <div className="text-[9px] text-muted-foreground">
                      {seamlessUpload.callRows.toLocaleString()} call ·{' '}
                      {seamlessUpload.emailRows.toLocaleString()} email
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSeamlessUpload(null)}
                    className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label="Remove Seamless workbook"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[11px] font-medium shadow-xs hover:bg-accent">
                  {uploadingSeamless ? (
                    <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <Upload className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                  {uploadingSeamless ? 'Reading…' : 'Add Seamless file'}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="sr-only"
                    disabled={uploadingSeamless}
                    onChange={(event) => {
                      void handleSeamlessUpload(event.target.files?.[0] ?? null)
                      event.currentTarget.value = ''
                    }}
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-[11px] font-semibold">2. Domain mapping</div>
                <div className="mt-0.5 max-w-md text-[10px] text-muted-foreground">
                  Required for Default Format. Upload CSV/XLSX with DOMAIN | INDUSTRY | PRODUCT | CAMPAIGN. Extra domains are ignored.
                </div>
              </div>

              {domainMappingUpload ? (
                <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                  <FileSpreadsheet className="size-4 text-muted-foreground" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="max-w-[220px] truncate text-[10.5px] font-medium">
                      {domainMappingUpload.name}
                    </div>
                    <div className="text-[9px] text-muted-foreground">
                      {domainMappingUpload.uniqueDomains.toLocaleString()} unique domains
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDomainMappingUpload(null)}
                    className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label="Remove domain mapping"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[11px] font-medium shadow-xs hover:bg-accent">
                  {uploadingDomainMapping ? (
                    <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <Upload className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                  {uploadingDomainMapping ? 'Reading…' : 'Add domain mapping'}
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    className="sr-only"
                    disabled={uploadingDomainMapping}
                    onChange={(event) => {
                      void handleDomainMappingUpload(event.target.files?.[0] ?? null)
                      event.currentTarget.value = ''
                    }}
                  />
                </label>
              )}
            </div>
            {domainMappingError && (
              <p role="alert" className="basis-full text-[11px] text-destructive">
                Domain mapping not attached: {domainMappingError}
              </p>
            )}
          </div>

          <div className="border-t px-4 py-3">
            <button
              type="button"
              onClick={() => setDefaultFieldsOpen((open) => !open)}
              className="inline-flex items-center gap-2 text-[11px] font-semibold text-primary hover:underline"
              aria-expanded={defaultFieldsOpen}
            >
              {defaultFieldsOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
              Preview fixed Default Format columns (CALL_DATA: 24; EMAIL_DATA: 8)
            </button>
            {defaultFieldsOpen && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-[11px] font-semibold">CALL_DATA · 24 columns (automatic)</div>
                  <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
                    {CALL_DATA_HEADERS.map((header) => header.trim()).join(' · ')}
                  </p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-[11px] font-semibold">EMAIL_DATA · 8 columns (automatic)</div>
                  <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
                    {EMAIL_DATA_HEADERS.join(' · ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <div>
              <div className="text-[11px] font-semibold">3. Export selected leads</div>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Default XLSX automatically includes all 24 CALL_DATA columns and all 8 EMAIL_DATA columns in two worksheets.
                Custom CSV is a separate, single-sheet field-selection export.
              </p>
            </div>
            <div className="relative flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setExportMode('default')
                  setFieldPickerOpen(false)
                }}
                className={
                  exportMode === 'default'
                    ? 'inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-3 text-[11.5px] font-semibold text-primary shadow-xs'
                    : 'inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[11.5px] font-medium shadow-xs hover:bg-accent'
                }
              >
                <FileSpreadsheet className="size-3.5" aria-hidden="true" />
                Default format · 2 sheets
              </button>

              <button
                type="button"
                onClick={() => {
                  if (exportMode === 'custom') setFieldPickerOpen((open) => !open)
                  else {
                    setExportMode('custom')
                    setFieldPickerOpen(true)
                  }
                }}
                className={
                  exportMode === 'custom'
                    ? 'inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-3 text-[11.5px] font-semibold text-primary shadow-xs'
                    : 'inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[11.5px] font-medium shadow-xs hover:bg-accent'
                }
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                Custom CSV fields
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[9px]">
                  {selectedFields.length}
                </span>
              </button>

              <button
                type="button"
                onClick={exportSelected}
                disabled={
                  exporting ||
                  selectedIds.size === 0 ||
                  (exportMode === 'custom' && selectedFields.length === 0) ||
                  (exportMode === 'default' && (!seamlessUpload || !domainMappingUpload))
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[11.5px] font-semibold text-primary-foreground shadow-sm hover:bg-primary/95 disabled:pointer-events-none disabled:opacity-40"
              >
                {exporting ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="size-3.5" aria-hidden="true" />
                )}
                {exportMode === 'default' ? 'Export XLSX · 2 sheets' : 'Export CSV'}
                {selectedIds.size ? ' (' + selectedIds.size + ')' : ''}
              </button>

              {fieldPickerOpen && (
                <FieldPicker
                  groups={fieldGroups}
                  allFields={fields}
                  selectedFields={selectedFields}
                  search={fieldSearch}
                  onSearch={setFieldSearch}
                  onToggle={toggleField}
                  onSelectAll={() => {
                    setExportMode('custom')
                    setSelectedFields(fields.map((field) => field.name))
                  }}
                  onClear={() => {
                    setExportMode('custom')
                    setSelectedFields([])
                  }}
                  onClose={() => setFieldPickerOpen(false)}
                />
              )}
            </div>
          </div>
        </section>
      </main>
    </>
  )
}

function CommoditySection({ result }: { result: DomainIntelResult }) {
  return (
    <section className="rounded-lg border bg-background">
      <div className="border-b px-4 py-3">
        <div className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Commodity Dictionary
        </div>
        <h3 className="mt-0.5 text-[13px] font-semibold">Company Intelligence</h3>
      </div>

      <dl className="space-y-3 p-4">
        <Detail label="Website" value={result.intel?.website ?? result.website} />
        <Detail label="What they make" value={result.intel?.what_they_make} />
        <Detail label="Commodity" value={result.intel?.commodity} />
        <Detail label="Materials required" value={result.intel?.materials_required} />
        <Detail label="Manufacturing role" value={result.intel?.manufacturing_role} />
        <Detail label="Buyer / supplier classification" value={result.intel?.buyer_supplier_classification} />
        <Detail label="Fit note" value={result.intel?.fit_note} />
        <Detail label="Evidence confidence" value={result.intel?.evidence_confidence} />
      </dl>
    </section>
  )
}

function CoeSection({
  result,
  selectedIds,
  onToggle,
  onSelect,
  onClear,
}: {
  result: DomainIntelResult
  selectedIds: Set<number>
  onToggle: (id: number) => void
  onSelect: (count: number | 'all') => void
  onClear: () => void
}) {
  const selectedCount = result.contacts.filter((contact) => selectedIds.has(contact.id)).length

  return (
    <section className="overflow-hidden rounded-lg border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div>
          <div className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            COE_MASTER
          </div>
          <h3 className="mt-0.5 text-[13px] font-semibold">Leads</h3>
          <p className="mt-0.5 text-[10.5px] text-muted-foreground">
            {selectedCount.toLocaleString()} selected of {result.contactCount.toLocaleString()}
          </p>
        </div>

        {!result.dnp && result.contacts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {[5, 10, 25, 50].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onSelect(count)}
                className="h-7 rounded-md border bg-background px-2 text-[10.5px] font-medium hover:bg-accent"
              >
                Top {count}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelect('all')}
              className="h-7 rounded-md border bg-background px-2 text-[10.5px] font-medium hover:bg-accent"
            >
              All
            </button>
            <button
              type="button"
              onClick={onClear}
              className="h-7 rounded-md border bg-background px-2 text-[10.5px] font-medium text-muted-foreground hover:bg-accent"
            >
              None
            </button>
          </div>
        )}
      </div>

      {result.dnp ? (
        <div className="flex min-h-40 items-center gap-3 px-5 py-6">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <ShieldAlert className="size-4 text-destructive" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[12px] font-semibold text-destructive">DNP — suppressed</p>
            <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
              QBO-flagged contacts are excluded individually; other contacts remain available.
            </p>
          </div>
        </div>
      ) : result.contacts.length === 0 ? (
        <div className="px-4 py-10 text-center text-[11.5px] text-muted-foreground">
          No COE_MASTER leads found for this domain.
        </div>
      ) : (
        <div className="max-h-[430px] overflow-auto">
          <table className="w-full min-w-[680px] text-[11px]">
            <thead className="sticky top-0 z-10 bg-muted/95 text-left text-[9px] uppercase tracking-[0.06em] text-muted-foreground backdrop-blur">
              <tr>
                <th className="w-10 border-b px-3 py-2">
                  <span className="sr-only">Select</span>
                </th>
                <th className="border-b px-3 py-2">Name</th>
                <th className="border-b px-3 py-2">Job title</th>
                <th className="border-b px-3 py-2">Email</th>
                <th className="border-b px-3 py-2">Company</th>
              </tr>
            </thead>
            <tbody>
              {result.contacts.map((contact) => (
                <LeadRow
                  key={contact.id}
                  contact={contact}
                  selected={selectedIds.has(contact.id)}
                  onToggle={() => onToggle(contact.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function LeadRow({
  contact,
  selected,
  onToggle,
}: {
  contact: BuyerContact
  selected: boolean
  onToggle: () => void
}) {
  const name = [contact.first_name, contact.last_name].filter(Boolean).join(' ') || 'Unnamed contact'

  return (
    <tr className="border-b border-border/50 last:border-0 hover:bg-accent/20">
      <td className="px-3 py-2.5">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="size-3.5 rounded border-input accent-primary"
          aria-label={'Select ' + name}
        />
      </td>
      <td className="px-3 py-2.5 font-medium">{name}</td>
      <td className="px-3 py-2.5 text-muted-foreground">{contact.job_title ?? '—'}</td>
      <td className="px-3 py-2.5">
        {contact.email_id ? (
          <a
            href={'mailto:' + contact.email_id}
            className="font-mono text-[10px] text-primary hover:underline"
          >
            {contact.email_id}
          </a>
        ) : (
          '—'
        )}
      </td>
      <td className="px-3 py-2.5 text-muted-foreground">{contact.company_name ?? '—'}</td>
    </tr>
  )
}

function FieldPicker({
  groups,
  allFields,
  selectedFields,
  search,
  onSearch,
  onToggle,
  onSelectAll,
  onClear,
  onClose,
}: {
  groups: { name: string; fields: CoeMasterField[] }[]
  allFields: CoeMasterField[]
  selectedFields: string[]
  search: string
  onSearch: (value: string) => void
  onToggle: (name: string) => void
  onSelectAll: () => void
  onClear: () => void
  onClose: () => void
}) {
  return (
    <div className="absolute right-0 top-10 z-30 w-[340px] overflow-hidden rounded-xl border bg-card shadow-xl">
      <div className="flex items-center justify-between border-b px-3 py-2.5">
        <div>
          <div className="text-[12px] font-semibold">COE_MASTER fields</div>
          <div className="text-[9.5px] text-muted-foreground">
            {selectedFields.length} of {allFields.length} selected
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-1 text-[10px] text-muted-foreground hover:bg-accent"
        >
          Close
        </button>
      </div>

      <div className="border-b p-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search fields"
            className="h-8 w-full rounded-md border bg-background pl-8 pr-3 text-[11px] outline-none focus:ring-2 focus:ring-primary/10"
          />
        </label>

        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={onSelectAll}
            className="text-[10px] font-medium text-primary hover:underline"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] font-medium text-muted-foreground hover:underline"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="max-h-[430px] overflow-auto p-2">
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center text-[11px] text-muted-foreground">
            No matching fields.
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.name} className="mb-2 last:mb-0">
              <div className="px-2 py-1.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {group.name}
              </div>
              {group.fields.map((field) => (
                <label
                  key={field.name}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent"
                >
                  <input
                    type="checkbox"
                    checked={selectedFields.includes(field.name)}
                    onChange={() => onToggle(field.name)}
                    className="size-3.5 rounded border-input accent-primary"
                  />
                  <span className="min-w-0 flex-1 truncate text-[11px]">
                    {formatFieldLabel(field.name)}
                  </span>
                  <span className="font-mono text-[8.5px] text-muted-foreground">
                    {field.type}
                  </span>
                </label>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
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

function IntelBadge({ verified }: { verified: boolean }) {
  if (!verified) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-muted/25 px-2 text-[10.5px] font-medium text-muted-foreground">
        <span className="size-1.5 rounded-full bg-muted-foreground/45" />
        No Intel
      </span>
    )
  }

  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-status-new/20 bg-status-new-bg px-2 text-[10.5px] font-semibold text-status-new">
      <Check className="size-3" aria-hidden="true" />
      Verified
    </span>
  )
}

function DnpBadge({ count }: { count: number }) {
  if (count > 0) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-destructive/20 bg-destructive/5 px-2 text-[10.5px] font-semibold text-destructive">
        <ShieldAlert className="size-3" aria-hidden="true" />
        {count} QBO excluded
      </span>
    )
  }

  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md border bg-muted/25 px-2 text-[10.5px] font-medium text-muted-foreground">
      Clear
    </span>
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

function formatFieldLabel(name: string): string {
  const labels: Record<string, string> = {
    date: 'Date',
    company_name: 'Company Name',
    industry: 'Industry',
    first_name: 'First Name',
    last_name: 'Last Name',
    email_id: 'Email',
    job_title: 'Job Title',
    contact_e164: 'Contact E164',
    contact_phone: 'Contact Phone',
    extension: 'Extension',
    company_e164: 'Company E164',
    company_phone: 'Company Phone',
    linkedin_url: 'LinkedIn URL',
    company_domain_name: 'Company Domain',
    state: 'State',
    country: 'Country',
    time_zone: 'Time Zone',
    client: 'Client',
    tags: 'Tags',
    product: 'Product',
    qbo: 'QBO',
    email_delivery: 'Email Delivery',
    call_outcome: 'Call Outcome',
    appearances: 'Appearances',
  }

  return labels[name] ?? name
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function escapeCsv(value: unknown): string {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"'
}
