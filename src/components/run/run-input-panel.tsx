import {
  Command,
  CornerDownLeft,
  Eraser,
  Loader2,
  Play,
  Wand2,
} from 'lucide-react'
import { FieldSelect } from '@/components/field-select'
import type { ParsedDomains } from '@/lib/domains'
import type { Campaign, Client } from '@/lib/types'
import { cn } from '@/lib/utils'

export function RunInputPanel({
  clients,
  campaigns,
  clientId,
  campaignId,
  onClientChange,
  onCampaignChange,
  text,
  onTextChange,
  parsed,
  onNormalize,
  onClear,
  onRun,
  pending,
  error,
}: {
  clients: Client[]
  campaigns: Campaign[]
  clientId: string
  campaignId: string
  onClientChange: (id: string) => void
  onCampaignChange: (id: string) => void
  text: string
  onTextChange: (value: string) => void
  parsed: ParsedDomains
  onNormalize: () => void
  onClear: () => void
  onRun: () => void
  pending: boolean
  error: string | null
}) {
  const client = clients.find((c) => c.id === clientId)

  const canRun = parsed.valid > 0 && !pending

  const alreadyNormalized =
    parsed.total > 0 &&
    parsed.duplicates === 0 &&
    parsed.invalid === 0 &&
    parsed.normalized === 0

  return (
    <section
      aria-labelledby="input-heading"
      className="overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.04)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b bg-card px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="input-heading"
              className="text-[14px] font-semibold tracking-[-0.01em]"
            >
              Domain input
            </h2>

            <span className="rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[9px] font-medium text-muted-foreground">
              max 5,000
            </span>
          </div>

          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
            Paste domains, URLs, or email addresses from today&apos;s
            prospecting batch.
          </p>
        </div>

        <p className="hidden max-w-[280px] text-right text-[10.5px] leading-4 text-muted-foreground lg:block">
          Newline, comma, and space separated input is supported.
        </p>
      </div>

      {/* Client / Campaign */}
      <div className="grid gap-4 px-5 pt-4 sm:grid-cols-2">
        <FieldSelect
          id="client"
          label="Client"
          value={clientId}
          onChange={onClientChange}
          options={clients.map((c) => ({
            value: c.id,
            label: c.name,
          }))}
          prefix={
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-primary">
              {client?.code}
            </span>
          }
        />

        <FieldSelect
          id="campaign"
          label="Campaign"
          value={campaignId}
          onChange={onCampaignChange}
          options={campaigns.map((c) => ({
            value: c.id,
            label: c.name,
          }))}
        />
      </div>

      {/* Domain editor */}
      <div className="px-5 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor="domains"
            className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
          >
            Prospected domains
          </label>

          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {parsed.total.toLocaleString()} pasted
          </span>
        </div>

        <div className="relative overflow-hidden rounded-lg border border-input bg-background transition-all focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10">
          <textarea
            id="domains"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return

              if (
                e.key === 'Enter' &&
                (e.metaKey || e.ctrlKey)
              ) {
                e.preventDefault()

                if (canRun) {
                  onRun()
                }
              }
            }}
            spellCheck={false}
            autoComplete="off"
            placeholder={
              'acme-machining.com\nhttps://www.example-castings.com\nsales@precisionparts.io'
            }
            className="block min-h-60 w-full resize-y bg-transparent px-4 py-3 font-mono text-[12.5px] leading-5 text-foreground outline-none placeholder:text-muted-foreground/45"
          />
        </div>
      </div>

      {/* Parse metrics */}
      <dl className="mx-5 mt-4 grid grid-cols-2 overflow-hidden rounded-lg border bg-muted/20 sm:grid-cols-5">
        <Stat
          label="Pasted"
          value={parsed.total}
          caption="raw input"
        />

        <Stat
          label="Valid"
          value={parsed.valid}
          tone="text-status-new"
          caption="ready to check"
          highlight={parsed.valid > 0}
        />

        <Stat
          label="Dupes"
          value={parsed.duplicates}
          tone={
            parsed.duplicates
              ? 'text-status-qbo'
              : undefined
          }
          caption="within input"
        />

        <Stat
          label="Invalid"
          value={parsed.invalid}
          tone={
            parsed.invalid
              ? 'text-status-dnp'
              : undefined
          }
          caption="needs review"
        />

        <Stat
          label="Normalized"
          value={parsed.normalized}
          tone={
            parsed.normalized
              ? 'text-primary'
              : undefined
          }
          caption="cleaned"
        />
      </dl>

      {/* Invalid tokens */}
      {parsed.invalidTokens.length > 0 && (
        <div className="mx-5 mt-3 rounded-md border border-destructive/15 bg-destructive/[0.035] px-3 py-2">
          <p className="truncate text-[11px] text-muted-foreground">
            <span className="font-semibold text-status-dnp">
              Invalid input:
            </span>{' '}
            <span className="font-mono">
              {parsed.invalidTokens
                .slice(0, 6)
                .join('  ·  ')}
            </span>

            {parsed.invalidTokens.length > 6 &&
              ` +${parsed.invalidTokens.length - 6} more`}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t bg-muted/20 px-5 py-3.5">
        <button
          type="button"
          onClick={onNormalize}
          disabled={
            parsed.total === 0 || alreadyNormalized
          }
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[12px] font-medium shadow-xs transition-all hover:-translate-y-px hover:bg-accent hover:shadow-sm disabled:pointer-events-none disabled:opacity-40"
        >
          <Wand2
            className="size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          Normalize
        </button>

        <button
          type="button"
          onClick={onClear}
          disabled={text.length === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-[12px] font-medium shadow-xs transition-all hover:-translate-y-px hover:bg-accent hover:shadow-sm disabled:pointer-events-none disabled:opacity-40"
        >
          <Eraser
            className="size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          Clear
        </button>

        {error && (
          <p
            role="alert"
            className="ml-1 text-[12px] font-medium text-destructive"
          >
            {error}
          </p>
        )}

        <div className="ml-auto flex items-center gap-3">
          <kbd
            aria-label="Command or Control plus Enter"
            className="hidden h-6 items-center gap-0.5 rounded-md border bg-background px-2 text-[10px] text-muted-foreground shadow-xs sm:inline-flex"
          >
            <Command
              className="size-3"
              aria-hidden="true"
            />
            <CornerDownLeft
              className="size-3"
              aria-hidden="true"
            />
          </kbd>

          <button
            type="button"
            onClick={onRun}
            disabled={!canRun}
            className={cn(
              'group inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4.5 text-[13px] font-semibold text-primary-foreground',
              'shadow-[0_4px_14px_rgba(37,99,235,0.24)] ring-1 ring-inset ring-black/10',
              'transition-all duration-150',
              'hover:-translate-y-px hover:bg-primary/95 hover:shadow-[0_6px_18px_rgba(37,99,235,0.3)]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              'disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none',
            )}
          >
            {pending ? (
              <Loader2
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Play
                className="size-3.5 fill-current"
                aria-hidden="true"
              />
            )}

            {pending
              ? 'Checking domains…'
              : 'Run Domain Check'}

            <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
              {parsed.valid.toLocaleString()}
            </span>
          </button>
        </div>
      </div>
    </section>
  )
}

function Stat({
  label,
  value,
  tone,
  caption,
  highlight = false,
}: {
  label: string
  value: number
  tone?: string
  caption?: string
  highlight?: boolean
}) {
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col gap-1 border-b px-3.5 py-3 sm:border-b-0 sm:border-r last:border-r-0',
        highlight && 'bg-status-new/[0.035]',
      )}
    >
      <dt className="truncate text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </dt>

      <dd
        className={cn(
          'font-mono text-[17px] font-semibold leading-none tabular-nums',
          tone ?? 'text-foreground',
        )}
      >
        {value.toLocaleString()}
      </dd>

      {caption && (
        <span className="truncate text-[9px] text-muted-foreground/75">
          {caption}
        </span>
      )}
    </div>
  )
}