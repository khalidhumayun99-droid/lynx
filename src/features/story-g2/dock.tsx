import {useEffect,useRef,useState} from 'react'
import {useLocation} from 'react-router-dom'
import {BookOpen,ClipboardList,BarChart3,Search,ArrowUpRight,X} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {WORDMARK,CHEVRON} from '../lynx-og/logo-art'
import {storyPrimary,storySpaces,searchStory} from '../prototype/story-paths'
import {G2Link} from './routing'
import {g2Active} from './route-model.ts'
import './g2.css'
type Props={identity?:Identity;destinations:Destination[]}
export function G2Dock({identity,destinations}:Props){
 const {pathname}=useLocation(),active=g2Active(pathname)
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null)
 const [open,setOpen]=useState(false),[query,setQuery]=useState('')
 const primary=storyPrimary(identity)
 // Do not advertise Story subroutes which are already inaccessible to standard SDRs.
 const spaces=storySpaces(identity,destinations).filter(s=>identity?.role!=='sdr'||identity.superAdmin||s.legacy||s.href==='/story/workspace')
 const shown=searchStory(spaces,query).filter(s=>!primary.some(p=>p.href===s.href))
 const direct=primary.filter(p=>p.title.toLowerCase().includes(query.trim().toLowerCase()))
 const close=()=>setOpen(false)
 useEffect(()=>{setOpen(false);setQuery('')},[pathname])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(v=>!v)}}
  document.addEventListener('keydown',key)
  return()=>document.removeEventListener('keydown',key)
 },[])
 useEffect(()=>{
  const el=dialog.current
  if(open&&el&&!el.open){el.showModal();input.current?.focus()}
  if(!open&&el?.open){el.close();trigger.current?.focus()}
 },[open])
 return <>
 <nav className="g2-dock g2-surface" aria-label="G2 Story navigation">
 {primary.slice(0,1).map(item=><G2Link key={item.href} to={item.href} aria-current={active===item.href?'page':undefined}><BookOpen size={18}/><span>Today</span></G2Link>)}
 <button ref={trigger} type="button" className="g2-dock-trigger" aria-label="Open Story navigation and search" aria-haspopup="dialog" aria-expanded={open} onClick={()=>{setQuery('');setOpen(true)}}><svg viewBox="520 -5 230 187" width="27" height="22" aria-hidden="true"><path fill="currentColor" d={WORDMARK} fillRule="evenodd"/><path fill="var(--og-accent-read)" d={CHEVRON}/></svg><span>Navigate</span></button>
 {primary.slice(1).map((item,i)=>{const Icon=i===0?ClipboardList:BarChart3;return <G2Link key={item.href} to={item.href} aria-current={active===item.href?'page':undefined}><Icon size={18}/><span>{i===0?'Workspace':'Intelligence'}</span></G2Link>})}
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
