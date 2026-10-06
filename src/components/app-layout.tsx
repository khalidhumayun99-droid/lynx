import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Database,
  History,
  Layers3,
  Megaphone,
  Plus,
  ShieldOff,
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
]

export function AppLayout() {
  const [dockOpen, setDockOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-[#f7f7f5] text-[#1c1917]">
      {/* Main application content */}
      <div className="min-w-0 pb-24">
        <Outlet />
      </div>

      {/* Bottom floating navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[-1px] z-50 flex justify-center px-4">
        <div className="pointer-events-auto flex flex-col-reverse items-center gap-2">

          {/* Arrow control */}
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label={
              dockOpen
                ? 'Close navigation'
                : 'Open navigation'
            }
            className="
              flex size-10 items-center justify-center
              rounded-full
              border border-[#e7e5e4]
              bg-white/95
              text-[#57534e]
              shadow-[0_8px_24px_rgba(28,25,23,0.10)]
              backdrop-blur-xl
              transition-all
              duration-200
              ease-out
              hover:-translate-y-0.5
              hover:bg-[#fafaf9]
              hover:text-[#1c1917]
              hover:shadow-[0_10px_28px_rgba(28,25,23,0.13)]
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-[#78716c]/30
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
                overflow-hidden
                rounded-2xl
                border border-[#e7e5e4]
                bg-white/95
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
              className="flex items-center gap-1.5 p-2"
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
                              bg-[#292524]
                              text-white
                              shadow-sm
                            `
                          : `
                              text-[#78716c]
                              hover:-translate-y-0.5
                              hover:bg-[#f5f5f4]
                              hover:text-[#1c1917]
                            `,
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className="size-4"
                          strokeWidth={
                            isActive ? 2 : 1.7
                          }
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