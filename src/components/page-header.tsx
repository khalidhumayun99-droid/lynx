import { LynxLogo } from '@/components/lynx-logo'
import { useWorkspaceSwitcher } from '@/lib/workspace-switch'
import {useOgShell} from '@/features/lynx-og/shell'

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
  const og=useOgShell()
  if(og)return <header className="og-module-header"><span>{title}<small>{section}</small></span><div className="og-module-header-actions">{children}</div></header>

  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:h-14 md:px-6">
      <button
        type="button"
        onClick={() => switchWorkspace?.()}
        className="group inline-flex shrink-0 items-center rounded-md px-1 py-1 text-foreground transition-all hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        aria-label={`LYNX — switch workspace from ${section} ${title}`}
        title="Switch workspace"
      >
        <LynxLogo className="h-6 w-auto md:h-7" />
      </button>

      <div className="ml-auto flex items-center gap-2">{children}</div>
    </header>
  )
}
