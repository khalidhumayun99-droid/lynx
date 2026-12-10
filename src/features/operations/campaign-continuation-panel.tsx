import {useEffect,useRef,useState} from 'react';
import {changeCampaignContinuation,changeCampaignSchedule,getCampaignContinuation,type CampaignDetail,type LegacyContinuation,type LegacyMutation,type ScheduleMutation} from './campaign-client';
import {businessDate,shiftBusiness,MAX_CYCLE_WEEKS} from '../../integrations/operations/campaign-schedule-v2.ts';
import {dateShift} from '../../integrations/operations/campaign-core.ts';
import type {ReviewDecision} from '../../integrations/operations/campaign-workflow.ts';

const field='w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground';
const btn='inline-flex rounded-xl border border-border px-3 py-2 text-xs font-semibold disabled:opacity-40';
const label='grid gap-1 text-xs font-semibold';
const decisions:Record<ReviewDecision,string>={RETAIN:'Continue',REFINE:'Refine',REPLACE:'Replace',STOP:'Stop'};
const displayDecision=(v:unknown)=>typeof v==='string'&&Object.hasOwn(decisions,v)?decisions[v as ReviewDecision]:'Not recorded';
const nowVersion=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)?v:0;
export function CampaignContinuationPanel({detail,readOnly=false,onChanged,onBusyChange,onDirtyChange}:{detail:CampaignDetail;readOnly?:boolean;onChanged:()=>void;onBusyChange?:(busy:boolean)=>void;onDirtyChange?:(dirty:boolean)=>void}){
 const schedule=detail.schedule,latest=schedule?.cycles.at(-1),cycle=latest?.cycle,review=cycle?.reviews.find(r=>r.id.endsWith(cycle.cycleNumber===1?':REVIEW:REVIEW-02':':REVIEW:EXTENSION'));
 const [legacy,setLegacy]=useState<LegacyContinuation|null>(null),[loading,setLoading]=useState(!schedule),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [weeks,setWeeks]=useState('2'),[reason,setReason]=useState(''),[decision,setDecision]=useState<ReviewDecision|''>('');
 const [refresh,setRefresh]=useState(0),retry=useRef<{fingerprint:string;requestId:string}|null>(null),lock=useRef(false);
 useEffect(()=>{
  if(schedule)return;
  const controller=new AbortController();setLoading(true);setError('');
  void getCampaignContinuation(detail.campaign.campaign_id,controller.signal).then(v=>{if(!controller.signal.aborted)setLegacy(v)}).catch(e=>{if(!controller.signal.aborted){setLegacy(null);setError(e instanceof Error?e.message:'Continuation unavailable')}}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[detail.campaign.campaign_id,detail.campaign.record_version,!!schedule,refresh]);
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false)},[busy,onBusyChange]);
 useEffect(()=>{onDirtyChange?.(!!reason.trim()||!!decision||weeks!=='2');return()=>onDirtyChange?.(false)},[reason,decision,weeks,onDirtyChange]);
 const today=schedule?.today??legacy?.today??'',active=['LIVE','IN_REVIEW'].includes(detail.campaign.status),canManage=!readOnly&&active&&(schedule?!!schedule.permissions.manage:!!legacy?.canManage);
 const recorded=cycle?review?.status==='COMPLETED'?review.decision??null:null:legacy?.decision??null;
 const version=cycle?nowVersion(detail.campaign.payload.briefVersion):legacy?.briefVersion??0,reviewVersion=cycle?review?.briefVersion??null:legacy?.reviewVersion??null;
 const w=Number(weeks),validWeeks=/^\d+$/.test(weeks)&&Number.isSafeInteger(w)&&w>=1&&w<=MAX_CYCLE_WEEKS;
 const baseWeeks=schedule?.cycles.reduce((n,x)=>n+x.cycle.durationWeeks,0)??legacy?.cycles.reduce((n,x)=>n+x.weeks,0)??0;
 const next=cycle?shiftBusiness(cycle.startDate,cycle.durationWeeks*5):legacy?.plannedThrough?dateShift(legacy.plannedThrough,1):null;
 const earliest=next&&today?(next>today?next:today):null,start=earliest&&cycle?businessDate(earliest):earliest;
 const end=start&&validWeeks?(cycle?shiftBusiness(start,w*5-1):dateShift(start,w*7-1)):null;
 const due=cycle?cycle.cycleNumber>1&&review?.status==='PENDING'?review.forecastDue:null:legacy?.reviewDue??null;
 const reviewReady=!!due&&today>=due&&(!cycle||cycle.deliveries.every(d=>d.status==='COMPLETED'));
 const matchingRevision=!!version&&reviewVersion!==null&&(recorded==='RETAIN'?version===reviewVersion:recorded==='REFINE'?version>reviewVersion:false);
 const canExtend=canManage&&matchingRevision&&validWeeks&&!!start&&(!cycle||!!schedule?.cycles[0]?.cycle.deliveries[0]?.actualCompletedAtUtc&&!!detail.campaign.payload.actualLaunchDate);
 const submit=async(action:'EXTEND'|'REVIEW'|'END')=>{
  if(lock.current||busy||loading||!canManage||reason.trim().length<10||action==='EXTEND'&&!canExtend||action==='REVIEW'&&(!reviewReady||!decision)||action==='END'&&!['STOP','REPLACE'].includes(recorded||''))return;
  if(action==='END'&&!window.confirm('Close this campaign? Completed work and metrics remain in history; unfinished scheduled deliveries will be cancelled.'))return;
  if(action==='EXTEND'&&!window.confirm('Extend this campaign by '+w+' weeks under the same campaign ID?'))return;
  const body=cycle&&latest?{action,expectedVersion:latest.recordVersion,cycleNumber:cycle.cycleNumber,reason:reason.trim(),...(action==='EXTEND'?{durationWeeks:w,startDate:start!}:action==='REVIEW'?{reviewId:review!.id,decision:decision as ReviewDecision}:{})}:{action,expectedVersion:legacy!.expectedVersion,reason:reason.trim(),...(action==='EXTEND'?{weeks:w}:action==='REVIEW'?{decision:decision as ReviewDecision}:{})};
  const fingerprint=JSON.stringify(body),requestId=retry.current?.fingerprint===fingerprint?retry.current.requestId:crypto.randomUUID();retry.current={fingerprint,requestId};lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   if(cycle)await changeCampaignSchedule(detail.campaign.campaign_id,{...body,requestId} as ScheduleMutation);
   else await changeCampaignContinuation(detail.campaign.campaign_id,{...body,requestId} as LegacyMutation);
   retry.current=null;setWeeks('2');setReason('');setDecision('');setNotice(action==='EXTEND'?'Campaign extended under its original ID.':action==='END'?'Campaign closed. All completed history is retained.':'Review decision recorded.');setRefresh(x=>x+1);onChanged();
  }catch(e){setError(e instanceof Error?e.message:'Campaign continuation failed')}
  finally{lock.current=false;setBusy(false)}
 };
 return <section className="cs-surface space-y-3" aria-label="Campaign continuation">
  <div className="cs-section-head"><div><span className="cs-kicker">{cycle?'Weekly schedule · same campaign':'Calendar extension · same campaign'}</span><h3>Campaign continuation</h3><p className="cs-note">Extend the current campaign without recreating its original tasks, launch date or results.</p></div></div>
  {loading&&<p role="status">Loading continuation history…</p>}{error&&<p role="alert" className="text-xs">{error}</p>}{notice&&<p role="status" className="text-xs">{notice}</p>}
  {(cycle||legacy)&&<>
   <div className="grid gap-2 sm:grid-cols-3">{[['Latest cycle',cycle?String(cycle.cycleNumber):legacy?.cycles.length?'Extension '+legacy.cycles.length:'Original campaign'],[cycle?'Total research weeks':'Current planned through',cycle?String(baseWeeks):legacy?.plannedThrough??'Not recorded'],['Recorded decision',displayDecision(recorded)]].map(([k,v])=><div className="rounded-xl border border-border p-3" key={k}><span className="cs-kicker">{k}</span><strong className="block text-sm">{v}</strong></div>)}</div>
   {schedule&&<div className="overflow-x-auto"><table className="w-full min-w-[500px] text-xs text-left"><thead><tr>{['Cycle','Research start','Weeks','Deliveries','Review decision'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{schedule.cycles.map(({cycle:c})=><tr className="border-t border-border" key={c.cycleNumber}><td className="p-2">{c.cycleNumber===1?'Original':'Extension '+(c.cycleNumber-1)}</td><td className="p-2">{c.startDate}</td><td className="p-2">{c.durationWeeks}</td><td className="p-2">{c.deliveries.filter(d=>d.status==='COMPLETED').length} / {c.deliveries.length}</td><td className="p-2">{displayDecision(c.reviews.find(r=>r.id.endsWith(c.cycleNumber===1?':REVIEW:REVIEW-02':':REVIEW:EXTENSION'))?.decision)}</td></tr>)}</tbody></table></div>}
   {legacy&&legacy.cycles.length>0&&<div className="overflow-x-auto"><table className="w-full min-w-[460px] text-xs text-left"><thead><tr>{['Extension','From','Through','Weeks','Decision'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{legacy.cycles.map(c=><tr className="border-t border-border" key={c.number}><td className="p-2">{c.number}</td><td className="p-2">{c.start}</td><td className="p-2">{c.through}</td><td className="p-2">{c.weeks}</td><td className="p-2">{displayDecision(c.review?.decision)}</td></tr>)}</tbody></table></div>}
   {canManage?<div className="space-y-3 rounded-xl border border-border p-3">
    {due?<><h4 className="text-sm font-semibold">Review extension</h4><p className="cs-note">Review due {due}{cycle?' · All weekly deliveries must be completed.':''}</p><label className={label}>Decision<select className={field} value={decision} disabled={busy||!reviewReady} onChange={e=>setDecision(e.target.value as ReviewDecision|'')}><option value="">Select decision</option>{Object.entries(decisions).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></>:['RETAIN','REFINE'].includes(recorded||'')?<><h4 className="text-sm font-semibold">Extend duration</h4>{!matchingRevision&&<p className="cs-note">{recorded==='REFINE'?'Submit the revised strategy and revalidate its deliverables before extending.':'The reviewed strategy version is missing or has changed. Audited review correction is required.'}</p>}<label className={label}>Additional weeks<input type="number" min={1} max={MAX_CYCLE_WEEKS} step={1} className={field} value={weeks} disabled={busy} onChange={e=>setWeeks(e.target.value)}/></label>{validWeeks&&start&&end&&<div className="grid gap-2 sm:grid-cols-3 text-xs"><div><span className="cs-kicker">New start</span><b className="block">{start}</b></div><div><span className="cs-kicker">{cycle?'Planned research horizon':'New planned through'}</span><b className="block">{end}</b></div><div><span className="cs-kicker">{cycle?'Total research weeks':'Additional weeks'}</span><b className="block">{cycle?baseWeeks+w:w}</b></div></div>}{cycle&&<p className="cs-note">{validWeeks?w:0} new weekly deliveries. Capacity planning calculates committed delivery and review dates; forecasts may differ from this nominal horizon.</p>}</>:['STOP','REPLACE'].includes(recorded||'')?<><h4 className="text-sm font-semibold">{recorded==='REPLACE'?'Close predecessor campaign':'Stop campaign'}</h4><p className="cs-note">{recorded==='REPLACE'?'Create a separate successor through Create campaign, choose Retained or Refined and link this predecessor explicitly.':'Close the campaign and preserve its recorded results.'}</p></>:<p className="cs-note">Submit the original continuation decision above before adding a new cycle.</p>}
    {(due||recorded)&&<><label className={label}>Reason / assessment<textarea className={field} rows={3} maxLength={1000} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} placeholder="Record the commercial reason and any supporting evidence"/></label>{due?<button type="button" className="ss-primary" disabled={busy||loading||!reviewReady||!decision||reason.trim().length<10} onClick={()=>void submit('REVIEW')}>Submit extension review</button>:['RETAIN','REFINE'].includes(recorded||'')?<button type="button" className="ss-primary" disabled={busy||loading||!canExtend||reason.trim().length<10} onClick={()=>void submit('EXTEND')}>Extend campaign</button>:['STOP','REPLACE'].includes(recorded||'')?<button type="button" className={btn} disabled={busy||loading||reason.trim().length<10} onClick={()=>void submit('END')}>Close campaign</button>:null}</>}
   </div>:<p className="cs-note">{active?'Read-only. Continuation requires an authorized campaign collaborator.':'Continuation requires an actual launched, active campaign.'}</p>}
  </>}
  {!schedule&&error&&!legacy&&<button type="button" className={btn} disabled={loading||busy} onClick={()=>setRefresh(x=>x+1)}>Retry</button>}
 </section>;
}
