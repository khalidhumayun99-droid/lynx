import {useState,type ReactNode} from 'react'
import type {LinkProps} from 'react-router-dom'
import {Link as RouterLink,useLocation} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,BookOpen,ClipboardList,Users,Search} from 'lucide-react'
import type {Destination,Identity} from '../lynx-og/navigation'
import {storyDockPrimary,STORY_CHAPTERS,storySpaces,searchStory,isStoryPath,isStoryRolePath,toStoryHref,toRoleStoryHref,type Chapter,type Space} from './story-paths.ts'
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
/** Always-visible OG Story dock; no launcher or extra menu click. */
export function StoryNavigator({identity,placement='mobile'}:Props&{placement?:'header'|'mobile'}){
 const {pathname}=useLocation(),path=pathname.replace(/\/+$/,'').toLowerCase()
 const active=path==='/story'||path==='/story/today'?'/story/':path==='/story/account-intelligence'||path==='/story/clients'||path.startsWith('/story/clients/')||path.startsWith('/story/client/')||path==='/story/targets'?'/story/clients':'/story/workspace'
 return <div className={placement==='header'?'story-header-navigation':'story-floating-launcher story-mobile-navigation'}><nav className="story-direct-dock" aria-label="Story navigation">{storyDockPrimary(identity).map((item,i)=>{const Icon=i===0?BookOpen:i===1?ClipboardList:Users;return <RouterLink key={item.href} to={item.href} title={item.title} aria-label={item.title} aria-current={active===item.href?'page':undefined}><Icon size={21} strokeWidth={1.8} aria-hidden="true"/><span className={placement==='header'?'story-header-label':'story-dock-tooltip'} aria-hidden="true">{item.title}</span></RouterLink>})}</nav></div>
}
function Group({title,children}:{title:string;children:ReactNode}){return <section className="story-space-group"><h2>{title}</h2>{children}</section>}
function SpaceRow({s,search}:{s:Space;search:string}){return <RouterLink className="story-space-row" to={withPeriod(s.href,search)}><div><strong>{s.title}</strong><small>{s.description}</small></div><span>{s.legacy?'Open LYNX':s.href==='/story/work/campaigns'?'Open Story workspace':'Read-only Story'} <ArrowUpRight size={13}/></span></RouterLink>}
export function StoryTools({identity,destinations,chapter,legacyOnly=false}:Props&{chapter:Chapter;legacyOnly?:boolean}){
 const {search}=useLocation(),spaces=storySpaces(identity,destinations).filter(s=>s.chapter===chapter&&(!legacyOnly||s.legacy))
 if(!spaces.length)return null
 return <div className="story-tools"><Group title={legacyOnly?'Continue in LYNX':'Related spaces'}>{spaces.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group><p>Story evidence is read-only except for explicitly authorized native workspaces. Campaigns and client targets retain their existing server-side permissions.</p></div>
}
export function StorySpaces({identity,destinations}:Props){
 const {search}=useLocation(),[query,setQuery]=useState(''),spaces=storySpaces(identity,destinations)
 const shown=searchStory(spaces,query)
 return <main className="prototype-main p2-main story-spaces"><span className="p2-eyebrow">LYNX STORY / Directory</span><h1>All spaces.</h1><p>Five permanent chapters. Detailed tools are organized by the work they support, not by feature names.</p><label className="story-command-search"><Search size={17}/><input type="search" aria-label="Search Story directory" placeholder="Find a tool or space…" value={query} onChange={e=>setQuery(e.target.value)}/></label>{STORY_CHAPTERS.map(ch=>{const items=shown.filter(s=>s.chapter===ch.title);if(query.trim()&&!items.length)return null;return <Group key={ch.title} title={ch.title}><RouterLink className="story-space-chapter" to={withPeriod(ch.href,search)}>{ch.description}<ArrowRight size={17}/></RouterLink>{items.map(s=><SpaceRow key={s.href} s={s} search={search}/>)}</Group>})}<p>Administrative tools remain in the verified LYNX workspace. Unreleased research and Championship tools are not promoted into Story. <RouterLink to="/MyWorkspace">Existing tools</RouterLink>.</p></main>
}
