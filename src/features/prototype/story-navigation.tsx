import {useEffect,useId,useMemo,useRef,useState,type ReactNode} from 'react'
import {Link as RouterLink,useLocation,useNavigate,type LinkProps} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,BookOpen,CalendarDays,ChartNoAxesCombined,ClipboardList,Compass,Search,Users,X} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {STORY_CHAPTERS,storySpaces,searchStory,storyChapter,isStoryPath,isStoryRolePath,toStoryHref,toRoleStoryHref,type Chapter,type Space} from './story-paths.ts'
import './story-navigation.css'
const icons=[CalendarDays,ClipboardList,Users,ChartNoAxesCombined,Compass]
export function StoryLink(props:LinkProps){
 const {pathname}=useLocation()
 return <RouterLink {...props} to={isStoryPath(pathname)&&typeof props.to==='string'?(isStoryRolePath(pathname)?toRoleStoryHref(props.to):toStoryHref(props.to)):props.to}/>
}
const withPeriod=(path:string,search:string,currentPath='')=>{
 if(isStoryRolePath(currentPath)&&STORY_CHAPTERS.some(ch=>ch.href===path)){
  const q=new URLSearchParams(search);for(const key of [...q.keys()])if(!['role','person','days'].includes(key))q.delete(key)
  return path.replace(/^\/story\//,'/story/roles/')+(q.size?'?'+q.toString():'')
 }
 if(!isStoryPath(path))return path
 const period=new URLSearchParams(search).get('days')
 if(!period||!['7','30','90'].includes(period)||path.includes('?'))return path
 return path+'?days='+period
}
type Props={identity?:Identity;destinations:Destination[]}
export function StoryNavigator({identity,destinations}:Props){
 const location=useLocation(),navigate=useNavigate(),chapter=storyChapter(location.pathname)
 const [open,setOpen]=useState(false),[query,setQuery]=useState('')
 const modal=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null),results=useRef<(HTMLAnchorElement|null)[]>([]),titleId=useId()
 const spaces=useMemo(()=>storySpaces(identity,destinations),[identity,destinations])
 const primary:Space[]=STORY_CHAPTERS.map(ch=>({...ch,chapter:ch.title}))
 const shown=query.trim()?searchStory([...primary,...spaces],query):primary
 const close=()=>{setOpen(false);trigger.current?.focus()}
 useEffect(()=>{setOpen(false);setQuery('')},[location.pathname,location.search])
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(v=>!v)}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[])
 useEffect(()=>{if(!open)return;const el=modal.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[open])
 const go=(space:Space)=>{setOpen(false);navigate(withPeriod(space.href,location.search,location.pathname))}
 return <div className="story-navigator">
  <div className="story-dock"><button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Compass size={18}/><span>Navigate <b>{chapter}</b></span><kbd>Ctrl K</kbd></button></div>
  <dialog className="story-command" ref={modal} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===modal.current)close()}}>
   <div className="story-command-inner"><header><div><span>LYNX STORY</span><h2 id={titleId}>Where to next?</h2></div><button type="button" aria-label="Close Story navigation" onClick={close}><X size={20}/></button></header>
   <label className="story-command-search"><Search size={18}/><input ref={input} type="search" value={query} aria-label="Find a Story space" placeholder="Find a space or tool…" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowDown'&&shown.length){e.preventDefault();results.current[0]?.focus()}if(e.key==='Enter'&&shown.length){e.preventDefault();go(shown[0])}}}/><kbd>Esc</kbd></label>
   <div className="story-command-results">{shown.map((s,i)=>{const idx=STORY_CHAPTERS.findIndex(c=>c.title===s.chapter),Icon=icons[idx]||BookOpen;return <RouterLink key={s.href} to={withPeriod(s.href,location.search,location.pathname)} ref={el=>{results.current[i]=el}} onClick={()=>setOpen(false)} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();results.current[(i+(e.key==='ArrowDown'?1:shown.length-1))%shown.length]?.focus()}}} aria-current={!query.trim()&&chapter===s.chapter?'page':undefined}><Icon size={19} strokeWidth={1.65}/><div><strong>{s.title}</strong><small>{s.description}</small></div>{query.trim()&&s.legacy?<span className="story-command-origin">LYNX</span>:<ArrowRight size={15}/>}</RouterLink>})}{!shown.length&&<p>No matching spaces. Try another search.</p>}</div>
   <footer><RouterLink to="/story/spaces" onClick={()=>setOpen(false)}>All spaces <ArrowRight size={13}/></RouterLink><RouterLink to="/MyWorkspace" onClick={()=>setOpen(false)}>Open LYNX <ArrowUpRight size={13}/></RouterLink></footer></div>
  </dialog>
 </div>
}
function Group({title,children}:{title:string;children:ReactNode}){return <section className="story-space-group"><h2>{title}</h2>{children}</section>}
function SpaceRow({s,search}:{s:Space;search:string}){return <RouterLink className="story-space-row" to={withPeriod(s.href,search)}><div><strong>{s.title}</strong><small>{s.description}</small></div><span>{s.operational?'Open in Story':s.legacy?'Open LYNX':'Story evidence'} <ArrowUpRight size={13}/></span></RouterLink>}
export function StoryTools({identity,destinations,chapter,legacyOnly=false}:Props&{chapter:Chapter;legacyOnly?:boolean}){
 const {search}=useLocation(),spaces=storySpaces(identity,destinations).filter(s=>s.chapter===chapter&&(!legacyOnly||s.legacy))
 if(!spaces.length)return null
 return <div className="story-tools"><Group title={legacyOnly?'Continue in LYNX':'Related spaces'}>{spaces.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group><p>Story evidence and role previews are read-only. Operational workbenches reuse the original authorization and workflows.</p></div>
}
export function StorySpaces({identity,destinations}:Props){
 const {search}=useLocation(),[query,setQuery]=useState(''),spaces=storySpaces(identity,destinations)
 const shown=searchStory(spaces,query)
 return <main className="prototype-main p2-main story-spaces"><span className="p2-eyebrow">LYNX STORY / Directory</span><h1>All spaces.</h1><p>Five permanent chapters. Detailed tools are organized by the work they support, not by feature names.</p><label className="story-command-search"><Search size={17}/><input type="search" aria-label="Search Story directory" placeholder="Find a tool or space…" value={query} onChange={e=>setQuery(e.target.value)}/></label>{STORY_CHAPTERS.map(ch=>{const items=shown.filter(s=>s.chapter===ch.title);if(query.trim()&&!items.length)return null;return <Group key={ch.title} title={ch.title}><RouterLink className="story-space-chapter" to={withPeriod(ch.href,search)}>{ch.description}<ArrowRight size={17}/></RouterLink>{items.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group>})}<p>Original LYNX tools remain available; Story workbenches reuse their existing permissions. Unreleased Championship tools are not promoted. <RouterLink to="/MyWorkspace">Open LYNX</RouterLink>.</p></main>
}
