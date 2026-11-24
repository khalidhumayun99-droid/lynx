import { ArrowLeft, Layers } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { OgPageLead, OgFocusLine } from '@/features/lynx-og/core-work'
import type { Section } from '@/lib/sections'

export function SectionPage({ section }: { section: Section }) {
  useEffect(() => {
    document.title = `${section.title} — Domain Engine`
    return () => { document.title = 'Domain Engine — Prospecting Intelligence' }
  }, [section.title])
  return <main className="og-utility-main">
    <OgPageLead eyebrow={'Domain Engine / '+section.group} title={section.title} description={section.body}/>
    <OgFocusLine>Workspace availability</OgFocusLine>
    <section className="og-utility-empty og-core-card" aria-label={section.title+' availability'}>
      <span className="og-utility-icon"><Layers size={23} aria-hidden="true"/></span>
      <h2>This workspace is not connected yet.</h2>
      <p>The existing route is a placeholder for future functionality. No live records or fabricated results are displayed here.</p>
      <Link to="/DomainEngine" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"><ArrowLeft size={15}/>Back to live Domain Engine</Link>
    </section>
  </main>
}
