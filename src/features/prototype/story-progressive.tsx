import {useState,type ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {PanelLeftClose,PanelLeftOpen,Search} from 'lucide-react'
import {useOgShell} from '../lynx-og/shell'
import {ogStoragePrefix} from '../lynx-og/preview-client'
import './story-progressive.css'

/** Presentation only: role scope, data and routes are supplied by the verified caller. */
export function ProgressiveFrame({rail,children,enabled=true,locked=false,title='Client workspace',navigationLabel='Client navigation',scope='client'}:{rail:ReactNode;children:ReactNode;enabled?:boolean;locked?:boolean;title?:string;navigationLabel?:string;scope?:string}){
 const identity=useOgShell()?.identity
 const key=identity?.id?ogStoragePrefix+':progressive-rail:'+identity.id+':'+identity.role+(scope==='client'?'':':'+scope):null
 return enabled?<Frame key={key??'local'} storageKey={key} rail={rail} locked={locked} title={title} navigationLabel={navigationLabel}>{children}</Frame>:<>{children}</>
}
function Frame({storageKey,rail,children,locked,title,navigationLabel}:{storageKey:string|null;rail:ReactNode;children:ReactNode;locked:boolean;title:string;navigationLabel:string}){
 const [collapsed,setCollapsed]=useState(()=>{try{return storageKey?localStorage.getItem(storageKey)==='collapsed':false}catch{return false}})
 const toggle=()=>{const next=!collapsed;setCollapsed(next);try{if(storageKey)localStorage.setItem(storageKey,next?'collapsed':'expanded')}catch{/* preference is optional */}}
 return <div className="pi-layout" data-collapsed={collapsed?'true':'false'}>
  <aside className="pi-rail" aria-label={navigationLabel}><div className="pi-rail-heading">{!collapsed&&<span>{title}</span>}<button type="button" aria-label={(collapsed?'Expand ':'Collapse ')+navigationLabel.toLowerCase()} aria-expanded={!collapsed} onClick={toggle}>{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></div>
   {!collapsed&&<div className="pi-rail-body" aria-disabled={locked||undefined}>{rail}</div>}
  </aside><div className="pi-main">{children}</div>
 </div>
}
export function ClientRailLink({to,active=false,children}:{to:string;active?:boolean;children:ReactNode}){return <Link className="pi-rail-link" to={to} aria-current={active?'page':undefined}>{children}</Link>}
export function ClientRailDirectory({clients,href,selected}:{clients:readonly {client_id:number;client_name:string}[];href:(id:number)=>string;selected?:number|null}){
 const [query,setQuery]=useState('')
 const shown=clients.filter(c=>c.client_name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>a.client_name.localeCompare(b.client_name))
 return <section className="pi-directory" aria-label="Authorized client directory"><h3>Clients <span>{clients.length}</span></h3><label className="pi-search"><Search size={15}/><input type="search" aria-label="Find client in navigation" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find client…"/></label><div className="pi-directory-list">{shown.map(c=><ClientRailLink key={c.client_id} to={href(c.client_id)} active={selected===c.client_id}><span className="pi-monogram">{c.client_name.trim().split(/\s+/).slice(0,2).map(n=>n.charAt(0)).join('').toUpperCase().slice(0,2)}</span><span>{c.client_name}</span></ClientRailLink>)}{!shown.length&&<p>No matching clients.</p>}</div></section>
}

/** In-page navigation never changes role, route or query scope. */
export function SectionRailLink({id,children}:{id:string;children:ReactNode}){return <a className="pi-rail-link" href={'#'+id} onClick={e=>{const target=document.getElementById(id);if(target){e.preventDefault();target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}}}>{children}</a>}
