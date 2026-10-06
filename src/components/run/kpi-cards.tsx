import { STATUS_STYLES } from '@/components/status-badge'
import { STATUS_META, STATUS_ORDER, type DomainStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export type StatusFilter = DomainStatus | 'all'

export function KpiCards({
  counts,
  total,
  active,
  onSelect,
  durationMs,
}: {
  counts: Record<DomainStatus, number>
  total: number
  active: StatusFilter
  onSelect: (filter: StatusFilter) => void
  durationMs: number | null
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      <Card
        label="Total checked"
        value={total}
        detail={
          durationMs !== null
            ? `Completed in ${durationMs}ms`
            : 'Waiting for a run'
        }
        active={active === 'all'}
        onClick={() => onSelect('all')}
        bar={
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
            {STATUS_ORDER.map((status) => (
              <span
                key={status}
                className={STATUS_STYLES[status].bar}
                style={{
                  width: total
                    ? `${(counts[status] / total) * 100}%`
                    : 0,
                }}
              />
            ))}
          </div>
        }
      />

      {STATUS_ORDER.map((status) => {
        const share = total
          ? Math.round((counts[status] / total) * 100)
          : 0

        return (
          <Card
            key={status}
            label={STATUS_META[status].label}
            dot={STATUS_STYLES[status].dot}
            value={counts[status]}
            detail={`${share}% of current run`}
            active={active === status}
            onClick={() =>
              onSelect(active === status ? 'all' : status)
            }
            bar={
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <span
                  className={cn(
                    'block h-full rounded-full transition-[width] duration-300',
                    STATUS_STYLES[status].bar,
                  )}
                  style={{ width: `${share}%` }}
                />
              </div>
            }
          />
        )
      })}
    </div>
  )
}

function Card({
  label,
  value,
  detail,
  dot,
  bar,
  active,
  onClick,
}: {
  label: string
  value: number
  detail: string
  dot?: string
  bar: React.ReactNode
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'group relative overflow-hidden rounded-xl border bg-card px-4 py-3.5 text-left',
        'shadow-[0_1px_2px_rgba(15,23,42,0.04),0_5px_16px_rgba(15,23,42,0.03)]',
        'transition-all duration-150',
        'hover:-translate-y-px hover:border-foreground/15 hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
        active &&
          'border-primary/50 bg-primary/[0.025] ring-1 ring-primary/20',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {dot && (
            <span
              className={cn(
                'size-2 rounded-full ring-4 ring-background',
                dot,
              )}
              aria-hidden="true"
            />
          )}

          {label}
        </span>

        {active && (
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.05em] text-primary">
            Active
          </span>
        )}
      </div>

      <div className="mb-3 flex items-end justify-between gap-3">
        <span className="font-mono text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-foreground">
          {value.toLocaleString()}
        </span>
      </div>

      <div className="mb-2.5">
        {bar}
      </div>

      <span className="text-[10.5px] text-muted-foreground">
        {detail}
      </span>
    </button>
  )
}