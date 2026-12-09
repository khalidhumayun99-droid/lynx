import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowRight,ClipboardList,FileText,FolderOpen,Loader2,Plus,RefreshCw,Save,X} from 'lucide-react';
import {
 addCampaignNote,createCampaign,getCampaignClients,getCampaignDetail,getCampaigns,
 updateCampaignTask,type CampaignClient,type CampaignDetail,type CampaignRecord,type NewCampaign,type TaskStatus
} from './campaign-client';

import {emptyBrief} from '../../integrations/operations/campaign-content.ts';
import {DECISIONS,type ReviewDecision} from '../../integrations/operations/campaign-workflow.ts';
import {BriefFields,cleanBrief,CampaignContentPanel,BriefRead} from './campaign-content-forms';
import {creationTemplate,importCreation,type CreationTemplate} from '../../integrations/operations/campaign-text-import.ts';
import {StructuredTextImport} from './structured-text-import';
import {CampaignEvidencePanel} from './campaign-evidence-panel';
import {CampaignActivityPanel} from './campaign-activity-panel';
import {CampaignAdminPanel} from './campaign-admin-panel';
import {CampaignSchedulePanel} from './campaign-schedule-panel';
import {CampaignContinuationPanel} from './campaign-continuation-panel';
import {MAX_CYCLE_WEEKS} from '../../integrations/operations/campaign-schedule-v2.ts';
import {StudioOverview,StudioTeam,StudioCollaborativeExecution,StudioResultsIntro,StudioActivity,type StudioTab} from './campaign-studio';
import {studioDate,studioSummary} from './campaign-studio-model';
import type {OutcomeSelection} from './campaign-journey';

