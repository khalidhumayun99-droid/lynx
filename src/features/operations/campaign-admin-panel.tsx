import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useStoryColumnFilters,useStoryFiltersEnabled,storyTextColumns} from '../prototype/story-column-filters';
import {getCampaignAdminPeople,applyCampaignAdmin,type CampaignDetail,type CampaignAdminPerson,type CampaignAdminInput,type CampaignRecord} from './campaign-client';
import {CAMPAIGN_LIFECYCLE} from '../../integrations/operations/campaign-admin.ts';
import {TASK_STATES} from '../../integrations/operations/campaign-core.ts';
const input='w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground';
const button='inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold disabled:opacity-40';
const label='grid gap-1 text-xs font-semibold';
const title=(s:string)=>s.replaceAll('_',' ').toLowerCase().replace(/^\w/,v=>v.toUpperCase());
export function CampaignAdminPanel({detail,onSaved,onBusyChange,onDirtyChange}:{detail:CampaignDetail;onSaved:()=>void;onBusyChange:(v:boolean)=>void;onDirtyChange:(v:boolean)=>void}){
 const root=detail.campaign;
 const taskHeaders=['Task','Assigned employee','Due date','Status',''];
 const columnFilters=useStoryColumnFilters(detail.tasks,storyTextColumns(taskHeaders),(t,k)=>[t.title,t.owner_name||'Unassigned',t.due_date,title(t.status)][Number(k)],useStoryFiltersEnabled());
 const [people,setPeople]=useState<CampaignAdminPerson[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [edit,setEdit]=useState(false),[taskId,setTaskId]=useState(''),[busy,setBusy]=useState(false),[reason,setReason]=useState('');
 const [name,setName]=useState(root.title),[owner,setOwner]=useState(root.owner_user_id==null?'':String(root.owner_user_id)),[status,setStatus]=useState(root.status),[date,setDate]=useState(root.due_date||''),[decision,setDecision]=useState(typeof root.payload.decision==='string'?root.payload.decision:'');
 const [actualLaunch,setActualLaunch]=useState(typeof root.payload.actualLaunchDate==='string'?root.payload.actualLaunchDate:'');
 const [archiveAction,setArchiveAction]=useState<'ARCHIVE'|'RESTORE'|null>(null);
 const retry=useRef<{fingerprint:string;id:string}|null>(null);
 const selected=detail.tasks.find(t=>t.record_id===taskId);
 const archived=root.status==='ARCHIVED';
 const dirty=edit||!!archiveAction;
 useEffect(()=>{onDirtyChange(dirty);return()=>onDirtyChange(false)},[dirty,onDirtyChange]);
 useEffect(()=>{onBusyChange(busy);return()=>onBusyChange(false)},[busy,onBusyChange]);
 useEffect(()=>{let live=true;setLoading(true);void getCampaignAdminPeople(root.campaign_id).then(r=>{if(live){setPeople(r.people);if(r.truncated)setNotice('Only the first 500 active employees are listed.')}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Unable to load active employees')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[root.campaign_id]);
 const start=(task:CampaignRecord|null)=>{
  if(busy||dirty&&!window.confirm('Discard unsaved admin changes?'))return;
  const r=task||root;setTaskId(task?.record_id||'');setName(r.title);setOwner(r.owner_user_id==null?'':String(r.owner_user_id));setStatus(r.status);setDate(r.due_date||'');setDecision(typeof root.payload.decision==='string'?root.payload.decision:'');setActualLaunch(typeof root.payload.actualLaunchDate==='string'?root.payload.actualLaunchDate:'');setReason('');setArchiveAction(null);setError('');setEdit(true);retry.current=null;
 };
 const cancel=()=>{setEdit(false);setArchiveAction(null);setReason('');setTaskId('');retry.current=null};
 const save=async(e:FormEvent)=>{
  e.preventDefault();if(busy||reason.trim().length<3)return;
  const common={expectedVersion:selected?.record_version??root.record_version,reason:reason.trim()};
  const value:Omit<CampaignAdminInput,'requestId'>=archiveAction?{...common,expectedVersion:root.record_version,action:archiveAction}:selected?{...common,action:'UPDATE_TASK',taskId:selected.record_id,title:name.trim(),ownerUserId:owner?Number(owner):null,status,dueDate:date||null}:{...common,action:'UPDATE_CAMPAIGN',title:name.trim(),ownerUserId:Number(owner),status,launchDate:date,decision:decision||null,actualLaunchDate:actualLaunch||null};
  if(archiveAction&&!window.confirm(archiveAction==='ARCHIVE'?'Archive this campaign and release its active attribution links? History is retained.':'Restore this campaign? Previously released mappings must be added again.'))return;
  const fingerprint=JSON.stringify(value),requestId=retry.current?.fingerprint===fingerprint?retry.current.id:crypto.randomUUID();retry.current={fingerprint,id:requestId};setBusy(true);setError('');setNotice('');
  try{await applyCampaignAdmin(root.campaign_id,{...value,requestId});cancel();setNotice(archiveAction==='ARCHIVE'?'Campaign archived. Its active attribution links were released.':archiveAction==='RESTORE'?'Campaign restored. Remap evidence if required.':'Administrative update saved and audited.');onSaved()}
  catch(err){setError(err instanceof Error?err.message:'Administrative update failed')}
  finally{setBusy(false)}
 };
 return <section className="space-y-4 rounded-2xl border border-border bg-card p-4" aria-label="Super Admin campaign controls">
 <div className="ss-split"><div><span className="ss-kicker">Verified Super Admin</span><h2 className="text-xl font-semibold">Campaign administration</h2><p className="text-xs text-muted-foreground">Change lifecycle, name, ownership, planned launch, review decision and individual task fields. Every change needs a reason. Canonical IDs and immutable history remain protected.</p></div><span className="text-xs font-semibold">{root.payload.simulation===true?'Private simulation':'Operational campaign'} · {title(root.status)}</span></div>
 {error&&<p role="alert" className="ss-error">{error}</p>}{notice&&<p role="status" className="ss-status">{notice}</p>}
 {archived?<p className="text-sm text-muted-foreground">This campaign is archived. It is excluded from normal Story reporting. Restore before editing.</p>:<div className="flex flex-wrap gap-2"><button className={button} type="button" disabled={busy||loading} onClick={()=>start(null)}>Edit campaign details</button><button className={button} type="button" disabled={busy} onClick={()=>{if(!dirty||window.confirm('Discard unsaved admin changes?')){cancel();setArchiveAction('ARCHIVE')}}}>Archive / remove campaign</button></div>}
 {archived&&<button className={button} type="button" disabled={busy} onClick={()=>{cancel();setArchiveAction('RESTORE')}}>Restore campaign</button>}
 {!archived&&!edit&&!archiveAction&&<>{columnFilters.exportButton("Campaign administration tasks",!!detail.scan_truncated)}{columnFilters.controls}<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{taskHeaders.map((v,i)=><th key={i} className="border-b border-border px-2 py-2 text-xs">{v}{columnFilters.button(String(i))}</th>)}</tr></thead><tbody>{columnFilters.rows.map(t=><tr key={t.record_id} className="border-b border-border"><td className="px-2 py-2">{t.title}</td><td className="px-2 py-2">{t.owner_name||'Unassigned'}</td><td className="px-2 py-2">{t.due_date||'—'}</td><td className="px-2 py-2">{title(t.status)}</td><td><button type="button" className={button} disabled={loading||busy} onClick={()=>start(t)}>Edit task</button></td></tr>)}</tbody></table></div></>}
 {(edit||archiveAction)&&<form className="space-y-4 rounded-xl border border-border p-4" onSubmit={e=>void save(e)}>
 <h3 className="font-semibold">{archiveAction==='ARCHIVE'?'Archive campaign':archiveAction==='RESTORE'?'Restore campaign':selected?'Edit task':'Edit campaign'}</h3>
 {archiveAction?<p className="text-sm text-muted-foreground">{archiveAction==='ARCHIVE'?'All campaign records and immutable submissions remain in storage. Active campaign links are released; original QBOs and workbooks are untouched.':'The previous campaign lifecycle is restored. Released evidence is not automatically linked again.'}</p>:<div className="grid gap-3 sm:grid-cols-2">
 <label className={label}>Name<input className={input} required minLength={3} maxLength={selected?300:160} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label className={label}>Responsible employee<select className={input} required={!selected} value={owner} onChange={e=>setOwner(e.target.value)}><option value="">{selected?'Unassigned':'Select active employee'}</option>{owner&&!people.some(p=>String(p.user_id)===owner)&&<option value={owner}>Recorded employee #{owner} (select active replacement)</option>}{people.map(p=><option key={p.user_id} value={p.user_id}>{p.display_name} · {p.role||'Role not recorded'}</option>)}</select></label>
 <label className={label}>Status<select className={input} value={status} onChange={e=>setStatus(e.target.value)}>{(selected?TASK_STATES:CAMPAIGN_LIFECYCLE).map(s=><option key={s} value={s}>{title(s)}</option>)}</select></label>
 <label className={label}>{selected?'Task due date':'Planned launch date'}<input className={input} type="date" required={!selected} value={date} onChange={e=>setDate(e.target.value)}/></label>
 {!selected&&<><label className={label}>Actual launch date (audited correction)<input type="date" className={input} value={actualLaunch} onChange={e=>setActualLaunch(e.target.value)}/></label><label className={label}>Review decision<select className={input} value={decision} onChange={e=>setDecision(e.target.value)}><option value="">Not decided</option>{['RETAIN','REFINE','REPLACE','STOP'].map(v=><option key={v} value={v}>{title(v)}</option>)}</select></label><p className="text-xs text-muted-foreground self-end">Administrative corrections do not silently change task deadlines. Changed evidence or dates can invalidate workflow receipts; status overrides remain audited exceptions, not validated completions.</p></>}
 </div>}
 <label className={label}>Reason for change *<textarea className={input} required minLength={3} maxLength={1000} rows={3} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <div className="flex flex-wrap gap-2"><button type="submit" className="ss-primary" disabled={busy||reason.trim().length<3}>{busy?'Saving…':archiveAction==='ARCHIVE'?'Confirm archive':archiveAction==='RESTORE'?'Confirm restore':'Save administrative change'}</button><button className={button} type="button" disabled={busy} onClick={cancel}>Cancel</button></div>
 </form>}
 </section>
}
