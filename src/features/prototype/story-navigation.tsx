import {useEffect,useRef,useState,type ReactNode} from 'react'
import type {LinkProps} from 'react-router-dom'
import {G2Link as RouterLink,useStoryLocation as useLocation} from '@/features/story-g2/routing'
import {ArrowRight,ArrowUpRight,BookOpen,ClipboardList,BarChart3,Search} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {storyPrimary,STORY_CHAPTERS,storySpaces,searchStory,isStoryPath,isStoryRolePath,toStoryHref,toRoleStoryHref,type Chapter,type Space} from './story-paths.ts'
import {WORDMARK,CHEVRON} from '../lynx-og/logo-art'
import './story-navigation.css'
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
/** Crop the canonical LYNX vector artwork to its X. Theme-adaptive, sharp at
 * every display density; no separate raster image, glow or fixed colors. */
function StoryMark(){
 return <svg className="story-floating-mark" viewBox="520 -5 230 187" width="28" height="23" aria-hidden="true" focusable="false" fill="none">
  <path className="story-mark-neutral" d={WORDMARK} fillRule="evenodd"/>
  <path className="story-mark-accent" d={CHEVRON}/>
 </svg>
}
export function StoryNavigator({identity}:Props){
 const {pathname}=useLocation(),path=pathname.replace(/\/+$/,'').toLowerCase()
 const [open,setOpen]=useState(false)
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const change=(next:boolean)=>setOpen(next)
 useEffect(()=>{
  if(!open)return
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){setOpen(false)}}
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus()}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
 },[open])
 useEffect(()=>{setOpen(false)},[pathname])
 const active=path==='/story'||path==='/story/today'?'/story/':path==='/story/account-intelligence'||path.startsWith('/story/client/')?'/story/account-intelligence':'/story/workspace'
 return <div className="story-floating-launcher" ref={root} data-open={open}>
  <button ref={trigger} className="story-floating-trigger" type="button" aria-label="Story menu" aria-controls="story-floating-menu" aria-expanded={open} onClick={()=>change(!open)}><StoryMark/></button>
  <nav id="story-floating-menu" className="story-floating-menu" aria-label="Story navigation" aria-hidden={!open}>
   {storyPrimary(identity).map((item,i)=>{const Icon=i===0?BookOpen:i===1?ClipboardList:BarChart3;return <RouterLink key={item.href} to={item.href} aria-current={active===item.href?'page':undefined} tabIndex={open?0:-1} onClick={()=>{change(false);trigger.current?.focus()}}><Icon size={19} aria-hidden="true"/><span>{item.title}</span></RouterLink>})}
  </nav>
 </div>
}
function Group({title,children}:{title:string;children:ReactNode}){return <section className="story-space-group"><h2>{title}</h2>{children}</section>}
function SpaceRow({s,search}:{s:Space;search:string}){return <RouterLink className="story-space-row" to={withPeriod(s.href,search)}><div><strong>{s.title}</strong><small>{s.description}</small></div><span>{s.legacy?'Open LYNX':'Read-only Story'} <ArrowUpRight size={13}/></span></RouterLink>}
export function StoryTools({identity,destinations,chapter,legacyOnly=false}:Props&{chapter:Chapter;legacyOnly?:boolean}){
 const {search}=useLocation(),spaces=storySpaces(identity,destinations).filter(s=>s.chapter===chapter&&(!legacyOnly||s.legacy))
 if(!spaces.length)return null
 return <div className="story-tools"><Group title={legacyOnly?'Continue in LYNX':'Related spaces'}>{spaces.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group><p>Story evidence is read-only. Client targets use the existing authorized TL editing gate; other tools retain their verified permissions and actions.</p></div>
}
export function StorySpaces({identity,destinations}:Props){
 const {search}=useLocation(),[query,setQuery]=useState(''),spaces=storySpaces(identity,destinations)
 const shown=searchStory(spaces,query)
 return <main className="prototype-main p2-main story-spaces"><span className="p2-eyebrow">LYNX STORY / Directory</span><h1>All spaces.</h1><p>Five permanent chapters. Detailed tools are organized by the work they support, not by feature names.</p><label className="story-command-search"><Search size={17}/><input type="search" aria-label="Search Story directory" placeholder="Find a tool or space…" value={query} onChange={e=>setQuery(e.target.value)}/></label>{STORY_CHAPTERS.map(ch=>{const items=shown.filter(s=>s.chapter===ch.title);if(query.trim()&&!items.length)return null;return <Group key={ch.title} title={ch.title}><RouterLink className="story-space-chapter" to={withPeriod(ch.href,search)}>{ch.description}<ArrowRight size={17}/></RouterLink>{items.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group>})}<p>Administrative tools remain in the verified LYNX workspace. Unreleased research and Championship tools are not promoted into Story. <RouterLink to="/MyWorkspace">Open LYNX</RouterLink>.</p></main>
}
