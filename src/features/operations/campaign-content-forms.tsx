import {useEffect,useState,type ReactNode} from 'react';
import {CAMPAIGN_TYPES,CAMPAIGN_ANGLES,REFERENCE_PURPOSES,BRIEF_LIST_LIMIT,emptyCall,emptyEmailDrafts,emptyEmailDraft,emailDraftsFromStored,normalizeBrief,normalizeScript,type Brief,type CallPlaybook,type EmailSequence,type EmailDrafts,type EmailDraft,type ScriptKind,type ScriptContent} from '../../integrations/operations/campaign-content.ts';
import {type BriefScope,resolveBriefScope} from '../../integrations/operations/campaign-collaboration.ts';
import {briefTemplate,importBrief,CALL_PLAYBOOK_INSTRUCTIONS,EMAIL_DRAFTS_INSTRUCTIONS,importCompactCall,importCompactEmails,callImportGaps,emailImportGaps} from '../../integrations/operations/campaign-text-import.ts';
import {StructuredTextImport,CompactContentImport} from './structured-text-import';
import {getCampaignContent,getCampaignChoices,saveCampaignContent,type CampaignChoice,type CampaignContent,type CampaignRecord,type ContentVersion} from './campaign-client';
const field='w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-foreground/40';
const btn='rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50';
const primary='rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background disabled:opacity-50';
const human=(v:string)=>v.toLowerCase().replaceAll('_',' ').replace(/^\w/,x=>x.toUpperCase());
function Section({title,children,collapsible=false,defaultOpen=false}:{title:string;children:ReactNode;collapsible?:boolean;defaultOpen?:boolean}){
 const body=<div className="grid gap-3 sm:grid-cols-2">{children}</div>
 return collapsible?<details open={defaultOpen} className="space-y-3 rounded-xl border border-border p-3 sm:p-4"><summary className="cursor-pointer text-sm font-semibold">{title}</summary>{body}</details>:<section className="space-y-3 rounded-xl border border-border p-3 sm:p-4"><h4 className="text-sm font-semibold">{title}</h4>{body}</section>
}
function Text({label,value,onChange,max=240,long=false,required=false}:{label:string;value:string;onChange:(v:string)=>void;max?:number;long?:boolean;required?:boolean}){
 return <label className={'block space-y-1 text-xs font-semibold '+(long?'sm:col-span-2':'')}><span>{label}{required?' *':''}</span>{long?<textarea aria-label={label+(required?' *':'')} className={field+' resize-y'} rows={3} value={value} maxLength={max} required={required} onChange={e=>onChange(e.target.value)}/>:<input aria-label={label+(required?' *':'')} className={field} value={value} maxLength={max} required={required} onChange={e=>onChange(e.target.value)}/>}</label>
}
function Choice<T extends string>({label,value,choices,onChange,empty=false}:{label:string;value:T|'';choices:readonly T[];onChange:(v:T|'')=>void;empty?:boolean}){
 return <label className="block space-y-1 text-xs font-semibold"><span>{label}</span><select aria-label={label} className={field} value={value} required={empty} onChange={e=>onChange(e.target.value as T|'')}>{empty&&<option value="">Select</option>}{choices.map(c=><option key={c} value={c}>{human(c)}</option>)}</select></label>
}
function NumberField({label,value,onChange,min=0,max=1000000,required=false}:{label:string;value:number|null;onChange:(v:number|null)=>void;min?:number;max?:number;required?:boolean}){
 return <label className="block space-y-1 text-xs font-semibold"><span>{label}</span><input className={field} type="number" step={1} min={min} max={max} value={value??''} required={required} onChange={e=>onChange(e.target.value===''?null:Number(e.target.value))}/></label>
}
function Values({label,values,onChange,max=30,chars=240}:{label:string;values:string[];onChange:(v:string[])=>void;max?:number;chars?:number}){
 return <div className="space-y-2"><p className="text-xs font-semibold">{label}</p>{values.map((v,i)=><div key={i} className="flex items-start gap-2"><input aria-label={label+' '+(i+1)} className={field} value={v} maxLength={chars} onChange={e=>onChange(values.map((x,j)=>j===i?e.target.value:x))}/><button type="button" className={btn} aria-label={'Remove '+label+' '+(i+1)} onClick={()=>onChange(values.filter((_,j)=>j!==i))}>Remove</button></div>)}<button type="button" className={btn} disabled={values.length>=max} onClick={()=>onChange([...values,''])}>+ Add {label.toLowerCase()}</button></div>
}
const briefLists=['products','industries','subIndustries','geographies','companyTypes','applications','buyerFunctions','designations'] as const;
const labels={products:'Product / capability',industries:'Industry',subIndustries:'Sub-industry',geographies:'Geography',companyTypes:'Company type',applications:'Application',buyerFunctions:'Buyer function',designations:'Designation'};
export function cleanBrief(b:Brief):Brief{
 const cleaned={...b,references:b.references.filter(r=>r.name.trim())};
 for(const k of briefLists)cleaned[k]=b[k].filter(v=>v.trim());
 return normalizeBrief(cleaned);
}
// Fetch only on demand, discard stale responses when the selected client changes.
function useCampaignChoices(clientId:number,enabled:boolean,excludeId=''){
 const [state,setState]=useState<{clientId:number;rows:CampaignChoice[];loading:boolean;error:string;truncated:boolean}>({clientId:0,rows:[],loading:false,error:'',truncated:false});
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!enabled||!clientId)return;
  const controller=new AbortController();
  setState({clientId,rows:[],loading:true,error:'',truncated:false});
  void getCampaignChoices(clientId,controller.signal).then(r=>{
   if(!controller.signal.aborted)setState({clientId,rows:r.campaigns,loading:false,error:'',truncated:r.scan_truncated});
  }).catch(e=>{if(!controller.signal.aborted)setState({clientId,rows:[],loading:false,error:e instanceof Error?e.message:'Unable to load campaigns',truncated:false})});
  return()=>controller.abort();
 },[clientId,enabled,attempt]);
 const current=enabled&&state.clientId===clientId;
 return {rows:current?state.rows.filter(r=>r.campaign_id!==excludeId):[],loading:enabled&&!!clientId&&(!current||state.loading),error:current?state.error:'',truncated:current&&state.truncated,retry:()=>setAttempt(x=>x+1)};
}
export function BriefFields({value:b,onChange,clientId,excludeId,scope='all',creation=false}:{value:Brief;onChange:(v:Brief)=>void;clientId:number;excludeId?:string;scope?:BriefScope;creation?:boolean}){
 const choices=useCampaignChoices(clientId,b.type==='RETAINED'||b.type==='REFINED',excludeId);
 const predecessors=choices.rows;
 const set=<K extends keyof Brief>(k:K,v:Brief[K])=>onChange({...b,[k]:v});
 const previous=b.previousCampaignId&&!predecessors.some(c=>c.campaign_id===b.previousCampaignId);
 return <div className="space-y-3">
 {scope!=='targeting'&&<><Section title="Campaign classification" collapsible defaultOpen>
 {!creation&&<Choice label="Campaign type *" value={b.type} choices={CAMPAIGN_TYPES} empty onChange={v=>onChange({...b,type:v,previousCampaignId:v==='NEW'?'':b.previousCampaignId})}/>}
 <Choice label="Campaign angle *" value={b.angle} choices={CAMPAIGN_ANGLES} empty onChange={v=>set('angle',v)}/>
 {!creation&&<label className="block space-y-1 text-xs font-semibold">Execution month *<input className={field} type="month" required value={b.executionMonth} onChange={e=>set('executionMonth',e.target.value)}/></label>}
 {!creation&&(b.type==='RETAINED'||b.type==='REFINED')&&<label className="block space-y-1 text-xs font-semibold sm:col-span-2">Previous campaign *<select className={field} required value={b.previousCampaignId} onChange={e=>set('previousCampaignId',e.target.value)}><option value="">Select previous campaign</option>{previous&&<option value={b.previousCampaignId}>{b.previousCampaignId} (recorded predecessor)</option>}{predecessors.map(c=><option key={c.campaign_id} value={c.campaign_id}>{c.title} · {c.campaign_id}</option>)}</select>{!clientId&&<span className="text-muted-foreground">Select a client first.</span>}{choices.loading&&<span role="status">Loading previous campaigns…</span>}{choices.error&&<span role="alert">{choices.error} <button type="button" className={btn} onClick={choices.retry}>Retry</button></span>}{choices.truncated&&<span className="text-muted-foreground">Showing latest 200 campaigns.</span>}{clientId&&!choices.loading&&!choices.error&&!predecessors.length&&!previous&&<span className="text-muted-foreground">No previous campaign available.</span>}</label>}
 </Section>
 <Section title="Strategy" collapsible defaultOpen>
 <Text label="Objective" value={b.objective} onChange={v=>set('objective',v)} max={2000} long/>
 <Text label="Strategic reasoning / hypothesis" value={b.hypothesis} onChange={v=>set('hypothesis',v)} max={4000} long/>
 </Section></>}
 {scope!=='objective'&&<><Section title="Qualification & client instructions" collapsible defaultOpen>
 <Text label="Qualification criteria" value={b.qualification} onChange={v=>set('qualification',v)} max={3000} long/>
 <Text label="Exclusion criteria" value={b.exclusions} onChange={v=>set('exclusions',v)} max={3000} long/>
 <Text label="Client instructions" value={b.clientInstructions} onChange={v=>set('clientInstructions',v)} max={3000} long/>
 </Section>
 <Section title="Ideal customer profile" collapsible>{briefLists.map(k=><Values key={k} max={BRIEF_LIST_LIMIT} label={labels[k]} values={b[k]} onChange={v=>set(k,v)}/>)}
 <Text label="Company size" value={b.companySize} onChange={v=>set('companySize',v)}/>
 <div className="space-y-2 sm:col-span-2"><p className="text-xs font-semibold">Reference companies and exclusions</p>{b.references.map((r,i)=><div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"><Text label="Company or domain" value={r.name} onChange={name=>set('references',b.references.map((x,j)=>i===j?{...x,name}:x))}/><Choice label="Purpose" value={r.purpose} choices={REFERENCE_PURPOSES} onChange={purpose=>{if(purpose)set('references',b.references.map((x,j)=>i===j?{...x,purpose}:x))}}/><button type="button" className={btn} onClick={()=>set('references',b.references.filter((_,j)=>i!==j))}>Remove</button></div>)}<button type="button" className={btn} disabled={b.references.length>=30} onClick={()=>set('references',[...b.references,{name:'',purpose:'REFERENCE'}])}>+ Add reference company</button></div>
 </Section></>}
 {scope!=='targeting'&&<Section title="Targets and duration" collapsible>
 <NumberField label="Companies" value={b.targetCompanies} onChange={v=>set('targetCompanies',v)}/>
 <NumberField label="Contacts" value={b.targetContacts} onChange={v=>set('targetContacts',v)}/>
 <NumberField label="QBOs" value={b.targetQbos} onChange={v=>set('targetQbos',v)}/>
 <NumberField label="Minimum run days" value={b.minimumRunDays} min={1} max={366} required onChange={v=>set('minimumRunDays',v??21)}/>
 </Section>}</div>
}
function StudioBriefRead({b}:{b:Brief}){
 const groups:{title:string;open?:boolean;fields:{label:string;value:string|string[];wide?:boolean}[]}[]=[
  {title:'Strategic intent',open:true,fields:[{label:'Objective',value:b.objective,wide:true},{label:'Hypothesis',value:b.hypothesis,wide:true}]},
  {title:'Target market & capability',fields:[{label:'Product / capability',value:b.products},{label:'Industry',value:b.industries},{label:'Sub-industry',value:b.subIndustries},{label:'Geography',value:b.geographies}]},
  {title:'Ideal customer & buyer',fields:[{label:'Company type',value:b.companyTypes},{label:'Company size',value:b.companySize},{label:'Application',value:b.applications},{label:'Buyer function',value:b.buyerFunctions},{label:'Designation',value:b.designations}]},
  {title:'Qualification & guidance',fields:[{label:'Qualification',value:b.qualification,wide:true},{label:'Exclusions',value:b.exclusions,wide:true},{label:'Client instructions',value:b.clientInstructions,wide:true},{label:'Reference companies',value:b.references.map(r=>r.name+' ('+human(r.purpose)+')'),wide:true}]},
  {title:'Campaign planning',fields:[{label:'Classification',value:[b.type,b.angle].filter(Boolean).map(human)},{label:'Execution cycle',value:[b.executionMonth,b.slot?'Campaign '+b.slot:''].filter(Boolean).join(' · ')},{label:'Previous campaign',value:b.previousCampaignId},{label:'Minimum duration',value:b.minimumRunDays+' days'},{label:'Companies target',value:b.targetCompanies==null?'':String(b.targetCompanies)},{label:'Contacts target',value:b.targetContacts==null?'':String(b.targetContacts)},{label:'QBO target',value:b.targetQbos==null?'':String(b.targetQbos)}]}
 ];
 const present=(v:string|string[])=>Array.isArray(v)?v.some(x=>x.trim()):!!v.trim();
 return <div className="cs-document">{groups.map(g=><details className="cs-doc-group" key={g.title} open={g.open||undefined}><summary>{g.title}<small>{g.fields.filter(f=>present(f.value)).length} / {g.fields.length} recorded</small></summary><dl>{g.fields.map(f=><div key={f.label} className={f.wide?'wide':undefined}><dt>{f.label}</dt><dd className={!present(f.value)?'empty':undefined}>{!present(f.value)?'Not recorded':Array.isArray(f.value)?<span className="cs-doc-tags">{f.value.filter(x=>x.trim()).map((v,i)=><span key={i}>{v}</span>)}</span>:f.value}</dd></div>)}</dl></details>)}</div>;
}
export function BriefRead({b,studio=false}:{b:Brief;studio?:boolean}){
 if(studio)return <StudioBriefRead b={b}/>;
 return <dl className="grid gap-3 sm:grid-cols-2 text-sm">
 {([['Classification',[b.type,b.angle].filter(Boolean).map(human).join(' · ')],['Execution cycle',[b.executionMonth,b.slot?'Campaign '+b.slot:''].filter(Boolean).join(' · ')],['Previous campaign',b.previousCampaignId],['Objective',b.objective],['Hypothesis',b.hypothesis],...briefLists.map(k=>[labels[k],b[k].join(' · ')]),['Company size',b.companySize],['Qualification',b.qualification],['Exclusions',b.exclusions],['Client instructions',b.clientInstructions],['Reference companies',b.references.map(r=>r.name+' ('+human(r.purpose)+')').join('\n')],['Targets','Companies: '+(b.targetCompanies??'Not set')+' · Contacts: '+(b.targetContacts??'Not set')+' · QBOs: '+(b.targetQbos??'Not set')],['Minimum duration',b.minimumRunDays+' days']] as [string,string][]).map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{value||'Not recorded'}</dd></div>)}
 </dl>
}
function CallFields({value:c,onChange}:{value:CallPlaybook;onChange:(v:CallPlaybook)=>void}){
 const set=<K extends keyof CallPlaybook>(k:K,v:CallPlaybook[K])=>onChange({...c,[k]:v});
 return <Section title="ATL · Calling Playbook"><Text label="Opening statement" value={c.opening} onChange={v=>set('opening',v)} max={4000} long/><Text label="Value proposition" value={c.valueProposition} onChange={v=>set('valueProposition',v)} max={4000} long/>
 <div className="sm:col-span-2"><Values label="Discovery question" values={c.discoveryQuestions} onChange={v=>set('discoveryQuestions',v)} max={40} chars={1000}/></div>
 <div className="space-y-2 sm:col-span-2"><p className="text-xs font-semibold">Objection handling</p>{c.objections.map((o,i)=><div key={i} className="grid gap-2 rounded-lg border border-border p-2"><Text label="Objection" value={o.objection} max={1000} onChange={objection=>set('objections',c.objections.map((x,j)=>i===j?{...x,objection}:x))}/><Text label="Suggested response" value={o.response} max={2500} long onChange={response=>set('objections',c.objections.map((x,j)=>i===j?{...x,response}:x))}/><button type="button" className={btn} onClick={()=>set('objections',c.objections.filter((_,j)=>i!==j))}>Remove objection</button></div>)}<button type="button" className={btn} disabled={c.objections.length>=30} onClick={()=>set('objections',[...c.objections,{objection:'',response:''}])}>+ Add objection</button></div>
 {([['callToAction','Call to action'],['gatekeeper','Gatekeeper approach'],['voicemail','Voicemail'],['restrictions','Additional restrictions'],['additionalInstructions','Additional instructions']] as const).map(([k,label])=><Text key={k} label={label} value={c[k]} onChange={v=>set(k,v)} max={3000} long/>)}
 </Section>
}
function EmailFields({value:e,onChange}:{value:EmailDrafts;onChange:(v:EmailDrafts)=>void}){
 const change=(i:number,v:Partial<EmailDraft>)=>onChange({drafts:e.drafts.map((x,j)=>i===j?{...x,...v}:x)});
 return <Section title="Campaign Creator · Email Drafts"><p className="text-xs text-muted-foreground sm:col-span-2">Submit the email copy for this campaign. No sending schedule or automated email delivery is configured here. Each submitted draft needs a subject and body.</p>
 {e.drafts.map((d,i)=><article key={i} className="space-y-3 rounded-xl border border-border p-3 sm:col-span-2"><div className="flex items-center justify-between"><h5 className="text-sm font-semibold">Email draft {i+1}</h5><button type="button" className={btn} disabled={e.drafts.length===1} onClick={()=>onChange({drafts:e.drafts.filter((_,j)=>j!==i)})}>Remove</button></div><div className="grid gap-3 sm:grid-cols-2"><Text label="Email type (optional)" value={d.type} max={160} onChange={v=>change(i,{type:v})}/><Text label="Subject" value={d.subject} max={300} onChange={v=>change(i,{subject:v})}/><Text label="Email body" value={d.body} max={8000} long onChange={v=>change(i,{body:v})}/><Text label="Additional instructions (optional)" value={d.instructions} max={4000} long onChange={v=>change(i,{instructions:v})}/></div></article>)}
 <button type="button" className={btn} disabled={e.drafts.length>=20} onClick={()=>onChange({drafts:[...e.drafts,emptyEmailDraft()]})}>+ Add email draft</button>
 </Section>
}
function ScriptRead({version}:{version:ContentVersion}){
 const content=version.payload.content;
 if(version.payload.kind==='CALL_PLAYBOOK'){
 const c=content as CallPlaybook;
 return <dl className="space-y-3 text-sm">{([['Opening',c.opening],['Value proposition',c.valueProposition],['Discovery questions',c.discoveryQuestions.map((q,i)=>(i+1)+'. '+q).join('\n')],['Objection handling',c.objections.map(o=>o.objection+'\nResponse: '+o.response).join('\n\n')],['Call to action',c.callToAction],['Gatekeeper',c.gatekeeper],['Voicemail',c.voicemail],['Restrictions',c.restrictions],['Instructions',c.additionalInstructions]]).filter(([,v])=>v).map(([k,v])=><div key={k}><dt className="text-xs font-semibold text-muted-foreground">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>)}</dl>
 }
 if('drafts' in content)return <div className="space-y-3 text-sm">{content.drafts.map((d,i)=><article key={i} className="space-y-2 rounded-lg border border-border p-3"><h5 className="font-semibold">Email draft {i+1}{d.type?' · '+d.type:''}</h5><p className="font-semibold">{d.subject||'Subject not yet recorded'}</p><p className="whitespace-pre-wrap break-words">{d.body}</p>{d.instructions&&<p className="whitespace-pre-wrap">Instructions: {d.instructions}</p>}</article>)}</div>;
 const e=content as EmailSequence;return <div className="space-y-3 text-sm"><p>{e.name} · {human(e.objective)} · {e.persona||'All campaign personas'}</p>{e.emails.map((s,i)=><article key={i} className="space-y-2 rounded-lg border border-border p-3"><h5 className="font-semibold">Email {i+1} · Day {s.dayOffset} · {human(s.thread)}</h5><p className="text-xs text-muted-foreground">{human(s.purpose)}</p><p className="font-semibold">{s.subject||'Reply to thread'}</p><p className="whitespace-pre-wrap break-words">{s.body}</p>{s.callToAction&&<p>CTA: {s.callToAction}</p>}{s.supportingMaterial&&<p>Reference: {s.supportingMaterial}</p>}</article>)}</div>
}
function cleanedScript(kind:ScriptKind,v:ScriptContent,publish:boolean){
 if(kind==='CALL_PLAYBOOK'){const c=v as CallPlaybook;return normalizeScript(kind,{...c,discoveryQuestions:c.discoveryQuestions.filter(q=>q.trim()),objections:c.objections.filter(o=>o.objection.trim()||o.response.trim())},publish)}
 return normalizeScript(kind,v,publish)
}
export function CampaignContentPanel({campaign,onSaved,onDirtyChange,onBusyChange,studio=false,fixedKind,briefScope:requestedScope,readOnly=false}:{campaign:CampaignRecord;studio?:boolean;onSaved?:()=>void;onDirtyChange?:(dirty:boolean)=>void;onBusyChange?:(busy:boolean)=>void;fixedKind?:'BRIEF'|ScriptKind;briefScope?:BriefScope;readOnly?:boolean}){
 const [data,setData]=useState<CampaignContent|null>(null),[tab,setTab]=useState<'BRIEF'|ScriptKind>(fixedKind||'BRIEF');
 const [brief,setBrief]=useState<Brief|null>(null),[call,setCall]=useState(emptyCall),[email,setEmail]=useState(emptyEmailDrafts);
 const [reuseOpen,setReuseOpen]=useState(false),[source,setSource]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[edit,setEdit]=useState(false),[view,setView]=useState<ContentVersion|null>(null);
 const [retry,setRetry]=useState<{body:string;id:string}|null>(null);
 useEffect(()=>{onDirtyChange?.(edit);return()=>onDirtyChange?.(false)},[edit,onDirtyChange]);
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false)},[busy,onBusyChange]);
 const apply=(d:CampaignContent)=>{
  setData(d);setBrief(d.brief);
  const c=d.scripts.find(s=>s.kind==='CALL_PLAYBOOK')?.latest,e=d.scripts.find(s=>s.kind==='EMAIL_SEQUENCE')?.latest;
  setCall(c?c.payload.content as CallPlaybook:emptyCall());setEmail(e?emailDraftsFromStored(e.payload.content as EmailSequence|EmailDrafts):emptyEmailDrafts());setEdit(false);setView(null);
 };
 useEffect(()=>{const controller=new AbortController();setData(null);setError('');setNotice('');setEdit(false);setTab(fixedKind||'BRIEF');setSource('');setReuseOpen(false);setRetry(null);
  void getCampaignContent(campaign.campaign_id,controller.signal).then(d=>{if(!controller.signal.aborted)apply(d)}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Content unavailable')});
  return()=>controller.abort();
 },[campaign.campaign_id,campaign.client_id,fixedKind]);
 const refresh=async()=>{setBusy(true);setError('');try{apply(await getCampaignContent(campaign.campaign_id));setRetry(null)}catch(e){setError(e instanceof Error?e.message:'Unable to refresh')}finally{setBusy(false)}};
 const scope=data?resolveBriefScope(data.permissions,requestedScope):null;
 const save=async(publish:boolean)=>{
  if(!data||!brief||busy||readOnly||tab==='BRIEF'&&!scope)return;setBusy(true);setError('');setNotice('');
  try{
   const value=tab==='BRIEF'?cleanBrief(brief):cleanedScript(tab,tab==='CALL_PLAYBOOK'?call:email,publish);
   if(publish&&!window.confirm(tab==='EMAIL_SEQUENCE'?'Submit these email drafts to the campaign team? Previous versions remain in history.':'Publish this version for the campaign team? Previous versions remain in history.'))return;
   const body=JSON.stringify([data.expectedVersion,tab,publish,value,scope]);
   const id=retry?.body===body?retry.id:crypto.randomUUID();setRetry({body,id});
   const result=await saveCampaignContent(campaign.campaign_id,tab,data.expectedVersion,value,publish,id,tab==='BRIEF'?scope||undefined:undefined);
   // A confirmed save is not a failed save just because its follow-up read fails.
   setRetry(null);setEdit(false);
   const auto=result.automatic;
   setNotice(tab!=='BRIEF'&&!publish?'Draft saved. Published content is unchanged.':auto?.reconciliationUnavailable?'Deliverable saved. Completion validation temporarily unavailable. Refresh to review the saved evidence.'+(auto.reference?' Reference: '+auto.reference:''):auto?.pending.length?'Deliverable saved. Pending prerequisites or evidence revalidation: '+auto.pending.join(', ')+'.':auto?.completed.length?'Deliverable submitted and responsibility completed automatically.':'Deliverable saved. Existing completion history preserved.');
   try{apply(await getCampaignContent(campaign.campaign_id))}catch(e){setData(null);setError('Your changes were saved. Content reload failed; select Refresh before editing again. '+(e instanceof Error?e.message:''))}
   onSaved?.();
  }catch(e){setError(e instanceof Error?e.message:'Unable to save content')}
  finally{setBusy(false)}
 };
 const reuse=async()=>{
  if(!data||tab==='BRIEF'||!source||busy)return;setBusy(true);setError('');
  try{const old=await getCampaignContent(source),published=old.scripts.find(s=>s.kind===tab)?.published;
   if(!published)throw Error('No published version available in that campaign.');
   if(tab==='CALL_PLAYBOOK')setCall(published.payload.content as CallPlaybook);else setEmail(emailDraftsFromStored(published.payload.content as EmailSequence|EmailDrafts));
   setEdit(true);setNotice('Copied as unsaved content. Review and save or publish it for this campaign.');
  }catch(e){setError(e instanceof Error?e.message:'Could not reuse content')}finally{setBusy(false)}
 };
 const script=data?.scripts.find(s=>s.kind===tab);
 const editable=!readOnly&&(tab==='BRIEF'?!!scope:script?.editable===true);
 const active=script?.published;
 const reuseChoices=useCampaignChoices(campaign.client_id,reuseOpen&&tab!=='BRIEF'&&!!editable&&!edit,campaign.campaign_id);
 const previous=reuseChoices.rows;
 return <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-semibold">Campaign strategy & content</h3><p className="text-xs text-muted-foreground">{campaign.title} · {campaign.campaign_id}</p></div><button type="button" className={btn} disabled={busy} onClick={()=>{if(!edit||window.confirm('Discard unsaved changes and refresh?'))void refresh()}}>Refresh</button></div>
 {error&&<p role="alert" className="rounded-lg border border-red-300 p-2 text-xs">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-muted p-2 text-xs">{notice}</p>}
 {!data&&!error&&<p className="text-sm">Loading campaign content…</p>}
 {data&&brief&&<>{!fixedKind&&<nav aria-label="Campaign content" className="flex flex-wrap gap-2">{(['BRIEF','CALL_PLAYBOOK','EMAIL_SEQUENCE'] as const).map(k=><button key={k} type="button" className={tab===k?primary:btn} aria-pressed={tab===k} disabled={busy} onClick={()=>{if(k!==tab&&(!edit||window.confirm('Discard unsaved changes?'))){apply(data);setTab(k);setNotice('');setError('');setSource('');setReuseOpen(false)}}}>{k==='BRIEF'?'Campaign Brief':k==='CALL_PLAYBOOK'?'Calling Playbook':'Email Drafts'}</button>)}</nav>}
 {edit&&editable&&<>{tab==='BRIEF'&&scope?<StructuredTextImport key={'brief:'+scope} label="Import strategy / ICP" template={briefTemplate(brief,scope)} parse={raw=>importBrief(raw,brief,scope,campaign.due_date)} format={value=>briefTemplate(value,scope)} onApply={setBrief} disabled={busy} help="Use campaign type NEW, RETAINED or REFINED, angle INDUSTRY, PRODUCT, TRIGGER or EVENT and month YYYY-MM. Legacy slot and targets may be blank."/>:tab==='CALL_PLAYBOOK'?<CompactContentImport key="call" label="Import calling playbook" inputLabel="Calling playbook text" placeholder="Paste calling playbook here…" instructions={CALL_PLAYBOOK_INSTRUCTIONS} parse={raw=>importCompactCall(raw,call)} gaps={callImportGaps} onApply={setCall} disabled={busy}/>:tab==='EMAIL_SEQUENCE'?<CompactContentImport key="email" label="Import email drafts" inputLabel="Email drafts text" placeholder="Paste email drafts here…" instructions={EMAIL_DRAFTS_INSTRUCTIONS} parse={raw=>importCompactEmails(raw,email)} gaps={emailImportGaps} onApply={setEmail} disabled={busy}/>:null}</>}
 {tab==='BRIEF'?<><p className="text-xs text-muted-foreground">{data.briefVersion?'Brief v'+data.briefVersion:'Structured brief not yet saved · complete before publishing content'} · Planned launch: {campaign.due_date||'Not set'}</p>{edit&&editable&&scope?<BriefFields value={brief} onChange={setBrief} clientId={campaign.client_id} excludeId={campaign.campaign_id} scope={scope}/>:<BriefRead b={data.brief} studio={studio}/>}</>:<>
 <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1"><p><strong>Inherited from Campaign Brief v{data.briefVersion||0}</strong></p><p>Products: {brief.products.join(' · ')||'Not recorded'}</p><p>Audience: {[...brief.buyerFunctions,...brief.designations].join(' · ')||'Not recorded'}</p><p>Qualification: {brief.qualification||'Not recorded'}</p><p>Exclusions: {brief.exclusions||'Not recorded'}</p><p>Client instructions: {brief.clientInstructions||'Not recorded'}</p></div>
 {active&&<p className="text-xs">Published revision {active.payload.revision} · Brief v{active.payload.briefVersion}{active.payload.briefVersion!==data.briefVersion?' · Review against updated brief':''}</p>}
 {script?.editable&&script.latest?.status==='DRAFT'&&<p className="text-xs text-muted-foreground">Unpublished draft revision {script.latest.payload.revision} is available to edit.</p>}
 {edit&&editable?(tab==='CALL_PLAYBOOK'?<CallFields value={call} onChange={setCall}/>:<EmailFields value={email} onChange={setEmail}/>):(view||active)?<ScriptRead version={(view||active)!}/>:<p className="text-sm text-muted-foreground">No published content yet.</p>}
 {!edit&&script&&script.history.length>0&&<details className="space-y-2"><summary className="cursor-pointer text-xs font-semibold">Version history{script.historyTruncated?' (latest 30)':''}</summary>{script.history.map(v=><button key={v.record_id} type="button" className={btn+' mr-2 mt-2'} onClick={()=>setView(v)}>r{v.payload.revision} · {human(v.status)} · {v.created_at_utc.slice(0,10)}</button>)}{view&&<button type="button" className={btn} onClick={()=>setView(null)}>Current published</button>}{view&&<p className="text-xs">Viewing revision {view.payload.revision}, employee #{view.created_by_user_id}</p>}</details>}
 {editable&&!edit&&<div><button type="button" className={btn} disabled={busy} aria-expanded={reuseOpen} onClick={()=>{setReuseOpen(v=>!v);setSource('')}}>Reuse previous campaign</button>{reuseOpen&&<div className="flex flex-wrap gap-2 mt-2"><label className="min-w-[180px] flex-1 text-xs">Reuse published content<select className={field} value={source} onChange={e=>setSource(e.target.value)}><option value="">Choose prior campaign</option>{previous.map(p=><option key={p.campaign_id} value={p.campaign_id}>{p.title} · {p.campaign_id}</option>)}</select></label><button type="button" className={btn+' self-end'} disabled={!source||busy||reuseChoices.loading||!previous.some(p=>p.campaign_id===source)} onClick={()=>void reuse()}>Copy into draft</button>{reuseChoices.loading&&<p role="status" className="text-xs">Loading previous campaigns…</p>}{reuseChoices.error&&<p role="alert" className="text-xs">{reuseChoices.error} <button type="button" className={btn} onClick={reuseChoices.retry}>Retry</button></p>}{reuseChoices.truncated&&<p className="text-xs">Showing latest 200 campaigns.</p>}{!reuseChoices.loading&&!reuseChoices.error&&!previous.length&&<p className="text-xs">No previous campaign available.</p>}</div>}</div>}
 </>}
 {editable&&<div className="flex flex-wrap gap-2">{edit?<><button type="button" className={primary} disabled={busy} onClick={()=>void save(false)}>{tab==='BRIEF'?(scope==='targeting'?'Submit targeting deliverable':scope==='all'?'Submit campaign brief':'Submit strategy deliverable'):'Save draft'}</button>{tab!=='BRIEF'&&<button type="button" className={primary} disabled={busy} onClick={()=>void save(true)}>{tab==='EMAIL_SEQUENCE'?'Submit email drafts':'Publish version'}</button>}<button type="button" className={btn} disabled={busy} onClick={()=>apply(data)}>Cancel</button></>:<button type="button" className={primary} disabled={busy} onClick={()=>{setView(null);setEdit(true)}}>{tab==='BRIEF'?'Edit brief':script?.latest?'Edit latest version':'Write content'}</button>}</div>}
 {!editable&&<p className="text-xs text-muted-foreground">Read-only. A verified campaign collaborator must submit this deliverable.</p>}</>}
 </section>
}