const input='w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-foreground/40';
const button='inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-40';
const primary='inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-semibold text-background transition hover:opacity-90 disabled:opacity-50';
const panel='rounded-2xl border border-border bg-card p-4 sm:p-5';
const statusText=(s:string)=>s.replaceAll('_',' ').toLowerCase().replace(/^\w/,x=>x.toUpperCase());
const fmtDate=(day:string|null)=>{
 if(!day)return 'Not set';
 const t=new Date(day+'T12:00:00+05:30');
 return Number.isNaN(t.getTime())?'Invalid':new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(t);
};
const text=(v:unknown)=>typeof v==='string'?v:'';
const shortStatus=(s:string)=>{
 const tone=s==='COMPLETED'?'border-emerald-200 bg-emerald-50 text-emerald-800':
  s==='BLOCKED'?'border-rose-200 bg-rose-50 text-rose-800':
  s==='IN_PROGRESS'?'border-sky-200 bg-sky-50 text-sky-800':
  s==='AWAITING_APPROVAL'?'border-amber-200 bg-amber-50 text-amber-800':
  'border-border bg-muted/50 text-muted-foreground';
 return <span className={'inline-flex rounded-lg border px-2 py-1 text-[10px] font-semibold whitespace-nowrap '+tone}>{statusText(s)}</span>;
};
const blank=():NewCampaign=>({
 brief:emptyBrief(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).slice(0,7)),
 clientId:0,name:'',objective:'',hypothesis:'',industry:'',geography:'',
 launchDate:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),
 requestId:crypto.randomUUID()
});
/** Shared campaign creator. Story renders its own register and reuses the same detail drawer. */
export function CampaignLauncher({search,createOnly=false,clientId=null,onCreated}:{search:string;createOnly?:boolean;clientId?:number|null;onCreated?:(id:string)=>void}){
 const [clients,setClients]=useState<CampaignClient[]>([]);
 const [canCreate,setCanCreate]=useState(false),[canAdmin,setCanAdmin]=useState(false),[schedulingV2,setSchedulingV2]=useState(false),[useSchedulingV2,setUseSchedulingV2]=useState(false);
 const [durationWeeks,setDurationWeeks]=useState(4),[researchStart,setResearchStart]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())),[priority,setPriority]=useState<'NORMAL'|'URGENT'>('NORMAL');
 const [campaigns,setCampaigns]=useState<CampaignRecord[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [createOpen,setCreateOpen]=useState(false);
 const [form,setForm]=useState<NewCampaign>(()=>({...blank(),clientId:clientId??0,...(createOnly?{launchDate:''}:{})}));
 const [fullBrief,setFullBrief]=useState(false);
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const importValue:CreationTemplate={clientId:form.clientId,name:form.name,launchDate:form.launchDate,brief:{...form.brief!,...(!fullBrief&&createOnly?{objective:form.objective}:{})},schedule:schedulingV2&&useSchedulingV2?{durationWeeks,researchStartDate:researchStart,priority}:null};
 const applyImportedCampaign=(value:CreationTemplate)=>{
  setForm(x=>({...x,clientId:value.clientId,name:value.name,launchDate:value.launchDate,brief:value.brief,objective:value.brief.objective,hypothesis:value.brief.hypothesis,industry:value.brief.industries.join(', ').slice(0,500),geography:value.brief.geographies.join(', ').slice(0,500)}));
  setFullBrief(true);setUseSchedulingV2(!!value.schedule);
  if(value.schedule){setDurationWeeks(value.schedule.durationWeeks);setResearchStart(value.schedule.researchStartDate);setPriority(value.schedule.priority)}
 };
 const refresh=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [c,rows]=await Promise.all([getCampaignClients(),createOnly?Promise.resolve([]):getCampaigns()]);
   const eligible=clientId===null?c.clients:c.clients.filter(x=>x.client_id===clientId);
   setClients(eligible);setCanCreate(c.canCreate===true&&eligible.length>0);setCanAdmin(c.canAdmin);setSchedulingV2(c.schedulingV2);setCampaigns(rows);
  }catch(e){setError(e instanceof Error?e.message:'Campaign workspace unavailable')}
  finally{setLoading(false)}
 },[createOnly,clientId]);
 useEffect(()=>{void refresh()},[refresh]);
 const displayed=useMemo(()=>{
  const q=search.trim().toLowerCase();
  return campaigns.filter(c=>!q||[c.title,c.campaign_id,c.client_name,c.owner_name]
   .some(v=>v?.toLowerCase().includes(q)));
 },[campaigns,search]);
 const create=async(e:FormEvent)=>{
  e.preventDefault();
  if(busy||!canCreate||!clients.some(c=>c.client_id===form.clientId))return;
  setBusy(true);setNotice('');setError('');
  try{
   // Minimal drafts intentionally omit the structured brief. The existing server
   // contract supports this and requires a real saved brief before publication.
   // No campaign classification, targeting or client capabilities are invented.
   const result=await createCampaign({...form,objective:form.objective.trim(),brief:!createOnly||fullBrief?cleanBrief(form.brief!):undefined,...(schedulingV2&&useSchedulingV2?{schedule:{durationWeeks,researchStartDate:researchStart,priority}}:{})});
   setNotice(result.storage_status==='INITIALIZED'?
    'Campaign created with its R2 manifest.':'Campaign created. The R2 path is reserved; connect the private bucket to initialize its manifest.');
   setForm({...blank(),clientId:clientId??0,...(createOnly?{launchDate:''}:{})});setFullBrief(false);setUseSchedulingV2(false);setCreateOpen(false);
   if(createOnly){onCreated?.(result.campaign_id)}else{await refresh();setSelectedId(result.campaign_id)}
  }catch(err){setError(err instanceof Error?err.message:'Could not create campaign')}
  finally{setBusy(false)}
 };
 return <div className={createOnly?'pm-campaign-create space-y-3':'mt-6 space-y-4'}>
  <div className={'flex flex-wrap items-center gap-3 '+(createOnly?'justify-end':'justify-between')}>
   {!createOnly&&<div><h2 className="text-lg font-semibold tracking-tight">Campaign Launcher</h2>
    <p className="mt-1 text-xs text-muted-foreground">Numeric campaign IDs · One campaign records table · Files organized by client ID</p></div>}
   <div className="flex gap-2">
    {!createOnly&&<button type="button" className={button} onClick={()=>void refresh()} disabled={loading}><RefreshCw className="size-4"/>Refresh</button>}
    {createOnly&&loading&&<span role="status" className="text-xs text-muted-foreground">Checking creation access…</span>}{canCreate&&<button type="button" className={primary} disabled={busy||loading} aria-expanded={createOpen} onClick={()=>{if(!createOpen&&canAdmin)setForm(x=>({...x,simulation:true}));setCreateOpen(x=>!x);setError('')}}><Plus className="size-4"/>Create campaign</button>}
   </div>
  </div>
  {createOnly&&notice&&<p role="status" className="rounded-xl border border-border bg-card p-3 text-xs">{notice}</p>}
  {createOnly&&!loading&&!canCreate&&!error&&<p className="text-xs text-muted-foreground">Campaign creation is not available for the current verified scope.</p>}
  {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
  {createOpen&&canCreate&&<form onSubmit={e=>void create(e)} className={panel+' space-y-4'}>
   <div><h3 className="text-base font-semibold">{createOnly?'Create campaign':'New campaign · Campaign Brief'}</h3>
    <p className="mt-1 text-xs text-muted-foreground">{createOnly?'Start with the commercial direction. Develop the full brief, research and content with the team after creation.':'The Client ID and the current India-time calendar week generate the campaign number automatically.'}</p></div>
   <StructuredTextImport label="Import full campaign brief" template={creationTemplate(importValue)} parse={raw=>importCreation(raw,{clients,lockedClientId:createOnly?clientId:null,schedulingEnabled:schedulingV2,today,maxWeeks:MAX_CYCLE_WEEKS})} format={creationTemplate} onApply={applyImportedCampaign} disabled={busy||loading} help="Use the exact client name or ID; date YYYY-MM-DD; type NEW, RETAINED or REFINED; angle INDUSTRY, PRODUCT, TRIGGER or EVENT; month YYYY-MM; slot 1 or 2. Set Weekly scheduling to YES or NO. Leave duration, research start and priority blank for NO. This does not change simulation mode."/>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-xs font-semibold">Client *
     <select aria-label="Client *" required disabled={createOnly&&clientId!==null} className={input+' mt-1'} value={form.clientId||''} onChange={e=>setForm(x=>({...x,clientId:Number(e.target.value),brief:{...x.brief!,previousCampaignId:''}}))}>
      <option value="">Select client</option>{clients.map(c=><option key={c.client_id} value={c.client_id}>{createOnly?c.client_name:c.client_id+' · '+c.client_name}</option>)}
     </select>
    </label>
    <label className="text-xs font-semibold">Planned launch date *
     <input required type="date" className={input+' mt-1'} value={form.launchDate} onChange={e=>setForm(x=>({...x,launchDate:e.target.value,brief:{...x.brief!,executionMonth:e.target.value.slice(0,7)}}))}/>
    </label>
    <label className="text-xs font-semibold sm:col-span-2">Campaign name *
     <input required minLength={3} maxLength={160} className={input+' mt-1'} value={form.name} onChange={e=>setForm(x=>({...x,name:e.target.value}))} placeholder="Power Generation — OEMs"/>
    </label>
   </div>
   {schedulingV2&&<label className="flex items-start gap-2 rounded-xl border border-border bg-muted/20 p-3 text-sm"><input type="checkbox" checked={useSchedulingV2} disabled={busy} onChange={e=>setUseSchedulingV2(e.target.checked)}/><span><strong className="block">Use weekly COE scheduling (pilot)</strong><small className="block text-muted-foreground">Use the new shared delivery schedule for this campaign. Choose a client with verified COE and ATL assignments.</small></span></label>}
   {schedulingV2&&useSchedulingV2&&<section className="space-y-3 rounded-xl border border-border p-3" aria-label="Campaign delivery schedule"><h3 className="text-sm font-semibold">Weekly research schedule</h3><div className="grid gap-3 sm:grid-cols-3"><label className="text-xs font-semibold">Campaign duration (weeks)<input className={input} required type="number" min={1} max={MAX_CYCLE_WEEKS} value={durationWeeks} onChange={e=>setDurationWeeks(Number(e.target.value))}/></label><label className="text-xs font-semibold">Research start<input className={input} required type="date" min={new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())} value={researchStart} onChange={e=>setResearchStart(e.target.value)}/></label><label className="text-xs font-semibold">Priority<select className={input} value={priority} onChange={e=>setPriority(e.target.value==='URGENT'?'URGENT':'NORMAL')}><option value="NORMAL">Normal · FCFS</option><option value="URGENT">Urgent</option></select></label></div><p className="text-xs text-muted-foreground">{durationWeeks} weekly deliveries · planning benchmark {durationWeeks*350} prepared contacts · one working day per sheet. Existing COE commitments determine the first available date.</p></section>}
   {canAdmin&&<label className="flex items-start gap-2 rounded-xl border border-border bg-muted/30 p-3 text-sm"><input type="checkbox" checked={form.simulation===true} onChange={e=>setForm(x=>({...x,simulation:e.target.checked}))}/><span><strong>Private simulation campaign</strong><span className="block text-xs text-muted-foreground">Super Admin only. Test task assignments and source attribution without appearing in employee registers or operational reporting. Uncheck to create a real campaign.</span></span></label>}
   {createOnly&&!fullBrief&&<><label className="block text-xs font-semibold">Campaign direction / objective *
    <textarea required maxLength={2000} rows={4} className={input+' mt-1'} value={form.objective} onChange={e=>setForm(x=>({...x,objective:e.target.value}))} placeholder="What do we want to achieve, and which opportunity are we pursuing?"/>
   </label><button type="button" className={button} disabled={busy} onClick={()=>{setForm(x=>({...x,brief:{...x.brief!,objective:x.objective,executionMonth:x.launchDate.slice(0,7)||x.brief!.executionMonth}}));setFullBrief(true)}}>Plan full brief now</button></>}
   {createOnly&&fullBrief&&<button type="button" className={button} disabled={busy} onClick={()=>{if(window.confirm('Return to a minimal draft? Additional brief details will not be saved until the full brief is completed.')){setForm(x=>({...x,objective:x.brief!.objective}));setFullBrief(false)}}}>Use minimal draft</button>}
   {(!createOnly||fullBrief)&&<BriefFields value={form.brief!} onChange={brief=>setForm(x=>({...x,brief}))} clientId={form.clientId} scheduleChanged={(month,slot)=>{if(month&&slot)setForm(x=>({...x,launchDate:month+'-'+(slot===1?'03':'17')}))}}/>}
   <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{schedulingV2&&useSchedulingV2?'Creates a scheduled campaign with weekly COE deliveries and the existing approval workflow. All roles read the same schedule.':createOnly&&!fullBrief?'Creates a draft and the existing ten-task workflow using the planned launch date. The structured brief must be saved before content can be published.':'Saves a structured brief and creates the existing ten-task workflow. Dates default to the selected monthly slot; task scheduling still uses the existing launch-date rule.'}</p>
   <div className="flex justify-end gap-2"><button type="button" className={button} disabled={busy} onClick={()=>setCreateOpen(false)}>Cancel</button>
    <button type="submit" disabled={busy||!form.clientId||(createOnly&&!fullBrief&&!form.objective.trim())} className={primary}>{busy?<Loader2 className="size-4 animate-spin"/>:<Plus className="size-4"/>}Create draft</button></div>
  </form>}
  {!createOnly&&<><section className="overflow-hidden rounded-2xl border border-border bg-card">
   <div className="border-b border-border px-4 py-3"><p className="text-sm font-semibold">Campaigns</p>
    <p className="mt-1 text-xs text-muted-foreground">{loading?'Loading…':displayed.length+' campaigns'} · Select Open to view the task workspace.</p>
   </div>
   <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left">
    <thead className="border-b border-border bg-muted/30"><tr>
     {['Campaign / ID','Owner','Launch date','Progress','Status',''].map(s=><th key={s} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{s}</th>)}
    </tr></thead>
    <tbody className="divide-y divide-border">
     {displayed.map(c=>{
      const done=c.tasks_completed||0,total=c.tasks_total||0;
      return <tr key={c.campaign_id} className="hover:bg-muted/30">
       <td className="px-4 py-3"><p className="text-sm font-semibold">{c.title}{c.payload.simulation===true?' · SIMULATION':''}</p>
        <p className="mt-1 text-xs text-muted-foreground">{c.campaign_id} · {c.client_name||c.client_id}</p></td>
       <td className="px-4 py-3 text-xs">{c.owner_name||'Unassigned'}</td>
       <td className="px-4 py-3 text-xs">{fmtDate(c.due_date)}</td>
       <td className="px-4 py-3 text-xs tabular-nums">{done} / {total} tasks</td>
       <td className="px-4 py-3">{shortStatus(c.status)}</td>
       <td className="px-4 py-3 text-right"><button type="button" onClick={()=>setSelectedId(c.campaign_id)} className={button}>Open <ArrowRight className="size-3.5"/></button></td>
      </tr>;
     })}
     {!loading&&!displayed.length&&<tr><td colSpan={6} className="px-4 py-12 text-center text-xs text-muted-foreground">No campaigns match these filters. Create a draft to begin.</td></tr>}
     {loading&&<tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">Loading campaigns…</td></tr>}
    </tbody>
   </table></div>
  </section>
  {selectedId&&<CampaignWorkspaceDrawer key={selectedId} campaignId={selectedId} onClose={()=>setSelectedId(null)} onChanged={()=>{void refresh()}}/>}
  </>}
 </div>;
}

