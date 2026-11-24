import { History, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { OgPageLead } from '@/features/lynx-og/core-work'
import { ProspectingRun } from '@/components/run/prospecting-run'
import { CAMPAIGNS, CLIENTS, SAMPLE_INPUT } from '@/lib/data'

export function NewRunPage() {
  return <main className="og-utility-main">
    <OgPageLead eyebrow="Core work / Prospecting preview" title="Prospecting Run" description="Explore the existing prospecting classification workflow using its preconfigured example inputs." actions={<div className="flex flex-wrap gap-2"><Link to="/history" className="inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs font-semibold"><History size={15}/>Run history</Link><Link to="/DomainEngine" className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Live Domain Engine <ArrowRight size={15}/></Link></div>}/>
    <p className="og-core-card p-4 text-xs text-muted-foreground">Prospecting preview uses the existing example client and campaign catalog. Do not treat its preview classifications as verified live company intelligence.</p>
    <ProspectingRun clients={CLIENTS} campaigns={CAMPAIGNS} initialInput={SAMPLE_INPUT} />
  </main>
}
