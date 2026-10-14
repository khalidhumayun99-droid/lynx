import { ArrowLeft, BriefcaseBusiness, ShieldCheck, UsersRound } from 'lucide-react'

export type UserRole = 'sir' | 'sdr'

export function IdentityGate({
  onSelect,
}: {
  onSelect: (role: UserRole) => void
}) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-5 py-10 text-foreground">
      <div className="pointer-events-none absolute inset-0 opacity-70" aria-hidden="true">
        <div className="absolute left-1/2 top-[-18rem] size-[36rem] -translate-x-1/2 rounded-full bg-primary/8 blur-3xl" />
        <div className="absolute bottom-[-20rem] right-[-8rem] size-[34rem] rounded-full bg-muted blur-3xl" />
      </div>

      <section className="relative z-10 w-full max-w-3xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-2xl border bg-card shadow-sm">
            <UsersRound className="size-5" strokeWidth={1.8} aria-hidden="true" />
          </div>

          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            LYNX
          </p>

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
            className="group rounded-2xl border bg-card p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <div className="mb-6 flex size-10 items-center justify-center rounded-xl border bg-muted/40">
              <BriefcaseBusiness className="size-4.5 text-muted-foreground group-hover:text-foreground" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="text-lg font-semibold tracking-[-0.02em]">SDR</div>
            <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
              Open the SDR workspace.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelect('sir')}
            className="group rounded-2xl border border-primary/30 bg-primary p-5 text-left text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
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
