import {useId,useMemo} from 'react'
import {useOgLogoAppearance} from '@/features/lynx-og/appearance'
import {logoPalette} from '@/features/lynx-og/logo-palette'
import {WORDMARK,CHEVRON,TAGLINE} from '@/features/lynx-og/logo-art'
import {LOGO_VELVET,LOGO_VELVET_OPACITY} from '@/features/lynx-og/logo-velvet'

/** One adaptive brand component. Compact is a viewBox of the same artwork. */
export function LynxLogo({className='h-7 w-auto',full=false}:{className?:string;full?:boolean}){
 const prefs=useOgLogoAppearance()
 const p=useMemo(()=>logoPalette(prefs),[prefs])
 const uid='lynx-logo-'+useId().replace(/[^a-zA-Z0-9_-]/g,'')
 const n=uid+'-neutral',x=uid+'-chromatic',velvet=uid+'-velvet'
 const fill=(id:string)=>'url(#'+id+')'
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox={full?'-7 -7 758 268':'-7 -7 758 191'}
  preserveAspectRatio="xMidYMid meet" role="img" aria-label={full?'LYNX, powered by InsideJobSales India':'LYNX'}
  className={'og-luminous-logo '+className} data-motion={prefs.motion} fill="none">
  <defs>
   <linearGradient id={n} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
    <stop offset="0" stopColor={p.neutralFace}/><stop offset=".16" stopColor={p.neutralFace}/>
    <stop offset=".53" stopColor={p.neutralShade}/><stop offset=".79" stopColor={p.neutralFace}/>
    <stop offset="1" stopColor={p.neutralFace}/>
   </linearGradient>
   <linearGradient id={x} x1="0" x2=".42" y1="0" y2="1" gradientUnits="objectBoundingBox">
    <stop offset="0" stopColor={p.chromaticEdge}/><stop offset=".12" stopColor={p.chromaticFace}/>
    <stop offset=".48" stopColor={p.chromaticShade}/><stop offset=".83" stopColor={p.chromaticFace}/>
    <stop offset="1" stopColor={p.chromaticEdge}/>
   </linearGradient>
   <pattern id={velvet} patternUnits="userSpaceOnUse" width="160" height="160">
    <image href={LOGO_VELVET} width="160" height="160"/>
   </pattern>
  </defs>
  <g style={{filter:'drop-shadow(0 0 1px '+p.neutralGlow+'55) drop-shadow(0 0 2.5px '+p.neutralGlow+'35)'}}>
   <path d={WORDMARK} fill={fill(n)} stroke={p.neutralEdge} strokeWidth="1.5" strokeLinejoin="round" paintOrder="stroke fill" fillRule="evenodd"/>
   <path d={WORDMARK} fill={fill(velvet)} fillRule="evenodd" opacity={LOGO_VELVET_OPACITY} style={{mixBlendMode:'soft-light'}} aria-hidden="true"/>
   {full&&<path d={TAGLINE} transform="translate(-27 0)" fill={p.neutralFace} fillRule="evenodd"/>}
  </g>
  <g style={{filter:'drop-shadow(0 0 1px '+p.chromaticGlow+'88) drop-shadow(0 0 3px '+p.chromaticGlow+'44)'}}>
   <path d={CHEVRON} fill={fill(x)} stroke={p.chromaticEdge} strokeWidth="1.7" strokeLinejoin="round" paintOrder="stroke fill"/>
   <path d={CHEVRON} fill={fill(velvet)} opacity={LOGO_VELVET_OPACITY} style={{mixBlendMode:'soft-light'}} aria-hidden="true"/>
  </g>
 </svg>
}
