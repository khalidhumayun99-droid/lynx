import {lazy,Suspense,useEffect,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {useOgShell} from '@/features/lynx-og/shell'
import {DenseRegister,type RegisterRow,type Column} from './story-dense-register'
import {getCampaignRegister,type CampaignRecord} from '../operations/campaign-client'
import {canUseStoryCampaigns} from './story-paths'
import './story-workbench.css'
import './story-pm.css'

const NativeCampaignCreator=lazy(()=>import('../operations/campaign-launcher').then(m=>({default:m.CampaignLauncher})))
const NativeCampaignWorkspace=lazy(()=>import('../operations/campaign-launcher').then(m=>({default:m.CampaignWorkspaceDrawer})))
const columns:Column[]=[{key:'id',label:'Campaign ID'},{key:'campaign',label:'Campaign'},{key:'client',label:'Client'},{key:'owner',label:'Owner'},{key:'status',label:'Lifecycle'},{key:'mode',label:'Mode'},{key:'launch',label:'Planned launch'},{key:'tasks',label:'Tasks'},{key:'done',label:'Done'},{key:'progress',label:'Task completion %'},{key:'industry',label:'Industry'}]
export const campaignIdFromQuery=(value:string|null)=>value&&/^\d+-\d{2}-\d{2}-\d{4}(?:-\d{2})?$/.test(value)?value:null
/** Actual verified employee only; never derive access from a Story role preview.
 * Reuse the existing campaign API, which applies current client/task/owner scope.
 */
export const storyCampaignHref=(id:string)=>'/story/work/campaigns/'+encodeURIComponent(id);
export function StoryCampaignRegister(){
 const shell=useOgShell(),allowed=canUseStoryCampaigns(shell?.identity),navigate=useNavigate()
 const [rows,setRows]=useState<CampaignRecord[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[truncated,setTruncated]=useState(false),[revision,setRevision]=useState(0),[client,setClient]=useState(''),[owner,setOwner]=useState('')
 useEffect(()=>{
  if(!allowed)return
  const ctrl=new AbortController();setLoading(true);setError('')
  void getCampaignRegister(ctrl.signal).then(r=>{
   if(!ctrl.signal.aborted){setRows(r.campaigns);setTruncated(r.scan_truncated)}
  }).catch(e=>{if(!ctrl.signal.aborted){setRows([]);setError(e instanceof Error?e.message:'Campaign register unavailable')}}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)})
  return()=>ctrl.abort()
 },[allowed,revision,shell?.identity?.id])
 if(!allowed)return <p role="alert" className="ss-error">Campaign access requires a verified operational identity.</p>
 const clients=[...new Map(rows.map(r=>[r.client_id,r.client_name||String(r.client_id)])).entries()].sort((a,b)=>a[1].localeCompare(b[1]))
 const owners=[...new Set(rows.map(r=>r.owner_name).filter((v):v is string=>!!v))].sort()
 const visible:RegisterRow[]=rows.filter(r=>(!client||String(r.client_id)===client)&&(!owner||r.owner_name===owner)).map(r=>({id:r.campaign_id,campaign:r.title+(r.payload.simulation===true?' · SIMULATION':''),client:r.client_name||String(r.client_id),owner:r.owner_name||null,status:r.status,mode:r.payload.simulation===true?'Private simulation':'Operational',launch:r.due_date,tasks:r.tasks_total??null,done:r.tasks_completed??null,progress:r.tasks_total?Math.round((r.tasks_completed||0)/r.tasks_total*100):null,industry:typeof r.payload.industry==='string'?r.payload.industry:null}))
 const changed=()=>setRevision(n=>n+1)
 return <section className="pm-story" aria-label="Campaign register workspace">
  <div className="ss-split"><div><span className="ss-kicker">Campaign execution</span><p>Write the brief and email drafts, prepare the calling playbook, and update assigned tasks without leaving Story.</p></div><button type="button" className="ss-primary" disabled={loading} onClick={changed}>Refresh campaigns</button></div>
  <Suspense fallback={<p role="status">Loading campaign creator…</p>}><NativeCampaignCreator search="" createOnly onCreated={id=>navigate(storyCampaignHref(id))}/></Suspense>
  <div className="pm-register-controls"><label>Client<select aria-label="Campaign clients" value={client} onChange={e=>setClient(e.target.value)}><option value="">All authorized clients</option>{clients.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label>Owner<select aria-label="Campaign owner" value={owner} onChange={e=>setOwner(e.target.value)}><option value="">All</option>{owners.map(v=><option key={v}>{v}</option>)}</select></label></div>
  {loading&&<p role="status" className="ss-status">Loading authorized campaigns…</p>}
  {error&&<p role="alert" className="ss-error">{error} <button type="button" onClick={changed}>Retry</button></p>}
  {!error&&!loading&&<DenseRegister title="Campaign Register" description="Current recorded tasks and lifecycle. Client QBOs are not attributed to a campaign without verified links." rows={visible} columns={columns} filterKey="status" initialHidden={['industry','done']} truncated={truncated} renderCell={(r,c)=>c.key==='progress'&&typeof r.progress==='number'?r.progress+'%':undefined} action={r=><button type="button" aria-label={'Open campaign '+r.id} onClick={()=>navigate(storyCampaignHref(r.id))}>Open</button>}/>}
 </section>
}
export function StoryCampaignPage(){
 const shell=useOgShell()
 return <main className="ss-page" data-story-section="campaign-register"><header className="ss-header"><div><span className="ss-kicker">LYNX / Campaign execution</span><h1>Campaign Register</h1><p>Strategy, scripts, execution tasks and revision history in your verified workspace.</p></div><Link className="ss-primary" to="/story/workspace">My Workspace</Link></header><StoryCampaignRegister key={shell?.identity?.id} /></main>
}

export function StoryCampaignControlCentre({campaignId}:{campaignId:string}){
 const navigate=useNavigate(),shell=useOgShell()
 if(!canUseStoryCampaigns(shell?.identity))return <main className="ss-page"><p role="alert">Campaign access requires a verified operational identity.</p></main>
 return <main className="ss-page pm-story" data-story-section="campaign-control-centre"><Suspense fallback={<p role="status">Loading campaign control centre…</p>}><NativeCampaignWorkspace key={campaignId} campaignId={campaignId} pageMode onClose={()=>navigate('/story/work/campaigns')} onChanged={()=>{}}/></Suspense></main>
}
