import {useEffect,useRef,useState} from 'react'
import {useLocation} from 'react-router-dom'
import {Home,BriefcaseBusiness,ChartNoAxesCombined,Search,ArrowUpRight,X} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {WORDMARK,CHEVRON} from '../lynx-og/logo-art'
import {storyPrimary,storySpaces,searchStory} from '../prototype/story-paths'
import {G2Link} from './routing'
import {g2Active} from './route-model.ts'
import './g2.css'
type Props={identity?:Identity;destinations:Destination[]}
export function G2Dock({identity,destinations}:Props){
 const {pathname}=useLocation(),active=g2Active(pathname)
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),searchTrigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null)
 const returnFocus=useRef<HTMLElement|null>(null),searchIntent=useRef(false)
 const [open,setOpen]=useState(false),[query,setQuery]=useState('')
 const primary=storyPrimary(identity)
 // Do not advertise Story subroutes which are already inaccessible to standard SDRs.
 const spaces=storySpaces(identity,destinations).filter(s=>identity?.role!=='sdr'||identity.superAdmin||s.legacy||s.href==='/story/workspace')
 const shown=searchStory(spaces,query).filter(s=>!primary.some(p=>p.href===s.href))
 const direct=primary.filter(p=>p.title.toLowerCase().includes(query.trim().toLowerCase()))
 const close=()=>setOpen(false)
 const launch=(search:boolean)=>{searchIntent.current=search;returnFocus.current=search?searchTrigger.current:trigger.current;setQuery('');setOpen(true);if(search&&dialog.current?.open)input.current?.focus()}
 useEffect(()=>{setOpen(false);setQuery('')},[pathname])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(dialog.current?.open)setOpen(false);else launch(true)}}
  document.addEventListener('keydown',key)
  return()=>document.removeEventListener('keydown',key)
 },[])
 useEffect(()=>{
  const el=dialog.current
  if(open&&el&&!el.open){el.showModal();if(searchIntent.current)input.current?.focus();else el.querySelector<HTMLElement>('.g2-command-list a')?.focus()}
  if(!open&&el?.open){el.close();returnFocus.current?.focus()}
 },[open])
 return <>
 <nav className="g2-dock g2-surface" aria-label="G2 Story navigation">
 {primary.slice(0,1).map(item=><G2Link key={item.href} to={item.href} aria-current={active===item.href?'page':undefined}><Home size={18}/><span>Today</span></G2Link>)}
 {primary.slice(1,2).map(item=><G2Link key={item.href} to={item.href} aria-current={active===item.href?'page':undefined}><BriefcaseBusiness size={18}/><span>Workspace</span></G2Link>)}
 <button ref={trigger} type="button" className="g2-dock-trigger" aria-label="Open Story navigation and search" aria-haspopup="dialog" aria-expanded={open} onClick={()=>launch(false)}><svg viewBox="520 -5 230 187" width="27" height="22" aria-hidden="true"><path fill="currentColor" d={WORDMARK} fillRule="evenodd"/><path fill="var(--og-accent-read)" d={CHEVRON}/></svg></button>
 {primary.slice(2).map(item=><G2Link key={item.href} to={item.href} aria-current={active===item.href?'page':undefined} aria-label="Intelligence"><ChartNoAxesCombined size={18}/><span>Accounts</span></G2Link>)}
 <button ref={searchTrigger} type="button" className="g2-search-trigger" aria-label="Search Story workspaces" aria-haspopup="dialog" onClick={()=>launch(true)}><Search size={18}/><span>Search</span></button>
 </nav>
 <dialog ref={dialog} className="g2-command" aria-label="Navigate Story" onKeyDownCapture={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}}} onCancel={e=>{e.preventDefault();close()}} onClose={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="g2-command-inner"><div className="g2-heading"><div><span className="ss-kicker">LYNX / G2</span><h2>Where to?</h2></div><button type="button" aria-label="Close Story navigation" onClick={close}><X size={20}/></button></div>
 <label className="g2-search"><Search size={18}/><input ref={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Find a Story workspace" placeholder="Find a workspace or tool…"/></label>
 <div className="g2-command-list">{direct.map(p=><G2Link key={p.href} to={p.href} aria-current={active===p.href?'page':undefined} onClick={close}><span><b>{p.title}</b><small>Story workspace</small></span><ArrowUpRight size={16}/></G2Link>)}
 {shown.map(s=><G2Link key={s.href} to={s.href} onClick={close}><span><b>{s.title}</b><small>{s.legacy?'Original LYNX · ':''}{s.description}</small></span><ArrowUpRight size={16}/></G2Link>)}
 {!direct.length&&!shown.length&&<p role="status">No matching destinations.</p>}</div>
 <p className="g2-note">Your verified employee permissions apply in every destination.</p></div></dialog>
 </>
}
