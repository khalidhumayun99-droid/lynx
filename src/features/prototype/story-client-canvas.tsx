import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {CalendarDays,FolderKanban,FileSpreadsheet,Flag,Minus,Plus,LocateFixed,GripVertical,X,Search} from 'lucide-react';
import {getCampaignDetail,type CampaignDetail} from '../operations/campaign-client';
import {storyClientHref} from './story-client-workspace-model';
import {buildClientCanvas,layoutDates,snapshotTasks,taskOverdue,validDay,type CanvasEvent,type CanvasKind,type CanvasTask} from './story-client-canvas-model';
import type {Portfolio} from './story-pm-model';
import {useOgShell} from '../lynx-og/shell';
import './story-client-canvas.css';
import {ResizableCanvas} from './resizable-canvas';

type Camera={x:number;y:number;z:number};
type XY={x:number;y:number};
type JourneyRecord={eventId?:string;type?:string;at?:string;actor?:string;notes?:string;status?:string;verdict?:string;number?:number};
type MeetingDetail={meeting:{id:string;assignedPmName?:string;meetingDateCt?:string;meetingTimeCt?:string;approval?:string;status?:string};timeline:JourneyRecord[];followups:JourneyRecord[]};
type BranchCard={id:string;date:string|null;dateLabel:string;title:string;owner:string;status:string;note:string;task?:CanvasTask};
type LoadState={key:string;loading:boolean;error?:string;campaign?:CampaignDetail;meeting?:MeetingDetail};
const W=236,H=142,BW=236,BH=146;
const categories:[CanvasKind,string][]=[['meeting','Meetings'],['campaign','Campaigns'],['research','Research'],['qbo','Other QBOs']];
const icons={meeting:CalendarDays,campaign:FolderKanban,research:FileSpreadsheet,qbo:Flag};
const clean=(v:unknown,fallback='Not recorded')=>typeof v==='string'&&v.trim()?v:fallback;
const nice=(v:string)=>v.replace(/_/g,' ').replace(/\b[A-Z]{2,}\b/g,s=>s.charAt(0)+s.slice(1).toLowerCase());
const tone=(v:string)=>/overdue|blocked|cancel|no show|reject/i.test(v)?'warn':/complete|approved|^show$/i.test(v)?'good':'neutral';
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const path=(a:XY,b:XY)=>'M '+a.x+' '+a.y+' C '+a.x+' '+((a.y+b.y)/2)+', '+b.x+' '+((a.y+b.y)/2)+', '+b.x+' '+b.y;
function detailTasks(detail:CampaignDetail,id:number,campaign:string):CanvasTask[]{
 return detail.tasks.filter(t=>t.client_id===id&&t.campaign_id===campaign).map(t=>{
  const g=detail.workflow?.[t.record_id];
  return {id:t.record_id,title:t.title,due:validDay(t.due_date),owner:clean(t.owner_name,t.owner_user_id===null?'Unassigned':'Owner name not recorded'),status:t.status,stage:clean(t.payload.stage,'Stage not recorded'),code:clean(t.payload.taskCode,''),requirements:g?.requirements,missing:g?.missing,dependencies:g?.dependencies,historicalGap:g?.historicalGap};
 });
}
function meetingCards(detail:MeetingDetail):BranchCard[]{
 // Source order is not a fabricated lifecycle; only actual records are shown.
 const entries=[...detail.timeline.map((r,i)=>({r,id:'event:'+i+':'+(r.eventId||''),title:nice(clean(r.type,'Recorded event'))})),...detail.followups.map((r,i)=>({r,id:'followup:'+i,title:'Follow-up '+(r.number??i+1)}))];
 return entries.map(({r,id,title})=>({id,date:validDay(r.at),dateLabel:clean(r.at,'Date not recorded'),title,owner:clean(r.actor,'Actor not recorded'),status:nice(clean(r.status||r.verdict,'Recorded')),note:clean(r.notes,'No recorded note')})).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.dateLabel.localeCompare(b.dateLabel));
}
async function readMeeting(id:number,signal:AbortSignal):Promise<MeetingDetail>{
 const r=await fetch('/api/lynx-auth/pm/meeting?id='+encodeURIComponent(String(id)),{cache:'no-store',credentials:'same-origin',signal});
 const b=await r.json() as MeetingDetail&{ok?:boolean};
 if(!r.ok||b.ok!==true||String(b.meeting?.id)!==String(id)||!Array.isArray(b.timeline)||!Array.isArray(b.followups))throw Error('Meeting journey unavailable');
 return b;
}
export function ClientIntelligenceCanvas({d,id,search,allowCampaigns}:{d:Portfolio;id:number;search:string;allowCampaigns:boolean}){
 const identity=useOgShell()?.identity;
 const allowMeetingDetails=identity?.role==='pm';
 // Reset all presentation state when client or period changes, never move another client's cards.
 return <Canvas key={id+':'+d.from+':'+d.to+':'+d.meeting_from+':'+d.meeting_to+':'+(identity?.id??'')+':'+identity?.role} d={d} id={id} search={search} allowCampaigns={allowCampaigns} allowMeetingDetails={allowMeetingDetails}/>;
}
function Canvas({d,id,search,allowCampaigns,allowMeetingDetails}:{d:Portfolio;id:number;search:string;allowCampaigns:boolean;allowMeetingDetails:boolean}){
 const {events,total,truncated,warnings}=useMemo(()=>buildClientCanvas(d,id),[d,id]);
 const [filter,setFilter]=useState<CanvasKind|'all'>('all'),[query,setQuery]=useState(''),[selected,setSelected]=useState<string|null>(null),[picked,setPicked]=useState<string|null>(null);
 const [camera,setCamera]=useState<Camera>({x:18,y:14,z:1}),[moved,setMoved]=useState<Record<string,XY>>({}),[load,setLoad]=useState<LoadState|null>(null);
 const viewport=useRef<HTMLDivElement>(null),[size,setSize]=useState({w:800,h:310});
 const drag=useRef<{pointer:number;startX:number;startY:number;x:number;y:number;z:number;card?:string}|null>(null);
 const term=query.trim().toLowerCase();
 const visible=useMemo(()=>events.filter(e=>(filter==='all'||e.kind===filter)&&(!term||[e.title,e.label,e.owner,e.status,e.date,e.description,...(e.campaignId?snapshotTasks(d,id,e.campaignId).map(t=>t.owner+' '+t.title):[])].join(' ').toLowerCase().includes(term))),[events,filter,term,d,id]);
 const active=visible.find(e=>e.id===selected);
 const base=useMemo(()=>layoutDates(visible,W,H,112),[visible]);
 const points=base.points.map(p=>({...p,...(moved[p.row.id]||{})}));
 const activePoint=points.find(p=>p.row.id===active?.id);
 const selectedLoad=load?.key===active?.id?load:null;
 const tasks=active?.campaignId?(selectedLoad?.campaign?detailTasks(selectedLoad.campaign,id,active.campaignId):snapshotTasks(d,id,active.campaignId)):[];
 const todayIST=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const branchRows:BranchCard[]=active?.kind==='campaign'?tasks.map(t=>({id:t.id,date:t.due,dateLabel:'Due '+(t.due||'date not recorded')+' (IST)',title:t.title,owner:t.owner,status:taskOverdue({status:t.status,due_date:t.due},todayIST)?'Overdue · '+nice(t.status):nice(t.status),note:t.stage,task:t})):selectedLoad?.meeting?meetingCards(selectedLoad.meeting):[];
 const isBranch=!!active&&(active.kind==='campaign'||active.kind==='meeting');
 const branch=layoutDates(branchRows,BW,BH,136);
 const bx=Math.max(0,(activePoint?.x??24)-24);
 const by=active?.kind==='meeting'?-branch.height-88:Math.max(base.height,...points.map(p=>p.y+H+20))+70;
 const branchPoints=branch.points.map(p=>({...p,x:bx+p.x,y:by+p.y}));
 const task=branchRows.find(p=>p.id===picked);
 const fullBounds={l:Math.min(0,...points.map(p=>p.x-10)),r:Math.max(base.width,...points.map(p=>p.x+W+20),isBranch?bx+branch.width:0),t:Math.min(0,...points.map(p=>p.y-20),isBranch?by:0),b:Math.max(base.height,...points.map(p=>p.y+H+20),isBranch?by+branch.height:0)};
 const focusAt=(x:number,y:number,z=1)=>setCamera({x:Math.round(Math.max(24,size.w*.42)-x*z),y:Math.round(size.h*.48-y*z),z});
 const reset=()=>{setSelected(null);setPicked(null);setCamera({x:18,y:14,z:1});setMoved({})};
 const zoom=(factor:number)=>setCamera(c=>{const z=clamp(c.z*factor,.35,1.8),f=z/c.z;return {z,x:size.w/2-(size.w/2-c.x)*f,y:size.h/2-(size.h/2-c.y)*f}});
 const choose=(e:CanvasEvent)=>{
  if(selected===e.id){setSelected(null);setPicked(null);return}
  setSelected(e.id);setPicked(null);
 };
 useEffect(()=>{const el=viewport.current;if(!el)return;const ro=new ResizeObserver(()=>setSize({w:el.clientWidth,h:el.clientHeight}));ro.observe(el);return()=>ro.disconnect()},[]);
 useEffect(()=>{
  if(!active||(!active.campaignId&&!(active.kind==='meeting'&&active.responseId)))return;
  const ctrl=new AbortController(),signal=AbortSignal.any([ctrl.signal,AbortSignal.timeout(15000)]),key=active.id;
  if(active.campaignId&&!allowCampaigns||active.kind==='meeting'&&!allowMeetingDetails){setLoad({key,loading:false,error:'Detailed source not available for this role. Showing authorized snapshot only.'});return}
  setLoad({key,loading:true});
  const read=async()=>{
   if(active.campaignId){const v=await getCampaignDetail(active.campaignId,signal);if(v.campaign.client_id!==id||v.campaign.campaign_id!==active.campaignId||!Array.isArray(v.tasks)||v.tasks.some(t=>t.client_id!==id||t.campaign_id!==active.campaignId))throw Error('Campaign scope mismatch');return {campaign:v}}
   return {meeting:await readMeeting(active.responseId!,signal)}
  };
  void read().then(v=>{if(!ctrl.signal.aborted)setLoad({key,loading:false,...v})}).catch(()=>{if(!ctrl.signal.aborted)setLoad({key,loading:false,error:'Detailed source unavailable. Showing recorded snapshot only.'})});
  return()=>ctrl.abort();
 },[active?.id,id,d.generated_at,allowCampaigns,allowMeetingDetails]);
 // Initial focus on the branch, then retain free movement. On source return
 // refocus the real first card only if the branch is still selected.
 useEffect(()=>{if(!activePoint||!isBranch)return;const p=branchPoints[0];focusAt(p?p.x+BW/2:bx+Math.min(branch.width/2,180),by+160,.9)},[active?.id,selectedLoad?.campaign,selectedLoad?.meeting]);
 useEffect(()=>{
  const el=viewport.current;if(!el)return;
  const wheel=(e:WheelEvent)=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();setCamera(c=>{const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,z=clamp(c.z*Math.exp(-e.deltaY*.003),.35,1.8),f=z/c.z;return {z,x:x-(x-c.x)*f,y:y-(y-c.y)*f}})};
  el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel)
 },[]);
 function begin(e:ReactPointerEvent,card?:string){
  if(e.button!==0)return;
  if(!card&&(e.target as HTMLElement).closest('button,a,input,select'))return;
  const p=card?points.find(p=>p.row.id===card):undefined;
  drag.current={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:p?.x??camera.x,y:p?.y??camera.y,z:camera.z,card};
  viewport.current?.setPointerCapture(e.pointerId);e.preventDefault();
 }
 function move(e:ReactPointerEvent){
  const g=drag.current;if(!g||g.pointer!==e.pointerId)return;
  const dx=e.clientX-g.startX,dy=e.clientY-g.startY;
  if(g.card)setMoved(m=>({...m,[g.card!]:{x:g.x+dx/g.z,y:g.y+dy/g.z}}));
  else setCamera(c=>({...c,x:g.x+dx,y:g.y+dy}));
 }
 function end(e:ReactPointerEvent){if(drag.current?.pointer!==e.pointerId)return;drag.current=null;if(viewport.current?.hasPointerCapture(e.pointerId))viewport.current.releasePointerCapture(e.pointerId)}
 const branchTitle=active?.kind==='campaign'?'Campaign task timeline':'Meeting journey';
 const cardStyle=(x:number,y:number,w:number,h:number):CSSProperties=>({left:x,top:y,width:w,height:h});
 const goMini=(e:ReactPointerEvent<SVGSVGElement>)=>{const r=e.currentTarget.getBoundingClientRect(),x=fullBounds.l+(e.clientX-r.left)/r.width*(fullBounds.r-fullBounds.l),y=fullBounds.t+(e.clientY-r.top)/r.height*(fullBounds.b-fullBounds.t);focusAt(x,y,camera.z)};
 return <section className="ss-section ic-section" aria-label="Client intelligence canvas">
  <span className="ss-kicker">Recorded activity</span><h2>Client intelligence canvas</h2>
  <ResizableCanvas preferenceKey="client" desktopDefault={442} mobileDefault={410} toolbar={<div className="ic-toolbar"><div className="ic-filters" role="group" aria-label="Canvas activity type"><button type="button" aria-pressed={filter==='all'} onClick={()=>{setFilter('all');reset()}}>All activity</button>{categories.map(([k,n])=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>{setFilter(k);reset()}}>{n}</button>)}</div><label className="ic-search"><Search size={15}/><input aria-label="Find event or task owner" value={query} onChange={e=>{setQuery(e.target.value);reset()}} placeholder="Find event or owner…"/></label><div className="ic-tools" role="group" aria-label="Canvas navigation"><button aria-label="Zoom out" type="button" onClick={()=>zoom(1/1.18)}><Minus size={15}/></button><span>{Math.round(camera.z*100)}%</span><button aria-label="Zoom in" type="button" onClick={()=>zoom(1.18)}><Plus size={15}/></button><button aria-label="Reset canvas" title="Reset canvas" type="button" onClick={reset}><LocateFixed size={16}/></button></div></div>}>
   <div ref={viewport} className="ic-viewport" role="region" aria-label="Client history whiteboard" tabIndex={0} onPointerDown={e=>begin(e)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={()=>{drag.current=null}} onKeyDown={e=>{if(e.target!==e.currentTarget)return;const offsets:Record<string,XY>={ArrowLeft:{x:100,y:0},ArrowRight:{x:-100,y:0},ArrowUp:{x:0,y:100},ArrowDown:{x:0,y:-100}};if(offsets[e.key]){e.preventDefault();setCamera(c=>({...c,x:c.x+offsets[e.key].x,y:c.y+offsets[e.key].y}))}else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.18)}else if(e.key==='-'){e.preventDefault();zoom(1/1.18)}else if(e.key==='0'){e.preventDefault();reset()}}} style={{backgroundPosition:camera.x+'px '+camera.y+'px',backgroundSize:Math.max(12,22*camera.z)+'px '+Math.max(12,22*camera.z)+'px'}}>
    <div className="ic-world" style={{transform:'translate('+camera.x+'px,'+camera.y+'px) scale('+camera.z+')'}}>
     <svg className="ic-wires" aria-hidden="true"><path className="ic-axis" d={'M 24 80 H '+Math.max(24,base.width-24)}/>{base.days.map((day,i)=><circle key={day??'undated'} cx={24+i*(W+24)+W/2} cy={80} r={4}/>)}{points.map(p=><path key={p.row.id} d={path({x:24+base.days.indexOf(p.row.date)*(W+24)+W/2,y:80},{x:p.x+W/2,y:p.y})}/>)}{isBranch&&activePoint&&<path className="ic-connector" d={path({x:activePoint.x+W/2,y:active?.kind==='meeting'?activePoint.y:activePoint.y+H},{x:bx+48,y:active?.kind==='meeting'?by+branch.height:by+15})}/>}
      {isBranch&&branchRows.length>0&&<path className="ic-axis" d={'M '+(bx+24)+' '+(by+116)+' H '+(bx+branch.width-24)}/>}
      {isBranch&&branchPoints.map(p=><path key={'branch:'+p.row.id} d={path({x:bx+24+branch.days.indexOf(p.row.date)*(BW+24)+BW/2,y:by+116},{x:p.x+BW/2,y:p.y})}/>)}
      {active?.kind==='campaign'&&branchPoints.flatMap(p=>(p.row.task?.dependencies||[]).flatMap(code=>{const src=branchPoints.find(q=>q.row.task?.code===code);return src?[<path key={src.row.id+'>'+p.row.id} className={picked===p.row.id||picked===src.row.id?'ic-dependency active':'ic-dependency'} d={path({x:src.x+BW/2,y:src.y+BH},{x:p.x+BW/2,y:p.y})}/>]:[]}))}
     </svg>
     {base.days.map((day,i)=><div className="ic-date" key={day??'undated'} style={{left:24+i*(W+24),top:38,width:W}}>{day||'Undated'}</div>)}
     {points.map(p=>{const e=p.row,Icon=icons[e.kind];return <article key={e.id} className={'ic-card ic-kind-'+e.kind+(selected===e.id?' selected':'')} style={cardStyle(p.x,p.y,W,H)}>
       <button className="ic-card-open" type="button" aria-label={e.label+': '+e.title} aria-pressed={selected===e.id} onClick={()=>choose(e)}><span className="ic-card-label"><Icon size={15}/>{e.label}</span><strong title={e.title}>{e.title}</strong><small>{e.dateLabel}</small>{e.owner&&<span className="ic-owner">{e.owner}</span>}{e.status&&<span className="ic-status" data-tone={tone(e.status)}>{nice(e.status)}</span>}</button>
       <button className="ic-grip" type="button" aria-label={'Move card '+e.title} title="Drag to rearrange; dates do not change" onPointerDown={e=>{e.stopPropagation();begin(e,p.row.id)}}><GripVertical size={14}/></button>
      </article>})}
     {isBranch&&<div className="ic-branch-head" style={{left:bx+24,top:by,width:Math.max(280,Math.min(branch.width-32,590))}}><div><span>{branchTitle}</span><strong>{active?.title}</strong></div><button type="button" aria-label="Close journey" onClick={()=>{setSelected(null);setPicked(null);if(activePoint)focusAt(activePoint.x+W/2,activePoint.y+H/2)}}><X size={17}/></button>{selectedLoad?.loading&&<small role="status">Loading recorded details…</small>}{selectedLoad?.error&&<small>{selectedLoad.error}</small>}{selectedLoad?.campaign?.scan_truncated&&<small>Detail results truncated.</small>}{active?.kind==='meeting'&&selectedLoad?.meeting&&<small>Current assigned PM: {clean(selectedLoad.meeting.meeting.assignedPmName,'Unassigned')} · {branchRows.length} recorded entries</small>}{active?.kind==='campaign'&&<small>{tasks.filter(t=>t.status==='COMPLETED').length}/{tasks.length} recorded tasks completed · Dates are deadlines</small>}{!branchRows.length&&!selectedLoad?.loading&&<small>{active?.description}. No detailed records returned.</small>}</div>}
     {isBranch&&branch.days.map((day,i)=><div className="ic-date ic-branch-date" key={'date:'+day} style={{left:bx+24+i*(BW+24),top:by+94,width:BW}}>{day||'Undated'}</div>)}
     {isBranch&&branchPoints.map(p=><button key={p.row.id} type="button" className={'ic-card ic-branch-card'+(picked===p.row.id?' selected':'')} style={cardStyle(p.x,p.y,BW,BH)} aria-label={(p.row.task?'Task: ':'Milestone: ')+p.row.title} aria-pressed={picked===p.row.id} onClick={()=>setPicked(p.row.id)}><small>{p.row.dateLabel}</small><strong>{p.row.title}</strong><span className="ic-owner">{p.row.task?'Assigned to: ':''}{p.row.owner}</span><span className="ic-status" data-tone={tone(p.row.status)}>{p.row.status}</span>{p.row.task?.historicalGap&&<small>Recorded completion · evidence gap</small>}</button>)}
    </div>
    {!visible.length&&<p className="ic-empty">No matching recorded events in the available scope.</p>}
   </div>
   <svg className="ic-minimap" role="img" aria-label="Canvas overview; click to navigate" viewBox={fullBounds.l+' '+fullBounds.t+' '+Math.max(1,fullBounds.r-fullBounds.l)+' '+Math.max(1,fullBounds.b-fullBounds.t)} preserveAspectRatio="none" onPointerDown={goMini}>{points.map(p=><rect key={p.row.id} x={p.x} y={p.y} width={W} height={H} rx={8}/>)}{branchPoints.map(p=><rect key={p.row.id} x={p.x} y={p.y} width={BW} height={BH} rx={8}/>)}<rect className="ic-mini-view" x={-camera.x/camera.z} y={-camera.y/camera.z} width={size.w/camera.z} height={size.h/camera.z}/></svg>
   {active&&(!isBranch||task)&&<aside className="ic-inspector" aria-label="Selected canvas record"><button className="ic-close" type="button" aria-label="Close record details" onClick={()=>task?setPicked(null):setSelected(null)}><X size={16}/></button><strong>{task?.title||active.title}</strong><small>{task?task.dateLabel:active.dateLabel+' · '+(active.date||'Undated')}</small><p>{task?task.note:active.description}</p>{task&&<><p>{task.owner} · {task.status}</p>{task.task?.requirements?.length? <><b>Required deliverable</b>{task.task.requirements.map((r,i)=><p key={i}>{r}</p>)}</>:null}{task.task?.missing?.length?<><b>Before completion</b>{task.task.missing.map((r,i)=><p key={i}>{r}</p>)}</>:null}{task.task?.historicalGap&&<p>Historical completion retained. Evidence needs review.</p>}</>}{active.campaignId&&allowCampaigns&&<Link to={storyClientHref(id,'campaigns',search,active.campaignId)}>Open campaign workspace ↗</Link>}</aside>}
   {isBranch&&!task&&<div className="ic-branch-actions"><button type="button" onClick={()=>{setSelected(null);setPicked(null);if(activePoint)focusAt(activePoint.x+W/2,activePoint.y+H/2)}}>← Back to client timeline</button>{active?.campaignId&&allowCampaigns&&<Link to={storyClientHref(id,'campaigns',search,active.campaignId)}>Open campaign ↗</Link>}</div>}
  </ResizableCanvas>
  <p className="ic-foot">{visible.length} visible · {events.length} of {total} available events{truncated?' (latest 80)':''}. Drag empty space to pan; drag a card handle to move it; Ctrl/⌘ + wheel to zoom. Drag the bottom edge to resize; size is saved on this device. Dates follow source time zones; gaps between event dates are compressed.</p>
  <p className="ic-foot">QBO/research period {d.from} – {d.to}; meeting schedule {d.meeting_from} – {d.meeting_to} (CT); current campaign plans and due dates may fall outside those periods. Read-only evidence projection, not a complete audit log.{warnings.length?' '+warnings.join(' · ')+'.':''}</p>
 </section>;
}
