import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/page-header'

export function NotFoundPage() {
  return (
    <>
      <PageHeader section="Domain Engine" title="Not found" />
      <main className="flex flex-col items-center justify-center gap-3 px-6 py-24 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">404</p>
        <h2 className="text-sm font-semibold">This page doesn&apos;t exist</h2>
        <Link
          to="/"
          className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to New Run
        </Link>
      </main>
    </>
  )
}
