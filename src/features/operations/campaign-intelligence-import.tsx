import {useState} from 'react';
import {CAMPAIGN_INTELLIGENCE_INSTRUCTIONS,campaignIntelligenceGaps,importCampaignIntelligence,type CampaignIntelligence} from '../../integrations/operations/campaign-intelligence-import.ts';

export function CampaignIntelligenceImport({value,onApply,disabled=false}:{value:CampaignIntelligence;onApply:(value:CampaignIntelligence)=>void;disabled?:boolean}){
 const [raw,setRaw]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const copy=async()=>{
  try{await navigator.clipboard.writeText(CAMPAIGN_INTELLIGENCE_INSTRUCTIONS);setError('');setNotice('Instructions and template copied.')}
  catch{setNotice('');setError('Clipboard access failed. Allow clipboard access in your browser and try again.')}
 };
 const apply=()=>{
  if(disabled||!raw.trim())return;
  setError('');setNotice('');
  try{
   const next=importCampaignIntelligence(raw,value),missing=campaignIntelligenceGaps(next);
   onApply(next);setRaw('');
   setNotice(missing.length?'Applied to form. Complete: '+missing.join(', ')+'.':'Applied to form. Review or edit the fields before creating the campaign.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to import campaign intelligence.')}
 };
 return <section aria-label="Import campaign intelligence" className="rounded-xl border border-border bg-muted/10 p-3 space-y-2">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-semibold">Import campaign intelligence</h4><p className="text-xs text-muted-foreground">Paste the formatted brief. Optional fields can be omitted.</p></div><button type="button" className="rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50" disabled={disabled} onClick={()=>void copy()}>Copy Instructions</button></div>
  <textarea aria-label="Campaign intelligence text" className="block w-full h-20 resize-none overflow-auto rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground" rows={3} placeholder="Paste campaign intelligence here…" value={raw} disabled={disabled} spellCheck={false} onChange={e=>{setRaw(e.target.value);setNotice('');setError('')}}/>
  <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className="rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background disabled:opacity-50" disabled={disabled||!raw.trim()} onClick={apply}>Apply to fields</button>{raw&&<button type="button" className="text-xs text-muted-foreground" disabled={disabled} onClick={()=>{setRaw('');setError('');setNotice('')}}>Clear</button>}</div>
  {error&&<p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}{notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}
 </section>;
}
