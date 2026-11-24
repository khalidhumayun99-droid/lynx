import {createContext,useContext,useEffect,useId,useMemo,useRef,useState,type ReactNode} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {ArrowRight,Clock3,Compass,LayoutGrid,LogOut,Search,Star,X} from 'lucide-react'
import {OgAppearanceStudio,OgSurface} from './appearance'
import {LynxLogo} from '@/components/lynx-logo'
import {isOgPreview,ogStoragePrefix} from './preview-client'
import {CATEGORIES,employeeDestinations,legacyDestinations,isDestination,visibleSavedPaths,searchDestinations,type Destination,type Identity,type Category} from './navigation'

type Saved={favorites:string[];recent:string[]}
const emptySaved=():Saved=>({favorites:[],recent:[]})
function loadSaved(key:string):Saved{
 try{const p=JSON.parse(localStorage.getItem(key)||'null');return {favorites:Array.isArray(p?.favorites)?p.favorites.filter((x:unknown)=>typeof x==='string').slice(0,20):[],recent:Array.isArray(p?.recent)?p.recent.filter((x:unknown)=>typeof x==='string').slice(0,20):[]}}catch{return emptySaved()}
}
type ShellContext={destinations:Destination[]}
const Shell=createContext<ShellContext|null>(null)
export const useOgShell=()=>useContext(Shell)
type Group=Category|'Favorites'|'Recently Opened'
function MotionHub({destinations,storageScope}:{destinations:Destination[];storageScope:string}){
 const location=useLocation(),navigate=useNavigate()
 const key=ogStoragePrefix+'-navigation-v1:'+storageScope
 const [saved,setSaved]=useState(()=>loadSaved(key))
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[group,setGroup]=useState<Group>('Core Work')
 const dialog=useRef<HTMLDialogElement>(null),search=useRef<HTMLInputElement>(null),launcher=useRef<HTMLButtonElement>(null)
 const resultRefs=useRef<(HTMLAnchorElement|null)[]>([])
 const titleId=useId()
 const favorites=visibleSavedPaths(saved.favorites,destinations)
 const recent=visibleSavedPaths(saved.recent,destinations)
 const groups:Group[]=['Favorites',...CATEGORIES,'Recently Opened']
 const matches=useMemo(()=>searchDestinations(destinations,query),[destinations,query])
 const inGroup=(d:Destination,g:Group)=>g==='Favorites'?favorites.includes(d.href):g==='Recently Opened'?recent.includes(d.href):d.category===g
 const results=query.trim()?matches:destinations.filter(d=>inGroup(d,group))
 const shown=group==='Recently Opened'&&!query.trim()?recent.map(path=>results.find(d=>d.href===path)).filter((d):d is Destination=>!!d):results
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(saved))}catch{/* optional presentation */}},[key,saved])
 useEffect(()=>{
  const current=destinations.find(d=>isDestination(location.pathname,d))
  if(current)setSaved(s=>s.recent[0]===current.href?s:{...s,recent:[current.href,...s.recent.filter(x=>x!==current.href)].slice(0,12)})
 },[location.pathname,destinations])
 useEffect(()=>{
  setOpen(false);setQuery('')
 },[location.pathname,location.search])
 useEffect(()=>{
  if(!open)return
  const el=dialog.current;if(!el)return
  if(!el.open)el.showModal()
  search.current?.focus()
  return ()=>{if(el.open)el.close()}
 },[open])
 useEffect(()=>{
  const keyboard=(e:KeyboardEvent)=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(v=>!v)}
  }
  document.addEventListener('keydown',keyboard)
  return ()=>document.removeEventListener('keydown',keyboard)
 },[])
 function close(){setOpen(false);launcher.current?.focus()}
 function go(d:Destination){setOpen(false);navigate(d.href)}
 function toggleFavorite(href:string){
  setSaved(s=>({...s,favorites:s.favorites.includes(href)?s.favorites.filter(x=>x!==href):[href,...s.favorites].slice(0,20)}))
 }
 return <>
  <div className="og-nav-launch"><button ref={launcher} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span className="og-launch-icon"><Compass size={17}/></span> Navigate LYNX <kbd>Ctrl K</kbd></button></div>
  <dialog ref={dialog} className="og-hub" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
   <div className="og-hub-inner">
    <div className="og-hub-head"><div><div className="og-eyebrow">WORKSPACE NAVIGATION</div><h2 id={titleId}>Navigate LYNX</h2><p>Find your next workspace.</p></div><button type="button" className="og-icon-button" aria-label="Close navigation" onClick={close}><X size={18}/></button></div>
    <div className="og-search og-hub-search"><Search size={18}/><input ref={search} type="search" value={query} placeholder="Search available workspaces" aria-label="Search available workspaces" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowDown'&&shown.length){e.preventDefault();resultRefs.current[0]?.focus()}if(e.key==='Enter'&&shown.length){e.preventDefault();go(shown[0])}}}/>{query&&<button type="button" aria-label="Clear search" onClick={()=>{setQuery('');search.current?.focus()}}><X size={16}/></button>}</div>
    <div className="og-hub-body">
     <nav className="og-hub-categories" aria-label="Workspace categories">{groups.map(g=><button key={g} type="button" aria-pressed={!query.trim()&&group===g} onClick={()=>{setGroup(g);setQuery('')}}>{g==='Favorites'?<Star size={15}/>:g==='Recently Opened'?<Clock3 size={15}/>:<LayoutGrid size={15}/>}<span>{g}</span><small>{destinations.filter(d=>inGroup(d,g)).length}</small></button>)}</nav>
     <section className="og-hub-results" aria-label={query.trim()?'Search results':group}>
      <div className="og-hub-results-head"><strong>{query.trim()?'Search results':group}</strong><span>{shown.length} available</span></div>
      <div className="og-destination-list" key={query.trim()?'search':group}>
       {shown.length===0?<div className="og-hub-empty"><Compass size={24}/><strong>No workspaces here yet</strong><p>{group==='Favorites'&&!query.trim()?'Star an available destination to add it here.':group==='Recently Opened'&&!query.trim()?'Opened workspaces will appear here.':'Try another search or category.'}</p></div>:shown.map((d,i)=><div className="og-destination" key={d.href} data-current={isDestination(location.pathname,d)} style={{animationDelay:Math.min(i,6)*30+'ms'}}>
        <Link ref={el=>{resultRefs.current[i]=el}} to={d.href} onClick={()=>setOpen(false)} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();resultRefs.current[(i+(e.key==='ArrowDown'?1:shown.length-1))%shown.length]?.focus()}}} aria-current={isDestination(location.pathname,d)?'page':undefined}><span className="og-destination-icon"><Compass size={17}/></span><span><strong>{d.title}</strong><small>{d.description}</small></span><ArrowRight size={15}/></Link>
        <button type="button" aria-label={(favorites.includes(d.href)?'Remove favorite: ':'Add favorite: ')+d.title} aria-pressed={favorites.includes(d.href)} className="og-favorite" onClick={()=>toggleFavorite(d.href)}><Star size={17} fill={favorites.includes(d.href)?'currentColor':'none'}/></button>
       </div>)}
      </div>
     </section>
    </div>
    <footer className="og-hub-foot"><span>Only available destinations are shown. Access is verified by each workspace.</span><span>Esc to close</span></footer>
   </div>
  </dialog>
 </>
}
function OgShell({children,destinations,storageScope,identity,onLogout,onSwitch}:{children:ReactNode;destinations:Destination[];storageScope:string;identity?:Identity;onLogout?:()=>void;onSwitch?:()=>void}){
 const {pathname}=useLocation()
 const [profile,setProfile]=useState(false),profileRef=useRef<HTMLDivElement>(null),profileButton=useRef<HTMLButtonElement>(null)
 const current=destinations.find(d=>isDestination(pathname,d))
 useEffect(()=>setProfile(false),[pathname])
 useEffect(()=>{
  if(!profile)return
  const close=(e:PointerEvent)=>{if(e.target instanceof Node&&!profileRef.current?.contains(e.target))setProfile(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setProfile(false);profileButton.current?.focus()}}
  document.addEventListener('pointerdown',close);document.addEventListener('keydown',key)
  return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key)}
 },[profile])
 return <Shell.Provider value={{destinations}}><OgSurface className="og-shell">
  <header className="og-shell-header"><div className="og-shell-header-inner">
   <Link to={identity?'/MyWorkspace':'/Workspaces'} className="og-brand"><LynxLogo className="og-header-logo"/></Link>
   <span className="og-breadcrumb"><span>Workspace</span><i>/</i><strong>{current?.title||pathname.split('/').filter(Boolean)[0]||'Home'}</strong></span>
   <div className="og-shell-actions"><OgAppearanceStudio/>
    <div className="og-profile-wrap" ref={profileRef}><button type="button" ref={profileButton} className="og-profile" aria-expanded={profile} aria-label="Workspace profile" onClick={()=>setProfile(v=>!v)}><span className="og-profile-initial">{identity?identity.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase():'LX'}</span><span><strong>{identity?identity.name:'Legacy workspace'}</strong><small>{identity?(identity.readOnly?'Management viewer':identity.role.toUpperCase()):'Existing access rules'}</small></span></button>
    {profile&&<div className="og-profile-menu"><strong>{identity?.name||'Existing workspace'}</strong><p>{identity?'Verified employee session':'Legacy workspace selection is not authentication.'}</p><Link to="/MyWorkspace">My Workspace<ArrowRight size={14}/></Link>{onSwitch?<button type="button" onClick={()=>{setProfile(false);onSwitch()}}>Switch workspace<ArrowRight size={14}/></button>:<Link to="/Workspaces">Existing workspace selector<ArrowRight size={14}/></Link>}{onLogout&&<button type="button" onClick={onLogout}>Log out<LogOut size={14}/></button>}</div>}</div>
   </div>
  </div></header>
  <div className="og-shell-content og-workspace">{isOgPreview&&<div className="og-preview-banner" role="status">LYNX OG PREVIEW · Owner only · Business writes disabled</div>}{children}</div>
  <MotionHub key={storageScope} destinations={destinations} storageScope={storageScope}/>
 </OgSurface></Shell.Provider>
}
export function OgAuthenticatedShell({person,children,onLogout}:{person:Identity;children:ReactNode;onLogout:()=>void}){
 const [access,setAccess]=useState<{id:string;allowed:boolean}|null>(null)
 useEffect(()=>{
  let alive=true
  void fetch('/api/lynx-auth/sdrtl/access',{credentials:'same-origin',cache:'no-store'})
   .then(r=>{if(alive)setAccess({id:person.id,allowed:r.ok})}).catch(()=>{if(alive)setAccess({id:person.id,allowed:false})})
  return ()=>{alive=false}
 },[person.id])
 const allowed=access!==null&&access.id===person.id&&access.allowed
 const destinations=useMemo(()=>employeeDestinations(person,allowed),[person,allowed])
 return <OgShell key={person.id} identity={person} destinations={destinations} storageScope={'employee:'+person.id} onLogout={onLogout}>{children}</OgShell>
}
export function OgLegacyShell({mode,children,onSwitch}:{mode:'sir'|'sdr'|null;children:ReactNode;onSwitch:()=>void}){
 const outer=useOgShell()
 const destinations=useMemo(()=>legacyDestinations(mode),[mode])
 if(outer)return <>{children}</>
 return <OgShell destinations={destinations} storageScope={'legacy:'+(mode||'sir')} onSwitch={onSwitch}>{children}</OgShell>
}
