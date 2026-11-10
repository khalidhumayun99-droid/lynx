import { useState } from 'react'
import {
  ArrowLeft,
  BriefcaseBusiness,
  BarChart3,
  MessageSquareText,
  ChevronRight,
  ClipboardList,
  Database,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { LynxLogo } from '@/components/lynx-logo'

export type UserRole = 'sir' | 'sdr'
export type SdrDestination = 'insights' | 'sdr-chat'
export type SirDestination = 'domain-engine' | 'market-intelligence' | 'operations'

function ManufacturingBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#f8fafc_0%,#ffffff_42%,#f3f4f6_100%)] dark:bg-[linear-gradient(135deg,#111827_0%,#0f172a_44%,#111827_100%)]" />

      <div
        className="absolute inset-0 opacity-[0.34] dark:opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(71,85,105,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(71,85,105,0.12) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      />

      <div className="absolute left-[-12rem] top-[-14rem] size-[36rem] rounded-full border border-slate-300/55 dark:border-slate-600/30" />
      <div className="absolute left-[-8rem] top-[-10rem] size-[28rem] rounded-full border border-slate-300/45 dark:border-slate-600/25" />
      <div className="absolute bottom-[-16rem] right-[-10rem] size-[38rem] rounded-full border border-slate-300/55 dark:border-slate-600/30" />
      <div className="absolute bottom-[-10rem] right-[-5rem] size-[28rem] rounded-full border border-slate-300/45 dark:border-slate-600/25" />

      <svg
        className="absolute inset-0 h-full w-full text-slate-500/30 dark:text-slate-400/15"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M0 635H210V560H278V635H372V505H448V635H525" />
          <path d="M915 210H1038V162H1098V210H1195V118H1275V210H1440" />
          <path d="M0 670H162V618H232V670H315V590H382V670H470" />
          <path d="M970 754H1078V703H1146V754H1225V675H1302V754H1440" />
          <circle cx="215" cy="245" r="58" />
          <circle cx="215" cy="245" r="32" />
          <circle cx="1210" cy="630" r="74" />
          <circle cx="1210" cy="630" r="43" />
          <path d="M215 187V126M215 303V364M157 245H96M273 245H334" />
          <path d="M1210 556V495M1210 704V765M1136 630H1075M1284 630H1345" />
          <path d="M76 120H325" strokeDasharray="4 8" />
          <path d="M1110 318H1370" strokeDasharray="4 8" />
          <path d="M104 405C210 355 298 360 395 400" strokeDasharray="3 10" />
          <path d="M1040 450C1148 410 1250 414 1365 470" strokeDasharray="3 10" />
        </g>

        <g fill="currentColor">
          <circle cx="215" cy="126" r="4" />
          <circle cx="334" cy="245" r="4" />
          <circle cx="1210" cy="495" r="4" />
          <circle cx="1345" cy="630" r="4" />
          <circle cx="396" cy="400" r="3" />
          <circle cx="1040" cy="450" r="3" />
        </g>
      </svg>

      <div className="absolute left-[7%] top-[16%] hidden font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500/40 lg:block dark:text-slate-400/20">
        <div>R 0.8</div>
        <div className="mt-1">G120</div>
        <div className="mt-1">CNC / MFG</div>
      </div>

      <div className="absolute bottom-[15%] right-[8%] hidden text-right font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500/40 lg:block dark:text-slate-400/20">
        <div>Production Intelligence</div>
        <div className="mt-1">Accounts / Buyers / Markets</div>
      </div>

      <div className="absolute left-1/2 top-1/2 h-[38rem] w-[64rem] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 blur-3xl dark:bg-slate-950/55" />
      <div className="absolute left-[18%] top-[20%] size-40 rounded-full bg-blue-500/5 blur-3xl" />
      <div className="absolute bottom-[18%] right-[18%] size-44 rounded-full bg-slate-500/10 blur-3xl dark:bg-blue-400/5" />
    </div>
  )
}

