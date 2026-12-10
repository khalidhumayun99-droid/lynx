import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,Check,Flag,RefreshCw,Plus,RotateCcw} from 'lucide-react';
import {getCampaignEvidence,getCampaignActivity,type CampaignDetail,type CampaignRecord,type EvidenceSnapshot,type CampaignActivitySnapshot} from './campaign-client';
import {collaborativeGroups} from './campaign-task-groups';
import {studioDate,studioEdges,studioOwner,studioLate,studioWaiting,studioStatus} from './campaign-studio-model';
import {timelineTone,timelineStatus} from './campaign-timeline-model';
import {outcomeCountLabel,journeyCycles,conciseJourneyEdges,journeyCurve,type OutcomeGroup} from './campaign-journey-model';

export type OutcomeSelection={date?:string|null;map:boolean};
type LiveState={evidence:EvidenceSnapshot|null;activity:CampaignActivitySnapshot|null;loading:boolean;error:string;activityError:boolean;refresh:()=>void};
const fmt=(v:string|null)=>v?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')):'Not recorded';
const shortDate=(v:string|null)=>v?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')):'Undated';
const decisionName=(v:unknown)=>v==='RETAIN'?'Continue':typeof v==='string'&&['REFINE','REPLACE','STOP'].includes(v)?studioStatus(v):'Not recorded';
const num=(v:number|null|undefined)=>v==null?'—':v.toLocaleString('en-IN');
/** Re-read the canonical evidence on a campaign refresh, browser focus, or an
 * explicit refresh. Mapping and correction callbacks reload the parent detail.
 * No polling, second attribution store, or inferred launch. */
