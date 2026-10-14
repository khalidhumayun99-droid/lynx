import { ArrowLeft, BriefcaseBusiness, ShieldCheck } from 'lucide-react'
import { LynxLogo } from '@/components/lynx-logo'

export type UserRole = 'sir' | 'sdr'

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

export function IdentityGate({
  onSelect,
}: {
  onSelect: (role: UserRole) => void
}) {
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
            Choose your workspace.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelect('sdr')}
            className="group rounded-2xl border bg-card/90 p-5 text-left shadow-[0_16px_44px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-foreground/20 hover:shadow-[0_20px_54px_rgba(15,23,42,0.13)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <div className="mb-6 flex size-10 items-center justify-center rounded-xl border bg-muted/50">
              <BriefcaseBusiness
                className="size-4.5 text-muted-foreground transition-colors group-hover:text-foreground"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </div>
            <div className="text-lg font-semibold tracking-[-0.02em]">SDR</div>
            <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
              Open the SDR workspace.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelect('sir')}
            className="group rounded-2xl border border-primary/30 bg-primary/95 p-5 text-left text-primary-foreground shadow-[0_16px_44px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_20px_58px_rgba(15,23,42,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <div className="mb-6 flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/10">
              <ShieldCheck className="size-4.5" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="text-lg font-semibold tracking-[-0.02em]">SIR</div>
            <p className="mt-1.5 text-[12px] leading-5 text-primary-foreground/70">
              Open the current Prospecting Intelligence workspace.
            </p>
          </button>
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
