import { ChevronRight } from 'lucide-react'
import { useWorkspaceSwitcher } from '@/lib/workspace-switch'

export function PageHeader({
  section,
  title,
  children,
}: {
  section: string
  title: string
  children?: React.ReactNode
}) {
  const switchWorkspace = useWorkspaceSwitcher()

  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:h-14 md:px-6">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <button
          type="button"
          onClick={() => switchWorkspace?.()}
          className="group inline-flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-accent"
          aria-label="Switch workspace"
          title="Switch workspace"
        >
          <span className="flex size-6 items-center justify-center rounded-md bg-primary text-[10px] font-black tracking-[-0.08em] text-primary-foreground">
            LX
          </span>
          <span className="text-[11px] font-black tracking-[0.18em] text-foreground">
            LYNX
          </span>
        </button>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
        <span className="hidden text-muted-foreground sm:inline">{section}</span>
        <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block" aria-hidden="true" />
        <h1 className="truncate font-semibold tracking-tight text-foreground">{title}</h1>
      </nav>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </header>
  )
}
