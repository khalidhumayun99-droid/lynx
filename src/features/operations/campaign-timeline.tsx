import {useEffect,useId,useMemo,useRef,useState,type CSSProperties,type ReactNode,type PointerEvent as RPointerEvent} from 'react';
import {Check,Clock,Flag,LocateFixed,Minus,Plus} from 'lucide-react';
import type {CampaignDetail,CampaignRecord} from './campaign-client';
import {ResizableCanvas} from '../prototype/resizable-canvas';
import {studioEdges,studioOwner,studioStatus,studioLate,studioWaiting} from './campaign-studio-model';
import {timelineLayout,timelineDomain,layoutTimelineOutcomes,timelineConnector,timelineTone,timelineStatus,calendarDate,LANE_LABEL_WIDTH,HEADER_HEIGHT,NODE_WIDTH,type TimelineTone} from './campaign-timeline-model.ts';

import {outcomeCountLabel,type OutcomeGroup} from './campaign-journey-model';
import type {OutcomeSelection} from './campaign-journey';

type Props={detail:CampaignDetail;today:string;disabled:boolean;selectedTaskId?:string|null;visibleIds:ReadonlySet<string>;onOpenTask:(t:CampaignRecord)=>void;toolbar:ReactNode;outcomes?:OutcomeGroup[];outcomeUnavailable?:boolean;selectedOutcome?:OutcomeSelection|null;onOpenOutcome?:(selection:OutcomeSelection)=>void};
const legend:{tone:TimelineTone;label:string}[]=[{tone:'complete',label:'Validated complete'},{tone:'progress',label:'In progress'},{tone:'pending',label:'Pending'},{tone:'approval',label:'Awaiting approval'},{tone:'blocked',label:'Blocked'},{tone:'overdue',label:'Overdue'},{tone:'evidence',label:'Prerequisites / evidence review'}];
const fmt=(v:string|null)=>v?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')):'No due date';
const initials=(v:string)=>v.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function CampaignTimeline({detail,today,disabled,selectedTaskId,visibleIds,onOpenTask,toolbar,outcomes=[],outcomeUnavailable=false,selectedOutcome,onOpenOutcome}:Props){
 const viewport=useRef<HTMLDivElement>(null),[width,setWidth]=useState(1100),[zoom,setZoom]=useState(1),[allLinks,setAllLinks]=useState(true);
 const instance=useId().replace(/:/g,'');
 const marker='timeline-arrow-'+instance;
 const drag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
 const [panning,setPanning]=useState(false);
 const sidebar=width<640?150:LANE_LABEL_WIDTH,available=Math.max(180,width-sidebar);
 const outcomeDates=useMemo(()=>outcomes.map(g=>g.date),[outcomes]);
 const layout=useMemo(()=>timelineLayout(detail,today,available,zoom,outcomeDates),[detail,today,available,zoom,outcomeDates]);
 const domain=timelineDomain(detail,today,outcomeDates);
 const outcomeLayout=layoutTimelineOutcomes(layout,outcomeDates);
 const showOutcomes=outcomes.length>0||outcomeUnavailable;
 const totalHeight=layout.height+(showOutcomes?outcomeLayout.height:0);
 const visible=layout.nodes.filter(n=>visibleIds.has(n.task.record_id));
 const byId=new Map(layout.nodes.map(n=>[n.task.record_id,n]));
 const edges=studioEdges(detail,visible.map(n=>n.task));
 const activeEdges=edges.filter(e=>allLinks||e.from===selectedTaskId||e.to===selectedTaskId);
 const visibleDates=layout.ticks;
 const selected=selectedTaskId?byId.get(selectedTaskId):undefined;
 useEffect(()=>{const el=viewport.current;if(!el)return;const ro=new ResizeObserver(()=>setWidth(el.clientWidth||1100));ro.observe(el);setWidth(el.clientWidth||1100);return()=>ro.disconnect()},[]);
 const changeZoom=(factor:number)=>setZoom(z=>clamp(z*factor,.15,6));
 const fit=()=>{const span=Math.max(1,domain.end-domain.start),base=Math.max(28,(available-NODE_WIDTH-40)/span),target=Math.max(1,available-NODE_WIDTH-40-(layout.undatedX!==null?48:0))/span;setZoom(clamp(target/base,.001,6));viewport.current?.scrollTo({left:0,top:0})};
 const focusDate=(x:number|null)=>{if(x===null)return;viewport.current?.scrollTo({left:Math.max(0,x-available*.35),behavior:'auto'})};
 const start=(e:RPointerEvent<HTMLDivElement>)=>{if(e.button!==0||e.pointerType!=='mouse'||(e.target as Element).closest('button,a,input,select,.ct-lane-label,.ct-date-header'))return;const el=e.currentTarget;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};el.setPointerCapture(e.pointerId);setPanning(true)};
 const move=(e:RPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;e.currentTarget.scrollLeft=d.left-(e.clientX-d.x);e.currentTarget.scrollTop=d.top-(e.clientY-d.y)};
 const end=(e:RPointerEvent<HTMLDivElement>)=>{if(drag.current?.id!==e.pointerId)return;drag.current=null;setPanning(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)};
 const zoomTools=<div className="ct-toolbar"><div className="ct-filters">{toolbar}</div><div className="ct-nav" role="group" aria-label="Timeline navigation"><button type="button" title="Show recorded dependencies" aria-pressed={allLinks} onClick={()=>setAllLinks(x=>!x)}>Dependencies</button><button type="button" aria-label="Zoom out timeline" onClick={()=>changeZoom(1/1.25)}><Minus size={14}/></button><span className="ct-scale" aria-label="Timeline scale">{Math.round(layout.scale*10)/10} px/day</span><button type="button" aria-label="Zoom in timeline" onClick={()=>changeZoom(1.25)}><Plus size={14}/></button><button type="button" aria-label="Fit campaign timeline" onClick={fit}><LocateFixed size={15}/> Fit</button><button type="button" disabled={layout.currentX===null} onClick={()=>focusDate(layout.currentX)} title={layout.currentX===null?'Today lies outside this campaign date range':'Go to today'}><Clock size={14}/> Today</button>{selected&&<button type="button" onClick={()=>focusDate(selected.x)}>Selected</button>}</div></div>;
 return <div className="ct-timeline">
  <ResizableCanvas preferenceKey="campaign-swimlane-timeline" desktopDefault={650} mobileDefault={530} mobileBreakpoint={640} boardClassName="ct-board" toolbar={zoomTools}>
   <div ref={viewport} role="region" aria-label="Collaborative campaign canvas" className="ct-scroll" data-panning={panning} tabIndex={0} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={()=>{drag.current=null;setPanning(false)}} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='+'||e.key==='='){e.preventDefault();changeZoom(1.25)}else if(e.key==='-'){e.preventDefault();changeZoom(1/1.25)}else if(e.key==='0'){e.preventDefault();fit()}}}>
    <div className="ct-world" style={{width:sidebar+layout.axisWidth,minHeight:HEADER_HEIGHT+totalHeight,'--ct-sidebar':sidebar+'px','--ct-axis':layout.axisWidth+'px','--ct-header':HEADER_HEIGHT+'px'} as CSSProperties}>
     <div className="ct-date-header" style={{height:HEADER_HEIGHT}}>
      <div className="ct-corner"><span>Campaign objectives</span><small>Actual calendar scale</small></div>
      <div className="ct-ruler">
       {layout.months.map(m=><span className="ct-month" key={m.day} style={{left:m.x}}>{m.label}</span>)}
       {visibleDates.map(t=><span className="ct-tick" key={t.day} style={{left:t.x}} data-calendar-date={calendarDate(t.day)}>{t.label}</span>)}
       {layout.undatedX!==null&&<span className="ct-tick ct-undated-label" style={{left:layout.undatedX}}>Unscheduled</span>}
      </div>
     </div>
     <div className="ct-lanes" style={{height:totalHeight}}>
      <svg className="ct-connections" width={layout.axisWidth} height={totalHeight} viewBox={'0 0 '+layout.axisWidth+' '+totalHeight} aria-hidden="true">
       <defs><marker id={marker} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L7 4 L0 7" fill="none" stroke="currentColor" strokeWidth="1.4"/></marker></defs>
       {visibleDates.map(t=><line key={t.day} className="ct-gridline" x1={t.x} x2={t.x} y1={0} y2={totalHeight}/>)}
       {layout.currentX!==null&&<line className="ct-today-line" x1={layout.currentX} x2={layout.currentX} y1={0} y2={totalHeight}/>}
       {layout.launchX!==null&&<line className="ct-launch-line" x1={layout.launchX} x2={layout.launchX} y1={0} y2={totalHeight}/>}
       {layout.undatedX!==null&&<line className="ct-gridline" x1={layout.undatedX-20} x2={layout.undatedX-20} y1={0} y2={totalHeight}/>}
       {activeEdges.map(e=>{const a=byId.get(e.from),b=byId.get(e.to);if(!a||!b||!a.date||!b.date)return null;return <path key={e.from+'>'+e.to} className="ct-edge" data-active={e.from===selectedTaskId||e.to===selectedTaskId} data-complete={detail.workflow?.[e.from]?.validated===true} data-from={e.from} data-to={e.to} d={timelineConnector(a,b)} markerEnd={'url(#'+marker+')'}/>})}
      </svg>
      {layout.lanes.map((lane,i)=><section className="ct-lane" data-lane={lane.id} aria-label={lane.title} key={lane.id} style={{height:lane.height}}>
       <div className="ct-lane-label"><small>0{i+1} · {detail.workflow?lane.validated+' / '+lane.total+' validated':lane.recorded+' / '+lane.total+' recorded'}</small><strong>{lane.title}</strong><div className="ct-lane-progress" aria-label="Validated lane completion"><i style={{width:(lane.total?lane.validated/lane.total*100:0)+'%'}}/></div>{lane.issues.length>0&&<small className="ct-lane-warning" title={lane.issues.join(' · ')}>{lane.issues.length} checkpoint issue(s)</small>}{lane.id==='review'&&(detail.schedule?.cycles.length??0)>1&&<small>Cycle {detail.schedule!.cycles.at(-1)!.cycle.cycleNumber} · review history</small>}{lane.id==='review'&&Array.isArray(detail.campaign.payload.continuationV1)&&detail.campaign.payload.continuationV1.length>0&&<small>{detail.campaign.payload.continuationV1.length} extension(s)</small>}</div>
       <div className="ct-lane-axis">
        {lane.nodes.filter(n=>visibleIds.has(n.task.record_id)).map(n=>{
         const t=n.task,tone=timelineTone(detail,t,today),status=timelineStatus(detail,t,today),owner=studioOwner(t),editable=detail.taskPermissions?.[t.record_id]===true,selected=selectedTaskId===t.record_id;
         const displayOwner=String(t.payload.taskCode)==='PLAN-02'?'AM / ATL · '+owner:owner;
         const extra=[studioLate(t,today)&&tone!=='overdue'?'Overdue':'',studioWaiting(detail,t)&&status!=='Prerequisites pending'?'Unmet requirements':'',!editable?'Read-only':'Editable'].filter(Boolean).join(' · ');
         return <button type="button" className="ct-node" key={t.record_id} style={{left:n.x,top:n.y-lane.top}} data-tone={tone} data-prerequisites={status==='Prerequisites pending'} data-checkpoint={String(t.payload.taskCode??'')} data-due={n.date??''} data-editable={editable} aria-pressed={selected} disabled={disabled} aria-label={n.label+' · '+displayOwner+' · '+fmt(n.date)+' · '+status+(extra?' · '+extra:'')} title={t.title+'\n'+displayOwner+' · '+fmt(n.date)+'\n'+studioStatus(t.status)+' · '+status+(extra?'\n'+extra:'')} onClick={()=>onOpenTask(t)}>
          <span className="ct-node-dot" aria-hidden="true">{tone==='complete'?<Check size={11}/>:tone==='blocked'?<Flag size={10}/>:null}</span><span className="ct-node-copy"><strong>{n.label}</strong><span className="ct-node-meta"><span className="ct-owner" title={displayOwner}>{String(t.payload.taskCode)==="PLAN-02"?"AM/ATL":initials(owner)}</span><span>{fmt(n.date)}</span>{editable&&<span className="ct-mine" title="You can edit this responsibility">{detail.viewerUserId!==undefined&&t.owner_user_id===detail.viewerUserId?'Mine':'Editable'}</span>}</span><span className="ct-node-status">{status}{studioLate(t,today)&&tone!=='overdue'?' · overdue':''}</span></span>
         </button>
        })}
       </div>
      </section>)}
      {showOutcomes&&<section className="ct-lane ct-outcomes-lane" data-lane="outcomes" aria-label="Campaign Outcomes" style={{height:outcomeLayout.height}}>
       <div className="ct-lane-label"><small>Achievement evidence</small><strong>Campaign Outcomes</strong><small>{outcomeUnavailable?'Evidence incomplete / unavailable':outcomes.reduce((n,g)=>n+g.entries.length,0)+' mapped · dated or unplaced'}</small>{onOpenOutcome&&<button type="button" className="cs-btn" disabled={disabled} onClick={()=>onOpenOutcome({map:false})}>View results</button>}</div>
       <div className="ct-lane-axis">{outcomeLayout.nodes.map((n,i)=>{const g=outcomes[i];return <button key={g.date??'undated'} type="button" className="ct-outcome-node" style={{left:n.x,top:n.y}} data-tone={g.qualifying?'complete':'evidence'} data-outcome-date={g.date??''} aria-pressed={!!selectedOutcome&&!selectedOutcome.map&&selectedOutcome.date===g.date} disabled={disabled||!onOpenOutcome} onClick={()=>onOpenOutcome?.({date:g.date,map:false})}><span className="ct-node-dot"/><span><b>{g.entries.length===1?g.entries[0].source?.label||'Source not verified':g.entries.length+' mapped QBOs'}</b><small>{outcomeCountLabel(g)} · {g.date?fmt(g.date):'Undated'}</small></span></button>})}</div>
      </section>}
      {!visible.length&&<p className="ct-no-matches">No tasks match the selected attention filter.</p>}
     </div>
    </div>
   </div>
  </ResizableCanvas>
  <div className="ct-footer"><div className="ct-legend" aria-label="Timeline status legend">{legend.map(v=><span key={v.tone} data-tone={v.tone}><i/>{v.label}</span>)}</div><div className="ct-reference"><span><i className="ct-reference-today"/>Today · {fmt(today)}{layout.currentX===null?' (outside range)':''}</span>{domain.launch!==null&&<span><i className="ct-reference-launch"/>{detail.campaign.payload.actualLaunchDate?'Actual':'Planned'} launch · {fmt(calendarDate(domain.launch))}</span>}</div></div>
  <p className="cs-note">Task nodes mark recorded due dates; QBO milestones mark actual recorded achievement dates. Same-day responsibilities stack and outcomes group by date. Drag the background or scroll to pan; use zoom, fit and the bottom resize handle. {detail.workflow?'Arrows represent verified workflow dependencies.':'Workflow validation and dependencies unavailable.'}{detail.scan_truncated?' Source results are truncated.':''}</p>
 </div>;
}
