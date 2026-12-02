import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowRight,ClipboardList,FileText,FolderOpen,Loader2,Plus,RefreshCw,Save,X} from 'lucide-react';
import {
 addCampaignNote,createCampaign,getCampaignClients,getCampaignDetail,getCampaigns,
 updateCampaignTask,type CampaignClient,type CampaignDetail,type CampaignRecord,type NewCampaign,type TaskStatus
} from './campaign-client';

const input='w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-foreground/40';
const button='inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-40';
const primary='inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-semibold text-background transition hover:opacity-90 disabled:opacity-50';
const panel='rounded-2xl border border-border bg-card p-4 sm:p-5';
const states:TaskStatus[]=['PENDING','IN_PROGRESS','BLOCKED','AWAITING_APPROVAL','COMPLETED'];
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
 clientId:0,name:'',objective:'',hypothesis:'',industry:'',geography:'',
 launchDate:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),
 requestId:crypto.randomUUID()
});
/** Story can reuse only the authorized draft creator, without duplicating the campaign table. */
export function CampaignLauncher({search,createOnly=false,clientId=null,onCreated}:{search:string;createOnly?:boolean;clientId?:number|null;onCreated?:(id:string)=>void}){
 const [clients,setClients]=useState<CampaignClient[]>([]);
 const [canCreate,setCanCreate]=useState(false);
 const [campaigns,setCampaigns]=useState<CampaignRecord[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [createOpen,setCreateOpen]=useState(false);
 const [form,setForm]=useState<NewCampaign>(()=>({...blank(),clientId:clientId??0}));
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const [detail,setDetail]=useState<CampaignDetail|null>(null);
 const [detailLoading,setDetailLoading]=useState(false);
 const [selectedTaskId,setSelectedTaskId]=useState<string|null>(null);
 const [taskStatus,setTaskStatus]=useState<TaskStatus>('PENDING');
 const [reason,setReason]=useState(''),[note,setNote]=useState('');
 const refresh=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [c,rows]=await Promise.all([getCampaignClients(),createOnly?Promise.resolve([]):getCampaigns()]);
   const eligible=clientId===null?c.clients:c.clients.filter(x=>x.client_id===clientId);
   setClients(eligible);setCanCreate(c.canCreate===true&&eligible.length>0);setCampaigns(rows);
  }catch(e){setError(e instanceof Error?e.message:'Campaign workspace unavailable')}
  finally{setLoading(false)}
 },[createOnly,clientId]);
 useEffect(()=>{void refresh()},[refresh]);
 useEffect(()=>{
  if(!selectedId)return;
  const old=document.body.style.overflow;
  document.body.style.overflow='hidden';
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setSelectedId(null)};
  window.addEventListener('keydown',esc);
  return ()=>{document.body.style.overflow=old;window.removeEventListener('keydown',esc)};
 },[selectedId]);
 const loadDetail=useCallback(async(id:string)=>{
  setDetailLoading(true);
  try{const d=await getCampaignDetail(id);setDetail(d);setError('')}
  catch(e){setError(e instanceof Error?e.message:'Could not load campaign')}
  finally{setDetailLoading(false)}
 },[]);
 const open=async(id:string)=>{
  setSelectedId(id);setSelectedTaskId(null);setDetail(null);setNotice('');await loadDetail(id);
 };
 const selectedTask=detail?.tasks.find(t=>t.record_id===selectedTaskId)||null;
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
   const result=await createCampaign(form);
   setNotice(result.storage_status==='INITIALIZED'?
    'Campaign created with its R2 manifest.':'Campaign created. The R2 path is reserved; connect the private bucket to initialize its manifest.');
   setForm({...blank(),clientId:clientId??0});setCreateOpen(false);
   if(createOnly){onCreated?.(result.campaign_id)}else{await refresh();await open(result.campaign_id)}
  }catch(err){setError(err instanceof Error?err.message:'Could not create campaign')}
  finally{setBusy(false)}
 };
 const pickTask=(t:CampaignRecord)=>{
  setSelectedTaskId(t.record_id);
  setTaskStatus(t.status as TaskStatus);
  setReason('');setNote('');setNotice('');
 };
 const changeTask=async(e:FormEvent)=>{
  e.preventDefault();
  if(!detail||!selectedTask||busy)return;
  setBusy(true);setNotice('');
  try{
   await updateCampaignTask(detail.campaign.campaign_id,selectedTask,taskStatus,reason);
   await loadDetail(detail.campaign.campaign_id);await refresh();
   setNotice('Task status saved. The original state and actor are preserved in the activity history.');
   setReason('');
  }catch(err){setNotice(err instanceof Error?err.message:'Task update failed')}
  finally{setBusy(false)}
 };
 const saveNote=async(e:FormEvent)=>{
  e.preventDefault();
  if(!detail||!selectedTask||busy||note.trim().length<3)return;
  setBusy(true);setNotice('');
  try{
   await addCampaignNote(detail.campaign.campaign_id,selectedTask.record_id,note.trim());
   await loadDetail(detail.campaign.campaign_id);
   setNotice('Note saved with author and timestamp. Completed task status was not altered.');
   setNote('');
  }catch(err){setNotice(err instanceof Error?err.message:'Unable to save note')}
  finally{setBusy(false)}
 };
 return <div className={createOnly?'pm-campaign-create space-y-3':'mt-6 space-y-4'}>
  <div className={'flex flex-wrap items-center gap-3 '+(createOnly?'justify-end':'justify-between')}>
   {!createOnly&&<div><h2 className="text-lg font-semibold tracking-tight">Campaign Launcher</h2>
    <p className="mt-1 text-xs text-muted-foreground">Numeric campaign IDs · One campaign records table · Files organized by client ID</p></div>}
   <div className="flex gap-2">
    {!createOnly&&<button type="button" className={button} onClick={()=>void refresh()} disabled={loading}><RefreshCw className="size-4"/>Refresh</button>}
    {createOnly&&loading&&<span role="status" className="text-xs text-muted-foreground">Checking creation access…</span>}{canCreate&&<button type="button" className={primary} disabled={busy||loading} aria-expanded={createOpen} onClick={()=>{setCreateOpen(x=>!x);setError('')}}><Plus className="size-4"/>Create campaign</button>}
   </div>
  </div>
  {createOnly&&notice&&<p role="status" className="rounded-xl border border-border bg-card p-3 text-xs">{notice}</p>}
  {createOnly&&!loading&&!canCreate&&!error&&<p className="text-xs text-muted-foreground">Campaign creation is not available for the current verified scope.</p>}
  {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
  {createOpen&&canCreate&&<form onSubmit={e=>void create(e)} className={panel+' space-y-4'}>
   <div><h3 className="text-base font-semibold">New campaign</h3>
    <p className="mt-1 text-xs text-muted-foreground">The Client ID and the current India-time calendar week generate the campaign number automatically.</p></div>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-xs font-semibold">Client *
     <select required className={input+' mt-1'} value={form.clientId||''} onChange={e=>setForm(x=>({...x,clientId:Number(e.target.value)}))}>
      <option value="">Select client</option>{clients.map(c=><option key={c.client_id} value={c.client_id}>{c.client_id} · {c.client_name}</option>)}
     </select>
    </label>
    <label className="text-xs font-semibold">Planned launch date *
     <input required type="date" className={input+' mt-1'} value={form.launchDate} onChange={e=>setForm(x=>({...x,launchDate:e.target.value}))}/>
    </label>
    <label className="text-xs font-semibold sm:col-span-2">Campaign name *
     <input required minLength={3} maxLength={160} className={input+' mt-1'} value={form.name} onChange={e=>setForm(x=>({...x,name:e.target.value}))} placeholder="Power Generation — OEMs"/>
    </label>
    <label className="text-xs font-semibold">Target industry
     <input maxLength={500} className={input+' mt-1'} value={form.industry} onChange={e=>setForm(x=>({...x,industry:e.target.value}))} placeholder="Power generation"/>
    </label>
    <label className="text-xs font-semibold">Target geography
     <input maxLength={500} className={input+' mt-1'} value={form.geography} onChange={e=>setForm(x=>({...x,geography:e.target.value}))} placeholder="United States"/>
    </label>
    <label className="text-xs font-semibold sm:col-span-2">Campaign objective
     <textarea maxLength={2000} rows={2} className={input+' mt-1 resize-y'} value={form.objective} onChange={e=>setForm(x=>({...x,objective:e.target.value}))} placeholder="What should this campaign achieve?"/>
    </label>
    <label className="text-xs font-semibold sm:col-span-2">Initial hypothesis
     <textarea maxLength={6000} rows={3} className={input+' mt-1 resize-y'} value={form.hypothesis} onChange={e=>setForm(x=>({...x,hypothesis:e.target.value}))} placeholder="What do we believe, and what still needs evidence?"/>
    </label>
   </div>
   <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">Creates ten initial tasks across six campaign stages, with owner suggestions from the verified client directory. No Cleaner files are linked automatically.</p>
   <div className="flex justify-end gap-2"><button type="button" className={button} disabled={busy} onClick={()=>setCreateOpen(false)}>Cancel</button>
    <button type="submit" disabled={busy||!form.clientId} className={primary}>{busy?<Loader2 className="size-4 animate-spin"/>:<Plus className="size-4"/>}Create draft</button></div>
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
       <td className="px-4 py-3"><p className="text-sm font-semibold">{c.title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{c.campaign_id} · {c.client_name||c.client_id}</p></td>
       <td className="px-4 py-3 text-xs">{c.owner_name||'Unassigned'}</td>
       <td className="px-4 py-3 text-xs">{fmtDate(c.due_date)}</td>
       <td className="px-4 py-3 text-xs tabular-nums">{done} / {total} tasks</td>
       <td className="px-4 py-3">{shortStatus(c.status)}</td>
       <td className="px-4 py-3 text-right"><button type="button" onClick={()=>void open(c.campaign_id)} className={button}>Open <ArrowRight className="size-3.5"/></button></td>
      </tr>;
     })}
     {!loading&&!displayed.length&&<tr><td colSpan={6} className="px-4 py-12 text-center text-xs text-muted-foreground">No campaigns match these filters. Create a draft to begin.</td></tr>}
     {loading&&<tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">Loading campaigns…</td></tr>}
    </tbody>
   </table></div>
  </section>
  {selectedId&&createPortal(<div className="fixed inset-0 z-[100] flex justify-end bg-slate-950/50" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedId(null)}}>
   <section role="dialog" aria-modal="true" aria-label="Campaign task workspace" className="flex h-full w-full max-w-[940px] flex-col overflow-y-auto bg-background text-foreground shadow-2xl">
    <header className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
     <div><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Campaign · {selectedId}</p>
      <h3 className="mt-1 text-xl font-semibold">{detail?.campaign.title||'Loading campaign…'}</h3>
      <p className="mt-1 text-xs text-muted-foreground">Client {detail?.campaign.client_id||'—'} · Launch {fmtDate(detail?.campaign.due_date||null)}</p></div>
     <button type="button" className={button} onClick={()=>setSelectedId(null)}><X className="size-4"/>Close</button>
    </header>
    <div className="space-y-4 p-4 sm:p-5">
     {detailLoading&&!detail&&<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Loading details…</p>}
     {detail&&<>
      <section className={panel+' space-y-3'}>
       <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">Campaign intelligence</h4>{shortStatus(detail.campaign.status)}</div>
       <p className="text-xs"><strong>Objective:</strong> {text(detail.campaign.payload.objective)||'Not yet recorded'}</p>
       <p className="text-xs leading-5"><strong>Hypothesis:</strong> {text(detail.campaign.payload.hypothesis)||'Not yet recorded'}</p>
       <p className="text-xs text-muted-foreground">Industry: {text(detail.campaign.payload.industry)||'Not set'} · Geography: {text(detail.campaign.payload.geography)||'Not set'}</p>
       <p className="flex items-start gap-2 break-all text-xs text-muted-foreground"><FolderOpen className="mt-0.5 size-4 shrink-0"/>R2 key prefix: {text(detail.campaign.payload.storagePrefix)}</p>
      </section>
      {!selectedTask&&<section className="overflow-hidden rounded-2xl border border-border bg-card">
       <div className="flex items-center justify-between border-b border-border px-4 py-3"><h4 className="text-sm font-semibold">Campaign tasks</h4>
        <span className="text-xs text-muted-foreground">{detail.tasks.filter(t=>t.status==='COMPLETED').length} / {detail.tasks.length} completed</span></div>
       <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left">
        <thead className="bg-muted/30 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"><tr>
         {['Task name','Responsible person','Due date','Status',''].map(x=><th key={x} className="px-3 py-3">{x}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-border">{detail.tasks.map(t=><tr key={t.record_id} className="hover:bg-muted/40">
         <td className="px-3 py-3"><p className="text-xs font-semibold">{t.title}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">{text(t.payload.stage)}</p></td>
         <td className="px-3 py-3 text-xs">{t.owner_name||'Unassigned'}</td>
         <td className="px-3 py-3 text-xs">{fmtDate(t.due_date)}</td>
         <td className="px-3 py-3">{shortStatus(t.status)}</td>
         <td className="px-3 py-3 text-right"><button type="button" className={button} onClick={()=>pickTask(t)}>Open <ArrowRight className="size-3.5"/></button></td>
        </tr>)}</tbody>
       </table></div>
      </section>}
      {selectedTask&&<section className={panel+' space-y-4'}>
       <div className="flex flex-wrap justify-between gap-2">
        <div><button type="button" className="mb-2 text-xs font-semibold underline underline-offset-4" onClick={()=>setSelectedTaskId(null)}>Back to tasks</button>
         <h4 className="text-base font-semibold">{selectedTask.title}</h4>
         <p className="mt-1 text-xs text-muted-foreground">{text(selectedTask.payload.stage)} · {selectedTask.owner_name||'Unassigned'} · Due {fmtDate(selectedTask.due_date)}</p>
        </div>{shortStatus(selectedTask.status)}
       </div>
       <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
        Responsible role: {text(selectedTask.payload.responsibility)} · {selectedTask.payload.requiresApproval?'Reviewer confirmation required':'Task completion tracked'}
       </div>
       <form onSubmit={e=>void changeTask(e)} className="space-y-3 rounded-xl border border-border p-3">
        <h5 className="text-sm font-semibold">Update status</h5>
        <label className="block text-xs font-semibold">Task status
         <select className={input+' mt-1'} value={taskStatus} onChange={e=>setTaskStatus(e.target.value as TaskStatus)}>
          {states.map(s=><option key={s} value={s}>{statusText(s)}</option>)}
         </select>
        </label>
        <label className="block text-xs font-semibold">Reason / update note {selectedTask.status==='COMPLETED'&&taskStatus==='IN_PROGRESS'?'(required)':''}
         <textarea className={input+' mt-1'} rows={2} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain the update, particularly when reopening completed work"/>
        </label>
        <button type="submit" className={primary} disabled={busy||taskStatus===selectedTask.status}><Save className="size-4"/>Save status</button>
       </form>
       <form onSubmit={e=>void saveNote(e)} className="space-y-3 rounded-xl border border-border p-3">
        <h5 className="flex items-center gap-2 text-sm font-semibold"><FileText className="size-4"/>Add task note</h5>
        <p className="text-xs text-muted-foreground">Notes remain available even after the task has been completed. The original completion is not overwritten.</p>
        <textarea className={input} rows={3} maxLength={5000} value={note} onChange={e=>setNote(e.target.value)} placeholder="Findings, evidence, corrections or next steps"/>
        <button type="submit" className={button} disabled={busy||note.trim().length<3}>Add note</button>
       </form>
       <div><h5 className="mb-2 text-sm font-semibold">Task notes and activity</h5>
        {[...detail.notes.filter(n=>text(n.payload.taskId)===selectedTask.record_id),
          ...detail.events.filter(v=>text(v.payload.taskId)===selectedTask.record_id)]
         .sort((a,b)=>b.created_at_utc.localeCompare(a.created_at_utc)).map(e=><div key={e.record_id} className="mb-2 rounded-xl bg-muted/40 p-3">
          <p className="text-xs font-semibold">{e.record_type==='NOTE'?'Note':statusText(text(e.payload.action))}</p>
          <p className="mt-1 whitespace-pre-wrap text-xs">{text(e.payload.text)||text(e.payload.reason)||e.title}</p>
          <p className="mt-2 text-[10px] text-muted-foreground">{new Date(e.created_at_utc).toLocaleString('en-IN')} · User #{e.created_by_user_id}</p>
         </div>)}
       </div>
      </section>}
      {!selectedTask&&<section className={panel}>
       <h4 className="flex items-center gap-2 text-sm font-semibold"><ClipboardList className="size-4"/>Activity history</h4>
       <div className="mt-3 space-y-2">{detail.events.slice().reverse().slice(0,20).map(e=><div key={e.record_id} className="rounded-lg bg-muted/40 p-3">
        <p className="text-xs font-semibold">{statusText(e.title)}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{new Date(e.created_at_utc).toLocaleString('en-IN')} · Employee #{e.created_by_user_id}</p>
       </div>)}</div>
      </section>}
      {detail.scan_truncated&&<p className="text-xs text-amber-700">Only the first 500 campaign records are displayed. The activity list needs pagination.</p>}
     </>}
     {notice&&<p role="status" className="rounded-xl border border-border bg-muted/50 p-3 text-xs">{notice}</p>}
    </div>
   </section>
  </div>,document.querySelector('.og-shell')??document.body)}
  </>}
 </div>;
}
