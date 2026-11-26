import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { OgPageLead } from '@/features/lynx-og/core-work'

export function NotFoundPage() {
  return <main className="og-utility-main">
    <OgPageLead eyebrow="LYNX / Navigation" title="Page not found" description="This destination may have moved or may not exist."/>
    <section className="og-utility-empty og-core-card">
      <span className="og-utility-icon"><Compass size={24} aria-hidden="true"/></span>
      <p className="og-core-kicker">404</p>
      <h2>Find your next destination.</h2>
      <p>Return to your workspace or use Navigate to locate an existing tool.</p>
      <Link to="/MyWorkspace" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"><ArrowLeft size={15}/>My Workspace</Link>
    </section>
  </main>
}
