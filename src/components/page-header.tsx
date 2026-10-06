import { ChevronRight } from 'lucide-react'

export function PageHeader({
  section,
  title,
  children,
}: {
  section: string
  title: string
  children?: React.ReactNode
}) {
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur md:h-14 md:px-6">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <span className="text-muted-foreground">{section}</span>
        <ChevronRight className="size-3.5 text-muted-foreground/60" aria-hidden="true" />
        <h1 className="truncate font-semibold tracking-tight text-foreground">{title}</h1>
      </nav>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </header>
  )
}
