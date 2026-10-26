import { ArrowLeft, Layers } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/page-header'
import type { Section } from '@/lib/sections'
import { CoeOpsTestPage } from '@/features/karan/coe-ops/page'

export function SectionPage({ section }: { section: Section }) {
  useEffect(() => {
    document.title = `${section.title} — Domain Engine`
    return () => {
      document.title = 'Domain Engine — Prospecting Intelligence'
    }
  }, [section.title])

  if (section.path === 'COEOps') return <CoeOpsTestPage />

  return (
    <>
      <PageHeader section={section.group} title={section.title} />
      <main className="p-4 md:p-6">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card px-6 py-20 text-center">
          <div className="flex size-10 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground">
            <Layers className="size-5" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold">{section.title}</h2>
          <p className="max-w-md text-[13px] text-muted-foreground">{section.body}</p>
          <Link
            to="/"
            className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to New Run
          </Link>
        </div>
      </main>
    </>
  )
}
