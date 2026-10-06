
import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  ChevronsUpDown,
  History,
  Megaphone,
  Plus,
  Radar,
  Receipt,
  ShieldOff,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: string; icon: LucideIcon; count?: string }

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Prospecting',
    items: [
      { href: '/', label: 'New Run', icon: Plus },
      { href: '/history', label: 'History', icon: History, count: '248' },
    ],
  },
  {
    heading: 'Records',
    items: [
      { href: '/clients', label: 'Clients', icon: Building2, count: '4' },
      { href: '/campaigns', label: 'Campaigns', icon: Megaphone, count: '8' },
      { href: '/suppression', label: 'Suppression', icon: ShieldOff, count: '1.2k' },
      { href: '/qbo', label: 'QBO', icon: Receipt, count: '3.4k' },
    ],
  },
  {
    heading: 'Insights',
    items: [{ href: '/analytics', label: 'Analytics', icon: BarChart3 }],
  },
]

export function AppSidebar() {
  const { pathname } = useLocation()

  return (
    <aside className="sticky top-0 z-30 flex shrink-0 flex-col bg-sidebar text-sidebar-foreground md:h-dvh md:w-60 md:border-r md:border-sidebar-border">
      <div className="flex h-12 items-center gap-2.5 px-4 md:h-14">
        <div className="flex size-7 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
          <Radar className="size-4" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-sidebar-accent-foreground">
            Domain Engine
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-sidebar-muted">
            Prospecting Ops
          </span>
        </div>
      </div>

      <div className="hidden px-3 pb-3 md:block">
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md border border-sidebar-border bg-sidebar-accent/50 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-sidebar-accent"
        >
          <span className="flex size-5 items-center justify-center rounded bg-sidebar-border font-mono text-[10px] font-semibold text-sidebar-accent-foreground">
            MO
          </span>
          <span className="flex-1 truncate text-sidebar-accent-foreground">Manufacturing Ops</span>
          <ChevronsUpDown className="size-3.5 text-sidebar-muted" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Primary"
        className="flex gap-1 overflow-x-auto border-t border-sidebar-border px-2 py-2 md:flex-1 md:flex-col md:gap-4 md:overflow-y-auto md:border-t-0 md:px-3 md:py-1"
      >
        {NAV.map((group) => (
          <div key={group.heading} className="flex gap-1 md:flex-col md:gap-0.5">
            <p className="hidden px-2 pb-1 text-[10px] font-medium uppercase tracking-[0.08em] text-sidebar-muted md:block">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group flex shrink-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      active ? 'text-sidebar-primary' : 'text-sidebar-muted group-hover:text-sidebar-foreground',
                    )}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                  {item.count && (
                    <span className="ml-auto hidden font-mono text-[10px] tabular-nums text-sidebar-muted md:inline">
                      {item.count}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="hidden border-t border-sidebar-border p-3 md:block">
        <div className="flex items-center gap-2 rounded-md px-1.5 py-1">
          <span className="flex size-7 items-center justify-center rounded-full bg-sidebar-accent text-[11px] font-semibold text-sidebar-accent-foreground">
            MR
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-medium text-sidebar-accent-foreground">Maya Reyes</p>
            <p className="truncate text-[11px] text-sidebar-muted">Research Lead</p>
          </div>
          <span className="flex items-center gap-1 text-[10px] text-sidebar-muted">
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Synced
          </span>
        </div>
      </div>
    </aside>
  )
}
