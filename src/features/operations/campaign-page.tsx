import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Search,ArrowLeft} from 'lucide-react';
import {OgPageLead} from '@/features/lynx-og/core-work';
import {CampaignLauncher} from './campaign-launcher';

/** Direct employee task entrance. Existing COEOps/Operations role gates stay intact. */
export function CampaignWorkspacePage(){
 const [search,setSearch]=useState('');
 return <main className="og-operations-main mx-auto min-h-screen w-full max-w-[1540px] px-4 pb-16 pt-8 text-foreground sm:px-6 lg:px-10">
  <OgPageLead eyebrow="Core work / Campaigns" title="Campaign Workspace"
   description="Plan campaigns by numeric client ID; work from a compact task list and open detailed, audited task records."
   actions={<Link to="/MyWorkspace" className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold hover:bg-muted"><ArrowLeft className="size-4"/>My Workspace</Link>}/>
  <label className="relative mt-6 block max-w-md">
   <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
   <input aria-label="Search campaigns" placeholder="Find a campaign, client or ID" className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm" value={search} onChange={e=>setSearch(e.target.value)}/>
  </label>
  <CampaignLauncher search={search}/>
 </main>;
}
