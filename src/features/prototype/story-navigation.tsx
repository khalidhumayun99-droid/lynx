import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Link as RouterLink,useLocation,type LinkProps} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,BookOpen,ClipboardList,BarChart3,Search} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {storyPrimary,STORY_CHAPTERS,storySpaces,searchStory,isStoryPath,isStoryRolePath,toStoryHref,toRoleStoryHref,type Chapter,type Space} from './story-paths.ts'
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
/** Supplied transparent LYNX X artwork, PNG encoded and cropped to its alpha bounds.
 * Local image data avoids an external request and preserves the native header/logo.
 */
const launcherLogo='data:image/png;base64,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'
export function StoryNavigator({identity}:Props){
 const {pathname}=useLocation(),path=pathname.replace(/\/+$/,'').toLowerCase()
 const [open,setOpen]=useState(false),[moved,setMoved]=useState(false)
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const change=(next:boolean)=>{setMoved(true);setOpen(next)}
 useEffect(()=>{
  if(!open)return
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){setMoved(true);setOpen(false)}}
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setMoved(true);setOpen(false);trigger.current?.focus()}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
 },[open])
 useEffect(()=>{setOpen(false)},[pathname])
 const active=path==='/story'||path==='/story/today'?'/story/':path==='/story/account-intelligence'||path.startsWith('/story/client/')?'/story/account-intelligence':'/story/workspace'
 return <div className="story-floating-launcher" ref={root} data-open={open} data-moved={moved}>
  <nav id="story-floating-menu" className="story-floating-menu" aria-label="Story navigation" aria-hidden={!open}>
   {storyPrimary(identity).map((item,i)=>{const Icon=i===0?BookOpen:i===1?ClipboardList:BarChart3;return <RouterLink key={item.href} to={item.href} aria-current={active===item.href?'page':undefined} tabIndex={open?0:-1} onClick={()=>{change(false);trigger.current?.focus()}}><Icon size={19} aria-hidden="true"/><span>{item.title}</span></RouterLink>})}
  </nav>
  <button ref={trigger} className="story-floating-trigger" type="button" aria-label="Story menu" aria-controls="story-floating-menu" aria-expanded={open} onClick={()=>change(!open)}><img className="story-floating-mark" src={launcherLogo} alt="" width={81} height={67} draggable={false}/></button>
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
