import { cn } from '@/lib/utils'
import { STATUS_META, type DomainStatus } from '@/lib/types'

export const STATUS_STYLES: Record<DomainStatus, { badge: string; dot: string; bar: string }> = {
  new: {
    badge: 'bg-status-new-bg text-status-new ring-status-new/20',
    dot: 'bg-status-new',
    bar: 'bg-status-new',
  },
  existing: {
    badge: 'bg-status-existing-bg text-status-existing ring-status-existing/20',
    dot: 'bg-status-existing',
    bar: 'bg-status-existing',
  },
  dnp: {
    badge: 'bg-status-dnp-bg text-status-dnp ring-status-dnp/20',
    dot: 'bg-status-dnp',
    bar: 'bg-status-dnp',
  },
  qbo: {
    badge: 'bg-status-qbo-bg text-status-qbo ring-status-qbo/25',
    dot: 'bg-status-qbo',
    bar: 'bg-status-qbo',
  },
}

export function StatusBadge({ status, className }: { status: DomainStatus; className?: string }) {
  const meta = STATUS_META[status]
  return (
    <span
      title={meta.description}
      className={cn(
        'inline-flex h-5 items-center gap-1.5 rounded px-1.5 text-[11px] font-semibold ring-1 ring-inset',
        STATUS_STYLES[status].badge,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', STATUS_STYLES[status].dot)} aria-hidden="true" />
      {meta.label}
    </span>
  )
}
