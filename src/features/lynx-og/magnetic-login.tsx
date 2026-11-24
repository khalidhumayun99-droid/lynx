import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type FormEvent,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,LockKeyhole,Search,ShieldCheck,X} from 'lucide-react'
import {OgAppearanceStudio,useOgAppearance} from './appearance'
import {referenceVariables} from './reference-palette'
import {magneticPlacements,prefixMatches,scatterHomes,seeded,word,type NameSize,type Rect,type ScatterHome} from './magnetic-layout'
import {LynxLogo} from '@/components/lynx-logo'
import './reference-login.css'

type Person={id:string;name:string;previewAllowed?:boolean}
type Props={
 people:Person[];selected:string;search:string;challenge:string|null;code:string;busy:boolean;error:string;
 onSearch:(value:string)=>void;onSelect:(id:string)=>void;onCode:(value:string)=>void;
 onStart:(e:FormEvent)=>void;onVerify:(e:FormEvent)=>void;onBack:()=>void;onChangeIdentity:()=>void
}
function ReferenceScene({children,searching=false,stage=1,sceneRef}:{children:ReactNode;searching?:boolean;stage?:number;sceneRef?:React.RefObject<HTMLElement|null>}){
 const {prefs}=useOgAppearance(),aura=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const el=root.current,glow=aura.current;if(!el||!glow||!prefs.glow)return
  const motion=matchMedia('(prefers-reduced-motion:reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)')
  let frame=0,x=0,y=0
  const hide=()=>{glow.classList.remove('visible');if(frame)cancelAnimationFrame(frame);frame=0}
  const move=(e:PointerEvent)=>{if(motion.matches||!fine.matches||document.hidden||!['mouse','pen'].includes(e.pointerType))return hide();x=e.clientX;y=e.clientY;glow.classList.add('visible');if(!frame)frame=requestAnimationFrame(()=>{frame=0;glow.style.transform='translate3d('+(x-prefs.glowSize/2)+'px,'+(y-prefs.glowSize/2)+'px,0)'})}
  const visibility=()=>{if(document.hidden)hide()}
  window.addEventListener('pointermove',move,{passive:true});el.addEventListener('pointerleave',hide);window.addEventListener('blur',hide);document.addEventListener('visibilitychange',visibility)
  return()=>{hide();window.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',hide);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',visibility)}
 },[prefs.glow,prefs.glowSize])
 return <div ref={root} className="og-ref-login" data-theme={prefs.darkness>=50?'dark':'light'} data-motion={prefs.motion} data-darkness={prefs.darkness} style={{...referenceVariables(prefs),colorScheme:prefs.darkness>=50?'dark':'light'} as CSSProperties}>
  <main ref={sceneRef} className="scene" data-searching={searching}>
   <div className="grain" aria-hidden="true"/><div ref={aura} className={'cursor-aura'+(!prefs.glow?' hidden':'')} aria-hidden="true"/><div className="identity-halo" aria-hidden="true"/>
   <header className="topbar"><div className="brand"><LynxLogo full className="og-ref-logo"/></div><div className="headright"><span className="demo-badge">Secure employee access</span><OgAppearanceStudio/></div></header>
   {children}
   {stage===1&&<div className="bottom-hint">Find your name · <span className="kbd">↑</span><span className="kbd">↓</span> to browse · <span className="kbd">Enter</span> to select</div>}
  </main>
 </div>
}
function MarkedName({name,q}:{name:string;q:string}){return q&&word(name).startsWith(q)?<><mark>{name.slice(0,q.length)}</mark>{name.slice(q.length)}</>:<>{name}</>}
export function OgLoginView(p:Props){
 const {prefs}=useOgAppearance()
 const scene=useRef<HTMLElement>(null),card=useRef<HTMLDivElement>(null),search=useRef<HTMLInputElement>(null),otp=useRef<HTMLInputElement>(null),selectedLabel=useRef<HTMLDivElement>(null),selectedBox=useRef<HTMLDivElement>(null)
 const buttons=useRef(new Map<string,HTMLButtonElement>()),tokens=useRef(new Map<string,HTMLDivElement>())
 const cached=useRef<{key:string;homes:ScatterHome[]}|null>(null)
 const flight=useRef<{rect:DOMRect;name:string}|null>(null),flyer=useRef<HTMLElement|null>(null)
 const height=useRef(0),animation=useRef<Animation|null>(null),lastStage=useRef(1)
 const [pointer,setPointer]=useState(-1),[shown,setShown]=useState(0),[sizeRevision,setSizeRevision]=useState(0)
 const [mobile,setMobile]=useState(()=>innerWidth<=760)
 const q=word(p.search),chosen=p.people.find(x=>x.id===p.selected),matches=useMemo(()=>prefixMatches(p.people,q),[p.people,q])
 const allowed=!!chosen&&chosen.previewAllowed!==false,stage=p.challenge?2:1
 const motionOk=()=>prefs.motion!=='quiet'&&!matchMedia('(prefers-reduced-motion:reduce)').matches
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined
  const resize=()=>{clearTimeout(timer);timer=setTimeout(()=>{setMobile(innerWidth<=760);setSizeRevision(v=>v+1)},135)}
  window.addEventListener('resize',resize);return()=>{clearTimeout(timer);window.removeEventListener('resize',resize);animation.current?.cancel();flyer.current?.remove()}
 },[])
 useEffect(()=>{setPointer(-1)},[q])
 useLayoutEffect(()=>{
  if(stage!==1)return
  const el=scene.current,c=card.current;if(!el||!c)return
  const world=el.getBoundingClientRect(),box=c.getBoundingClientRect(),w=el.clientWidth,h=el.clientHeight
  const rect:Rect={left:box.left-world.left,right:box.right-world.left,top:box.top-world.top,bottom:box.bottom-world.top,width:box.width,height:box.height}
  const sizes:NameSize[]=p.people.map(person=>({id:person.id,name:person.name,width:buttons.current.get(person.id)?.offsetWidth||145,height:buttons.current.get(person.id)?.offsetHeight||38}))
  const key=w+'x'+h+':'+p.people.map(x=>x.id).join('|')+':'+sizeRevision
  if(cached.current?.key!==key)cached.current={key,homes:scatterHomes(sizes,w,h,rect)}
  const next=magneticPlacements(sizes,cached.current.homes,w,h,rect,q,!!chosen)
  for(const person of p.people){
   const t=tokens.current.get(person.id),b=buttons.current.get(person.id),pos=next.placements.get(person.id)
   if(!t||!b||!pos)continue
   if(pos.opacity<.07&&document.activeElement===b)search.current?.focus({preventScroll:true})
   t.style.setProperty('--x',Math.round(pos.x)+'px');t.style.setProperty('--y',Math.round(pos.y)+'px')
   t.style.setProperty('--n-opacity',String(pos.opacity));t.style.setProperty('--n-scale',String(pos.scale));t.style.setProperty('--n-rotate',pos.rotate.toFixed(2)+'deg')
   t.classList.toggle('strong',pos.match);t.classList.toggle('active-match',pos.match);t.classList.toggle('keyboard',pos.match&&matches[pointer]?.id===person.id)
   const visible=pos.opacity>=.07;t.setAttribute('aria-hidden',String(!visible));b.tabIndex=pos.match&&visible?0:-1
  }
  setShown(next.shown)
 },[p.people,q,chosen,stage,pointer,matches,sizeRevision])
 useLayoutEffect(()=>{
  const c=card.current;if(!c)return
  if(animation.current&&lastStage.current===stage)return
  const old=height.current;animation.current?.cancel();c.style.height='';c.style.overflow=''
  const next=c.getBoundingClientRect().height
  if(lastStage.current!==stage&&old&&motionOk()){
   c.classList.add('stage-changing');c.style.overflow='hidden'
   const a=c.animate([{height:old+'px'},{height:next+'px'}],{duration:prefs.motion==='expressive'?480:290,easing:'cubic-bezier(.18,.82,.22,1)'})
   animation.current=a;void a.finished.catch(()=>{}).then(()=>{if(animation.current===a){c.style.overflow='';c.classList.remove('stage-changing');animation.current=null}})
  }
  lastStage.current=stage;height.current=next
 })
 useEffect(()=>{if(stage===2)otp.current?.focus({preventScroll:true});else search.current?.focus({preventScroll:true})},[stage])
 useLayoutEffect(()=>{
  const f=flight.current;flight.current=null
  if(!f||!chosen||!selectedLabel.current||!selectedBox.current||!scene.current||!motionOk())return
  const from=f.rect,to=selectedLabel.current.getBoundingClientRect(),box=selectedBox.current
  if(!from.width||!to.width)return
  flyer.current?.remove();box.classList.add('await-flight')
  const el=document.createElement('div');el.className='identity-flight';el.textContent=f.name;el.style.left=from.left+'px';el.style.top=(from.top+(from.height-20)/2)+'px'
  scene.current.appendChild(el);flyer.current=el
  const dx=to.left-from.left,dy=to.top-(from.top+(from.height-20)/2)
  const a=el.animate([{transform:'translate3d(0,0,0) scale(1)',opacity:1,offset:0},{transform:'translate3d('+dx*.64+'px,'+(dy*.69-10)+'px,0) scale(1.12)',opacity:1,offset:.66},{transform:'translate3d('+dx+'px,'+dy+'px,0) scale(.80)',opacity:.15,offset:1}],{duration:prefs.motion==='expressive'?510:350,easing:'cubic-bezier(.2,.75,.19,1)',fill:'forwards'})
  void a.finished.catch(()=>{}).then(()=>{el.remove();if(flyer.current===el){flyer.current=null;box.classList.remove('await-flight');box.classList.add('settled')}})
  return()=>{a.cancel();el.remove();box.classList.remove('await-flight')}
 },[chosen?.id])
 function pick(person:Person,source?:HTMLElement){
  if(p.busy||stage!==1)return
  if(source)flight.current={rect:source.getBoundingClientRect(),name:person.name}
  if(!p.search.trim())p.onSearch(person.name)
  p.onSelect(person.id);setPointer(-1)
  if(!mobile)search.current?.focus({preventScroll:true})
 }
 const hint=chosen?<><strong>{chosen.name}</strong> is selected. {allowed?'Continue to secure verification.':'Only the verified owner can sign in to this preview.'}</>:!q?<><strong>{p.people.length} eligible {p.people.length===1?'identity':'identities'}</strong> in the living directory. Start typing your name.</>:!matches.length?<>No name begins with <strong>{p.search.trim()}</strong>. Try another prefix.</>:<><strong>{matches.length} {matches.length===1?'name matches':'names match'}</strong> · {q.length===1?'The names are finding you.':q.length===2?'Your matches are coming into focus.':'Choose the name closest to your identity.'}{!mobile&&shown<matches.length?' Showing '+shown+'; keep typing to refine.':''}</>
 return <ReferenceScene sceneRef={scene} searching={!!q&&!chosen&&stage===1} stage={stage}>
  <div className="names-world" aria-label="Eligible employee names" style={{opacity:stage===1?1:.06,pointerEvents:stage===1?undefined:'none'}}>
   {p.people.map((person,i)=><div key={person.id} ref={el=>{if(el)tokens.current.set(person.id,el);else tokens.current.delete(person.id)}} className="name-token" style={{'--scatter-font-size':(14.2+seeded(i*7.31+206)*3.8).toFixed(1)+'px','--scatter-weight':[590,620,650,680][Math.floor(seeded(i*5.17+64)*4)]} as CSSProperties}>
    <button ref={el=>{if(el)buttons.current.set(person.id,el);else buttons.current.delete(person.id)}} type="button" tabIndex={-1} aria-label={'Select '+person.name} disabled={p.busy||stage!==1} onClick={e=>pick(person,e.currentTarget)} onPointerMove={e=>{if(!motionOk()||e.pointerType!=='mouse')return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--hover-x',((e.clientX-r.left-r.width/2)/r.width*7).toFixed(1)+'px');e.currentTarget.style.setProperty('--hover-y',((e.clientY-r.top-r.height/2)/r.height*5-2).toFixed(1)+'px')}} onPointerLeave={e=>{e.currentTarget.style.removeProperty('--hover-x');e.currentTarget.style.removeProperty('--hover-y')}}><span className="token-name"><MarkedName name={person.name} q={q}/></span></button>
   </div>)}
  </div>
  <section className="login-wrap" aria-label="LYNX sign-in"><div ref={card} className="login-card">
   {stage===1?<form className="login-step" onSubmit={p.onStart}>
    <div className="card-icon"><LockKeyhole size={24}/></div><p className="eyebrow">LYNX / Verified identity</p><h1>Good to see you.</h1><p className="lede">Find your name. Watch the directory make room for you.</p>
    <label className="field-label" htmlFor="searchName"><span>Who are you?</span><span className="tiny">Step 1 of 2</span></label>
    <div className="field-box"><Search size={19}/><input ref={search} id="searchName" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={52} placeholder="Search your name..." aria-describedby="liveCount" value={p.search} disabled={p.busy} onChange={e=>p.onSearch(e.target.value)} onKeyDown={e=>{
     if((e.key==='ArrowDown'||e.key==='ArrowUp')&&matches.length){e.preventDefault();setPointer(i=>i<0?(e.key==='ArrowDown'?0:matches.length-1):(i+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length)}
     else if(e.key==='Enter'&&!chosen&&matches.length){e.preventDefault();const person=matches[Math.max(0,pointer)];pick(person,buttons.current.get(person.id))}
     else if(e.key==='Escape'&&p.search){e.preventDefault();p.onSearch('')}
    }}/><button type="button" className={'clear-input'+(p.search?' visible':'')} aria-label="Clear name search" disabled={p.busy} onClick={()=>{p.onSearch('');search.current?.focus()}}><X size={16}/></button></div>
    <div id="liveCount" className={'match-state'+(q&&matches.length&&!chosen?' searching':'')} role="status" aria-live="polite"><span className="indicator"/><span>{hint}</span></div>
    <div className={'search-momentum'+(chosen?' is-ready':'')} aria-hidden="true" style={{'--momentum':chosen?'100%':Math.min(100,q.length*26)+'%'} as CSSProperties}><span/></div>
    {!chosen&&q&&matches.length>0&&<div className={'mobile-matches show'+(!mobile&&shown<matches.length?' overflow-matches':'')} aria-label="Matching names">{matches.slice(0,25).map((person,i)=><button type="button" key={person.id} style={{animationDelay:Math.min(i*19,210)+'ms'}} disabled={p.busy} onClick={e=>pick(person,e.currentTarget)}><MarkedName name={person.name} q={q}/></button>)}</div>}
    {chosen&&<div ref={selectedBox} className="selected-box visible"><div><div className="selected-overline">SELECTED EMPLOYEE</div><div ref={selectedLabel} className="selected-name">{chosen.name}</div></div><div className="selection-actions"><button className="change-identity" type="button" disabled={p.busy} onClick={p.onChangeIdentity}>Change</button><div className="selected-check"><Check size={14}/></div></div></div>}
    <button type="submit" className="primary" disabled={!allowed||p.busy}>{p.busy?'Requesting code…':'Continue with selected name'}<ArrowRight size={16}/></button>
    <div className="divider"/><div className="security-note"><ShieldCheck size={16}/><span>CHUCK sends a private Slack OTP to your verified identity. Your session expires after 12 hours of inactivity. Selecting a name does not grant access.</span></div>
   </form>:<form className="otp-step active" onSubmit={p.onVerify}>
    <div className="card-icon"><LockKeyhole size={23}/></div><p className="eyebrow">Step 2 of 2 · Secure verification</p><h1>Confirm your identity</h1><p className="lede">If your account is enabled, CHUCK sends a private verification code to your Slack DM.</p>
    <div className="otp-identity"><div className="otp-identity-dot">{chosen?.name.split(' ').slice(0,2).map(n=>n[0]).join('').toUpperCase()}</div><div><span className="meta">Selected identity</span><strong>{chosen?.name}</strong></div></div>
    <label className="field-label" htmlFor="otpInput">Verification code <span className="tiny">8 digits</span></label>
    <div className={'otp-input-wrap'+(p.error?' is-error':'')}><div className="otp-cells" aria-hidden="true">{Array.from({length:8},(_,i)=><span key={i} className={'otp-cell'+(i<p.code.length?' filled':'')+(i===p.code.length?' current':'')}>{i<p.code.length?'•':''}</span>)}</div><input ref={otp} id="otpInput" className="otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} aria-label="Enter eight-digit verification code" value={p.code} disabled={p.busy} onChange={e=>p.onCode(e.target.value.replace(/\D/g,'').slice(0,8))}/></div>
    <p className="match-state" style={{minHeight:38,margin:0}}>Enter the eight-digit code from CHUCK. Codes expire in five minutes.</p>
    <button type="submit" className="primary" disabled={p.busy||p.code.length!==8}>{p.busy?'Verifying…':'Verify code'}</button><button className="back-btn" type="button" disabled={p.busy} onClick={p.onBack}><ArrowLeft size={13} style={{display:'inline'}}/> Back to name selection</button><div className="divider"/><div className="security-note"><ShieldCheck size={16}/> Access is verified by the server, not by this interface.</div>
   </form>}
   {p.error&&<p className="login-error" role="alert">{p.error}</p>}
  </div><p className="demo-tag"><strong>LYNX OG · Verified employee access.</strong> Protected by CHUCK · InsideJobSales India</p></section>
 </ReferenceScene>
}
export function OgLoginSuccess({name,onEnter}:{name:string;onEnter:()=>void}){
 return <ReferenceScene stage={3}><section className="login-wrap"><div className="login-card"><div className="success-step active"><div className="success-symbol"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M20 6 9 17l-5-5"/></svg></div><p className="eyebrow">Identity verified</p><h1>Welcome, {name.split(' ')[0]}.</h1><p className="lede">Your CHUCK identity is verified. Your workspace is ready.</p><button className="primary" type="button" onClick={onEnter}>Enter LYNX <ArrowRight size={16}/></button></div></div></section></ReferenceScene>
}
export function OgLoginStatus({message,error=false}:{message:string;error?:boolean}){
 return <ReferenceScene stage={0}><section className="login-wrap"><div className="login-card" role={error?'alert':'status'}><div className="card-icon"><LockKeyhole size={24}/></div><h1>{error?'Secure access unavailable':'Preparing your workspace'}</h1><p className="lede">{message}</p>{error&&<button type="button" className="primary" onClick={()=>window.location.reload()}>Try again</button>}</div></section></ReferenceScene>
}
