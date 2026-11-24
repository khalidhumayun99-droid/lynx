import {useEffect,useRef,type RefObject} from 'react'
import type {Appearance} from './theme'
import './atmosphere.css'

/** Namespace the exact reference variables so the legacy --accent surface
 * variable can continue to represent a soft interaction background. */
export function atmosphereVariables(reference:Record<string,string>):Record<string,string>{
 return {
  '--og-atmosphere-bg':reference['--bg'],
  '--og-atmosphere-accent':reference['--accent'],
  '--og-atmosphere-rgb':reference['--accent-rgb'],
  '--og-atmosphere-grain':reference['--grain-strength'],
  '--og-atmosphere-glow-opacity':reference['--glow-opacity'],
  '--og-atmosphere-glow-size':reference['--glow-size'],
  '--og-atmosphere-panel-shadow':reference['--shadow'],
 }
}

/** One pointer-light lifecycle for login and every workspace. Decorative
 * fixed layers never intercept pointer events or expose employee information. */
export function OgAtmosphere({host,prefs,workspace=false}:{host:RefObject<HTMLDivElement|null>;prefs:Appearance;workspace?:boolean}){
 const aura=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const el=host.current,glow=aura.current
  if(!el||!glow||!prefs.glow)return
  const motion=matchMedia('(prefers-reduced-motion:reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)')
  let frame=0,x=0,y=0
  const hide=()=>{glow.classList.remove('visible');if(frame)cancelAnimationFrame(frame);frame=0}
  const move=(e:PointerEvent)=>{
   if(motion.matches||!fine.matches||document.hidden||!['mouse','pen'].includes(e.pointerType))return hide()
   x=e.clientX;y=e.clientY;glow.classList.add('visible')
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;glow.style.transform='translate3d('+(x-prefs.glowSize/2)+'px,'+(y-prefs.glowSize/2)+'px,0)'})
  }
  const visibility=()=>{if(document.hidden)hide()}
  window.addEventListener('pointermove',move,{passive:true});el.addEventListener('pointerleave',hide)
  window.addEventListener('blur',hide);document.addEventListener('visibilitychange',visibility)
  motion.addEventListener('change',hide);fine.addEventListener('change',hide)
  return ()=>{hide();window.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',hide);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',hide);fine.removeEventListener('change',hide)}
 },[host,prefs.glow,prefs.glowSize])
 return <><div className="og-atmosphere-grain" aria-hidden="true"/><div ref={aura} className={'og-atmosphere-aura'+(!prefs.glow?' hidden':'')} aria-hidden="true"/>{workspace&&<div className="og-atmosphere-halo" aria-hidden="true"/>}</>
}
