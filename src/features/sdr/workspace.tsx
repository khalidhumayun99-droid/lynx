import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  GitBranch,
  LayoutDashboard,
  MessageSquareText,
} from 'lucide-react'
import { LynxLogo } from '@/components/lynx-logo'
import { ThemeToggle } from '@/components/theme-toggle'

const SDR_DESTINATIONS = [
  {
    href: '/SDRChat',
    label: 'SDR Chat',
    description: 'Open the existing sales development assistant.',
    icon: MessageSquareText,
  },
  {
    href: '/SDR/Insights',
    label: 'Insights',
    description: 'Open the workspace for SDR dashboards.',
    icon: LayoutDashboard,
  },
  {
    href: '/SDR/MindMap',
    label: 'Mind Map',
    description: 'Open the blank mind map canvas.',
    icon: GitBranch,
  },
] as const

export function SdrWorkspaceFrame({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
          <Link to="/SDR" aria-label="SDR workspace home" className="inline-flex items-center gap-3">
            <LynxLogo className="h-7 w-auto" />
            <span className="hidden border-l pl-3 text-xs font-medium text-muted-foreground sm:inline">
              SDR Workspace
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Switch workspace
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <div className="pt-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            LYNX / SDR
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{title}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
        </div>

        <nav aria-label="SDR workspace sections" className="mt-8 grid gap-2 sm:grid-cols-3">
          {SDR_DESTINATIONS.map((destination) => {
            const Icon = destination.icon
            const active = pathname.toLowerCase() === destination.href.toLowerCase()
            return (
              <Link
                key={destination.href}
                to={destination.href}
                aria-current={active ? 'page' : undefined}
                className={[
                  'group flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors',
                  active
                    ? 'border-primary/30 bg-primary text-primary-foreground'
                    : 'bg-card/80 hover:border-foreground/20 hover:bg-accent',
                ].join(' ')}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span className="flex-1 font-medium">{destination.label}</span>
                <ChevronRight className="size-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            )
          })}
        </nav>

        <main className="mt-8">{children}</main>
      </div>
    </div>
  )
}

export function SdrWorkspaceHome() {
  return (
    <SdrWorkspaceFrame
      title="Your SDR workspace"
      description="Choose where to work. Your existing SDR Chat stays available; Insights and Mind Map are ready for their future workflows."
    >
      <section aria-labelledby="sdr-tools-title">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="sdr-tools-title" className="text-sm font-semibold">Workspace tools</h2>
          <span className="text-xs text-muted-foreground">3 sections</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {SDR_DESTINATIONS.map((destination, index) => {
            const Icon = destination.icon
            return (
              <Link
                key={destination.href}
                to={destination.href}
                className={[
                  'group flex min-h-56 flex-col justify-between rounded-2xl border p-6 shadow-sm transition-all duration-200',
                  'hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(15,23,42,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  index === 0 ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-foreground/20',
                ].join(' ')}
              >
                <div className="flex items-start justify-between">
                  <span className={['flex size-11 items-center justify-center rounded-xl border', index === 0 ? 'border-white/20 bg-white/10' : 'bg-muted/50'].join(' ')}>
                    <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="size-4 opacity-65 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">{destination.label}</h3>
                  <p className={['mt-2 text-xs leading-5', index === 0 ? 'text-primary-foreground/70' : 'text-muted-foreground'].join(' ')}>
                    {destination.description}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>
    </SdrWorkspaceFrame>
  )
}

export function SdrMindMapPage() {
  return (
    <SdrWorkspaceFrame title="Mind Map" description="A dedicated space for future mind maps.">
      <section aria-label="Blank mind map canvas" className="min-h-[540px] rounded-2xl border border-dashed bg-card/30" />
    </SdrWorkspaceFrame>
  )
}