export function useJourneyEvidence(detail:CampaignDetail):LiveState{
 const [snapshot,setSnapshot]=useState<{id:string;evidence:EvidenceSnapshot|null;activity:CampaignActivitySnapshot|null;error:string;activityError:boolean;loading:boolean}>({id:'',evidence:null,activity:null,error:'',activityError:false,loading:true});
 const [revision,setRevision]=useState(0);
 const id=detail.campaign.campaign_id,launch=studioDate(detail.campaign.payload.actualLaunchDate);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')setRevision(n=>n+1)};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh)},[]);
 useEffect(()=>{
  const c=new AbortController();
  setSnapshot(s=>({...s,id,evidence:s.id===id?s.evidence:null,activity:s.id===id?s.activity:null,loading:true,error:'',activityError:false}));
  void Promise.allSettled([getCampaignEvidence(id,c.signal),launch?getCampaignActivity(id,c.signal):Promise.resolve(null)]).then(([e,a])=>{
   if(!c.signal.aborted)setSnapshot({id,evidence:e.status==='fulfilled'?e.value:null,activity:a.status==='fulfilled'?a.value:null,loading:false,error:e.status==='rejected'?'Mapped outcome evidence is unavailable. Refresh to retry.':'',activityError:a.status==='rejected'});
  });
  return()=>c.abort();
 },[detail,id,launch,revision]);
 const s=snapshot.id===id?snapshot:{evidence:null,activity:null,error:'',activityError:false,loading:true};
 return {...s,refresh:()=>setRevision(n=>n+1)};
}
type Props={detail:CampaignDetail;today:string;disabled:boolean;selectedTaskId?:string|null;visibleIds:ReadonlySet<string>;onOpenTask:(t:CampaignRecord)=>void;onOpenOutcome:(selection:OutcomeSelection)=>void;selectedOutcome?:OutcomeSelection|null;toolbar:ReactNode;live:LiveState;outcomes:OutcomeGroup[]};
const slots=[
 ['PLAN-01',1,1],['PLAN-02',1,2],['CONTENT-01',2,1],['LIST-01',2,2],['LIST-02',2,3],['CONTENT-02',2,4],['PREP-01',3,2],['LAUNCH-01',3,3]
] as const;
export function CampaignJourney({detail,today,disabled,selectedTaskId,visibleIds,onOpenTask,onOpenOutcome,selectedOutcome,toolbar,live,outcomes}:Props){
 const [links,setLinks]=useState<'focus'|'all'|'off'>('focus');
 const network=useRef<HTMLDivElement>(null);
 const [paths,setPaths]=useState<{key:string;d:string;active:boolean}[]>([]);
 const groups=collaborativeGroups(detail),responsibilities=groups.flatMap(g=>g.responsibilities),byCode=new Map(responsibilities.map(r=>[r.code,r]));
 const pre=responsibilities.filter(r=>!r.code.startsWith('REVIEW')).flatMap(r=>r.rows);
 const visiblePre=pre.filter(t=>visibleIds.has(t.record_id));
 const actual=studioDate(detail.campaign.payload.actualLaunchDate),planned=studioDate(detail.campaign.due_date);
 const launchTask=byCode.get('LAUNCH-01')?.rows[0],review=byCode.get('REVIEW-02')?.rows;
 const validated=responsibilities.filter(r=>r.rows.length===1&&r.rows[0].status==='COMPLETED'&&detail.workflow?.[r.rows[0].record_id]?.validated===true).length;
 const preValidated=responsibilities.filter(r=>!r.code.startsWith('REVIEW')&&r.rows.length===1&&r.rows[0].status==='COMPLETED'&&detail.workflow?.[r.rows[0].record_id]?.validated===true).length;
 const m=live.evidence?.metrics,target=(detail.campaign.payload.brief as {targetQbos?:unknown}|undefined)?.targetQbos;
 const goal=typeof target==='number'&&Number.isSafeInteger(target)&&target>0?target:null;
 const q=m?.qualifyingQbos??null,ratio=goal&&q!==null?Math.round(q/goal*1000)/10:null;
 const overdue=detail.tasks.filter(t=>studioLate(t,today)).length,waiting=detail.tasks.filter(t=>studioWaiting(detail,t)).length;
 const history=journeyCycles(detail);
 const recordedDecision=review?.length===1&&detail.workflow?.[review[0].record_id]?.validated===true?detail.campaign.payload.decision:null;
 const latestCycle=history.cycles.at(-1),next=latestCycle&&!latestCycle.decision?latestCycle.through:recordedDecision?null:review?.length===1?studioDate(review[0].due_date):null;
 const reviewEdges=studioEdges(detail,responsibilities.filter(r=>r.code.startsWith('REVIEW')).flatMap(r=>r.rows).filter(t=>visibleIds.has(t.record_id)));
 const edgeKey=visiblePre.map(t=>t.record_id).join('|');
 useLayoutEffect(()=>{
  const el=network.current;if(!el)return;
  const draw=()=>{
   const box=el.getBoundingClientRect(),nodes=new Map(Array.from(el.querySelectorAll<HTMLElement>('[data-node-id]')).map(n=>[n.dataset.nodeId!,n.getBoundingClientRect()]));
   const edges=studioEdges(detail,visiblePre);
   const drawn=links==='off'?[]:links==='all'?edges:selectedTaskId?edges.filter(e=>e.from===selectedTaskId||e.to===selectedTaskId):conciseJourneyEdges(edges);
   setPaths(drawn.flatMap(e=>{
    const a=nodes.get(e.from),b=nodes.get(e.to);if(!a||!b)return [];
    const vertical=Math.abs(a.left-b.left)<5,forward=vertical?b.top>=a.top:b.left>=a.left;
    const ax=(vertical?a.left+a.width/2:forward?a.right:a.left)-box.left,ay=(vertical?(forward?a.bottom:a.top):a.top+a.height/2)-box.top;
    const bx=(vertical?b.left+b.width/2:forward?b.left:b.right)-box.left,by=(vertical?(forward?b.top:b.bottom):b.top+b.height/2)-box.top;
    return [{key:e.from+'>'+e.to,d:journeyCurve(ax,ay,bx,by,vertical),active:!!selectedTaskId&&(e.from===selectedTaskId||e.to===selectedTaskId)}];
   }));
  };
  draw();const ro=new ResizeObserver(draw);ro.observe(el);el.querySelectorAll<HTMLElement>('[data-node-id]').forEach(n=>ro.observe(n));
  return()=>ro.disconnect();
 },[detail,edgeKey,links,selectedTaskId]);
 const card=(code:string)=>{
  const r=byCode.get(code as typeof responsibilities[number]['code']);
  if(!r||!r.rows.length)return <div className="cj-missing">{r?.label||code}<small>Checkpoint not recorded</small></div>;
  return r.rows.map(t=>{
   if(!visibleIds.has(t.record_id))return <div key={t.record_id} className="cj-filtered" aria-hidden="true"/>;
   const tone=timelineTone(detail,t,today),status=timelineStatus(detail,t,today),owner=studioOwner(t),editable=detail.taskPermissions?.[t.record_id]===true;
   const date=code==='LAUNCH-01'&&actual?actual:studioDate(t.due_date);
   const label=code==='PLAN-02'?'AM / ATL · '+owner:owner;
   return <button key={t.record_id} type="button" className="cj-task" data-node-id={t.record_id} data-checkpoint={code} data-tone={tone} data-prerequisites={status==='Prerequisites pending'} data-editable={editable} aria-pressed={selectedTaskId===t.record_id} disabled={disabled} aria-label={r.label+' · '+label+' · '+status+' · '+fmt(date)} title={r.label+' · '+label+' · '+status+' · '+fmt(date)} onClick={()=>onOpenTask(t)}>
    <span className="cj-task-title"><i>{tone==='complete'?<Check size={10}/>:tone==='blocked'?<Flag size={10}/>:null}</i><b>{r.label}</b></span>
    <span className="cj-task-meta"><span>{label}</span><span>{shortDate(date)}</span></span>
    <small className="cj-task-status">{code==='LAUNCH-01'&&actual?'Actual launch recorded':status}{detail.viewerUserId!==undefined&&t.owner_user_id===detail.viewerUserId?' · Mine':editable?' · Editable':''}</small>
   </button>;
  });
 };
 const metric=(label:string,value:ReactNode,note:ReactNode,progress?:number|null)=><div className="cj-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small>{progress!=null&&<div className="cj-meter"><i style={{width:Math.max(0,Math.min(100,progress))+'%'}}/></div>}</div>;
 const openAll=()=>onOpenOutcome({map:false});
 const outcomeButton=(g:OutcomeGroup)=><button key={g.date??'undated'} type="button" className="cj-outcome" data-outcome-date={g.date??''} data-qualified={g.qualifying>0} aria-pressed={!!selectedOutcome&&!selectedOutcome.map&&selectedOutcome.date===g.date} disabled={disabled} onClick={()=>onOpenOutcome({date:g.date,map:false})}><span className="cj-outcome-date">{shortDate(g.date)}</span><span><b>{g.entries.length===1?g.entries[0].source?.label||'Source not verified':g.entries.length+' mapped QBOs'}</b><small>{outcomeCountLabel(g)}{g.entries.length===1&&g.entries[0].source?.qboType?' · '+g.entries[0].source.qboType:''}</small></span><ArrowRight size={13}/></button>;
 const labels=[['complete','Validated complete'],['progress','In progress'],['pending','Pending'],['approval','Awaiting approval'],['blocked','Blocked'],['overdue','Overdue'],['evidence','Prerequisites / evidence review']];
 return <div className="ct-timeline cj-journey">
  <div className="cj-metrics">{metric('Validated responsibilities',<>{detail.workflow?validated:'—'} <em>/ 10</em></>,detail.workflow?(10-validated)+' remaining · five objectives':'Validation unavailable',detail.workflow?validated*10:null)}{metric('Qualifying QBOs',<>{num(q)} <em>{goal?'/ '+goal+' target':'· target not set'}</em></>,num(m?.mappedQbos)+' mapped'+(ratio!==null?' · '+ratio+'% of target':''),ratio)}{metric('Campaign attention',<>{overdue} <em>overdue</em></>,detail.workflow?waiting+' with prerequisite gaps':'Workflow evidence unavailable')}{metric('Next decision',actual?(next?shortDate(next):recordedDecision?'Decision recorded':'Not recorded'):'Launch readiness',actual?(latestCycle?.decision?'Latest cycle: '+decisionName(latestCycle.decision):recordedDecision&&!next?decisionName(recordedDecision):'Continue, refine, replace or stop'):'Planned launch · '+shortDate(planned))}</div>
  <div className="cj-toolbar">{toolbar}<div className="cj-toolbar-actions"><button type="button" className="cs-btn" aria-label="Change journey dependency visibility" onClick={()=>setLinks(v=>v==='focus'?'all':v==='all'?'off':'focus')}>Links: {links}</button><button type="button" className="cs-btn" disabled={live.loading||disabled} onClick={live.refresh}><RefreshCw size={13}/> Refresh evidence</button>{live.evidence?.permissions.qbo&&live.evidence.integrityReady&&<button type="button" className="cs-btn primary" disabled={disabled||live.loading} onClick={()=>onOpenOutcome({map:true})}><Plus size={14}/> Map QBO</button>}</div></div>
  <section className="cj-board" aria-label="Campaign journey canvas">
   <div className="cj-scroll"><div className="cj-phases">
    <section className="cj-phase cj-pre"><header><span className="cj-phase-number">01</span><div><h3>Pre-launch</h3><small>Build campaign readiness</small></div><span className="cj-phase-count">{detail.workflow?preValidated:'—'}/8 validated</span></header>
     <div className="cj-network" ref={network}><svg className="cj-wires" aria-hidden="true">{paths.map(p=><path key={p.key} className="cj-edge" data-active={p.active} d={p.d}/>)}</svg>
      {['Strategy','Deliverables','Launch gate'].map((t,i)=><div className="cj-column" key={t} style={{gridColumn:i+1,gridRow:1}}>{t}</div>)}
      {slots.map(([code,col,row])=><div key={code} className={'cj-slot'+(code==='LAUNCH-01'?' cj-launch-slot':'')} style={{gridColumn:col,gridRow:row+1}}>{card(code)}</div>)}
     </div>
     {!visiblePre.length&&<p className="cs-note">No pre-launch responsibilities match these filters.</p>}
     <footer>Dependency structure · dates are labels, not positions</footer>
    </section>
    <section className="cj-phase cj-live"><header><span className="cj-phase-number">02</span><div><h3>Live execution</h3><small>Turn work into outcomes</small></div></header>
     <div className="cj-launch-event" data-confirmed={!!actual}><span className="cj-launch-dot"/><div><b>{actual?'Actual launch':'Awaiting launch confirmation'}</b><small>{actual?fmt(actual):'Planned · '+fmt(planned)}</small></div>{launchTask&&<button type="button" className="cs-btn" disabled={disabled} onClick={()=>onOpenTask(launchTask)}>Open <ArrowRight size={12}/></button>}</div>
     <div className="cj-activity"><span>Qualifying QBOs <b>{num(q)}</b></span><span>Mapped <b>{num(m?.mappedQbos)}</b></span><span>Recorded calls <b>{actual&&!live.activityError&&live.activity&&Object.keys(live.activity.rows).length?num(live.activity.totals.callsMade):'—'}</b></span></div>
     <div className="cj-outcomes"><div className="cj-outcomes-head"><b>Mapped achievements</b><button type="button" className="cs-btn" disabled={disabled} onClick={openAll}>View all <ArrowRight size={12}/></button></div>
      {live.loading&&<small role="status">Refreshing evidence…</small>}
      {live.error&&<p role="alert" className="cj-warning">{live.error}</p>}
      {live.evidence&&(live.evidence.truncated||!!m?.unresolvedQbos)&&<p className="cj-warning">Evidence is incomplete; affected totals are unknown.</p>}
      {!actual&&outcomes.length>0&&<p className="cs-note">Recorded opportunities do not establish actual launch.</p>}
      <div className="cj-outcome-list">{outcomes.map(outcomeButton)}{!outcomes.length&&!live.loading&&!live.error&&<p className="cj-empty">No explicitly mapped QBOs.</p>}</div>
      {live.activityError&&<p className="cs-note">Outreach activity is unavailable.</p>}
     </div>
     <footer>Chronological actual achievements · grouped by recorded date</footer>
    </section>
    <section className="cj-phase cj-review"><header><span className="cj-phase-number">03</span><div><h3>Review &amp; evolution</h3><small>Decide what follows</small></div></header>
     <div className="cj-review-body">{card('REVIEW-01')}{links!=='off'&&reviewEdges.length>0&&<div className="cj-review-line" aria-hidden="true"/>}{card('REVIEW-02')}
      <div className="cj-decisions">{['RETAIN','REFINE','REPLACE','STOP'].map(v=><span key={v} data-selected={recordedDecision===v}>{decisionName(v)}</span>)}</div>
      <div className="cj-next"><RotateCcw size={15}/><div><b>Next cycle</b><small>{recordedDecision?'Recorded decision: '+decisionName(recordedDecision):'Continue or adapt only after a validated decision.'}</small></div></div>
      {history.unavailable&&<p className="cj-warning">Continuation history unavailable.</p>}
      {history.cycles.map(c=><div className="cj-cycle" key={c.key}><b>{c.label}</b><small>{shortDate(c.start)} – {shortDate(c.through)} · {c.note}</small><small>Decision · {decisionName(c.decision)}</small></div>)}
     </div>
     <footer>Review dates follow confirmed launch</footer>
    </section>
   </div></div>
   <div className="cj-legend ct-legend">{labels.map(([tone,label])=><span data-tone={tone} key={tone}><i/>{label}</span>)}</div>
  </section>
  <p className="cs-note">Journey view shows workflow order and actual dated evidence; Schedule view preserves proportional calendar spacing. Counts use the existing attribution API; no call-to-QBO conversion or launch is inferred.</p>
 </div>;
}
