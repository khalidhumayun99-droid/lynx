import {createContext,useContext,useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {Settings2} from 'lucide-react'
import {ACCENTS,DEFAULT_APPEARANCE,LEVEL_NAMES,appearancePalette,normalizeAppearance,type Appearance,type Motion} from './theme'
import {workspaceVariables} from './workspace-palette'
import {referenceVariables,DARK_ACCENTS} from './reference-palette'
import './reference-login.css'
import './reference-mono.css'
import {ogStoragePrefix} from './preview-client'
import './og.css'
import './workspace-theme.css'

const KEY=ogStoragePrefix+'-appearance-v1'
const AppearanceContext=createContext<{prefs:Appearance;update:(patch:Partial<Appearance>)=>void;reset:()=>void}|null>(null)
function load(){
 try{return normalizeAppearance(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{return {...DEFAULT_APPEARANCE}}
}
export function OgAppearanceProvider({children}:{children:ReactNode}){
 const [prefs,setPrefs]=useState(load)
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{/* optional preference only */}},[prefs])
 const ctx=useMemo(()=>({prefs,update:(patch:Partial<Appearance>)=>setPrefs(p=>normalizeAppearance({...p,...patch})),reset:()=>setPrefs({...DEFAULT_APPEARANCE})}),[prefs])
 return <AppearanceContext.Provider value={ctx}>{children}</AppearanceContext.Provider>
}
/** The logo also renders in isolated previews, with a safe default if no provider is mounted. */
export function useOgLogoAppearance(){return useContext(AppearanceContext)?.prefs??DEFAULT_APPEARANCE}
export function useOgAppearance(){
 const value=useContext(AppearanceContext)
 if(!value)throw Error('OG appearance provider missing')
 return value
}
export function OgSurface({children,className=''}:{children:ReactNode;className?:string}){
 const {prefs}=useOgAppearance(),raw=appearancePalette(prefs),ref=referenceVariables(prefs)
 const p={...raw,accent:ref['--accent'],accentRead:ref['--accent-read'],onAccent:ref['--accent-ink']}
 const aura=useRef<HTMLDivElement>(null)
 const scope=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const element=scope.current,glow=aura.current
  if(!element||!glow||!prefs.glow)return
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0,x=0,y=0
  const hide=()=>{glow.style.opacity='0';if(frame){cancelAnimationFrame(frame);frame=0}}
  const move=(e:PointerEvent)=>{
   if(e.pointerType==='touch'||mq.matches)return hide()
   x=e.clientX;y=e.clientY
   if(!frame)frame=requestAnimationFrame(()=>{
    frame=0
    glow.style.transform='translate3d('+(x-prefs.glowSize/2)+'px,'+(y-prefs.glowSize/2)+'px,0)'
    glow.style.opacity=String(prefs.glowOpacity/100)
   })
  }
  element.addEventListener('pointermove',move);element.addEventListener('pointerleave',hide);window.addEventListener('blur',hide)
  return ()=>{hide();element.removeEventListener('pointermove',move);element.removeEventListener('pointerleave',hide);window.removeEventListener('blur',hide)}
 },[prefs.glow,prefs.glowOpacity,prefs.glowSize])
 const vars={
  ...workspaceVariables(p),
  '--og-bg':p.bg,'--og-paper':p.paper,'--og-paper2':p.paper2,'--og-text':p.text,
  '--og-muted':p.muted,'--og-faint':p.faint,'--og-line':p.line,'--og-line2':p.line2,
  '--og-accent':p.accent,'--og-accent-read':p.accentRead,'--og-on-accent':p.onAccent,'--og-soft':p.soft,
  '--og-grain':prefs.grain/100,'--og-glow-size':prefs.glowSize+'px',
  '--background':p.bg,'--foreground':p.text,'--card':p.paper,'--card-foreground':p.text,
  '--popover':p.paper,'--popover-foreground':p.text,'--primary':p.accent,'--primary-foreground':p.onAccent,
  '--secondary':p.paper2,'--secondary-foreground':p.text,'--muted':p.paper2,'--muted-foreground':p.muted,
  '--accent':p.soft,'--accent-foreground':p.text,'--border':p.line,'--input':p.line,'--ring':p.accentRead,
  '--sidebar':p.paper,'--sidebar-foreground':p.text,'--sidebar-primary':p.accent,'--sidebar-primary-foreground':p.onAccent,
  '--sidebar-accent':p.soft,'--sidebar-accent-foreground':p.text,'--sidebar-border':p.line,'--sidebar-ring':p.accentRead,
  '--sidebar-muted':p.muted,'--radius':'0.75rem',
  colorScheme:p.isDark?'dark':'light'
 } as CSSProperties
 return <div ref={scope} className={'og-scope '+(p.isDark?'dark ':'')+className} data-motion={prefs.motion} style={vars}>
  <div className="og-grain" aria-hidden="true"/>
  <div ref={aura} className="og-aura" aria-hidden="true"/>
  {children}
 </div>
}
function Range({label,value,min,max,step=1,unit='%',onChange,disabled=false,darkness=false}:{label:string;value:number;min:number;max:number;step?:number;unit?:string;onChange:(v:number)=>void;disabled?:boolean;darkness?:boolean}){
 return <label className="settings-label-wrap"><span className="settings-label">{label}<output>{value}{unit}</output></span><input className={'studio-range'+(darkness?' darkness-range':'')} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} disabled={disabled}/></label>
}
export function OgAppearanceStudio(){
 const {prefs,update,reset}=useOgAppearance(),[open,setOpen]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null)
 useEffect(()=>{
  if(!open)return
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!panel.current?.contains(e.target)&&!trigger.current?.contains(e.target))setOpen(false)}
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
 },[open])
 return <div className="og-ref-studio" style={referenceVariables(prefs) as CSSProperties}>
  <button ref={trigger} className="settings-button" type="button" aria-label="Appearance controls" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Settings2 size={20}/></button>
  {open&&<section ref={panel} className="settings-panel open" role="dialog" aria-label="LYNX OG appearance studio">
   <div className="settings-head"><div><span className="settings-overline">PERSONALIZE YOUR WORKSPACE</span><h3>Appearance studio</h3><p>Same atmosphere as LYNX OG.</p></div><button className="settings-close" type="button" aria-label="Close appearance studio" onClick={()=>{setOpen(false);trigger.current?.focus()}}>×</button></div>
   <div className="settings-sample"><strong>LYNX / OG design</strong><span>{prefs.darkness}% darkness</span></div>
   <div className="settings-group"><p className="group-kicker">01 / LIGHTING</p><Range label="Darkness intensity" value={prefs.darkness} min={0} max={100} step={10} darkness onChange={darkness=>update({darkness})}/><div className="darkness-ticks" aria-hidden="true">{Array.from({length:11},(_,i)=><span key={i} className={i*10<=prefs.darkness?'is-on':''}/>)}</div><div className="settings-scale"><span>0% · Light</span><strong>{LEVEL_NAMES[prefs.darkness/10]}</strong><span>100% · Deep</span></div><p className="settings-foot">11 precise levels. Text and surfaces adapt together.</p></div>
   <div className="settings-group"><p className="group-kicker">02 / YOUR COLOR</p><div className="swatches" role="group" aria-label="Accent color">{ACCENTS.map(([name,hex],i)=><button type="button" className={'swatch'+(prefs.accent===hex?' active':'')} key={hex} aria-label={'Choose '+name} aria-pressed={prefs.accent===hex} style={{background:prefs.darkness>=50?DARK_ACCENTS[i]:hex}} onClick={()=>update({accent:hex})}>{prefs.accent===hex?'✓':''}</button>)}</div><label className="small-label" htmlFor="customColor">Custom accent · contrast-adjusted</label><input id="customColor" type="color" value={prefs.accent} onChange={e=>update({accent:e.target.value})}/></div>
   <div className="settings-group"><p className="group-kicker">03 / THE CANVAS</p><Range label="Background tint" value={prefs.tint} min={4} max={26} onChange={tint=>update({tint})}/><Range label="Fine velvet grain" value={prefs.grain} min={0} max={24} onChange={grain=>update({grain})}/></div>
   <div className="settings-group"><div className="settings-row"><p className="group-kicker">04 / CURSOR LIGHT</p><label className="toggle-line"><input type="checkbox" checked={prefs.glow} onChange={e=>update({glow:e.target.checked})}/> On</label></div><Range label="Glow opacity" value={prefs.glowOpacity} min={0} max={100} step={5} disabled={!prefs.glow} onChange={glowOpacity=>update({glowOpacity})}/><Range label="Glow spread" value={prefs.glowSize} min={260} max={700} step={20} unit="px" disabled={!prefs.glow} onChange={glowSize=>update({glowSize})}/></div>
   <div className="settings-group"><p className="group-kicker">05 / INTERACTIONS</p><div className="motion-choices" role="group" aria-label="Motion intensity">{(['quiet','balanced','expressive'] as Motion[]).map(m=><button type="button" className={'motion-choice'+(prefs.motion===m?' selected':'')} key={m} aria-pressed={prefs.motion===m} onClick={()=>update({motion:m})}>{m[0].toUpperCase()+m.slice(1)}</button>)}</div><p className="settings-foot">No constant animation. Reduced motion is respected.</p></div>
   <button type="button" className="reset-appearance" onClick={reset}>↺ &nbsp; Reset OG appearance</button>
  </section>}
 </div>
}
