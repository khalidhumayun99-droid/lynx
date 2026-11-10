import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { ThemeToggle } from '@/components/theme-toggle'
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Compass,
  ClipboardList,
  UsersRound,
  Database,
  History,
  Layers3,
  Megaphone,
  MessageSquareText,
  Plus,
  ShieldOff,
  TrendingUp,
} from 'lucide-react'

const NAV_ITEMS = [
  {
    label: 'New Run',
    to: '/',
    icon: Plus,
    end: true,
  },
  {
    label: 'History',
    to: '/history',
    icon: History,
  },
  {
    label: 'Clients',
    to: '/clients',
    icon: Layers3,
  },
  {
    label: 'Campaigns',
    to: '/campaigns',
    icon: Megaphone,
  },
  {
    label: 'Suppression',
    to: '/suppression',
    icon: ShieldOff,
  },
  {
    label: 'QBO',
    to: '/qbo',
    icon: Database,
  },
  {
    label: 'Analytics',
    to: '/analytics',
    icon: BarChart3,
  },
  {
    label: 'Market Intelligence',
    to: '/MarketIntelligence',
    icon: Compass,
  },
  {
    label: 'Market Analytics',
    to: '/market-analytics',
    icon: TrendingUp,
  },
  {
    label: 'Operations Hub',
    to: '/COEOps',
    icon: ClipboardList,
  },
  {
    label: 'ATL Clusters',
    to: '/ATLClusters',
    icon: UsersRound,
  },
  {
    label: 'SDR Chat',
    to: '/SDRChat',
    icon: MessageSquareText,
  },
]

export function AppLayout() {
  const [dockOpen, setDockOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-background text-foreground transition-colors duration-200">
      {/* Main application content */}
      <div className="min-w-0 pb-24">
        <Outlet />
      </div>

      {/* Dark / light mode toggle */}
      <div className="fixed bottom-4 right-4 z-50">
        <ThemeToggle />
      </div>

      {/* Bottom floating navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[-1px] z-50 flex justify-center px-4">
        <div className="pointer-events-auto flex min-w-0 max-w-full flex-col-reverse items-center gap-2">
          {/* Arrow control */}
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label={dockOpen ? 'Close navigation' : 'Open navigation'}
            className="
              flex size-10 items-center justify-center
              rounded-full
              border border-border
              bg-card/95
              text-muted-foreground
              shadow-[0_8px_24px_rgba(28,25,23,0.10)]
              backdrop-blur-xl
              transition-all
              duration-200
              ease-out
              hover:-translate-y-0.5
              hover:bg-accent
              hover:text-foreground
              hover:shadow-[0_10px_28px_rgba(28,25,23,0.13)]
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-ring/30
            "
          >
            {dockOpen ? (
              <ChevronDown
                className="size-4 transition-transform duration-200"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            ) : (
              <ChevronUp
                className="size-4 transition-transform duration-200"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            )}
          </button>

          {/* Expandable dock */}
          <div
            className={[
              `
                origin-bottom
                max-w-[calc(100vw-2rem)]
                overflow-x-auto
                overflow-y-hidden
                overscroll-x-contain
                rounded-2xl
                border border-border
                bg-card/95
                shadow-[0_18px_50px_rgba(28,25,23,0.14)]
                backdrop-blur-xl
                transition-all
                duration-300
                ease-[cubic-bezier(0.22,1,0.36,1)]
              `,
              dockOpen
                ? `
                    pointer-events-auto
                    translate-y-0
                    scale-100
                    opacity-100
                  `
                : `
                    pointer-events-none
                    translate-y-8
                    scale-[0.94]
                    opacity-0
                  `,
            ].join(' ')}
          >
            <nav
              aria-label="Primary navigation"
              className="flex w-max items-center gap-1.5 p-2"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDockOpen(false)}
                    className={({ isActive }) =>
                      [
                        `
                          group
                          flex min-w-[72px]
                          flex-col
                          items-center
                          gap-1.5
                          rounded-xl
                          px-3
                          py-2.5
                          text-[10px]
                          font-medium
                          transition-all
                          duration-150
                        `,
                        isActive
                          ? `
                              bg-primary
                              text-primary-foreground
                              shadow-sm
                            `
                          : `
                              text-muted-foreground
                              hover:-translate-y-0.5
                              hover:bg-accent
                              hover:text-foreground
                            `,
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className="size-4"
                          strokeWidth={isActive ? 2 : 1.7}
                          aria-hidden="true"
                        />

                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>
        </div>
      </div>
    </div>
  )
}