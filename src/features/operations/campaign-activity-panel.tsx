import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ACTIVITY_FIELDS,parseActivityInput,type ActivityCounts,type ActivityField} from '../../integrations/operations/campaign-activity.ts';
import {getCampaignActivity,saveCampaignActivity,type CampaignActivitySnapshot} from './campaign-client';

const labels:Record<ActivityField,string>={callsMade:'Calls made',callsConnected:'Calls connected',emailsSent:'Emails sent',repliesReceived:'Replies received'};
const blank=():Record<ActivityField,string>=>({callsMade:'',callsConnected:'',emailsSent:'',repliesReceived:''});
const values=(row:ActivityCounts|undefined)=>row?Object.fromEntries(ACTIVITY_FIELDS.map(k=>[k,String(row[k])])) as Record<ActivityField,string>:blank();
const fmt=(n:number)=>n.toLocaleString('en-IN');
const ratio=(n:number,d:number)=>d?((n/d)*100).toFixed(1)+'%':'—';
const button='cs-btn';
const field='w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground';

export function CampaignActivityPanel({campaignId,onChanged,onDirtyChange,onBusyChange}:{campaignId:string;onChanged:()=>void;onDirtyChange?:(dirty:boolean)=>void;onBusyChange?:(busy:boolean)=>void}){
 const [data,setData]=useState<CampaignActivitySnapshot|null>(null),[date,setDate]=useState(''),[form,setForm]=useState(blank),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[limit,setLimit]=useState(30),[attempt,setAttempt]=useState(0);
 const retry=useRef<{key:string;id:string}|null>(null);
 const writeLock=useRef(false);
 const baseline=values(data?.rows[date]);
 const dirty=!!data?.editable&&ACTIVITY_FIELDS.some(k=>form[k]!==baseline[k]);
 useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false)},[dirty,onDirtyChange]);
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false)},[busy,onBusyChange]);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);setError('');setData(null);retry.current=null;
  void getCampaignActivity(campaignId,c.signal).then(d=>{if(c.signal.aborted)return;setData(d);setDate(d.today);setForm(values(d.rows[d.today]));setLimit(30)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Activity unavailable')}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[campaignId,attempt]);
 const selectDate=(next:string)=>{
  if(!data||busy||loading||next===date)return;
  if(dirty&&!window.confirm('Discard unsaved daily activity?'))return;
  setDate(next);setForm(values(data.rows[next]));setError('');setNotice('');retry.current=null;
 };
 const save=async(e:FormEvent)=>{
  e.preventDefault();if(!data?.editable||writeLock.current||loading)return;
  const counts=Object.fromEntries(ACTIVITY_FIELDS.map(k=>[k,/^\d+$/.test(form[k])?Number(form[k]):null]));
  const body={date,expectedVersion:data.expectedVersion,...counts};
  const key=JSON.stringify(body),id=retry.current?.key===key?retry.current.id:crypto.randomUUID();
  const validated=parseActivityInput({...body,requestId:id},data.launch,data.today);
  if(!validated){setError('Enter four whole numbers from 0 to 1,000,000. Connected calls cannot exceed calls made. Choose a date from actual launch through today.');return;}
  retry.current={key,id};writeLock.current=true;setBusy(true);setError('');setNotice('');
  let saved=false;
  try{
   await saveCampaignActivity(campaignId,validated);saved=true;
   const fresh=await getCampaignActivity(campaignId);setData(fresh);setForm(values(fresh.rows[date]));retry.current=null;setNotice('Daily activity saved. Totals use the latest figures for each date.');onChanged();
  }catch(e){setError(saved?'Activity was saved, but refresh failed. Refresh the register to confirm the recorded values.':e instanceof Error?e.message:'Activity save failed');}
  finally{writeLock.current=false;setBusy(false);}
 };
 const rows=Object.entries(data?.rows||{}).sort(([a],[b])=>b.localeCompare(a));
 const totals=data?.totals;
 return <section className="cs-surface space-y-4" aria-label="Campaign outreach activity">
  <div className="cs-section-head"><div><span className="cs-kicker">ATL-reported · campaign totals</span><h2>Outreach activity</h2><p className="cs-note">Daily campaign-level totals, separate from verified QBO evidence. No automated source connected.</p></div><button type="button" className={button} disabled={busy||loading} onClick={()=>{if(!dirty||window.confirm('Discard unsaved daily activity and refresh?')){setNotice('');setAttempt(x=>x+1)}}}>Refresh</button></div>
  {loading&&<p role="status">Loading activity…</p>}
  {error&&<p role="alert" className="rounded-xl border border-border p-3 text-sm">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {data&&<>
   <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{ACTIVITY_FIELDS.map(k=><div className="cs-surface" key={k}><span className="cs-kicker">{labels[k]}</span><strong className="block text-2xl">{rows.length&&totals?fmt(totals[k]):'—'}</strong></div>)}</div>
   <p className="cs-note">{rows.length} reported days · Connection rate: {rows.length&&totals?ratio(totals.callsConnected,totals.callsMade):'—'} · Replies per emails sent: {rows.length&&totals?ratio(totals.repliesReceived,totals.emailsSent):'—'}. Replies may relate to earlier emails; this is not a cohort conversion rate.</p>
   {data.editable?<form className="space-y-3 rounded-xl border border-border p-3" onSubmit={e=>void save(e)}>
    <div className="cs-section-head"><h3>{data.rows[date]?'Update daily activity':'Record daily activity'}</h3><span className="cs-note">One entry per campaign per day</span></div>
    <label className="grid max-w-xs gap-1 text-xs font-semibold">Activity date (IST)<input className={field} type="date" required value={date} min={data.launch||undefined} max={data.today} disabled={busy} onChange={e=>selectDate(e.target.value)}/></label>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{ACTIVITY_FIELDS.map(k=><label key={k} className="grid gap-1 text-xs font-semibold">{labels[k]}<input className={field} type="number" min={0} max={1000000} step={1} required value={form[k]} disabled={busy} onChange={e=>setForm(v=>({...v,[k]:e.target.value}))}/></label>)}</div>
    <button className="ss-primary" type="submit" disabled={busy||!dirty}>{busy?'Saving…':data.rows[date]?'Replace daily figures':'Save daily activity'}</button>
   </form>:<p className="cs-note">{data.launch?'Read-only. The verified, currently assigned ATL can update an active campaign.':'Daily activity becomes available after actual launch is confirmed.'}</p>}
   <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead><tr><th className="p-2">Date (IST)</th>{ACTIVITY_FIELDS.map(k=><th key={k} className="p-2">{labels[k]}</th>)}<th className="p-2">Last updated</th></tr></thead><tbody>{rows.slice(0,limit).map(([day,row])=><tr className="border-t border-border" key={day}><td className="p-2">{data.editable?<button type="button" className="underline" disabled={busy} onClick={()=>selectDate(day)}>{day}</button>:day}</td>{ACTIVITY_FIELDS.map(k=><td key={k} className="p-2 tabular-nums">{fmt(row[k])}</td>)}<td className="p-2">Employee #{row.updatedBy} · {new Date(row.updatedAtUtc).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</td></tr>)}</tbody></table></div>
   {!rows.length&&<p className="cs-note">No activity reported yet. Missing dates are not counted as zero.</p>}
   {rows.length>limit&&<button type="button" className={button} onClick={()=>setLimit(n=>n+30)}>Show more ({rows.length-limit} remaining)</button>}
  </>}
 </section>;
}
