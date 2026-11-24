import {createContext,useContext,useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {Settings2,X} from 'lucide-react'
import {ACCENTS,DEFAULT_APPEARANCE,LEVEL_NAMES,appearancePalette,normalizeAppearance,type Appearance,type Motion} from './theme'
import {workspaceVariables} from './workspace-palette'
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
 const {prefs}=useOgAppearance(),p=appearancePalette(prefs)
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
function Range({label,value,min,max,step=1,unit='%',onChange,disabled=false}:{label:string;value:number;min:number;max:number;step?:number;unit?:string;onChange:(v:number)=>void;disabled?:boolean}){
 return <label className="og-setting"><span>{label}<output>{value}{unit}</output></span>
  <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} disabled={disabled}/>
 </label>
}
export function OgAppearanceStudio(){
 const {prefs,update,reset}=useOgAppearance()
 const [open,setOpen]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLElement>(null)
 useEffect(()=>{
  if(!open)return
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!panel.current?.contains(e.target)&&!trigger.current?.contains(e.target))setOpen(false)}
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
 },[open])
 return <div className="og-studio">
  <button ref={trigger} className="og-icon-button" type="button" aria-label="Appearance Studio" aria-expanded={open} aria-controls="og-appearance-panel" onClick={()=>setOpen(v=>!v)}><Settings2 size={18}/></button>
  {open&&<section ref={panel} id="og-appearance-panel" className="og-studio-panel" aria-label="Appearance Studio">
   <div className="og-studio-head"><div><div className="og-eyebrow">LYNX OG</div><h2>Appearance Studio</h2><p>Make this workspace yours.</p></div><button type="button" className="og-icon-button" aria-label="Close appearance settings" onClick={()=>{setOpen(false);trigger.current?.focus()}}><X size={16}/></button></div>
   <div className="og-preview">Workspace preview <strong>{LEVEL_NAMES[prefs.darkness/10]}</strong></div>
   <Range label="Darkness" value={prefs.darkness} min={0} max={100} step={10} onChange={darkness=>update({darkness})}/>
   <div className="og-ticks" aria-hidden="true">{Array.from({length:11},(_,i)=><i key={i} data-active={i*10<=prefs.darkness}/>)}</div>
   <div className="og-scale"><span>Light</span><span>Deep dark</span></div>
   <div className="og-setting"><span>Accent color</span><div className="og-swatches">{ACCENTS.map(([name,hex])=><button type="button" key={hex} aria-label={name} aria-pressed={prefs.accent===hex} style={{background:hex}} onClick={()=>update({accent:hex})}/>)}</div></div>
   <label className="og-setting"><span>Custom accent</span><input type="color" value={prefs.accent} onChange={e=>update({accent:e.target.value})}/></label>
   <Range label="Background tint" value={prefs.tint} min={0} max={26} onChange={tint=>update({tint})}/>
   <Range label="Velvet texture" value={prefs.grain} min={0} max={24} onChange={grain=>update({grain})}/>
   <label className="og-toggle"><span>Cursor glow</span><input type="checkbox" checked={prefs.glow} onChange={e=>update({glow:e.target.checked})}/></label>
   <Range label="Glow opacity" value={prefs.glowOpacity} min={0} max={100} disabled={!prefs.glow} onChange={glowOpacity=>update({glowOpacity})}/>
   <Range label="Glow spread" value={prefs.glowSize} min={260} max={700} step={10} unit="px" disabled={!prefs.glow} onChange={glowSize=>update({glowSize})}/>
   <div className="og-setting"><span>Motion</span><div className="og-motion">{(['quiet','balanced','expressive'] as Motion[]).map(m=><button type="button" key={m} aria-pressed={prefs.motion===m} onClick={()=>update({motion:m})}>{m}</button>)}</div></div>
   <button type="button" className="og-secondary" onClick={reset}>Reset appearance</button>
   <p className="og-small">Preferences are stored on this browser only.</p>
  </section>}
 </div>
}
