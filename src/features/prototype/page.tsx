import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {Link,useLocation,useSearchParams} from 'react-router-dom'
import {OgPageLead,OgMetricStrip,OgMetric,OgSectionTitle} from '@/features/lynx-og/core-work'
import './prototype.css'

const ROOT='/prototype'
const routes=[
 ['PM/ClientManagement','Client Management','Client responsibilities, campaigns and pending tasks'],
 ['PM/ClientManagement/Meetings','Meetings','Meeting schedule, approvals and outcomes'],
 ['Campaigns','Campaigns','Central campaign and task register'],
 ['COEOps','COE Operations','Prepared workbooks and delivery evidence'],
 ['Client360','Client 360','Cross-department client performance'],
 ['Client360/2001','Individual Client 360','Open Client ID 2001']
] as const
type Client={client_id:number;client_name:string}
type Assignment={client_id:number;responsibility:string;display_name:string}
type Campaign={client_id:number;campaign_id:string;title:string;status:string;due_date:string|null;owner:string|null;objective:string|null;hypothesis:string|null;industry:string|null;geography:string|null}
type Task={client_id:number;campaign_id:string;record_id:string;title:string;status:string;due_date:string|null;owner:string|null;stage:string|null;requires_approval:number|null}
type Qbo={client_id:number;month:string;qbos:number;approved_meetings:number;ndas:number;rfqs:number}
type Booking={client_id:number;booked:number;approved:number;rejected:number}
type Outcome={client_id:number;outcome:string;n:number}
type Workbook={workbook_id:number|null;client_id:number|null;client_name:string|null;workbook_name:string|null;processed_at:string|null;total_rows:number|null;sharing_status:string|null;verification_status:string|null}
type Delivery={client_id:number;client_name:string;next_due:string|null}
type Verification={client_id:number|null;client_name:string;filename:string|null;uploaded_at:string|null;sent_at:string|null}
type Meeting={response_id:number;client_id:number|null;client_name:string;company:string|null;date_ct:string;time_ct:string|null;pm:string;approval:string;outcome:string;outcome_source:string;rating:number|null}
type Data={ok:true;from:string;to:string;today:string;generated_at:string;clients:Client[];assignments?:Assignment[];campaigns?:Campaign[];tasks?:Task[];qbos?:Qbo[];bookings?:Booking[];outcomes?:Outcome[];workbooks?:Workbook[]|null;delivery?:Delivery[]|null;verifications?:Verification[]|null;meetings?:Meeting[];truncated?:boolean}
const format=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-US')
const val=(s:unknown)=>s===null||s===undefined||s===''?'Not recorded':String(s)
const human=(s:string|null)=>s?s.replaceAll('_',' ').toLowerCase().replace(/^./,v=>v.toUpperCase()):'Not recorded'
const sum=<T,>(rows:T[],get:(r:T)=>number|null|undefined)=>rows.reduce((n,r)=>n+(get(r)??0),0)
const todayCt=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-')}
const prior=(day:string)=>new Date(Date.parse(day+'T00:00:00Z')-89*86400000).toISOString().slice(0,10)
const clientLink=(id:number)=>ROOT+'/Client360/'+id
const label=(d:Data,id:number|null)=>d.clients.find(c=>c.client_id===id)?.client_name||'Unresolved / inactive'
function Panel({title,description,children}:{title:string;description?:string;children:ReactNode}){
 return <section className="prototype-panel"><OgSectionTitle title={title} description={description}/>{children}</section>
}
function Table({headers,rows,empty='No records in this selection.'}:{headers:string[];rows:ReactNode[][];empty?:string}){
 return <div className="prototype-table-wrap"><table className="prototype-table"><thead><tr>{headers.map((h,i)=><th scope="col" key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table>{rows.length===0&&<p className="prototype-empty">{empty}</p>}</div>
}
function Notice({children}:{children:ReactNode}){return <p className="prototype-note">{children}</p>}
function status(s:string){return <span className={'prototype-status '+(s==='LIVE'||s==='COMPLETED'||s==='Approved'||s==='Show'?'good':s==='BLOCKED'||s==='Rejected'||s==='No Show'?'bad':'')}>{human(s)}</span>}
function CampaignDrawer({campaign,tasks,close}:{campaign:Campaign;tasks:Task[];close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current;el?.showModal();return ()=>el?.close()},[])
 const stages=[...new Set(tasks.map(t=>t.stage||'Unspecified'))]
 return <dialog ref={ref} className="prototype-drawer" aria-label="Campaign details" onCancel={e=>{e.preventDefault();close()}}>
  <div className="prototype-drawer-top"><p>Campaign details / {campaign.campaign_id}</p><button type="button" onClick={close} autoFocus aria-label="Close campaign details">Close</button></div>
  <h2>{campaign.title}</h2><p>{status(campaign.status)} · Launch {val(campaign.due_date)} · {val(campaign.owner)}</p>
  <div className="prototype-detail-grid">{[['Objective',campaign.objective],['Hypothesis',campaign.hypothesis],['Industry',campaign.industry],['Geography',campaign.geography]].map(([k,v])=><div key={k}><strong>{k}</strong><p>{val(v)}</p></div>)}</div>
  <h3>Execution steps</h3>{stages.map(stage=><section className="prototype-stage" key={stage}><h4>{stage}</h4>{tasks.filter(t=>(t.stage||'Unspecified')===stage).map(t=><div className="prototype-task" key={t.record_id}><div><strong>{t.title}</strong><small>{val(t.owner)} · {val(t.due_date)}{t.requires_approval?' · Approval required':''}</small></div>{status(t.status)}</div>)}</section>)}
  {!tasks.length&&<Notice>No tasks recorded.</Notice>}<Notice>Campaign-specific workbooks and QBOs are not linked yet. No attribution is inferred from names.</Notice>
 </dialog>
}
function CampaignTable({d,items,open}:{d:Data;items:Campaign[];open:(id:string)=>void}){
 const tasks=d.tasks||[]
 return <Table headers={['Campaign','Client','Lifecycle','Launch','Owner','Task progress','Next open step']} rows={items.map(c=>{const t=tasks.filter(x=>x.campaign_id===c.campaign_id),next=t.find(x=>x.status==='BLOCKED')||t.find(x=>x.status!=='COMPLETED');return [<a href={'#campaign='+encodeURIComponent(c.campaign_id)} onClick={e=>{e.preventDefault();open(c.campaign_id)}}>{c.title}</a>,<Link to={clientLink(c.client_id)}>{label(d,c.client_id)}</Link>,status(c.status),val(c.due_date),val(c.owner),t.filter(x=>x.status==='COMPLETED').length+' / '+t.length,next?val(next.stage)+' · '+next.title:'—']})}/>
}
function WorkbookTable({d,books}:{d:Data;books:Workbook[]|null|undefined}){
 if(books==null)return <Notice>Workbook source unavailable. Counts are not estimated.</Notice>
 return <Table headers={['Workbook ID','Workbook','Client','Processed','Prepared rows','Sharing','Verification']} rows={books.map(w=>[val(w.workbook_id),val(w.workbook_name),w.client_id&&d.clients.some(c=>c.client_id===w.client_id)?<Link to={clientLink(w.client_id)}>{label(d,w.client_id)}</Link>:val(w.client_name),val(w.processed_at?.slice(0,10)),format(w.total_rows),human(w.sharing_status),human(w.verification_status)])}/>
}
function assignments(d:Data,id:number,role:string){return (d.assignments||[]).filter(a=>a.client_id===id&&a.responsibility===role).map(a=>a.display_name).join(', ')||'Unassigned'}
function stats(d:Data,id:number){
 const q=(d.qbos||[]).filter(x=>x.client_id===id),b=(d.bookings||[]).find(x=>x.client_id===id),o=(d.outcomes||[]).filter(x=>x.client_id===id),c=(d.campaigns||[]).filter(x=>x.client_id===id),t=(d.tasks||[]).filter(x=>x.client_id===id),w=d.workbooks?.filter(x=>x.client_id===id&&x.processed_at&&x.processed_at.slice(0,10)>=d.from&&x.processed_at.slice(0,10)<=d.to)
 const approved=b?.approved||0,rejected=b?.rejected||0
 return {qbos:sum(q,x=>x.qbos),ndas:sum(q,x=>x.ndas),rfqs:sum(q,x=>x.rfqs),approvedMeetings:sum(q,x=>x.approved_meetings),booked:b?.booked||0,approved,rejected,pending:(b?.booked||0)-approved-rejected,approvalRate:approved+rejected?Math.round(100*approved/(approved+rejected))+'%':'—',shows:sum(o.filter(x=>x.outcome==='Show'),x=>x.n),noShows:sum(o.filter(x=>x.outcome==='No Show'),x=>x.n),live:c.filter(x=>x.status==='LIVE').length,campaigns:c.length,pendingTasks:t.filter(x=>x.status!=='COMPLETED').length,blocked:t.filter(x=>x.status==='BLOCKED').length,overdue:t.filter(x=>x.status!=='COMPLETED'&&x.due_date&&x.due_date<d.today).length,prepared:w?sum(w,x=>x.total_rows):null,workbooks:w?w.length:null}
}
export function PrototypePage(){
 const {pathname}=useLocation(),path=pathname.replace(/\/+$/,'').toLowerCase()
 const isHome=path===ROOT,meeting=path===ROOT+'/pm/clientmanagement/meetings',campaign=path===ROOT+'/campaigns',ops=path===ROOT+'/coeops',manage=path===ROOT+'/pm/clientmanagement',directory=path===ROOT+'/client360'
 const match=new RegExp('^'+ROOT+'/client360/([1-9][0-9]*)$').exec(path),id=match?Number(match[1]):null
 const view=meeting?'meetings':campaign?'campaigns':ops?'operations':'portfolio'
 const known=isHome||meeting||campaign||ops||manage||directory||id!==null
 const [search,setSearch]=useState(''),[clientFilter,setClientFilter]=useState(''),[params,setParams]=useSearchParams()
 const today=todayCt(),from=params.get('from')||(meeting?today:prior(today)),to=params.get('to')||today
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 useEffect(()=>{setSearch('');setClientFilter('')},[path])
 useEffect(()=>{
  if(isHome||!known)return
  const ctrl=new AbortController();setLoading(true);setError('');setData(null)
  const q=new URLSearchParams({view,from,to})
  void fetch('/api/prototype/data?'+q,{credentials:'same-origin',cache:'no-store',signal:ctrl.signal}).then(async r=>{const body:unknown=await r.json();if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Invalid prototype response');const payload=body as Record<string,unknown>;if(!r.ok||payload.ok!==true)throw Error(typeof payload.error==='string'?payload.error:'Prototype unavailable');return body as Data}).then(d=>{if(!ctrl.signal.aborted)setData(d)}).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Data unavailable')}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)})
  return ()=>ctrl.abort()
 },[isHome,known,view,from,to])
 const open=(cid:string)=>setParams(p=>{const n=new URLSearchParams(p);n.set('campaign',cid);return n})
 const close=()=>setParams(p=>{const n=new URLSearchParams(p);n.delete('campaign');return n})
 const setDate=(key:string,value:string)=>{if(value)setParams(p=>{const n=new URLSearchParams(p);n.set(key,value);return n})}
 const matches=(...s:unknown[])=>s.some(x=>String(x??'').toLowerCase().includes(search.trim().toLowerCase()))
 const selected=(cid:number|null)=>!clientFilter||String(cid)===clientFilter
 const client=data?.clients.find(c=>c.client_id===id)
 const chosen=data?.campaigns?.find(c=>c.campaign_id===params.get('campaign'))
 const portfolios=useMemo(()=>data?.clients.map(c=>({...c,...stats(data,c.client_id)}))||[],[data])
 const heading=isHome?'Operations prototype':manage?'Client Management':meeting?'Meeting Management':campaign?'Campaign Management':ops?'COE Operations':directory?'Client 360':id!==null?(client?.client_name||'Client '+id):'Page not found'
 return <main className="prototype-main">
  <OgPageLead eyebrow="LYNX / prototype" title={heading} description={isHome?'Explore the proposed operational workspaces using existing live data.':'Read-only design preview using verified records. Production workflows remain unchanged.'}/>
  {!isHome&&<p className="prototype-breadcrumb"><Link to={ROOT}>Prototype</Link> / {id!==null&&<><Link to={ROOT+'/Client360'}>Client 360</Link> / </>}{heading}</p>}
  {isHome?<><div className="prototype-launch-grid">{routes.map(([p,title,desc],i)=><Link key={p} to={ROOT+'/'+p} className="prototype-launch"><small>0{i+1} / Workspace</small><strong>{title}</strong><span>{desc}</span><b aria-hidden="true">Open workspace →</b></Link>)}</div><Notice>Available to all verified LYNX sessions. No writes, new tables, fake data or campaign attribution.</Notice></>:!known?<Notice>Unknown prototype route.</Notice>:<>
  {(manage||directory||meeting||id!==null)&&<div className="prototype-filters"><label>From (CT)<input type="date" value={from} onChange={e=>setDate('from',e.target.value)}/></label><label>To (CT)<input type="date" value={to} onChange={e=>setDate('to',e.target.value)}/></label>{id===null&&<label>Search<input type="search" value={search} placeholder="Search records" onChange={e=>setSearch(e.target.value)}/></label>}{meeting&&data&&<label>Client<select value={clientFilter} onChange={e=>setClientFilter(e.target.value)}><option value="">All clients</option>{data.clients.map(c=><option key={c.client_id} value={c.client_id}>{c.client_name}</option>)}</select></label>}</div>}
  {(campaign||ops)&&<div className="prototype-filters"><label>Search<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Client, campaign or workbook"/></label>{data&&<label>Client<select value={clientFilter} onChange={e=>setClientFilter(e.target.value)}><option value="">All clients</option>{data.clients.map(c=><option key={c.client_id} value={c.client_id}>{c.client_name}</option>)}</select></label>}</div>}
  {loading&&<p role="status" className="prototype-note">Loading live records…</p>}
  {error&&<p role="alert" className="prototype-note prototype-error">{error}</p>}
  {data&&<>
   <p className="prototype-source">Live snapshot · {new Date(data.generated_at).toLocaleString()} · Read only{(manage||directory||meeting||id!==null)?' · '+data.from+' to '+data.to:''}</p>
   {manage&&<><OgMetricStrip label="Operations overview"><OgMetric label="Active clients" value={format(data.clients.length)}/><OgMetric label="Live campaigns" value={format(sum(portfolios,c=>c.live))}/><OgMetric label="Open tasks" value={format(sum(portfolios,c=>c.pendingTasks))}/><OgMetric label="Overdue tasks" value={format(sum(portfolios,c=>c.overdue))}/></OgMetricStrip><Panel title="Client operational register" description="One row per active client; campaign and task state as recorded."><Table headers={['Client','APM','ATL','COE','Campaigns','Live','Open tasks','Blocked','Overdue']} rows={portfolios.filter(c=>matches(c.client_name,c.client_id)).sort((a,b)=>b.overdue-a.overdue||b.blocked-a.blocked||a.client_name.localeCompare(b.client_name)).map(c=>[<Link to={clientLink(c.client_id)}>{c.client_name}</Link>,assignments(data,c.client_id,'APM'),assignments(data,c.client_id,'ATL'),assignments(data,c.client_id,'COE'),c.campaigns,c.live,c.pendingTasks,c.blocked,c.overdue])}/></Panel><Notice>Future PM client inputs are intentionally not defined. No new forms or storage.</Notice></>}
   {directory&&<><OgMetricStrip label="Client portfolio"><OgMetric label="Active clients" value={format(data.clients.length)}/><OgMetric label="Eligible QBOs" value={format(sum(portfolios,c=>c.qbos))}/><OgMetric label="Meetings booked" value={format(sum(portfolios,c=>c.booked))}/><OgMetric label="Meeting shows" value={format(sum(portfolios,c=>c.shows))}/></OgMetricStrip><Panel title="Client portfolio" description="Select a client to see its performance dashboard."><Table headers={['Client','QBOs','Booked','Approval %','Shows','No shows','Workbook rows','Live campaigns']} rows={portfolios.filter(c=>matches(c.client_name,c.client_id)).sort((a,b)=>b.qbos-a.qbos||a.client_name.localeCompare(b.client_name)).map(c=>[<Link to={clientLink(c.client_id)}>{c.client_name} <small>#{c.client_id}</small></Link>,c.qbos,c.booked,c.approvalRate,c.shows,c.noShows,format(c.prepared),c.live])}/></Panel></>}
   {meeting&&<><OgMetricStrip label="Meeting schedule"><OgMetric label="Scheduled records" value={format(data.meetings?.length)}/><OgMetric label="Approved" value={format(data.meetings?.filter(m=>m.approval==='Approved').length)}/><OgMetric label="Show" value={format(data.meetings?.filter(m=>m.approval==='Approved'&&m.outcome==='Show').length)}/><OgMetric label="No show" value={format(data.meetings?.filter(m=>m.approval==='Approved'&&m.outcome==='No Show').length)}/></OgMetricStrip>{data.truncated&&<Notice>More than 2,000 records. Narrow the dates; totals shown are the visible records only.</Notice>}<Panel title="Meeting register" description="Chronological scheduled CT order. Outcome reflects current recorded PM attempt or source verdict; personal contact details omitted."><Table headers={['Response ID','Date (CT)','Time (CT)','Client','Prospect company','Assigned PM','Approval','Outcome','Evidence','Rating']} rows={(data.meetings||[]).filter(m=>selected(m.client_id)&&matches(m.response_id,m.client_name,m.company,m.pm,m.outcome)).map(m=>[m.response_id,m.date_ct,val(m.time_ct),m.client_id&&data.clients.some(c=>c.client_id===m.client_id)?<Link to={clientLink(m.client_id)}>{m.client_name}</Link>:m.client_name,val(m.company),m.pm,status(m.approval),status(m.outcome),m.outcome_source,format(m.rating)])}/></Panel></>}
   {campaign&&<><OgMetricStrip label="Campaign register"><OgMetric label="Recorded campaigns" value={format(data.campaigns?.length)}/><OgMetric label="Live" value={format(data.campaigns?.filter(c=>c.status==='LIVE').length)}/><OgMetric label="Open tasks" value={format(data.tasks?.filter(t=>t.status!=='COMPLETED').length)}/><OgMetric label="Blocked tasks" value={format(data.tasks?.filter(t=>t.status==='BLOCKED').length)}/></OgMetricStrip><Panel title="Campaign register" description="Click the campaign title for its hypothesis and execution drawer."><CampaignTable d={data} items={(data.campaigns||[]).filter(c=>selected(c.client_id)&&matches(c.title,c.campaign_id,label(data,c.client_id),c.owner))} open={open}/></Panel><Notice>Campaign creation and task edits are intentionally unavailable in this prototype.</Notice></>}
   {ops&&<><OgMetricStrip label="COE delivery"><OgMetric label="Completed workbooks" value={format(data.workbooks?.length)}/><OgMetric label="Prepared rows" value={format(data.workbooks?sum(data.workbooks,w=>w.total_rows):null)}/><OgMetric label="Verification files" value={format(data.verifications?.length)}/><OgMetric label="Recorded due dates" value={format(data.delivery?.filter(x=>x.next_due).length)}/></OgMetricStrip><Panel title="Cleaned workbooks" description="All completed workbooks in the existing Operations service."><WorkbookTable d={data} books={data.workbooks?.filter(w=>selected(w.client_id)&&matches(w.workbook_name,w.client_name,w.workbook_id))??null}/></Panel><Panel title="Client verification"><Table headers={['Client','File','Uploaded','Sent']} rows={(data.verifications||[]).filter(v=>selected(v.client_id)&&matches(v.client_name,v.filename)).map(v=>[v.client_name,val(v.filename),val(v.uploaded_at?.slice(0,10)),val(v.sent_at?.slice(0,10))])} empty={data.verifications==null?'Verification source unavailable.':'No matching verification records.'}/></Panel><Panel title="Delivery schedules"><Table headers={['Client','Next delivery']} rows={(data.delivery||[]).filter(x=>selected(x.client_id)&&matches(x.client_name)).map(x=>[<Link to={clientLink(x.client_id)}>{x.client_name}</Link>,val(x.next_due)])} empty={data.delivery==null?'Delivery source unavailable.':'No matching schedules.'}/></Panel></>}
   {id!==null&&(client?(()=>{const s=stats(data,id),o=(data.outcomes||[]).filter(x=>x.client_id===id),trend=(data.qbos||[]).filter(q=>q.client_id===id),books=data.workbooks?.filter(w=>w.client_id===id&&w.processed_at&&w.processed_at.slice(0,10)>=data.from&&w.processed_at.slice(0,10)<=data.to),delivery=data.delivery?.find(x=>x.client_id===id)
    return <><p className="prototype-client-id">Client ID {id} · APM {assignments(data,id,'APM')} · ATL {assignments(data,id,'ATL')} · COE {assignments(data,id,'COE')}</p><OgMetricStrip label="Client performance"><OgMetric label="Eligible QBOs" value={format(s.qbos)}/><OgMetric label="Booked meetings" value={format(s.booked)}/><OgMetric label="Meeting approval" value={s.approvalRate} detail={s.approved+' approved / '+(s.approved+s.rejected)+' decided'}/><OgMetric label="Meeting shows" value={format(s.shows)}/></OgMetricStrip>
    <div className="prototype-dual"><Panel title="SDR production" description="Achievement-date QBOs; booking decisions on booked date."><Table headers={['Measure','Count']} rows={[[ 'Approved meeting QBOs',s.approvedMeetings],['NDA',s.ndas],['RFQ',s.rfqs],['Meetings booked',s.booked],['Approved bookings',s.approved],['Rejected bookings',s.rejected],['Pending / unverified',s.pending]]}/></Panel><Panel title="PM meeting outcomes" description="Approved records scheduled during the selected CT dates."><Table headers={['Outcome','Count']} rows={o.map(x=>[x.outcome,x.n])}/><Notice>Show rate: {s.shows+s.noShows?Math.round(100*s.shows/(s.shows+s.noShows))+'% of recorded show/no-show decisions':'Not available'}. Latest/current attempt, not a count of every reschedule.</Notice></Panel></div>
    <Panel title="Monthly QBO production" description="Recorded achievement-date counts, not campaign attribution.">{trend.length?<div className="prototype-bars">{trend.map(x=><div key={x.month}><span>{x.month}</span><div className="prototype-bar-track"><div style={{width:Math.max(2,100*x.qbos/Math.max(1,...trend.map(t=>t.qbos)))+'%'}}/></div><strong>{x.qbos}</strong></div>)}</div>:<Notice>No qualifying dated QBOs in this period.</Notice>}</Panel>
    <Panel title="Campaigns and execution"><CampaignTable d={data} items={(data.campaigns||[]).filter(c=>c.client_id===id)} open={open}/></Panel><Panel title="Client management" description="Reserved for PM inputs and future requirements."><Notice>Not defined yet. No information fabricated.</Notice></Panel>
    <Panel title="COE intelligence and delivery" description="Actual prepared workbook rows; not unique contacts or outreach."><OgMetricStrip label="COE research"><OgMetric label="Completed workbooks" value={format(s.workbooks)}/><OgMetric label="Prepared rows" value={format(s.prepared)}/><OgMetric label="Next delivery" value={data.delivery==null?'—':val(delivery?.next_due)}/><OgMetric label="Campaign-attributed QBOs" value="—" detail="Not linked"/></OgMetricStrip><Notice>Detailed capabilities, market evidence, new-contact counts and unique company counts are not part of this read projection.</Notice><WorkbookTable d={data} books={books??null}/><Table headers={['Verification file','Uploaded','Sent']} rows={(data.verifications||[]).filter(v=>v.client_id===id).map(v=>[val(v.filename),val(v.uploaded_at?.slice(0,10)),val(v.sent_at?.slice(0,10))])} empty={data.verifications==null?'Verification source unavailable.':'No verified client-linked files.'}/></Panel></>
   })():<Notice>Client ID not found in the active business registry.</Notice>)}
   {(directory||manage||id!==null)&&<Notice>Production QBOs = approved meeting records plus recorded NDA/RFQ on achievement date. Approval percentage = verified approved / (verified approved + rejected) for booked meetings; pending and conflicting records excluded. Meeting outcomes use scheduled CT date. Workbook dates use recorded processed timestamp (UTC date). Unresolved historical client IDs and test records are excluded from client aggregates. No workbook-to-campaign or QBO attribution.</Notice>}
   {chosen&&<CampaignDrawer key={chosen.campaign_id} campaign={chosen} tasks={(data.tasks||[]).filter(t=>t.campaign_id===chosen.campaign_id)} close={close}/>}
  </>}
 </>}
 </main>
}
