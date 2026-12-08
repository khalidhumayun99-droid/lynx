import {lazy,Suspense,useEffect,useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {useOgShell} from '@/features/lynx-og/shell'
import {DenseRegister,type RegisterRow,type Column} from './story-dense-register'
import {getCampaignRegister,getClientCampaignRegister,type ClientCampaignSummary,type CampaignRecord,type CampaignClient} from '../operations/campaign-client'
import {canUseStoryCampaigns} from './story-paths'
import {CLIENT_VIEWS,storyClientHref,clientIdFromCampaign,type ClientView} from './story-client-workspace-model'
export {campaignIdFromQuery,storyCampaignHref} from './story-client-workspace-model'
import './story-workbench.css'
import './story-pm.css'
import {ProgressiveFrame,ClientRailLink} from './story-progressive'
const NativeCampaignCreator=lazy(()=>import('../operations/campaign-launcher').then(m=>({default:m.CampaignLauncher})))
const NativeCampaignWorkspace=lazy(()=>import('../operations/campaign-launcher').then(m=>({default:m.CampaignWorkspaceDrawer})))
const columns:Column[]=[{key:'client',label:'Client',width:210},{key:'total',label:'Open campaigns'},{key:'live',label:'Live campaigns'},{key:'draft',label:'Draft'},{key:'other',label:'Other open'},{key:'pending',label:'Pending tasks'},{key:'overdue',label:'Overdue'},{key:'blocked',label:'Blocked'},{key:'unassigned',label:'Unassigned'},{key:'mine',label:'My open tasks'},{key:'progress',label:'Task completion %'},{key:'closed',label:'Closed'},{key:'simulations',label:'Simulations'},{key:'archived',label:'Archived'}]
const campaignColumns:Column[]=[{key:'campaign',label:'Campaign',width:220},{key:'status',label:'Lifecycle'},{key:'owner',label:'Owner'},{key:'mode',label:'Mode'},{key:'launch',label:'Planned launch'},{key:'pending',label:'Pending tasks'},{key:'overdue',label:'Overdue'},{key:'blocked',label:'Blocked'},{key:'unassigned',label:'Unassigned'},{key:'progress',label:'Task completion %'}]
export function ClientWorkspaceTabs({clientId,view,locked=false,allowCampaigns=true,search}:{clientId:number;view:ClientView;locked?:boolean;allowCampaigns?:boolean;search?:string}){
 const navigate=useNavigate(),location=useLocation()
 return <div className="ss-period pm-tabs" role="group" aria-label="Client views">{CLIENT_VIEWS.filter(([v])=>v!=='campaigns'||allowCampaigns).map(([v,label])=><button type="button" key={v} aria-pressed={view===v} disabled={locked&&v!==view} onClick={()=>{if(v!==view&&!locked)navigate(storyClientHref(clientId,v,search??location.search))}}>{label}</button>)}</div>
}
const percentCell=(r:RegisterRow,c:Column)=>c.key==='progress'&&typeof r.progress==='number'?r.progress+'%':undefined
const metric=(label:string,value:number)=><div className="ss-stat" key={label}><span>{label}</span><b>{value.toLocaleString('en-US')}</b></div>
/** Complete server aggregate, not a sum over the first 200 campaigns. */
export function StoryCampaignRegister(){
 const shell=useOgShell(),allowed=canUseStoryCampaigns(shell?.identity),navigate=useNavigate()
 const [rows,setRows]=useState<ClientCampaignSummary[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0),[today,setToday]=useState('')
 useEffect(()=>{
  if(!allowed)return
  const ctrl=new AbortController();setLoading(true);setError('');setRows([])
  void getClientCampaignRegister(ctrl.signal).then(r=>{if(!ctrl.signal.aborted){setRows(r.clients);setToday(r.today)}}).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Client campaign register unavailable')}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)})
  return()=>ctrl.abort()
 },[allowed,revision,shell?.identity?.id])
 if(!allowed)return <p role="alert" className="ss-error">Campaign access requires a verified operational identity.</p>
 const visible:RegisterRow[]=rows.map(r=>({id:String(r.client_id),client:r.client_name,total:r.open_campaigns,live:r.live_campaigns,draft:r.draft_campaigns,other:r.other_campaigns,pending:r.pending_tasks,overdue:r.overdue_tasks,blocked:r.blocked_tasks,unassigned:r.unassigned_tasks,mine:r.my_open_tasks,progress:r.total_tasks?Math.round(100*r.completed_tasks/r.total_tasks):null,closed:r.closed_campaigns,archived:r.archived_campaigns,simulations:r.simulations}))
 const sum=(key:'open_campaigns'|'pending_tasks'|'overdue_tasks'|'my_open_tasks')=>rows.reduce((n,r)=>n+r[key],0)
 const changed=()=>setRevision(n=>n+1)
 return <section className="pm-story" aria-label="Campaign register workspace">
  <div className="ss-split"><div><span className="ss-kicker">Client campaign intelligence</span><p>One row per authorized client. Open the client workspace to select, create or manage a campaign.</p></div><button type="button" className="ss-primary" disabled={loading} onClick={changed}>Refresh campaigns</button></div>
  {loading&&<p role="status" className="ss-status">Loading authorized client totals…</p>}
  {error&&<p role="alert" className="ss-error">{error} <button type="button" onClick={changed}>Retry</button></p>}
  {!error&&!loading&&<><div className="ss-stats" aria-label="Campaign workload">{metric('Open campaigns',sum('open_campaigns'))}{metric('Pending tasks',sum('pending_tasks'))}{metric('Overdue tasks',sum('overdue_tasks'))}{metric('My open tasks',sum('my_open_tasks'))}</div><DenseRegister title="Campaign Register" description={'Current operational workload across authorized campaigns. Closed, archived and private simulation work is excluded from pending counts. Due dates as of '+today+' (IST).'} rows={visible} columns={columns} initialHidden={['other','closed','simulations','archived']} renderCell={(r,c)=>c.key==='client'?<Link className="pm-client-link" to={storyClientHref(Number(r.id),'campaigns')}>{r.client} ↗</Link>:percentCell(r,c)} action={r=><button type="button" aria-label={'Open client campaigns '+r.id} onClick={()=>navigate(storyClientHref(Number(r.id),'campaigns'))}>Open client</button>}/><p className="ss-foot">Pending includes every non-completed task in open operational campaigns; it is not a dependency-aware action queue. Campaign QBO attribution is shown only in the campaign evidence workspace.</p></>}
 </section>
}
export function StoryCampaignPage(){
 const shell=useOgShell()
 return <main className="ss-page" data-story-section="campaign-register"><header className="ss-header"><div><span className="ss-kicker">LYNX / Campaign intelligence</span><h1>Campaign Register</h1><p>Manage client-level campaign workload and delivery priorities.</p></div><Link className="ss-primary" to="/story/workspace">My Workspace</Link></header><StoryCampaignRegister key={shell?.identity?.id}/></main>
}
/** The client campaign section is independently authorized and loaded.
 * The native editor verifies the returned client as well as the campaign. */
export function StoryClientCampaignPage({clientId,campaignId=null}:{clientId:number;campaignId?:string|null}){
 const shell=useOgShell(),allowed=canUseStoryCampaigns(shell?.identity),navigate=useNavigate(),location=useLocation()
 const [rows,setRows]=useState<CampaignRecord[]>([]),[selectedClient,setSelectedClient]=useState<CampaignClient|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[truncated,setTruncated]=useState(false),[revision,setRevision]=useState(0),[locked,setLocked]=useState(false)
 useEffect(()=>{
  if(!allowed)return
  const ctrl=new AbortController();setLoading(true);setError('');setRows([]);setSelectedClient(null)
  void getCampaignRegister(ctrl.signal,clientId).then(r=>{
   if(ctrl.signal.aborted)return
   if(!r.client||r.client.client_id!==clientId||r.campaigns.some(c=>c.client_id!==clientId))throw Error('Client campaign identity mismatch')
   setRows(r.campaigns);setSelectedClient(r.client);setTruncated(r.scan_truncated)
  }).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Client campaigns unavailable')}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)})
  return()=>ctrl.abort()
 },[allowed,clientId,revision,shell?.identity?.id])
 if(!allowed)return <main className="ss-page"><p role="alert">Campaign access requires a verified operational identity.</p></main>
 if(campaignId&&clientIdFromCampaign(campaignId)!==clientId)return <main className="ss-page"><p role="alert">Campaign does not belong to this client.</p></main>
 const choose=(id:string)=>navigate(storyClientHref(clientId,'campaigns',location.search,id))
 const visible:RegisterRow[]=rows.map(r=>({id:r.campaign_id,campaign:r.title,owner:r.owner_name||null,status:r.status,mode:r.payload.simulation===true?'Private simulation':'Operational',launch:r.due_date,pending:r.tasks_pending??null,overdue:r.tasks_overdue??null,blocked:r.tasks_blocked??null,unassigned:r.tasks_unassigned??null,progress:r.tasks_total?Math.round((r.tasks_completed??0)/r.tasks_total*100):null}))
 return <main className="ss-page pm-story pi-client-page" data-story-section="client-campaigns"><ProgressiveFrame locked={locked} rail={<>{!locked&&<ClientRailLink to={shell?.identity?.role==='tl'?'/story/clients?workspace=management':'/story/clients'}>← All clients</ClientRailLink>}<ClientWorkspaceTabs clientId={clientId} view="campaigns" locked={locked}/></>}><div className="pi-breadcrumb"><span>Clients</span><span>/</span><span>{selectedClient?.client_name||"Client"}</span><span>/</span><span>Campaigns</span></div>{!campaignId&&<header className="ss-header"><div><span className="ss-kicker">LYNX / Client Workspace / Campaigns</span><h1>{selectedClient?.client_name||'Client '+clientId}</h1><p>Campaign strategy and execution</p></div><Link className="ss-primary" to="/story/work/campaigns">Campaign Register</Link></header>}

 {loading&&!campaignId&&<p role="status" className="ss-status">Loading client campaigns…</p>}
 {error&&!campaignId&&<p role="alert" className="ss-error">{error} <button type="button" onClick={()=>setRevision(n=>n+1)}>Retry</button></p>}
 {campaignId?<Suspense fallback={<p role="status">Loading campaign control centre…</p>}><NativeCampaignWorkspace key={campaignId} campaignId={campaignId} pageMode expectedClientId={clientId} onNavigationLockChange={setLocked} onClose={()=>{setLocked(false);navigate(storyClientHref(clientId,'campaigns',location.search))}} onChanged={()=>{}}/></Suspense>:!error&&!loading&&selectedClient&&<>
  <div className="ss-split"><label>Choose campaign <select aria-label="Select campaign" value="" onChange={e=>{if(e.target.value)choose(e.target.value)}}><option value="">Select a campaign…</option>{rows.map(r=><option key={r.campaign_id} value={r.campaign_id}>{r.title} · {r.status}{r.payload.simulation===true?' · SIMULATION':''}</option>)}</select></label><button type="button" onClick={()=>setRevision(n=>n+1)}>Refresh</button></div>
  <Suspense fallback={<p role="status">Loading campaign creator…</p>}><NativeCampaignCreator key={clientId} search="" createOnly clientId={clientId} onCreated={choose}/></Suspense>
  <DenseRegister title="Client campaigns" description="Individual campaigns, including authorized history. Select one to open its strategy, execution, evidence and performance." rows={visible} columns={campaignColumns} filterKey="status" initialHidden={['mode','unassigned']} truncated={truncated} renderCell={percentCell} action={r=><button type="button" aria-label={'Open campaign '+r.id} onClick={()=>choose(r.id)}>Open</button>}/>
 </>}
 </ProgressiveFrame></main>
}
