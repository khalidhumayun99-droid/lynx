import {useEffect,useId,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {ArrowLeft,ArrowRight,Search,Minus,Plus,LocateFixed} from 'lucide-react';
import {getCoeScheduleRegister,type CoeScheduleRegister,type ResearchRegister} from '../operations/campaign-client';
import {coeTaskCards,coeStationPages,coeLayout,coeBranchPath,CARD_W,CARD_H,type CoeTaskCard,type CoeTaskFocus} from './coe-linear-canvas-model';
import './coe-linear-canvas.css';
const fmt=(v:number)=>v.toLocaleString('en-IN');
const short=(d:string)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const weekday=(d:string)=>new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const full=(d:string)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const states=[['pending','Pending'],['progress','In progress'],['partial','Partial'],['submitted','Submitted'],['blocked','Blocked']] as const;
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
function Card({task,selected,onOpen,viewer}:{task:CoeTaskCard;selected:boolean;onOpen:()=>void;viewer:number}){
 const amount=task.rows!==null?(task.benchmark!==null?fmt(task.rows)+' / '+fmt(task.benchmark)+' rows':fmt(task.rows)+' rows'):fmt(task.workbooks)+' workbook'+(task.workbooks===1?'':'s')+' mapped';
 return <button type="button" className={'cl-task '+task.state+(task.overdue?' overdue':'')+(selected?' selected':'')} aria-pressed={selected} data-task-key={task.key} data-campaign-id={task.campaignId} title={task.clientName+' / '+task.title+' · '+(task.ownerName||'Unassigned')+' · '+task.status} aria-label={'Open '+task.clientName+' '+task.label+' '+(task.date||'Unscheduled')} onClick={onOpen}>
  <span className="cl-task-top"><span>{task.label}</span><span className={'cl-task-status '+(task.overdue?'overdue':task.state)}><i className={'cl-dot '+task.state}/>{task.overdue?'Overdue':task.status}</span></span>
  <strong className="cl-client">{task.clientName}</strong><span className="cl-campaign">{task.title}</span>
  <span className="cl-task-foot"><span>{amount}</span>{task.benchmark&&task.rows!==null?<span className="cl-mini-progress"><i style={{width:clamp(task.rows/task.benchmark*100,0,100)+'%'}}/></span>:null}{task.ownerId!==viewer&&<span className="cl-owner" title={task.ownerName||'Unassigned'}>{task.ownerName||'Unassigned'}</span>}</span>
 </button>
}
export function CoeWorkCanvas({research,revision,selected,onOpen,locateRevision=0}:{research:ResearchRegister;revision:number;selected:CoeTaskFocus|null;onOpen:(task:CoeTaskCard)=>boolean;locateRevision?:number}){
 const [schedule,setSchedule]=useState<CoeScheduleRegister|null>(null),[loading,setLoading]=useState(!!research.schedulingV2),[error,setError]=useState('');
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[owner,setOwner]=useState('all'),[zoom,setZoom]=useState(100),[anchor,setAnchor]=useState(''),[scroll,setScroll]=useState({left:0,width:0,total:0}),[roaming,setRoaming]=useState(false);
 const view=useRef<HTMLDivElement>(null),drag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null),lastLocate=useRef(locateRevision),didCenter=useRef(false),railId=useId();
 useEffect(()=>{const c=new AbortController();setError('');
  if(!research.schedulingV2){setSchedule(null);setLoading(false);return()=>c.abort()}
  setLoading(true);
  void getCoeScheduleRegister(c.signal).then(d=>{if(!c.signal.aborted){if(d.viewerUserId!==research.viewerUserId||d.canAdmin!==research.canAdmin)throw Error('Schedule authorization changed. Refresh the workspace.');setSchedule(d)}}).catch(e=>{if(!c.signal.aborted){setSchedule(null);setError(e instanceof Error?e.message:'Weekly delivery register unavailable')}}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[research.schedulingV2,research.viewerUserId,research.canAdmin,revision]);
 const cards=useMemo(()=>coeTaskCards(research,schedule),[research,schedule]);
 const owners=useMemo(()=>[...new Map(cards.map(c=>[String(c.ownerId??'unassigned'),c.ownerName||'Unassigned'])).entries()],[cards]);
 const scope=useMemo(()=>cards.filter(c=>owner==='all'||String(c.ownerId??'unassigned')===owner),[cards,owner]);
 const matches=useMemo(()=>scope.filter(c=>(!query.trim()||(c.clientName+' '+c.title+' '+c.campaignId+' '+(c.ownerName||'')).toLowerCase().includes(query.trim().toLowerCase()))&&(filter==='all'||filter==='open'&&!c.completed||filter==='overdue'&&c.overdue||filter==='submitted'&&c.completed||filter==='blocked'&&['blocked','paused'].includes(c.state))),[scope,query,filter]);
 const pages=useMemo(()=>coeStationPages(matches,research.today),[matches,research.today]);
 const todayPage=pages.findIndex(p=>p.some(s=>s.date===research.today));
 const anchorPage=pages.findIndex(p=>p.some(s=>s.key===anchor));
 const firstMatchPage=pages.findIndex(p=>p.some(s=>s.cards.length));
 const pageIndex=Math.max(0,anchorPage>=0?anchorPage:(query.trim()||filter!=='all')&&firstMatchPage>=0?firstMatchPage:todayPage);
 const stations=pages[pageIndex]||pages[0],layout=useMemo(()=>coeLayout(stations),[stations]);
 const active=layout.nodes.find(n=>n.key===anchor)||layout.nodes.find(n=>n.date===research.today)||layout.nodes[0];
 const allStations=pages.flat(),stationIndex=allStations.findIndex(s=>s.key===active.key);
 const updateScroll=()=>{const el=view.current;if(el)setScroll({left:el.scrollLeft,width:el.clientWidth,total:el.scrollWidth})};
 const center=(x:number,y=212)=>{const el=view.current;if(el){el.scrollLeft=x*zoom/100-el.clientWidth/2;el.scrollTop=y*zoom/100-el.clientHeight/2;updateScroll()}};
 useEffect(()=>{const el=view.current;if(!el)return;const observer=new ResizeObserver(updateScroll);observer.observe(el);updateScroll();return()=>observer.disconnect()},[]);
 useEffect(()=>{center(active.x);didCenter.current=true},[active.key,pageIndex,active.x]);
 useEffect(()=>{if(!didCenter.current)return;updateScroll()},[zoom,layout.width]);
 const findStation=(key:string)=>allStations.find(s=>s.cards.some(c=>c.key===key));
 const focusStation=(key:string)=>{setAnchor(key);const n=layout.nodes.find(s=>s.key===key);if(n)center(n.x)};
 const open=(t:CoeTaskCard)=>{if(!onOpen(t))return false;const s=findStation(t.key);if(s)focusStation(s.key);return true};
 const initialSelection=useRef(false);
 useEffect(()=>{if(loading||initialSelection.current||selected||!cards.length)return;initialSelection.current=true;const t=cards.find(t=>t.date===research.today&&!t.completed&&t.ownerId===research.viewerUserId)||cards.find(t=>!t.completed&&t.ownerId===research.viewerUserId)||cards.find(t=>!t.completed)||cards[0];if(t)open(t)},[loading,cards,selected]);
 useEffect(()=>{const fresh=cards.find(c=>c.key===selected?.key);if(fresh)onOpen(fresh)},[cards,selected?.key]);
 const locate=()=>{if(!selected)return;setQuery('');setFilter('all');setOwner('all');const s=coeStationPages(cards,research.today).flat().find(s=>s.cards.some(c=>c.key===selected.key));if(s){focusStation(s.key);requestAnimationFrame(()=>view.current?.scrollIntoView({block:'nearest'}))}};
 useEffect(()=>{if(lastLocate.current!==locateRevision){lastLocate.current=locateRevision;locate()}},[locateRevision]);
 const changeZoom=(next:number,fit=false)=>{const el=view.current;if(!el)return;const x=(el.scrollLeft+el.clientWidth/2)/(zoom/100),y=(el.scrollTop+el.clientHeight/2)/(zoom/100);const z=clamp(Math.round(next),fit?5:Math.min(35,zoom),160);setZoom(z);requestAnimationFrame(()=>{el.scrollLeft=x*z/100-el.clientWidth/2;el.scrollTop=y*z/100-el.clientHeight/2;updateScroll()})};
 const onDown=(e:ReactPointerEvent<HTMLDivElement>)=>{if(e.button!==0||e.pointerType!=='mouse'||(e.target as Element).closest('button'))return;const el=e.currentTarget;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};el.setPointerCapture(e.pointerId);setRoaming(true)};
 const onMove=(e:ReactPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;e.currentTarget.scrollLeft=d.left+d.x-e.clientX;e.currentTarget.scrollTop=d.top+d.y-e.clientY};
 const onUp=()=>{drag.current=null;setRoaming(false)};
 const late=matches.filter(c=>c.overdue),unscheduled=matches.filter(c=>!c.date),carry=[...late,...unscheduled.filter(c=>!c.overdue)];
 const [carryLimit,setCarryLimit]=useState(8);
 const scale=zoom/100;
 const ticks=layout.nodes,windowWidth=scroll.total?Math.min(100,scroll.width/scroll.total*100):100,windowLeft=scroll.total?scroll.left/scroll.total*100:0;
 return <section className="coe-linear" aria-label="COE linear task canvas">
  <header className="cl-hero"><div><span className="cl-eyebrow">Research workspace / My tasks</span><h2>My work.</h2><p>Know what to research, when it is due, and where the evidence belongs.</p></div><div className="cl-metrics">{[['Open today',scope.filter(c=>!c.completed&&c.date===research.today).length],['Scheduled',scope.filter(c=>!!c.date).length],['Submitted',scope.filter(c=>c.completed).length],['Overdue',scope.filter(c=>c.overdue).length]].map(([k,n])=><div key={k} className={'cl-metric'+(k==='Overdue'?' attention':'')}><strong>{n}</strong><span>{k}</span></div>)}</div></header>
  {loading&&<p className="cl-notice" role="status">Loading weekly deliveries…</p>}{error&&<p className="cl-notice" role="alert">{error} · Showing available initial-list tasks only.</p>}{research.next&&<p className="cl-notice" role="status">Research source coverage is truncated. Use Campaigns to narrow the register.</p>}
  {!loading&&!matches.length&&<p className="cl-notice" role="status">{cards.length?'No matching tasks. Adjust the filters.':'No research tasks are currently scheduled.'}</p>}
  {schedule?.capacityAlerts?.filter(a=>owner==='all'||String(a.ownerId)===owner).slice(0,3).map(a=><p className="cl-notice" key={a.ownerId+':'+a.weekOf}>Capacity conflict · {owners.find(([id])=>id===String(a.ownerId))?.[1]||'COE'} · Week of {a.weekOf} · {a.requiredSlots/2} working days requested, {a.availableSlots/2} available.</p>)}
  <div className="cl-surface"><div className="cl-toolbar"><div className="cl-week"><button type="button" className="cl-btn icon" aria-label="Previous date station" disabled={stationIndex<=0} onClick={()=>focusStation(allStations[stationIndex-1].key)}><ArrowLeft size={15}/></button><div className="cl-week-title"><strong>{weekday(active.date)} · {short(active.date)}</strong><small>{short(stations[0].date)} — {full(stations.at(-1)!.date)}</small></div><button type="button" className="cl-btn icon" aria-label="Next date station" disabled={stationIndex>=allStations.length-1} onClick={()=>focusStation(allStations[stationIndex+1].key)}><ArrowRight size={15}/></button><button type="button" className="cl-btn" onClick={()=>focusStation(allStations.find(s=>s.date===research.today)!.key)}>Today</button></div>
   <div className="cl-controls"><label className="cl-search"><Search size={13}/><input aria-label="Find client or campaign" placeholder="Find client or campaign" value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setAnchor('')}}/></label><select className="cl-select" aria-label="Task status" value={filter} onChange={e=>{setFilter(e.target.value);setAnchor('')}}><option value="all">All tasks</option><option value="open">Open</option><option value="overdue">Overdue</option><option value="submitted">Submitted</option><option value="blocked">Blocked / paused</option></select>{owners.length>1&&<select className="cl-select" aria-label="Research owner" value={owner} onChange={e=>{setOwner(e.target.value);setAnchor('')}}><option value="all">All visible owners</option>{owners.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>}<span className="cl-mode">Linear canvas</span></div></div>
   <div className="cl-heading"><span>One continuous workstream · each date connects its scheduled tasks</span><div className="cl-legend">{states.map(([s,l])=><span key={s}><i className={'cl-dot '+s}/>{l}</span>)}</div></div>
   <div ref={view} className={'cl-scroll'+(roaming?' roaming':'')} tabIndex={0} aria-label="Free-pan linear task canvas" onScroll={updateScroll} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}>
    <div className="cl-wrap" style={{width:layout.width*scale,height:layout.height*scale}}><div className="cl-world" style={{width:layout.width,height:layout.height,transform:'scale('+scale+')'}}>
     <svg className="cl-wires" width={layout.width} height={layout.height} aria-hidden="true"><defs><linearGradient id={railId}><stop offset="0%" stopColor="var(--cl-accent)" stopOpacity=".38"/><stop offset="55%" stopColor="var(--cl-accent)" stopOpacity=".85"/><stop offset="100%" stopColor="var(--cl-accent)" stopOpacity=".38"/></linearGradient></defs><path className="cl-rail-under" d={layout.rail}/><path className="cl-rail" d={layout.rail} stroke={'url(#'+railId+')'}/>{layout.nodes.flatMap(n=>n.cards.map(c=><g key={c.task.key}><path className={'cl-branch '+c.task.state+(c.task.overdue?' overdue':'')+(selected?.key===c.task.key?' selected':'')} d={coeBranchPath(n,c)}/><circle cx={c.x+CARD_W/2} cy={c.above?c.y+CARD_H:c.y} r={2.4} fill="var(--cl-accent-line)"/></g>))}</svg>
     <span className="cl-guide start">Earlier work</span><span className="cl-guide end">Upcoming work →</span>
     {layout.nodes.map(n=><div key={n.key}>{n.cards.map(c=><div className="cl-floating" key={c.task.key} style={{left:c.x,top:c.y}}><Card task={c.task} selected={selected?.key===c.task.key} viewer={research.viewerUserId} onOpen={()=>open(c.task)}/></div>)}<button type="button" className={'cl-station'+(n.date===research.today?' today':'')+(n.key===active.key?' focused':'')} style={{left:n.x,top:n.y}} onClick={()=>focusStation(n.key)} aria-label={'Focus '+full(n.date)+' · '+n.cards.length+' tasks'}><span className="cl-station-dot"/><span><strong>{weekday(n.date)} · {short(n.date)} {n.date===research.today&&<small>TODAY</small>}</strong><span>{n.cards.length} {n.cards.length===1?'task':'tasks'}{n.parts>1?' · '+n.part+'/'+n.parts:''}{n.cards.some(c=>c.task.completed)?' · '+n.cards.filter(c=>c.task.completed).length+' done':''}</span></span></button></div>)}
    </div></div>
   </div>
   <div className="cl-footer"><div><strong>{matches.length} / {cards.length} tasks</strong> · Drag empty space to roam · Select a task to open its brief.{pages.length>1?' · View '+(pageIndex+1)+' / '+pages.length:''}</div><div className="cl-zoom"><button type="button" className="cl-overview" aria-label="Navigate timeline overview" onClick={e=>{const el=view.current;if(!el)return;const r=e.currentTarget.getBoundingClientRect();el.scrollLeft=(e.clientX-r.left)/r.width*el.scrollWidth-el.clientWidth/2}}>{ticks.map(n=><i key={n.key} className={n.date===research.today?'today':''} style={{left:n.x/layout.width*100+'%'}}/>)}<span style={{left:windowLeft+'%',width:windowWidth+'%'}}/></button><button type="button" className="cl-btn icon" aria-label="Zoom out" onClick={()=>changeZoom(zoom-10)}><Minus size={13}/></button><span>{zoom}%</span><button type="button" className="cl-btn icon" aria-label="Zoom in" onClick={()=>changeZoom(zoom+10)}><Plus size={13}/></button><button type="button" className="cl-btn" onClick={()=>changeZoom(Math.min(100,(view.current?.clientWidth||360)/layout.width*100),true)}>Fit canvas</button>{selected&&<button type="button" className="cl-btn icon" aria-label="Locate selected task" onClick={locate}><LocateFixed size={13}/></button>}</div></div>
   <div className="cl-carry"><strong>Carryover · {late.length} overdue{unscheduled.length?' · '+unscheduled.length+' unscheduled':''}</strong>{carry.slice(0,carryLimit).map(t=><button type="button" key={t.key} className={'cl-carry-item'+(selected?.key===t.key?' selected':'')} onClick={()=>open(t)}><i className={'cl-dot '+(t.overdue?'blocked':t.state)}/>{t.clientName} · {t.label} · {t.date?short(t.date):'Unscheduled'}</button>)}{carry.length>carryLimit&&<button type="button" className="cl-btn" onClick={()=>setCarryLimit(n=>n+20)}>Show {Math.min(20,carry.length-carryLimit)} more</button>}<span>Original dates retained; no automatic rescheduling.</span></div>
  </div>
  <p className="cl-caption">Recorded due dates for initial lists and open weekly deliveries; actual completion dates for completed weekly deliveries. Submitted means recorded completion, not ATL approval. Prepared rows are not unique companies or contacts.</p>
 </section>
}