const SIR_DESTINATIONS = [
  {
    id: 'domain-engine' as const,
    label: 'DOMAIN ENGINE',
    description: 'Open Prospecting Intelligence and domain operations.',
    icon: Database,
  },
  {
    id: 'market-intelligence' as const,
    label: 'MARKET INTELLIGENCE',
    description: 'Open the Market Intelligence workspace.',
    icon: TrendingUp,
  },
]

export function IdentityGate({
  onSelect,
  onSelectSdrDestination,
  onSelectSirDestination,
}: {
  onSelect: (role: UserRole) => void
  onSelectSdrDestination?: (destination: SdrDestination) => void
  onSelectSirDestination?: (destination: SirDestination) => void
}) {
  const [sirOpen, setSirOpen] = useState(false)
  const [sdrOpen, setSdrOpen] = useState(false)
  const isSdrPreview = import.meta.env.VITE_ATL_SYNTHETIC_PREVIEW === 'true'

  function chooseSdrDestination(destination: SdrDestination){
    if(onSelectSdrDestination)onSelectSdrDestination(destination)
    else onSelect('sdr')
  }

  function chooseSirDestination(destination: SirDestination) {
    if (onSelectSirDestination) {
      onSelectSirDestination(destination)
      return
    }

    if (destination === 'domain-engine') onSelect('sir')
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-5 py-10 text-foreground">
      <ManufacturingBackdrop />

      <section className="relative z-10 w-full max-w-3xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex justify-center text-foreground">
            <LynxLogo className="h-8 w-auto sm:h-9" />
          </div>

          <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            WHO AM I?
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            {isSdrPreview?'SDR Insights design preview. Select SDR, then Insights or SDR Chat.':'Choose your workspace.'}
          </p>
        </div>

        <div className={isSdrPreview?"mx-auto grid max-w-lg gap-3":"grid gap-3 sm:grid-cols-2"}>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setSdrOpen(current => !current)}
              aria-expanded={sdrOpen}
              aria-controls="sdr-workspace-options"
              className="group w-full rounded-2xl border bg-card/90 p-5 text-left shadow-[0_16px_44px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-foreground/20 hover:shadow-[0_20px_54px_rgba(15,23,42,0.13)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <div className="flex items-start justify-between">
                <span className="mb-6 flex size-10 items-center justify-center rounded-xl border bg-muted/50">
                  <BriefcaseBusiness className="size-4.5 text-muted-foreground transition-colors group-hover:text-foreground" strokeWidth={1.8}/>
                </span>
                <ChevronRight className={'mt-2 size-4 text-muted-foreground transition-transform '+(sdrOpen?'rotate-90':'')}/>
              </div>
              <div className="text-lg font-semibold tracking-[-0.02em]">SDR</div>
              <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">Open the SDR workspace.</p>
            </button>
            {sdrOpen && <div id="sdr-workspace-options" className="mt-3 grid gap-2 rounded-2xl border bg-card/90 p-3 shadow-sm">
              <button type="button" onClick={()=>chooseSdrDestination('insights')}
                className="group flex items-center gap-3 rounded-xl border bg-background px-4 py-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50">
                <span className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600"><BarChart3 className="size-5"/></span>
                <span className="flex-1"><strong className="block text-sm">INSIGHTS</strong><span className="mt-1 block text-xs text-muted-foreground">CHUCK performance dashboard</span></span>
                <ChevronRight className="size-4 text-muted-foreground"/>
              </button>
              <button type="button" onClick={()=>chooseSdrDestination('sdr-chat')}
                className="group flex items-center gap-3 rounded-xl border bg-background px-4 py-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50">
                <span className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600"><MessageSquareText className="size-5"/></span>
                <span className="flex-1"><strong className="block text-sm">SDR CHAT</strong><span className="mt-1 block text-xs text-muted-foreground">Existing SDR conversation workspace</span></span>
                <ChevronRight className="size-4 text-muted-foreground"/>
              </button>
            </div>}
          </div>

          <button
            type="button"
            onClick={() => setSirOpen((current) => !current)}
            aria-expanded={sirOpen}
            className={"group rounded-2xl border border-primary/30 bg-primary/95 p-5 text-left text-primary-foreground shadow-[0_16px_44px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_20px_58px_rgba(15,23,42,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30" + (isSdrPreview?" hidden":"")}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-6 flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                  <ShieldCheck className="size-4.5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <div className="text-lg font-semibold tracking-[-0.02em]">SIR</div>
                <p className="mt-1.5 text-[12px] leading-5 text-primary-foreground/70">
                  Open intelligence workspaces.
                </p>
              </div>

              <div className="mt-auto flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10">
                <ChevronRight
                  className={[
                    'size-4 transition-transform duration-300 ease-out',
                    sirOpen ? 'rotate-90' : 'rotate-0',
                  ].join(' ')}
                  aria-hidden="true"
                />
              </div>
            </div>
          </button>
                    <button
            type="button"
            onClick={() => {
              if (onSelectSirDestination) onSelectSirDestination('operations')
              else onSelect('sir')
            }}
            className={"group flex items-start gap-4 rounded-2xl border bg-card/90 p-5 text-left shadow-[0_16px_44px_rgba(15,23,42,0.08)] transition-all hover:-translate-y-1 hover:border-foreground/20 hover:shadow-lg sm:col-span-2" + (isSdrPreview?" hidden":"")}
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border bg-muted/60">
              <ClipboardList className="size-5 text-muted-foreground" strokeWidth={1.8}/>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold tracking-tight">OPERATIONS HUB</div>
              <p className="mt-1 text-[12px] leading-5 text-muted-foreground">Shared SIR and ATL workspace for cleaned sheets, approvals and delivery dates.</p>
              <p className="mt-2 text-[10px] font-medium text-muted-foreground">No employee login during the network-restricted pilot.</p>
            </div>
            <ChevronRight className="mt-2 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1"/>
          </button>
        </div>

        <div
          className={[
            'grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            isSdrPreview && 'hidden',
            sirOpen
              ? 'mt-3 grid-rows-[1fr] opacity-100'
              : 'mt-0 grid-rows-[0fr] opacity-0',
          ].join(' ')}
        >
          <div className="overflow-hidden">
            <div className="grid gap-2 rounded-2xl border bg-card/85 p-2 shadow-[0_16px_44px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:grid-cols-2">
              {SIR_DESTINATIONS.map((destination, index) => {
                const Icon = destination.icon

                return (
                  <button
                    key={destination.id}
                    type="button"
                    onClick={() => chooseSirDestination(destination.id)}
                    className={[
                      'group flex min-h-[112px] flex-col rounded-xl border bg-background/75 p-3.5 text-left transition-all duration-200',
                      'hover:-translate-y-0.5 hover:border-foreground/20 hover:bg-card hover:shadow-sm',
                      sirOpen
                        ? 'translate-y-0 opacity-100'
                        : 'translate-y-2 opacity-0',
                    ].join(' ')}
                    style={{ transitionDelay: sirOpen ? `${index * 55}ms` : '0ms' }}
                  >
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <span className="flex size-8 items-center justify-center rounded-lg border bg-muted/45 text-muted-foreground transition-colors group-hover:text-foreground">
                        <Icon className="size-4" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <ChevronRight
                        className="size-3.5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="text-[12px] font-semibold tracking-[0.03em]">
                      {destination.label}
                    </div>
                    <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
                      {destination.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

export function SdrPlaceholder({
  onBack,
}: {
  onBack: () => void
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 text-foreground">
      <section className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back
        </button>

        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          LYNX
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">SDR workspace</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          SDR is ready for the next flow. The existing SIR workspace is unchanged.
        </p>
      </section>
    </main>
  )
}