/** One authoritative campaign workspace for both Story and the existing tools.
 * The selected canonical ID is loaded directly; there is no campaign-register fetch.
 */
export function CampaignWorkspaceDrawer({campaignId,onClose,onChanged,pageMode=false,expectedClientId,onNavigationLockChange}:{campaignId:string;onClose:()=>void;onChanged:()=>void;pageMode?:boolean;expectedClientId?:number;onNavigationLockChange?:(locked:boolean)=>void}){
 const [detail,setDetail]=useState<CampaignDetail|null>(null),[detailLoading,setDetailLoading]=useState(true),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selectedTaskId,setSelectedTaskId]=useState<string|null>(null);
 const [selectedOutcome,setSelectedOutcome]=useState<OutcomeSelection|null>(null);
 const [outcomeOpenSequence,setOutcomeOpenSequence]=useState(0);
 const outcomeHeader=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(pageMode&&selectedOutcome)outcomeHeader.current?.scrollIntoView({block:'nearest',behavior:'auto'})},[pageMode,selectedOutcome]);
 const [reason,setReason]=useState(''),[note,setNote]=useState('');
 const [actualLaunch,setActualLaunch]=useState(''),[decision,setDecision]=useState<ReviewDecision|''>('');
 const [contentDirty,setContentDirty]=useState(false),[contentBusy,setContentBusy]=useState(false);
 const [evidenceDirty,setEvidenceDirty]=useState(false),[evidenceBusy,setEvidenceBusy]=useState(false),[pageTab,setPageTab]=useState<StudioTab>('overview');
 const [activityDirty,setActivityDirty]=useState(false),[activityBusy,setActivityBusy]=useState(false);
 const [continuationDirty,setContinuationDirty]=useState(false),[continuationBusy,setContinuationBusy]=useState(false);
 const loadController=useRef<AbortController|null>(null);
 const responsibilityHeader=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(pageMode&&selectedTaskId)responsibilityHeader.current?.scrollIntoView({block:'nearest',behavior:'auto'})},[pageMode,selectedTaskId]);
 const selectedTask=detail?.tasks.find(t=>t.record_id===selectedTaskId)||null;
 const gate=selectedTask?detail?.workflow?.[selectedTask.record_id]:undefined;
 const code=selectedTask?text(selectedTask.payload.taskCode):'';
 const canEditTask=!!selectedTask&&detail?.taskPermissions?.[selectedTask.record_id]===true;
 const contentTask=['PLAN-01','PLAN-02','CONTENT-01','CONTENT-02'].includes(code);
 const scheduleTask=code==='LIST-01'&&!!detail?.schedule;
 const dirty=continuationDirty||activityDirty||contentDirty||evidenceDirty||!!(selectedTask&&(reason.trim()||note.trim()||decision||code==='LAUNCH-01'&&actualLaunch!==text(detail?.campaign.payload.actualLaunchDate)));
 useEffect(()=>{onNavigationLockChange?.(dirty||busy||contentBusy||evidenceBusy||activityBusy||continuationBusy)},[dirty,busy,contentBusy,evidenceBusy,activityBusy,continuationBusy,onNavigationLockChange]);
 const requestClose=()=>{
  if(busy||contentBusy||evidenceBusy||activityBusy||continuationBusy)return;
  if(dirty&&!window.confirm('Discard unsaved campaign edits?'))return;
  onClose();
 };
 const closeRef=useRef(requestClose);closeRef.current=requestClose;
 const loadDetail=useCallback(async()=>{
  loadController.current?.abort();
  const controller=new AbortController();loadController.current=controller;
  setDetailLoading(true);setError('');
  try{
   const d=await getCampaignDetail(campaignId,controller.signal);
   if(d.campaign.campaign_id!==campaignId||(expectedClientId!==undefined&&d.campaign.client_id!==expectedClientId))throw Error('Campaign identity mismatch');
   if(!controller.signal.aborted)setDetail(d);
  }catch(e){if(!controller.signal.aborted){setDetail(null);setError(e instanceof Error?e.message:'Could not load campaign')}}
  finally{if(!controller.signal.aborted)setDetailLoading(false)}
 },[campaignId,expectedClientId]);
 useEffect(()=>{void loadDetail();return()=>loadController.current?.abort()},[loadDetail]);
 useEffect(()=>{
  if(pageMode)return;
  const old=document.body.style.overflow;document.body.style.overflow='hidden';
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current()};
  window.addEventListener('keydown',esc);
  return()=>{document.body.style.overflow=old;window.removeEventListener('keydown',esc)};
 },[pageMode]);
 useEffect(()=>{if(!dirty&&!busy&&!contentBusy&&!evidenceBusy&&!activityBusy&&!continuationBusy)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty,busy,contentBusy,evidenceBusy,activityBusy,continuationBusy]);
 const selectPageTab=(tab:typeof pageTab)=>{if(tab===pageTab||busy||contentBusy||evidenceBusy||activityBusy||continuationBusy)return;if(dirty&&!window.confirm('Discard unsaved campaign edits?'))return;setSelectedTaskId(null);setSelectedOutcome(null);setReason('');setNote('');setContentDirty(false);setEvidenceDirty(false);setActivityDirty(false);setContinuationDirty(false);setPageTab(tab)};
 const pickTask=(t:CampaignRecord)=>{
  if(busy||contentBusy||evidenceBusy||activityBusy||continuationBusy||detailLoading)return;
  if(dirty&&!window.confirm('Discard unsaved campaign edits?'))return;
  setContentDirty(false);setEvidenceDirty(false);setContinuationDirty(false);setSelectedOutcome(null);if(pageMode&&pageTab!=='overview'&&pageTab!=='execution')setPageTab('execution');setSelectedTaskId(t.record_id);
  setReason('');setNote('');setActualLaunch(text(detail?.campaign.payload.actualLaunchDate));setDecision('');setNotice('');
 };
 const pickOutcome=(selection:OutcomeSelection)=>{
  if(busy||contentBusy||evidenceBusy||activityBusy||continuationBusy||detailLoading)return;
  if(dirty&&!window.confirm('Discard unsaved campaign edits?'))return;
  setSelectedTaskId(null);setContentDirty(false);setEvidenceDirty(false);setActivityDirty(false);setContinuationDirty(false);
  setReason('');setNote('');setDecision('');setNotice('');setOutcomeOpenSequence(n=>n+1);setSelectedOutcome({...selection});
 };
 const changeTask=async(e:FormEvent,status:TaskStatus='COMPLETED')=>{
  e.preventDefault();if(!detail||!selectedTask||!canEditTask||busy||contentBusy||evidenceBusy||continuationBusy||detailLoading)return;
  setBusy(true);setNotice('');
  try{
   await updateCampaignTask(campaignId,selectedTask,status,reason,status==='COMPLETED'?{...(code==='LAUNCH-01'?{actualLaunchDate:actualLaunch}:{}),...(code==='REVIEW-02'&&decision?{decision}: {})}:undefined);
   setReason('');setDecision('');await loadDetail();onChanged();
   setNotice(status==='COMPLETED'?'Deliverable submitted. Responsibility completed.':status==='BLOCKED'?'Blocker recorded.':'Responsibility reopened for work.');
  }catch(err){setNotice(err instanceof Error?err.message:'Task update failed')}
  finally{setBusy(false)}
 };
 const saveNote=async(e:FormEvent)=>{
  e.preventDefault();if(!detail||!selectedTask||!canEditTask||busy||detailLoading||note.trim().length<3)return;
  setBusy(true);setNotice('');
  try{
   await addCampaignNote(campaignId,selectedTask.record_id,note.trim());
   setNote('');await loadDetail();onChanged();
   setNotice('Note saved with author and timestamp. Completed task status was not altered.');
  }catch(err){setNotice(err instanceof Error?err.message:'Unable to save note')}
  finally{setBusy(false)}
 };
 const todayIST=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const studioDisabled=busy||contentBusy||evidenceBusy||activityBusy||continuationBusy||detailLoading;
 const outcomeWorkspace=detail&&selectedOutcome?<section className={panel+' space-y-4 cs-task-form'} aria-label="Selected campaign outcome workspace">
  <div className="cs-workspace-header" ref={outcomeHeader}><div className="cs-workspace-heading"><span className="cs-kicker">Outcome evidence · source attribution</span><h4>{selectedOutcome.map?'Map QBO to campaign':selectedOutcome.date===undefined?'Campaign outcomes':selectedOutcome.date===null?'Mapped outcomes · unknown achievement date':'Mapped achievements · '+fmtDate(selectedOutcome.date)}</h4></div><button type="button" className={button} disabled={studioDisabled} onClick={()=>{if(!dirty||window.confirm('Discard unsaved campaign edits?')){setSelectedOutcome(null);setEvidenceDirty(false)}}}><X className="size-3.5"/>Close outcomes</button></div>
  <CampaignEvidencePanel key={detail.campaign.campaign_id+':'+String(selectedOutcome.date)+':'+selectedOutcome.map+':'+outcomeOpenSequence} campaign={detail.campaign} mode="performance" focusedQboDate={selectedOutcome.date} openQboPicker={selectedOutcome.map} compactBeforeLaunch={!studioDate(detail.campaign.payload.actualLaunchDate)} onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onChanged={()=>{void loadDetail();onChanged()}}/>
 </section>:null;
 const taskWorkspace=detail&&selectedTask?<section className={panel+' space-y-4'+(pageMode?' cs-task-form':'')} aria-label="Selected responsibility workspace">
       <div className="cs-workspace-header" ref={responsibilityHeader}>
        <div className="cs-workspace-heading"><span className="cs-kicker">Selected responsibility · {code||'Checkpoint'}</span>
         <h4 className="text-base font-semibold">{selectedTask.title}</h4>
         <p className="mt-1 text-xs text-muted-foreground">{text(selectedTask.payload.stage)} · {selectedTask.owner_name||'Unassigned'} · Due {fmtDate(selectedTask.due_date)}</p>
        </div><div className="cs-workspace-actions">{shortStatus(selectedTask.status)}<button type="button" className={button} disabled={studioDisabled} onClick={()=>{if(!dirty||window.confirm('Discard unsaved task edits?')){setSelectedTaskId(null);setReason('');setNote('');setDecision('');setContentDirty(false);setEvidenceDirty(false);setContinuationDirty(false)}}}><X className="size-3.5"/>Close responsibility</button></div>
       </div>
       <div className="cs-workspace-context">
        <span className="cs-workspace-role">Responsible role: {code==='PLAN-02'?'Authorized AM or ATL · shared targeting':text(selectedTask.payload.responsibility)==='OWNER'?'PM / recorded owner':text(selectedTask.payload.responsibility)} · {selectedTask.payload.requiresApproval?'Reviewer confirmation required':'Task completion tracked'}</span>
        <p className="text-xs font-semibold" data-editable={canEditTask}>{canEditTask?code==='PLAN-02'?'Shared responsibility · edit and submit the targeting brief':'Your responsibility · edit and submit the deliverable':code==='PLAN-02'?'Read-only · authorized AM or ATL must submit targeting':'Read-only · assigned employee must submit this responsibility'}</p>
       </div>
       <div className="cs-workspace-requirements">
        <section className="cs-workspace-requirement"><h5 className="text-sm font-semibold">Required deliverable</h5>{gate?gate.requirements.map(r=><p key={r} className="text-xs">• {r}</p>):<p className="text-xs">Workflow requirements unavailable.</p>}</section>
        <section className="cs-workspace-requirement" data-attention={!!gate?.missing.length||!!gate?.historicalGap}><h5 className="text-sm font-semibold">Before completion</h5>{gate?.historicalGap&&<p className="text-xs font-semibold">Recorded completion retained; current evidence requires revalidation.</p>}{gate?gate.missing.length?gate.missing.map(m=><p key={m} className="text-xs">• {m}</p>):<p className="text-xs">No recorded prerequisite gaps. Submission still follows validation rules.</p>:<p className="text-xs">Validation unavailable; completion is not inferred.</p>}</section>
       </div>
       <div className="cs-workspace-main">
       {contentTask&&<CampaignContentPanel key={selectedTask.record_id} campaign={detail.campaign} fixedKind={code==='CONTENT-01'?'EMAIL_SEQUENCE':code==='CONTENT-02'?'CALL_PLAYBOOK':'BRIEF'} briefScope={code==='PLAN-01'?'objective':code==='PLAN-02'?'targeting':undefined} readOnly={!canEditTask} studio onDirtyChange={setContentDirty} onBusyChange={setContentBusy} onSaved={()=>{void loadDetail();onChanged()}}/>}
       {scheduleTask&&<CampaignSchedulePanel key={selectedTask.record_id} detail={detail} mode="coe" readOnly={!canEditTask} onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onChanged={()=>{void loadDetail();onChanged()}}/>}
       {!scheduleTask&&['LIST-01','LIST-02','PREP-01','REVIEW-01','REVIEW-02'].includes(code)&&<CampaignEvidencePanel key={selectedTask.record_id} campaign={detail.campaign} mode={code==='REVIEW-01'||code==='REVIEW-02'?'performance':'workbooks'} readOnly={!canEditTask||code!=='LIST-01'} onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onChanged={()=>{void loadDetail();onChanged()}}/>}
       {canEditTask&&!scheduleTask&&(!contentTask||selectedTask.status!=='COMPLETED'&&gate?.missing.length===0)&&selectedTask.status!=='COMPLETED'&&selectedTask.status!=='BLOCKED'&&<form onSubmit={e=>void changeTask(e)} className="space-y-3 rounded-xl border border-border p-3">
        <h5 className="text-sm font-semibold">{contentTask?'Confirm existing submitted evidence':code==='LIST-02'?'Approve reviewed prospect list':code==='PREP-01'?'Confirm SDR training and readiness':code==='LAUNCH-01'?'Confirm actual campaign launch':code==='REVIEW-01'?'Submit performance assessment':code==='REVIEW-02'?'Submit continuation decision':'Submit verified prospect delivery'}</h5>
        {gate?.needsNote&&<label className="block text-xs font-semibold">{code==='REVIEW-01'?'Performance assessment':code==='REVIEW-02'?'Decision rationale':'Confirmation / assessment'} (required)<textarea className={input+' mt-1'} rows={3} maxLength={1000} required minLength={10} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Record the actual confirmation and supporting rationale"/></label>}
        {code==='LAUNCH-01'&&<label className="block text-xs font-semibold">Actual launch date<input required type="date" className={input+' mt-1'} value={actualLaunch} max={todayIST} onChange={e=>setActualLaunch(e.target.value)}/><span className="block mt-1 text-muted-foreground">Confirm a launch that actually occurred. This does not initiate outreach.</span></label>}
        {code==='REVIEW-02'&&<label className="block text-xs font-semibold">Review decision<select required className={input+' mt-1'} value={decision} onChange={e=>setDecision(e.target.value as ReviewDecision|'')}><option value="">Choose decision</option>{DECISIONS.map(d=><option key={d} value={d}>{d==='RETAIN'?'Continue':statusText(d)}</option>)}</select></label>}
        <button type="submit" className={primary} disabled={studioDisabled||!gate||!!gate.missing.length||!!gate.needsNote&&reason.trim().length<10||code==='LAUNCH-01'&&!actualLaunch||code==='REVIEW-02'&&!decision}><Save className="size-4"/>Submit deliverable</button>
       </form>}
       {code==='REVIEW-02'&&<CampaignContinuationPanel key={selectedTask.record_id} detail={detail} readOnly={!canEditTask&&!detail.canAdmin} onBusyChange={setContinuationBusy} onDirtyChange={setContinuationDirty} onChanged={()=>{void loadDetail();onChanged()}}/>}
       </div>
       <div className="cs-workspace-support">
       <div className="cs-workspace-tools">
       {canEditTask&&!scheduleTask&&<details className="rounded-xl border border-border p-3"><summary className="cursor-pointer text-xs font-semibold">Report a blocker or request revalidation</summary><label className="block text-xs font-semibold mt-2">Reason<textarea className={input+' mt-1'} rows={2} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain the blocker or changed evidence"/></label><button type="button" className={button} disabled={studioDisabled||reason.trim().length<3} onClick={e=>void changeTask(e,selectedTask.status==='BLOCKED'||selectedTask.status==='COMPLETED'?'IN_PROGRESS':'BLOCKED')}>{selectedTask.status==='BLOCKED'?'Resume work':selectedTask.status==='COMPLETED'?'Reopen for revalidation':'Report blocked'}</button></details>}
       {canEditTask&&<form onSubmit={e=>void saveNote(e)} className="space-y-3 rounded-xl border border-border p-3">
        <h5 className="flex items-center gap-2 text-sm font-semibold"><FileText className="size-4"/>Add task note</h5>
        <p className="text-xs text-muted-foreground">Notes remain available even after the task has been completed.</p>
        <textarea className={input} rows={3} maxLength={5000} value={note} onChange={e=>setNote(e.target.value)} placeholder="Findings, evidence, corrections or next steps"/>
        <button type="submit" className={button} disabled={studioDisabled||note.trim().length<3}>Add note</button>
       </form>}
       </div>
       <div className="cs-workspace-history"><h5 className="mb-2 text-sm font-semibold">Task notes and activity</h5>
        {![...detail.notes,...detail.events].some(e=>text(e.payload.taskId)===selectedTask.record_id)&&<p className="cs-note">No task-specific notes or activity recorded.</p>}
        {[...detail.notes.filter(n=>text(n.payload.taskId)===selectedTask.record_id),
          ...detail.events.filter(v=>text(v.payload.taskId)===selectedTask.record_id)]
         .sort((a,b)=>b.created_at_utc.localeCompare(a.created_at_utc)).map(e=><div key={e.record_id} className="mb-2 rounded-xl bg-muted/40 p-3">
          <p className="text-xs font-semibold">{e.record_type==='NOTE'?'Note':statusText(text(e.payload.action))}</p>
          <p className="mt-1 whitespace-pre-wrap text-xs">{text(e.payload.text)||text(e.payload.reason)||e.title}</p>
          <p className="mt-2 text-[10px] text-muted-foreground">{new Date(e.created_at_utc).toLocaleString('en-IN')} · User #{e.created_by_user_id}</p>
         </div>)}
       </div>
       </div>
      </section>:null;
 const workspace=<section role={pageMode?undefined:'dialog'} aria-modal={pageMode?undefined:true} aria-label={pageMode?'Campaign control centre':'Campaign task workspace'} className={pageMode?'cs-studio space-y-4 text-foreground':'flex h-full w-full max-w-[940px] flex-col overflow-y-auto bg-background text-foreground shadow-2xl'}>
    <header className={pageMode?'cs-header':'sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b border-border bg-card px-5 py-4'}>
     <div><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Campaign · {campaignId}{detail?.campaign.payload.simulation===true?' · PRIVATE SIMULATION':''}{detail?.campaign.status==='ARCHIVED'?' · ARCHIVED':''}</p>
      {pageMode?<h1>{detail?.campaign.title||'Loading campaign…'}</h1>:<h3 className="mt-1 text-xl font-semibold">{detail?.campaign.title||'Loading campaign…'}</h3>}
      <p className={pageMode?"cs-header-meta":"mt-1 text-xs text-muted-foreground"}>{detail?.campaign.client_name||'Client '+(detail?.campaign.client_id||'—')} · Planned launch {fmtDate(detail?.campaign.due_date||null)}{detail?.campaign.payload.actualLaunchDate?' · Actual launch '+fmtDate(text(detail.campaign.payload.actualLaunchDate)):''} · Owner {detail?.campaign.owner_name||'Not recorded'}{pageMode&&detail&&<> · {shortStatus(detail.campaign.status)}</>}</p></div>
     <button type="button" className={pageMode?'ss-primary':button} autoFocus={!pageMode} disabled={busy||contentBusy||evidenceBusy||activityBusy||continuationBusy} onClick={requestClose}>{pageMode?(expectedClientId===undefined?'Back to Campaign Register':'Back to client campaigns'):<><X className="size-4"/>Close</>}</button>
    </header>
    <div className={pageMode?'space-y-5':'space-y-4 p-4 sm:p-5'}>
     {error&&<p role="alert" className="rounded-xl border border-border p-3 text-xs">{error} <button type="button" className={button} disabled={busy||contentBusy} onClick={()=>{if(!dirty||window.confirm('Discard unsaved edits and refresh?')){setContentDirty(false);setSelectedTaskId(null);setSelectedOutcome(null);setDetail(null);void loadDetail()}}}>Retry</button></p>}
     {detailLoading&&!detail&&<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading details…</p>}
     {detail&&!error&&<>
      {pageMode&&<nav className="cs-tabbar" aria-label="Individual campaign sections">{([['overview','Overview'],['content','Strategy'],['execution','Execution'],['results','Results'],['activity','Activity'],['admin','Super Admin controls']] as const).filter(([tab])=>tab!=='admin'||detail.canAdmin===true).map(([tab,label])=><button type="button" className={tab==='admin'?'cs-admin-tab':''} key={tab} aria-pressed={pageTab===tab} disabled={studioDisabled} onClick={()=>selectPageTab(tab)}>{label}</button>)}</nav>}
      {pageMode&&pageTab==='overview'&&<><StudioOverview detail={detail} today={todayIST} onOpenTask={pickTask} disabled={studioDisabled} onNavigate={selectPageTab} selectedTaskId={selectedTaskId} workspace={selectedOutcome?outcomeWorkspace:taskWorkspace} onOpenOutcome={pickOutcome} selectedOutcome={selectedOutcome}/>{detail.schedule&&!selectedTask&&!selectedOutcome&&<CampaignSchedulePanel detail={detail} mode="management" onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onChanged={()=>{void loadDetail();onChanged()}}/>}</>}
      {pageMode&&pageTab==='results'&&<><StudioResultsIntro detail={detail} today={todayIST} onExecution={()=>selectPageTab('execution')} disabled={studioDisabled}/><CampaignActivityPanel key={detail.campaign.campaign_id} campaignId={detail.campaign.campaign_id} onBusyChange={setActivityBusy} onDirtyChange={setActivityDirty} onChanged={()=>{void loadDetail();onChanged()}}/><CampaignEvidencePanel key={detail.campaign.campaign_id} campaign={detail.campaign} compactBeforeLaunch={!studioDate(detail.campaign.payload.actualLaunchDate)&&!studioSummary(detail,todayIST).historical} onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onChanged={()=>{void loadDetail();onChanged()}}/></>}
      {pageMode&&pageTab==='activity'&&<StudioActivity detail={detail} onOpenTask={pickTask} disabled={studioDisabled}/>}
      {pageMode&&pageTab==='admin'&&detail.canAdmin===true&&<CampaignAdminPanel key={detail.campaign.campaign_id} detail={detail} onBusyChange={setEvidenceBusy} onDirtyChange={setEvidenceDirty} onSaved={()=>{void loadDetail();onChanged()}}/>}
      {!pageMode&&<section className={panel+' space-y-3'}>
       <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">Campaign overview</h4>{shortStatus(detail.campaign.status)}</div>
       <p className="text-xs"><strong>Objective:</strong> {text(detail.campaign.payload.objective)||'Not yet recorded'}</p>
       <p className="text-xs leading-5"><strong>Hypothesis:</strong> {text(detail.campaign.payload.hypothesis)||'Not yet recorded'}</p>
       <p className="text-xs text-muted-foreground">Industry: {text(detail.campaign.payload.industry)||'Not set'} · Geography: {text(detail.campaign.payload.geography)||'Not set'}</p>
       <p className="text-xs text-muted-foreground">Campaign performance uses only explicit, verified source links. Planned launch is not evidence of an actual launch.</p>
       {pageMode&&<p className="text-xs"><strong>Review decision:</strong> {text(detail.campaign.payload.decision)||'Not decided'}</p>}
       {pageMode&&<p className="text-xs"><strong>Launch confirmation:</strong> {shortStatus(detail.tasks.find(t=>t.payload.taskCode==='LAUNCH-01')?.status||'NOT_RECORDED')}</p>}
       <details><summary className="cursor-pointer text-xs text-muted-foreground">Storage details</summary><p className="flex items-start gap-2 break-all text-xs text-muted-foreground"><FolderOpen className="mt-0.5 size-4 shrink-0"/>R2 key prefix: {text(detail.campaign.payload.storagePrefix)}</p></details>
      </section>}
      {pageMode&&pageTab==='content'&&<div className="cs-strategy"><CampaignContentPanel key={detail.campaign.campaign_id} campaign={detail.campaign} studio onDirtyChange={setContentDirty} onBusyChange={setContentBusy} onSaved={()=>{void loadDetail();onChanged()}}/>{detail.initialBrief&&<details className="cs-history"><summary>Version history · Original campaign brief · starting point</summary><p>Captured at creation or preserved as the previous brief before its first recorded revision.</p><BriefRead b={detail.initialBrief} studio/></details>}</div>}
      {!pageMode&&!selectedTask&&<CampaignContentPanel key={detail.campaign.campaign_id} campaign={detail.campaign} onDirtyChange={setContentDirty} onBusyChange={setContentBusy} onSaved={()=>{void loadDetail();onChanged()}}/>}
      {pageMode&&pageTab==='execution'&&<div className="cs-stack"><StudioCollaborativeExecution detail={detail} today={todayIST} onOpenTask={pickTask} disabled={studioDisabled} selectedTaskId={selectedTaskId} workspace={selectedOutcome?outcomeWorkspace:taskWorkspace} onOpenOutcome={pickOutcome} selectedOutcome={selectedOutcome}/><StudioTeam detail={detail} disabled={studioDisabled} onManage={()=>selectPageTab('admin')}/></div>}
      {!pageMode&&!selectedTask&&<section className="overflow-hidden rounded-2xl border border-border bg-card">
       <div className="flex items-center justify-between border-b border-border px-4 py-3"><h4 className="text-sm font-semibold">Campaign tasks</h4>
        <span className="text-xs text-muted-foreground">{detail.tasks.filter(t=>t.status==='COMPLETED').length} / {detail.tasks.length} completed</span></div>
       {detail.workflow===null&&<p role="alert" className="p-3 text-xs text-muted-foreground">Workflow evidence is unavailable. Refresh before attempting completion.</p>}{detail.workflow&&<p className="px-4 py-2 text-xs text-muted-foreground">Ready tasks first. Completed tasks with missing or changed evidence retain their recorded status. Mapped research is reverified by the server on completion.</p>}
       <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left">
        <thead className="bg-muted/30 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"><tr>
         {['Task name','Responsible person','Due date','Status',''].map(x=><th key={x} className="px-3 py-3">{x}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-border">{detail.tasks.map(t=><tr key={t.record_id} className="hover:bg-muted/40">
         <td className="px-3 py-3"><p className="text-xs font-semibold">{t.title}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">{text(t.payload.stage)}</p></td>
         <td className="px-3 py-3 text-xs">{t.owner_name||'Unassigned'}</td>
         <td className="px-3 py-3 text-xs">{fmtDate(t.due_date)}</td>
         <td className="px-3 py-3">{shortStatus(t.status)}{detail.workflow?.[t.record_id]?.historicalGap&&<span className="block mt-1 text-[11px] text-muted-foreground">Evidence gap / review</span>}{t.status!=='COMPLETED'&&detail.workflow?.[t.record_id]&&<span className="block mt-1 text-[11px] text-muted-foreground">{detail.workflow[t.record_id].missing.length?'Prerequisites pending':'Ready for confirmation'}</span>}</td>
         <td className="px-3 py-3 text-right"><button type="button" className={button} disabled={busy||contentBusy} onClick={()=>pickTask(t)}>Open <ArrowRight className="size-3.5"/></button></td>
        </tr>)}</tbody>
       </table></div>
      </section>}
      {!pageMode&&taskWorkspace}
      {!pageMode&&!selectedTask&&<section className={panel}>
       <h4 className="flex items-center gap-2 text-sm font-semibold"><ClipboardList className="size-4"/>Feedback & activity history</h4>
       {pageMode&&<div className="mt-3 space-y-2"><p className="text-xs text-muted-foreground">Feedback is recorded against individual execution and review tasks. Open Team & execution to submit a note or record a task decision.</p>{detail.notes.slice().reverse().slice(0,30).map(n=><article key={n.record_id} className="rounded-lg bg-muted/40 p-3"><p className="text-xs font-semibold">{detail.tasks.find(t=>t.record_id===n.payload.taskId)?.title||n.title}</p><p className="whitespace-pre-wrap break-words text-sm">{text(n.payload.text)}</p><p className="text-xs text-muted-foreground">{n.created_by_name||'Employee #'+n.created_by_user_id} · {new Date(n.created_at_utc).toLocaleString('en-IN')}</p></article>)}</div>}
       <div className="mt-3 space-y-2">{detail.events.slice().reverse().slice(0,20).map(e=><div key={e.record_id} className="rounded-lg bg-muted/40 p-3">
        <p className="text-xs font-semibold">{statusText(e.title)}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{new Date(e.created_at_utc).toLocaleString('en-IN')} · {e.created_by_name||'Employee #'+e.created_by_user_id}</p>{text(e.payload.evidenceKind)&&<p className="mt-1 text-xs">{text(e.payload.evidenceKind)} #{String(e.payload.sourceId)} · {text(e.payload.fromCampaign)||'Unmapped'} → {text(e.payload.toCampaign)||'Unmapped'}{text(e.payload.reason)?' · '+text(e.payload.reason):''}</p>}{text(e.payload.reason)&&!text(e.payload.evidenceKind)&&<p className="mt-1 text-xs">{text(e.payload.reason)}</p>}{text(e.payload.kind)&&<p className="mt-1 text-xs">{text(e.payload.kind)==='EMAIL_SEQUENCE'?'Email Drafts':text(e.payload.kind)} · revision {String(e.payload.revision||'—')}</p>}
       </div>)}</div>
      </section>}
      {detail.scan_truncated&&<p className="text-xs text-amber-700">Only the first 500 campaign records are displayed. The activity list needs pagination.</p>}
     </>}
     {notice&&<p role="status" className="rounded-xl border border-border bg-muted/50 p-3 text-xs">{notice}</p>}
    </div>
   </section>;
 return pageMode?workspace:createPortal(<div className="fixed inset-0 z-[100] flex justify-end bg-slate-950/50" onMouseDown={e=>{if(e.target===e.currentTarget)requestClose()}}>{workspace}</div>,document.querySelector('.og-shell')??document.body);
}
